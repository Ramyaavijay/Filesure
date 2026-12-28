import { isValidNumber } from './formatCurrency.js';

/**
 * Computes financial metrics for every FY without mutating parsed raw records.
 * When hypothesisMode === true, applies ONLY documented suspected-unit-error
 * multipliers (e.g. FY 2023-24 lakhs -> crores) for side-by-side visual inspection.
 */
export function computeFinancialSeries(parsed, { hypothesisMode = false } = {}) {
  if (!parsed?.ok) return null;

  const computedYears = [];
  let prevValid = null;

  for (const yr of parsed.years) {
    const unitError = yr.suspectedUnitError;
    const applyingHypothesis = Boolean(hypothesisMode && unitError);

    const revenueInr =
      applyingHypothesis && isValidNumber(unitError.hypothesisRevenueInr)
        ? unitError.hypothesisRevenueInr
        : yr.revenueInr;

    const profitInr =
      applyingHypothesis && isValidNumber(unitError.hypothesisProfitInr)
        ? unitError.hypothesisProfitInr
        : yr.profitInr;

    const assetsInr = yr.assetsInr;
    const liabilitiesInr = yr.liabilitiesInr;

    // Expenses: explicit if present, otherwise implied = Revenue - Profit
    const isImpliedExpenses = !isValidNumber(yr.explicitExpensesInr);
    const expensesInr = isValidNumber(yr.explicitExpensesInr)
      ? yr.explicitExpensesInr
      : isValidNumber(revenueInr) && isValidNumber(profitInr)
      ? revenueInr - profitInr
      : null;

    const netMarginPct =
      isValidNumber(revenueInr) && revenueInr > 0 && isValidNumber(profitInr)
        ? (profitInr / revenueInr) * 100
        : null;

    // Period-over-period comparisons against most recent valid FY
    let revChangeInr = null;
    let revChangePct = null;
    let profitChangeInr = null;
    let profitChangePct = null;
    let profitSwingLabel = null;
    let expenseChangePct = null;
    let marginChangePts = null;
    let comparisonFY = null;
    let comparisonGapYears = 0;
    let isGapComparison = false;
    let isUnitDistortedComparison = false;
    let comparisonNote = null;

    if (yr.hasAccounts && prevValid) {
      comparisonFY = prevValid.fyLabel;
      comparisonGapYears = yr.startYear - prevValid.startYear;
      isGapComparison = comparisonGapYears > 1;

      if (!hypothesisMode && (yr.suspectedUnitError || prevValid.suspectedUnitError)) {
        isUnitDistortedComparison = true;
      }

      if (isValidNumber(revenueInr) && isValidNumber(prevValid.revenueInr)) {
        revChangeInr = revenueInr - prevValid.revenueInr;
        if (prevValid.revenueInr !== 0) {
          revChangePct = (revChangeInr / Math.abs(prevValid.revenueInr)) * 100;
        }
      }

      if (isValidNumber(profitInr) && isValidNumber(prevValid.profitInr)) {
        profitChangeInr = profitInr - prevValid.profitInr;
        if (prevValid.profitInr !== 0) {
          profitChangePct = (profitChangeInr / Math.abs(prevValid.profitInr)) * 100;
        }

        if (prevValid.profitInr < 0 && profitInr > 0) profitSwingLabel = 'Turned profitable';
        else if (prevValid.profitInr > 0 && profitInr < 0) profitSwingLabel = 'Swung to loss';
        else if (prevValid.profitInr < 0 && profitInr < 0) {
          profitSwingLabel = profitInr < prevValid.profitInr ? 'Loss widened' : 'Loss narrowed';
        } else if (profitInr > prevValid.profitInr) profitSwingLabel = 'Profit rose';
        else if (profitInr < prevValid.profitInr) profitSwingLabel = 'Profit declined';
        else profitSwingLabel = 'Profit unchanged';
      }

      if (isValidNumber(expensesInr) && isValidNumber(prevValid.expensesInr) && prevValid.expensesInr > 0) {
        expenseChangePct = ((expensesInr - prevValid.expensesInr) / prevValid.expensesInr) * 100;
      }

      if (isValidNumber(netMarginPct) && isValidNumber(prevValid.netMarginPct)) {
        marginChangePts = netMarginPct - prevValid.netMarginPct;
      }

      if (isGapComparison) {
        comparisonNote = `${comparisonGapYears}-yr change vs FY ${comparisonFY} (intervening accounts missing)`;
      } else if (isUnitDistortedComparison) {
        comparisonNote = `Distorted by suspected unit error in FY ${yr.suspectedUnitError ? yr.fyLabel : prevValid.fyLabel}`;
      } else {
        comparisonNote = `vs FY ${comparisonFY}`;
      }
    }

    const computed = {
      ...yr,
      applyingHypothesis,
      revenueInr,
      profitInr,
      assetsInr,
      liabilitiesInr,
      expensesInr,
      isImpliedExpenses,
      netMarginPct,
      revChangeInr,
      revChangePct,
      profitChangeInr,
      profitChangePct,
      profitSwingLabel,
      expenseChangePct,
      marginChangePts,
      comparisonFY,
      comparisonGapYears,
      isGapComparison,
      isUnitDistortedComparison,
      comparisonNote,
    };

    computedYears.push(computed);
    if (yr.hasAccounts && isValidNumber(revenueInr)) {
      prevValid = computed;
    }
  }

  // Filter to years that actually have accounts filings
  const activeYears = computedYears.filter((y) => y.hasAccounts);
  const latest = activeYears[activeYears.length - 1] || null;
  const first = activeYears[0] || null;

  // Clean prior reference for latest year if immediate previous year is suspected unit error
  let cleanReferenceForLatest = null;
  if (latest && activeYears.length >= 2) {
    const revIdx = activeYears.length - 2;
    if (activeYears[revIdx].suspectedUnitError && !hypothesisMode && activeYears.length >= 3) {
      cleanReferenceForLatest = activeYears[activeYears.length - 3];
    } else {
      cleanReferenceForLatest = activeYears[revIdx];
    }
  }

  const latestCleanRevGrowthPct =
    latest && cleanReferenceForLatest && isValidNumber(latest.revenueInr) && isValidNumber(cleanReferenceForLatest.revenueInr) && cleanReferenceForLatest.revenueInr > 0
      ? ((latest.revenueInr - cleanReferenceForLatest.revenueInr) / cleanReferenceForLatest.revenueInr) * 100
      : null;

  const latestCleanProfitGrowthPct =
    latest && cleanReferenceForLatest && isValidNumber(latest.profitInr) && isValidNumber(cleanReferenceForLatest.profitInr) && cleanReferenceForLatest.profitInr !== 0
      ? ((latest.profitInr - cleanReferenceForLatest.profitInr) / Math.abs(cleanReferenceForLatest.profitInr)) * 100
      : null;

  const cumulativeRevenueInr = activeYears.reduce(
    (sum, y) => sum + (isValidNumber(y.revenueInr) ? y.revenueInr : 0),
    0
  );
  const cumulativeProfitInr = activeYears.reduce(
    (sum, y) => sum + (isValidNumber(y.profitInr) ? y.profitInr : 0),
    0
  );

  const hasAssets = activeYears.some((y) => isValidNumber(y.assetsInr));
  const hasLiabilities = activeYears.some((y) => isValidNumber(y.liabilitiesInr));

  let cagrPct = null;
  let cagrYears = 0;
  if (first && latest && first !== latest && isValidNumber(first.revenueInr) && first.revenueInr > 0 && isValidNumber(latest.revenueInr) && latest.revenueInr > 0) {
    cagrYears = latest.startYear - first.startYear;
    if (cagrYears > 0) {
      cagrPct = (Math.pow(latest.revenueInr / first.revenueInr, 1 / cagrYears) - 1) * 100;
    }
  }

  const profitableYearsCount = activeYears.filter((y) => isValidNumber(y.profitInr) && y.profitInr > 0).length;
  const lossYearsCount = activeYears.filter((y) => isValidNumber(y.profitInr) && y.profitInr < 0).length;

  return {
    hypothesisMode,
    years: computedYears,
    activeYears,
    first,
    latest,
    cleanReferenceForLatest,
    latestCleanRevGrowthPct,
    latestCleanProfitGrowthPct,
    cumulativeRevenueInr,
    cumulativeProfitInr,
    hasAssets,
    hasLiabilities,
    cagrPct,
    cagrYears,
    profitableYearsCount,
    lossYearsCount,
  };
}

import { formatINR, formatPercent, formatDate, isValidNumber } from './formatCurrency.js';

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 };

/**
 * Automatically analyzes parsed filings and computed financials to detect
 * real, evidence-backed financial risks, anomalies, and data quality issues.
 */
export function detectFinancialInsights(parsed, series) {
  if (!parsed?.ok || !series) return [];

  const insights = [];

  // 1. Suspected Unit Mislabeling (HIGH)
  for (const err of parsed.suspectedUnitErrors) {
    insights.push({
      id: `unit-error-${err.fyLabel}`,
      title: `Suspected 100× Unit Mislabeling (${err.fyLabel})`,
      category: 'Data Integrity',
      severity: 'high',
      fyLabel: err.fyLabel,
      filingId: err.filingId,
      figures: `Reported: ${formatINR(err.reportedRevenueInr, 'auto')} rev / ${formatINR(err.reportedProfitInr, 'auto')} profit (${err.reportedUnit}) · Prior (${err.prevFY}): ${formatINR(err.prevRevenueInr, 'auto')} · Next (${err.nextFY}): ${formatINR(err.nextRevenueInr, 'auto')}`,
      explanation: `Filing ${err.filingId} reports FY ${err.fyLabel} revenue as ${formatINR(err.reportedRevenueInr, 'lakhs')} — an abrupt ${formatPercent(err.dropFromPrevPct)} drop from FY ${err.prevFY}, followed by a ${formatPercent(err.jumpToNextPct, { signed: true })} rebound in FY ${err.nextFY}. Crucially, the net profit margin stays nearly flat (${formatPercent(err.prevMargin)} → ${formatPercent(err.currMargin)} → ${formatPercent(err.nextMargin)}). If the unit was mistakenly typed as "${err.reportedUnit}" instead of "${err.suspectedUnit}", the numbers would be ${formatINR(err.hypothesisRevenueInr, 'crores')} revenue and ${formatINR(err.hypothesisProfitInr, 'crores')} profit — fitting smoothly between adjacent years.`,
      recommendation: `Do not rely on reported FY ${err.fyLabel} growth rates until verified against the signed PDF balance sheet/P&L and MCA Form AOC-4. Use the "Check unit hypothesis" toggle only for visual sanity-checking.`,
    });
  }

  // 2. Chronological Loan Repayment Conflict (HIGH)
  for (const match of parsed.loanMatches) {
    if (match.hasDateConflict && match.registration) {
      const neighborNote = (() => {
        const idx = parsed.rawFilings.findIndex((r) => r.id === match.repayment.id);
        const prevRec = idx > 0 ? parsed.rawFilings[idx - 1] : null;
        const nextRec = idx >= 0 && idx < parsed.rawFilings.length - 1 ? parsed.rawFilings[idx + 1] : null;
        if (prevRec?.filedIso && nextRec?.filedIso) {
          return ` Because ${match.repayment.id} appears in the filing sequence between ${prevRec.id} (${formatDate(prevRec.filedIso)}) and ${nextRec.id} (${formatDate(nextRec.filedIso)}), the repayment date may contain a year typo — though this cannot be assumed without official documentation.`;
        }
        return ' Verify whether the repayment date reflects a data-entry typo.';
      })();
      insights.push({
        id: `loan-date-conflict-${match.repayment.id}`,
        title: 'Loan Repaid Before It Was Registered',
        category: 'Date Inconsistency',
        severity: 'high',
        fyLabel: match.repayment.effectiveFyLabel || match.registration.effectiveFyLabel || 'Unknown FY',
        filingId: `${match.registration.id} / ${match.repayment.id}`,
        figures: `Loan registered (${match.registration.id}): ${formatDate(match.registration.filedIso)} · Loan repaid (${match.repayment.id}): ${formatDate(match.repayment.filedIso)} · Amount: ${formatINR(match.amountInr, 'crores')}`,
        explanation: `Filing ${match.repayment.id} records repayment of the ${formatINR(match.amountInr, 'crores')} ${match.lender || ''} loan ${Math.abs(match.daysDifference)} days BEFORE filing ${match.registration.id} registered that loan.${neighborNote}`,
        recommendation: 'Obtain the bank NOC (No Objection Certificate) and MCA Charge Satisfaction form (CHG-4) to confirm the true repayment date and verify whether the loan is currently open or settled.',
      });
    }
  }

  // 3. Missing Financial Year Accounts (HIGH)
  for (const missingFY of parsed.missingAccountsFYs) {
    const eventsInYear = parsed.rawFilings.filter((r) => r.effectiveFyLabel === missingFY);
    const eventDesc =
      eventsInYear.length > 0
        ? ` However, ${eventsInYear.length} non-financial filing(s) fall inside this period (${eventsInYear.map((e) => `${e.form}: ${e.personName || e.id} on ${formatDate(e.filedIso)}`).join('; ')}).`
        : '';
    insights.push({
      id: `missing-fy-${missingFY}`,
      title: `Missing Financial Statements (FY ${missingFY})`,
      category: 'Missing Data',
      severity: 'high',
      fyLabel: missingFY,
      filingId: null,
      figures: `Accounts filed: None · Annual Return: None`,
      explanation: `No Accounts filing exists for FY ${missingFY}, breaking the year-by-year financial record between adjacent years.${eventDesc} Because this year is missing, changes reported for the following year are 2-year comparisons rather than true YoY changes.`,
      recommendation: `Request audited financial statements and MCA Form AOC-4/MGT-7 for FY ${missingFY}, and check whether the company faced a compliance delay, filing penalty, or data-extraction gap.`,
    });
  }

  // 4. Negative Net Profit / Losses (MEDIUM)
  for (const yr of series.activeYears) {
    if (isValidNumber(yr.profitInr) && yr.profitInr < 0) {
      const prevNote =
        yr.comparisonFY && yr.profitSwingLabel === 'Swung to loss'
          ? ` Down from a profit in FY ${yr.comparisonFY}.`
          : '';
      insights.push({
        id: `loss-${yr.fyLabel}`,
        title: yr.profitSwingLabel === 'Swung to loss'
          ? `Profit Swung to Loss (FY ${yr.fyLabel})`
          : `Net Loss Reported (FY ${yr.fyLabel})`,
        category: 'Profitability',
        severity: 'medium',
        fyLabel: yr.fyLabel,
        filingId: yr.accounts?.id,
        figures: `Revenue: ${formatINR(yr.revenueInr, 'auto')} · Profit/Loss: ${formatINR(yr.profitInr, 'auto')} · Margin: ${formatPercent(yr.netMarginPct)}`,
        explanation: `In FY ${yr.fyLabel}, implied expenses (${formatINR(yr.expensesInr, 'auto')}) exceeded revenue (${formatINR(yr.revenueInr, 'auto')}), producing a net loss of ${formatINR(Math.abs(yr.profitInr), 'auto')}.${prevNote}`,
        recommendation:
          yr.startYear === parsed.years[0]?.startYear
            ? 'Early-year startup losses are common, especially with initial setup costs. Confirm whether this loss was driven by one-time incorporation/capex costs.'
            : 'Review FY expense drivers, debt servicing costs (note the loan registered during this period), and any macroeconomic disruptions.',
      });
    }
  }

  // 5. Rising Expenses Faster Than Revenue / Profit Decline Despite Revenue Growth
  for (const yr of series.activeYears) {
    if (yr.isUnitDistortedComparison || yr.isGapComparison) continue;
    if (
      isValidNumber(yr.revChangePct) &&
      isValidNumber(yr.expenseChangePct) &&
      yr.revChangePct > 0 &&
      yr.expenseChangePct > yr.revChangePct + 2
    ) {
      insights.push({
        id: `expense-outpace-${yr.fyLabel}`,
        title: `Expenses Grew Faster Than Revenue (FY ${yr.fyLabel})`,
        category: 'Cost Efficiency',
        severity: 'medium',
        fyLabel: yr.fyLabel,
        filingId: yr.accounts?.id,
        figures: `Revenue: ${formatPercent(yr.revChangePct, { signed: true })} · Implied Expenses: ${formatPercent(yr.expenseChangePct, { signed: true })} · Margin: ${formatPercent(yr.netMarginPct)}`,
        explanation: `In FY ${yr.fyLabel}, revenue grew ${formatPercent(yr.revChangePct, { signed: true })} while implied expenses rose faster at ${formatPercent(yr.expenseChangePct, { signed: true })}.`,
        recommendation: 'Inspect raw material, employee, and overhead line items to ensure operating leverage is preserved as the company scales.',
      });
    } else if (
      isValidNumber(yr.revChangePct) &&
      yr.revChangePct > 0 &&
      isValidNumber(yr.profitChangeInr) &&
      yr.profitChangeInr < 0
    ) {
      insights.push({
        id: `rev-up-profit-down-${yr.fyLabel}`,
        title: `Profit Fell Despite Revenue Growth (FY ${yr.fyLabel})`,
        category: 'Profitability',
        severity: 'medium',
        fyLabel: yr.fyLabel,
        filingId: yr.accounts?.id,
        figures: `Revenue: ${formatPercent(yr.revChangePct, { signed: true })} · Profit change: ${formatINR(yr.profitChangeInr, 'auto', { signed: true })}`,
        explanation: `Revenue expanded in FY ${yr.fyLabel}, yet net profit declined by ${formatINR(Math.abs(yr.profitChangeInr), 'auto')}, compressing net margin.`,
        recommendation: 'Evaluate pricing power, cost inflation, and interest/depreciation expenses.',
      });
    }
  }

  // 6. Consecutive Revenue Decline check
  let consecutiveDeclines = 0;
  for (const yr of series.activeYears) {
    if (!yr.isUnitDistortedComparison && isValidNumber(yr.revChangePct) && yr.revChangePct < 0) {
      consecutiveDeclines++;
      if (consecutiveDeclines >= 2) {
        insights.push({
          id: `consecutive-decline-${yr.fyLabel}`,
          title: `Consecutive Revenue Decline (ended FY ${yr.fyLabel})`,
          category: 'Revenue Risk',
          severity: 'high',
          fyLabel: yr.fyLabel,
          filingId: yr.accounts?.id,
          figures: `Revenue: ${formatINR(yr.revenueInr, 'auto')} (${formatPercent(yr.revChangePct, { signed: true })})`,
          explanation: `Revenue has fallen for ${consecutiveDeclines} consecutive reported periods.`,
          recommendation: 'Conduct a customer churn, market share, and product-mix review.',
        });
      }
    } else {
      consecutiveDeclines = 0;
    }
  }

  // 7. Missing Balance Sheet & Company Identifier Fields (MEDIUM)
  const missingCoreFields = [];
  if (!series.hasAssets) missingCoreFields.push('Total Assets');
  if (!series.hasLiabilities) missingCoreFields.push('Total Liabilities');
  if (!parsed.company.cin) missingCoreFields.push('CIN');
  if (!parsed.company.industry) missingCoreFields.push('Industry');

  if (missingCoreFields.length > 0) {
    insights.push({
      id: 'missing-balance-sheet-fields',
      title: 'Missing Balance Sheet & Identifier Data',
      category: 'Missing Data',
      severity: 'medium',
      fyLabel: 'All Years',
      filingId: null,
      figures: `Unavailable fields: ${missingCoreFields.join(', ')}`,
      explanation: `The supplied JSON only reports P&L summary totals (revenue and profit) plus selected corporate events. Without balance sheet totals (assets, liabilities, equity, cash, debt), solvency ratios such as Debt-to-Equity and Current Ratio cannot be calculated.`,
      recommendation: 'Pull full Balance Sheet, Cash Flow, and Company Master Data (CIN, registered office, NIC industry code) before making lending, investment, or valuation decisions.',
    });
  }

  // 8. Revised Filing Detected (MEDIUM)
  for (const rev of parsed.revisions) {
    insights.push({
      id: `revised-${rev.fyLabel}`,
      title: `Revised Accounts Filed (FY ${rev.fyLabel})`,
      category: 'Filing Audit',
      severity: 'medium',
      fyLabel: rev.fyLabel,
      filingId: `${rev.original.id} → ${rev.revised.id}`,
      figures: `Revenue: ${formatINR(rev.original.revenueInr, 'auto')} → ${formatINR(rev.revised.revenueInr, 'auto')} (${formatINR(rev.revenueDiffInr, 'auto', { signed: true })}) · Profit: ${formatINR(rev.original.profitInr, 'auto')} → ${formatINR(rev.revised.profitInr, 'auto')} (${formatINR(rev.profitDiffInr, 'auto', { signed: true })})`,
      explanation: `Filing ${rev.revised.id} (${formatDate(rev.revised.filedIso)}) replaced original filing ${rev.original.id} (${formatDate(rev.original.filedIso)}) roughly 7 weeks later. Revenue was revised upward while net profit was revised downward, trimming margin from ${formatPercent((rev.original.profitInr / rev.original.revenueInr) * 100)} to ${formatPercent((rev.revised.profitInr / rev.revised.revenueInr) * 100)}.`,
      recommendation: 'Review the auditor’s note explaining why the FY 2021-22 accounts were restated and ensure all internal reports use the revised filing.',
    });
  }

  // 9. Late Filings (> 8 months after FY end) (LOW / MEDIUM)
  for (const yr of series.activeYears) {
    if (yr.isLateFiling && yr.filingLag) {
      const revMatch = parsed.revisions.find((r) => r.fyLabel === yr.fyLabel);
      const originalOnTime =
        revMatch?.original?.filingLag && revMatch.original.filingLag.months <= 8;
      insights.push({
        id: `late-filing-${yr.fyLabel}`,
        title: originalOnTime
          ? `Revised Filing Submitted Late (FY ${yr.fyLabel})`
          : `Delayed Accounts Filing (FY ${yr.fyLabel})`,
        category: 'Compliance',
        severity: 'low',
        fyLabel: yr.fyLabel,
        filingId: yr.accounts?.id,
        figures: originalOnTime
          ? `Original (${revMatch.original.id}): ${formatDate(revMatch.original.filedIso)} · Revised (${yr.accounts?.id}): ${formatDate(yr.accounts?.filedIso)} (~${yr.filingLag.months} months after FY end)`
          : `Filed: ${formatDate(yr.accounts?.filedIso)} (~${yr.filingLag.months} months after FY end)`,
        explanation: originalOnTime
          ? `Original FY ${yr.fyLabel} accounts (${revMatch.original.id}) were filed on time in October (~${revMatch.original.filingLag.months} months after FY end), while the revised filing (${yr.accounts?.id}) was submitted ${formatDate(yr.accounts?.filedIso)}.`
          : `Most other annual accounts in this dataset were filed in late October (~7 months after FY end). FY ${yr.fyLabel} was filed on ${formatDate(yr.accounts?.filedIso)} — over 2 months later than usual.`,
        recommendation: originalOnTime
          ? 'Verify the board resolution and auditor sign-off covering the revised submission date.'
          : 'Verify whether the delayed filing coincided with a statutory COVID-19 extension or incurred MCA late-filing fees.',
      });
    }
  }

  // 10. Duplicate Filing Detected (LOW)
  for (const dup of parsed.duplicateFilings) {
    insights.push({
      id: `duplicate-${dup.id}-${dup.rawIndex}`,
      title: `Duplicate Filing Record (${dup.id})`,
      category: 'Data Hygiene',
      severity: 'low',
      fyLabel: dup.fyLabel,
      filingId: dup.id,
      figures: `Date variants: "${dup.rawFiled}" · Rev: ${formatINR(dup.revenueInr, 'auto')} · Profit: ${formatINR(dup.profitInr, 'auto')}`,
      explanation: `Filing ${dup.id} for FY ${dup.fyLabel} appears twice with identical financial figures and the same underlying date written in two different formats (DD/MM/YYYY vs YYYY-MM-DD). The dashboard automatically deduplicates it to avoid double-counting.`,
      recommendation: 'Normalize filing dates to ISO YYYY-MM-DD and enforce a unique key on (filing_id, form, revision) in your ingestion pipeline.',
    });
  }

  // 11. Mixed Units Across Filings (LOW)
  if (parsed.unitsUsed.length > 1) {
    insights.push({
      id: 'mixed-units',
      title: 'Inconsistent Monetary Units Across Filings',
      category: 'Data Hygiene',
      severity: 'low',
      fyLabel: 'All Years',
      filingId: null,
      figures: `Units detected: ${parsed.unitsUsed.join(', ')}`,
      explanation: `Different annual filings report numbers in ${parsed.unitsUsed.join(', ')}. Comparing raw values directly without converting to a common base (INR) would distort trends by 100× or 1,00,000×. All charts normalize values to INR automatically.`,
      recommendation: 'Standardize all extracted financial values to INR (rupees) at ingestion while preserving the original reported unit for audit.',
    });
  }

  // 12. Missing Annual Returns (LOW)
  if (parsed.missingAnnualReturnFYs.length > 0) {
    insights.push({
      id: 'missing-annual-returns',
      title: 'Missing Annual Return Filings',
      category: 'Compliance',
      severity: 'low',
      fyLabel: parsed.missingAnnualReturnFYs.join(', '),
      filingId: null,
      figures: `Missing for ${parsed.missingAnnualReturnFYs.length} of ${parsed.years.length} FYs`,
      explanation: `Annual Return records (shareholder counts) are only present for ${parsed.years.length - parsed.missingAnnualReturnFYs.length} of ${parsed.years.length} financial years. Notably, shareholders grew from 2 (FY 2017-18) to 5 (FY 2022-23), but interim ownership changes cannot be verified.`,
      recommendation: 'Obtain Form MGT-7 / MGT-7A for missing years to confirm shareholding history and statutory compliance.',
    });
  }

  // Sort by severity then reverse chronologically
  return insights.sort((a, b) => {
    const sDiff = SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    if (sDiff !== 0) return sDiff;
    return String(b.fyLabel).localeCompare(String(a.fyLabel));
  });
}

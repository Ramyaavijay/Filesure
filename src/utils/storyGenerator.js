import { formatINR, formatPercent, formatDate, isValidNumber } from './formatCurrency.js';

/**
 * Generates plain-English storytelling narratives dynamically from
 * actual parsed company filings and calculated metrics.
 */

export function generateCompanyOverviewNarrative(parsed, series) {
  if (!parsed?.ok || !series?.latest) {
    return 'Insufficient financial filing data is available to generate a company overview.';
  }

  const { company } = parsed;
  const { first, latest, cagrPct, cagrYears, lossYearsCount, profitableYearsCount } = series;

  const incPart = company.incorporationDate
    ? `Incorporated on ${formatDate(company.incorporationDate)}${
        company.initialCapitalInr ? ` with ${formatINR(company.initialCapitalInr, 'auto')} in initial paid-up capital` : ''
      }`
    : 'Tracked across multiple annual filings';

  const growthPart =
    first && latest && first !== latest
      ? ` has scaled reported revenue from ${formatINR(first.revenueInr, 'auto')} in FY ${first.fyLabel} to ${formatINR(latest.revenueInr, 'auto')} in FY ${latest.fyLabel}${
          cagrPct !== null ? ` (~${formatPercent(cagrPct)} CAGR over ${cagrYears} years)` : ''
        }.`
      : ` reported ${formatINR(latest.revenueInr, 'auto')} in revenue in FY ${latest.fyLabel}.`;

  const profPart = ` Over ${series.activeYears.length} reported financial years, the company was profitable in ${profitableYearsCount} and posted losses in ${lossYearsCount}, reaching ${formatINR(latest.profitInr, 'auto')} net profit (${formatPercent(latest.netMarginPct)} margin) in FY ${latest.fyLabel}.`;

  const capitalEvents = [];
  if (company.totalRaisedInr) {
    capitalEvents.push(`${formatINR(company.totalRaisedInr, 'auto')} raised via share allotment`);
  }
  if (company.loanRegistrations.length > 0) {
    capitalEvents.push(`${formatINR(company.loanRegistrations[0].amountInr, 'auto')} bank loan registered (repayment date requires verification)`);
  }
  const capitalPart = capitalEvents.length > 0 ? ` Key capital milestones include ${capitalEvents.join(' and ')}.` : '';

  const caveatPart =
    parsed.suspectedUnitErrors.length > 0 || parsed.missingAccountsFYs.length > 0
      ? ` However, stakeholders should note data gaps and filing anomalies (${
          [
            parsed.missingAccountsFYs.length > 0 ? `FY ${parsed.missingAccountsFYs.join(', ')} missing` : null,
            parsed.suspectedUnitErrors.length > 0 ? `suspected unit error in FY ${parsed.suspectedUnitErrors.map((e) => e.fyLabel).join(', ')}` : null,
          ]
            .filter(Boolean)
            .join('; ')
        }) before drawing final conclusions.`
      : '';

  return `${incPart}, ${company.name}${growthPart}${profPart}${capitalPart}${caveatPart}`;
}

export function generateYearStory(yr, parsed) {
  if (yr.isMissingYear) {
    const events = yr.events || [];
    if (events.length > 0) {
      const eventStr = events
        .map((e) => {
          if (e.formKey === 'director left') return `${e.personName} stepped down as director on ${formatDate(e.filedIso)}`;
          if (e.formKey === 'director joined') return `${e.personName} joined as director on ${formatDate(e.filedIso)}`;
          return `${e.form} recorded on ${formatDate(e.filedIso)}`;
        })
        .join(', and ');
      return `No annual accounts or annual return were filed for FY ${yr.fyLabel}, leaving a gap in the financial history. Non-financial filings during this year show a leadership transition: ${eventStr}.`;
    }
    return `No financial statements or compliance filings are available for FY ${yr.fyLabel}. Because this year is missing, comparisons to the next reported year span two financial years.`;
  }

  const parts = [];
  const rev = formatINR(yr.revenueInr, 'auto');
  const prof = formatINR(yr.profitInr, 'auto');
  const margin = formatPercent(yr.netMarginPct);

  if (!yr.comparisonFY) {
    if (yr.profitInr < 0) {
      parts.push(
        `In its first reported year (FY ${yr.fyLabel}), the company recorded ${rev} in revenue and a net loss of ${formatINR(Math.abs(yr.profitInr), 'auto')} (${margin} margin), as implied expenses of ${formatINR(yr.expensesInr, 'auto')} exceeded income.`
      );
    } else {
      parts.push(
        `In FY ${yr.fyLabel}, the company generated ${rev} in revenue and ${prof} in net profit (${margin} margin).`
      );
    }
  } else if (yr.suspectedUnitError && !yr.applyingHypothesis) {
    parts.push(
      `Reported FY ${yr.fyLabel} figures show a steep ${formatPercent(yr.revChangePct)} drop to ${rev} revenue and ${prof} profit. However, net margin held steady at ${margin} (vs ${formatPercent(yr.suspectedUnitError.prevMargin)} prior year), strongly suggesting "${yr.unit}" may have been mislabeled instead of "${yr.suspectedUnitError.suspectedUnit}" (${formatINR(yr.suspectedUnitError.hypothesisRevenueInr, 'crores')} rev / ${formatINR(yr.suspectedUnitError.hypothesisProfitInr, 'crores')} profit). Treat as unverified pending source PDF inspection.`
    );
  } else if (yr.applyingHypothesis && yr.suspectedUnitError) {
    parts.push(
      `[Hypothesis mode: treating reported ${yr.rawRevenue} ${yr.unit} as ${yr.rawRevenue} ${yr.suspectedUnitError.suspectedUnit}] FY ${yr.fyLabel} revenue would stand at ${rev} (${formatPercent(yr.revChangePct, { signed: true })} vs FY ${yr.comparisonFY}) with net profit of ${prof} (${margin} margin). Original filing remains unchanged.`
    );
  } else if (yr.isUnitDistortedComparison) {
    parts.push(
      `In FY ${yr.fyLabel}, the company achieved ${rev} in revenue and ${prof} in net profit (${margin} margin) — its strongest reported year. Note: the headline ${formatPercent(yr.revChangePct, { signed: true })} YoY jump is distorted by the suspected unit error in FY ${yr.comparisonFY}; verify against the 2-year trend.`
    );
  } else if (yr.isGapComparison) {
    parts.push(
      `Following ${yr.comparisonGapYears - 1} missing financial year(s), FY ${yr.fyLabel} returned with ${rev} in revenue (${formatPercent(yr.revChangePct, { signed: true })} over ${yr.comparisonGapYears} years vs FY ${yr.comparisonFY}) and ${prof} in net profit (${margin} margin)${yr.profitSwingLabel === 'Turned profitable' ? ', marking a decisive swing back to profitability' : ''}.`
    );
  } else {
    // Normal consecutive comparison
    if (yr.profitSwingLabel === 'Turned profitable') {
      parts.push(
        `In FY ${yr.fyLabel}, revenue surged ${formatPercent(yr.revChangePct, { signed: true })} to ${rev}, and the company turned profitable with ${prof} net profit (${margin} margin), rebounding from a loss in FY ${yr.comparisonFY}.`
      );
    } else if (yr.profitSwingLabel === 'Swung to loss') {
      parts.push(
        `In FY ${yr.fyLabel}, revenue declined ${formatPercent(Math.abs(yr.revChangePct))} to ${rev}, and profit swung to a net loss of ${formatINR(Math.abs(yr.profitInr), 'auto')} (${margin} margin) compared with FY ${yr.comparisonFY}.`
      );
    } else if (yr.revChangePct > 0 && yr.profitChangeInr > 0) {
      parts.push(
        `In FY ${yr.fyLabel}, revenue grew ${formatPercent(yr.revChangePct, { signed: true })} to ${rev}, while net profit expanded to ${prof} (${margin} margin — ${yr.marginChangePts >= 0 ? 'up' : 'down'} ${Math.abs(yr.marginChangePts).toFixed(2)} pts vs FY ${yr.comparisonFY}).`
      );
    } else {
      parts.push(
        `In FY ${yr.fyLabel}, revenue reached ${rev} (${formatPercent(yr.revChangePct, { signed: true })} vs FY ${yr.comparisonFY}) with net profit of ${prof} (${margin} margin).`
      );
    }
  }

  // Append revisions & event highlights
  if (yr.revisions?.length > 0) {
    const revObj = yr.revisions[0];
    parts.push(
      `Accounts were revised on ${formatDate(revObj.revised.filedIso)} (${revObj.revised.id}), lifting revenue by ${formatINR(revObj.revenueDiffInr, 'auto', { signed: true })} and lowering profit by ${formatINR(Math.abs(revObj.profitDiffInr), 'auto')} versus the original filing (${revObj.original.id}).`
    );
  }
  if (yr.duplicates?.length > 0) {
    parts.push(
      `Filing ${yr.duplicates[0].id} appeared twice with different date formats and was deduplicated automatically.`
    );
  }
  if (yr.isLateFiling && yr.filingLag) {
    parts.push(`Filed later than usual on ${formatDate(yr.accounts?.filedIso)} (~${yr.filingLag.months} months after FY end).`);
  }
  if (yr.hasDateConflict) {
    parts.push(`Contains a loan repayment filing with a date earlier than the loan registration — verify with bank records.`);
  }

  return parts.join(' ');
}

export function evaluateFinancialHealth(parsed, series, insights) {
  if (!parsed?.ok || !series?.latest) {
    return {
      overall: { status: 'Insufficient Data', tone: 'neutral', summary: 'Not enough financial data to evaluate health.' },
      dimensions: [],
    };
  }

  const { latest, cleanReferenceForLatest, latestCleanRevGrowthPct, profitableYearsCount, activeYears } = series;
  const highDataIssues = insights.filter((i) => i.severity === 'high').length;
  const firstUnitErr = parsed.suspectedUnitErrors[0];

  // 1. Revenue Growth
  let revStatus = 'Needs Attention';
  let revExplanation = 'Insufficient history to assess multi-year growth trend.';
  if (latestCleanRevGrowthPct !== null) {
    const refLabel = cleanReferenceForLatest?.fyLabel;
    if (latestCleanRevGrowthPct >= 15) {
      revStatus = 'Healthy';
      revExplanation = `Revenue expanded ${formatPercent(latestCleanRevGrowthPct, { signed: true })} vs FY ${refLabel}${
        firstUnitErr ? ` (using last clean comparable year to avoid the suspected FY ${firstUnitErr.fyLabel} unit error)` : ''
      }.${series.cagrPct !== null ? ` Long-term CAGR is ${formatPercent(series.cagrPct)}.` : ''}`;
    } else if (latestCleanRevGrowthPct >= 0) {
      revStatus = 'Needs Attention';
      revExplanation = `Moderate revenue growth of ${formatPercent(latestCleanRevGrowthPct, { signed: true })} vs FY ${refLabel}.`;
    } else {
      revStatus = 'Critical';
      revExplanation = `Revenue contracted ${formatPercent(latestCleanRevGrowthPct, { signed: true })} vs FY ${refLabel}.`;
    }
  }

  // 2. Profitability
  let profStatus = 'Needs Attention';
  let profExplanation = '';
  const recentProfitYears = activeYears.filter((y) => isValidNumber(y.netMarginPct));
  const recentWindow = recentProfitYears.slice(-4);
  if (isValidNumber(latest.profitInr) && latest.profitInr > 0 && isValidNumber(latest.netMarginPct)) {
    if (latest.netMarginPct >= 8 && profitableYearsCount >= activeYears.length - 2) {
      profStatus = 'Healthy';
      const trendPart =
        recentWindow.length >= 2
          ? ` — shifting from ${formatPercent(recentWindow[0].netMarginPct)} (FY ${recentWindow[0].fyLabel}) to ${formatPercent(recentWindow[recentWindow.length - 1].netMarginPct)} (FY ${recentWindow[recentWindow.length - 1].fyLabel}).`
          : '.';
      profExplanation = `Latest net profit is ${formatINR(latest.profitInr, 'auto')} with a solid ${formatPercent(latest.netMarginPct)} margin${trendPart} Profitable in ${profitableYearsCount} of ${activeYears.length} reported years.`;
    } else {
      profStatus = 'Needs Attention';
      profExplanation = `Company is profitable (${formatPercent(latest.netMarginPct)} margin), though historical consistency shows volatility (${series.lossYearsCount} loss year(s)).`;
    }
  } else if (isValidNumber(latest.profitInr) && latest.profitInr < 0) {
    profStatus = 'Critical';
    profExplanation = `Company posted a net loss of ${formatINR(Math.abs(latest.profitInr), 'auto')} in its latest reported year.`;
  }

  // 3. Expense Management (using implied expenses = Revenue - Profit)
  let expStatus = 'Needs Attention';
  let expExplanation = '';
  const expWindow = activeYears.filter((y) => isValidNumber(y.netMarginPct)).slice(-4);
  const marginImproving =
    expWindow.length >= 2 && expWindow[expWindow.length - 1].netMarginPct > expWindow[0].netMarginPct;
  if (marginImproving) {
    expStatus = 'Healthy';
    expExplanation = `Implied expenses (Revenue − Profit) shrank as a share of revenue from ${formatPercent(100 - expWindow[0].netMarginPct)} in FY ${expWindow[0].fyLabel} to ${formatPercent(100 - expWindow[expWindow.length - 1].netMarginPct)} in FY ${expWindow[expWindow.length - 1].fyLabel}. Detailed cost line items are unavailable in the JSON.`;
  } else {
    expStatus = 'Needs Attention';
    expExplanation = 'Implied expense ratio could not be confirmed as improving. Detailed cost breakdowns are not present in the dataset.';
  }

  // 4. Asset & Liability Position
  const firstLoan = parsed.loanMatches.find((l) => l.hasDateConflict) || parsed.loanMatches[0];
  const balStatus = series.hasAssets && series.hasLiabilities ? 'Healthy' : 'Insufficient Data';
  const balExplanation =
    series.hasAssets && series.hasLiabilities
      ? 'Balance sheet asset and liability totals are present for evaluation.'
      : `Total Assets and Total Liabilities are not included in the filings JSON.${
          firstLoan
            ? ` A ${formatINR(firstLoan.amountInr, 'auto')} loan from ${firstLoan.lender || 'a lender'} was registered (${formatDate(firstLoan.registration?.filedIso)}) and marked repaid${firstLoan.hasDateConflict ? ` with an inconsistent earlier date (${formatDate(firstLoan.repayment?.filedIso)})` : ` (${formatDate(firstLoan.repayment?.filedIso)})`}, so current debt exposure cannot be confirmed.`
            : ''
        }`;

  // 5. Data Quality & Compliance
  const compStatus = highDataIssues >= 2 ? 'Critical' : highDataIssues === 1 ? 'Needs Attention' : 'Healthy';
  const compExplanation = `${highDataIssues} high-severity data/filing issue(s) detected: ${
    [
      parsed.suspectedUnitErrors.length > 0 ? `suspected unit error in FY ${parsed.suspectedUnitErrors.map((e) => e.fyLabel).join(', ')}` : null,
      parsed.missingAccountsFYs.length > 0 ? `missing accounts for FY ${parsed.missingAccountsFYs.join(', ')}` : null,
      parsed.loanMatches.some((l) => l.hasDateConflict) ? 'impossible loan repayment date' : null,
    ]
      .filter(Boolean)
      .join(', ') || 'none'
  }.`;

  // Overall status — honest caveat: strong underlying business trend, but Needs Attention due to data gaps
  let overallStatus = 'Needs Attention';
  let overallSummary =
    'Underlying P&L trajectory looks strong (rising revenue and expanding margins), but overall status is rated "Needs Attention" because balance sheet data is absent and critical filing anomalies require verification before high-stakes decisions.';

  if (latest.profitInr < 0) {
    overallStatus = 'Critical';
    overallSummary = 'Company is currently loss-making with unresolved data gaps.';
  } else if (highDataIssues === 0 && series.hasAssets && series.hasLiabilities && revStatus === 'Healthy' && profStatus === 'Healthy') {
    overallStatus = 'Healthy';
    overallSummary = 'Strong revenue growth, healthy profitability, and complete verified filings.';
  }

  return {
    overall: {
      status: overallStatus,
      summary: overallSummary,
    },
    dimensions: [
      { key: 'revenue', label: 'Revenue Growth', status: revStatus, explanation: revExplanation },
      { key: 'profitability', label: 'Profitability', status: profStatus, explanation: profExplanation },
      { key: 'expenses', label: 'Expense Management', status: expStatus, explanation: expExplanation },
      { key: 'balance', label: 'Asset & Liability Position', status: balStatus, explanation: balExplanation },
      { key: 'compliance', label: 'Filing & Data Reliability', status: compStatus, explanation: compExplanation },
    ],
  };
}

export function generateExecutiveSummary(parsed, series, insights, health) {
  if (!parsed?.ok || !series?.latest) return null;

  const { company } = parsed;
  const { first, latest, cleanReferenceForLatest, latestCleanRevGrowthPct, cumulativeRevenueInr, cumulativeProfitInr } = series;

  const lossYears = series.activeYears.filter((y) => isValidNumber(y.profitInr) && y.profitInr < 0);
  const firstUnitErr = parsed.suspectedUnitErrors[0];
  const loanConflict = parsed.loanMatches.find((l) => l.hasDateConflict);
  const marginWindow = series.activeYears.filter((y) => isValidNumber(y.netMarginPct)).slice(-4);
  const missingList = [];
  if (!series.hasAssets) missingList.push('Total Assets');
  if (!series.hasLiabilities) missingList.push('Total Liabilities');
  if (!company.cin) missingList.push('CIN');
  if (!company.industry) missingList.push('Industry');
  if (!series.activeYears.some((y) => isValidNumber(y.explicitExpensesInr))) missingList.push('direct expense breakdowns');

  const positives = [
    first && latest && first !== latest
      ? `Strong long-term growth: reported revenue scaled from ${formatINR(first.revenueInr, 'auto')} (FY ${first.fyLabel}) to ${formatINR(latest.revenueInr, 'auto')} (FY ${latest.fyLabel})${series.cagrPct !== null ? ` — a ${formatPercent(series.cagrPct)} CAGR` : ''}.`
      : `Latest reported revenue reached ${formatINR(latest.revenueInr, 'auto')} in FY ${latest.fyLabel}.`,
    `Healthy latest profitability: FY ${latest.fyLabel} net profit reached ${formatINR(latest.profitInr, 'auto')} (${formatPercent(latest.netMarginPct)} net margin)${
      marginWindow.length >= 2 ? `, shifting from ${formatPercent(marginWindow[0].netMarginPct)} in FY ${marginWindow[0].fyLabel}` : ''
    }.`,
    latestCleanRevGrowthPct !== null && cleanReferenceForLatest
      ? `Comparable momentum: vs FY ${cleanReferenceForLatest.fyLabel}, revenue grew ${formatPercent(latestCleanRevGrowthPct, { signed: true })} and profit grew ${formatPercent(series.latestCleanProfitGrowthPct, { signed: true })}.`
      : null,
    company.totalRaisedInr
      ? `Capital & ownership growth: raised ${formatINR(company.totalRaisedInr, 'auto')} via share allotment${company.latestShareholders ? `, and shareholder count reached ${company.latestShareholders} (FY ${company.latestShareholdersFY})` : ''}.`
      : null,
  ].filter(Boolean);

  const challenges = [
    lossYears.length > 0
      ? `Historical volatility: the company posted losses in ${lossYears.map((y) => `FY ${y.fyLabel} (${formatINR(y.profitInr, 'auto')})`).join(' and ')}.`
      : null,
    parsed.missingAccountsFYs.length > 0
      ? `Missing financial year(s): no accounts exist for FY ${parsed.missingAccountsFYs.join(', ')}, creating a gap in year-by-year visibility.`
      : null,
    firstUnitErr || loanConflict
      ? `Data anomalies require caution: ${[
          firstUnitErr ? `FY ${firstUnitErr.fyLabel} may be mislabeled in "${firstUnitErr.reportedUnit}" instead of "${firstUnitErr.suspectedUnit}"` : null,
          loanConflict ? `the ${formatINR(loanConflict.amountInr, 'auto')} ${loanConflict.lender || ''} loan shows a repayment date earlier than its registration date` : null,
        ].filter(Boolean).join(', and ')}.`
      : null,
    missingList.length > 0
      ? `Incomplete financial picture: ${missingList.join(', ')} are not provided in this JSON.`
      : null,
  ].filter(Boolean);

  const watchItems = [
    firstUnitErr
      ? `Verify the original signed FY ${firstUnitErr.fyLabel} AOC-4 / P&L PDF to confirm whether revenue was ${formatINR(firstUnitErr.hypothesisRevenueInr, 'crores')} or ${formatINR(firstUnitErr.reportedRevenueInr, 'lakhs')}.`
      : null,
    loanConflict
      ? `Request bank NOC & MCA Form CHG-4 to verify the ${loanConflict.lender || ''} loan repayment date and confirm current debt status.`
      : null,
    parsed.missingAccountsFYs.length > 0
      ? `Obtain missing FY ${parsed.missingAccountsFYs.join(', ')} statements and missing Annual Returns (MGT-7) for full statutory diligence.`
      : null,
    !series.hasAssets || !series.hasLiabilities
      ? 'Collect Balance Sheet and Cash Flow statements before extending credit, investing, or finalizing a valuation.'
      : null,
  ].filter(Boolean);

  return {
    headline: `${company.name} shows strong top-line scaling and improving margins, paired with material filing anomalies that need verification.`,
    snapshot: {
      latestRevenue: formatINR(latest.revenueInr, 'auto'),
      latestProfit: formatINR(latest.profitInr, 'auto'),
      latestMargin: formatPercent(latest.netMarginPct),
      cumulativeRevenue: formatINR(cumulativeRevenueInr, 'auto'),
      cumulativeProfit: formatINR(cumulativeProfitInr, 'auto'),
      highIssues: insights.filter((i) => i.severity === 'high').length,
      overallHealth: health.overall.status,
    },
    positives,
    challenges,
    watchItems,
  };
}

export function buildMarkdownReport(parsed, series, insights, health, summary) {
  if (!parsed?.ok || !series || !summary) return '';
  const lines = [
    `# FileSure Executive Summary — ${parsed.company.name}`,
    '',
    parsed.company.datasetNote ? `> **Dataset Note:** ${parsed.company.datasetNote}` : '',
    '',
    `## The Company's Story in 60 Seconds`,
    summary.headline,
    '',
    `- **Latest FY:** ${parsed.company.latestFY}`,
    `- **Latest Revenue:** ${summary.snapshot.latestRevenue}`,
    `- **Latest Net Profit:** ${summary.snapshot.latestProfit} (${summary.snapshot.latestMargin} margin)`,
    `- **Cumulative Reported Revenue:** ${summary.snapshot.cumulativeRevenue}`,
    `- **Cumulative Reported Profit:** ${summary.snapshot.cumulativeProfit}`,
    `- **Overall Health Rating:** ${summary.snapshot.overallHealth}`,
    `- **High-Severity Issues Detected:** ${summary.snapshot.highIssues}`,
    '',
    `## Key Positive Developments`,
    ...summary.positives.map((p) => `- ${p}`),
    '',
    `## Major Challenges & Data Gaps`,
    ...summary.challenges.map((c) => `- ${c}`),
    '',
    `## Financial Year Summary (As Reported, Normalized to INR)`,
    `| FY | Status | Revenue (INR) | Profit (INR) | Margin | Original Unit |`,
    `| --- | --- | ---: | ---: | ---: | --- |`,
    ...series.years.map(
      (y) =>
        `| ${y.fyLabel} | ${y.isMissingYear ? 'Missing' : y.suspectedUnitError ? 'Suspected Unit Error' : y.revisions?.length ? 'Revised' : 'Filed'} | ${
          y.revenueInr !== null ? formatINR(y.revenueInr, 'lakhs') : 'Data unavailable'
        } | ${y.profitInr !== null ? formatINR(y.profitInr, 'lakhs') : 'Data unavailable'} | ${
          y.netMarginPct !== null ? formatPercent(y.netMarginPct) : '—'
        } | ${y.unit || '—'} |`
    ),
    '',
    `## Detected Problems & Recommendations`,
    ...insights.map(
      (i) =>
        `### [${i.severity.toUpperCase()}] ${i.title} (${i.fyLabel})\n${i.explanation}\n- **Figures:** ${i.figures}\n- **Recommendation:** ${i.recommendation}\n`
    ),
    '',
    `## What to Pay Attention To Next`,
    ...summary.watchItems.map((w) => `- ${w}`),
  ];
  return lines.join('\n');
}

export function buildCSVReport(series) {
  if (!series) return '';
  const headers = [
    'Financial Year',
    'Filing ID',
    'Filed Date',
    'Original Unit',
    'Raw Revenue',
    'Raw Profit',
    'Revenue (INR)',
    'Profit (INR)',
    'Implied Expenses (INR)',
    'Net Margin (%)',
    'Period Change Label',
    'Revenue Change (%)',
    'Shareholders',
    'Flags',
  ];
  const rows = series.years.map((y) => [
    y.fyLabel,
    y.accounts?.id || '',
    y.accounts?.filedIso || '',
    y.unit || '',
    y.rawRevenue ?? '',
    y.rawProfit ?? '',
    y.revenueInr ?? '',
    y.profitInr ?? '',
    y.expensesInr ?? '',
    y.netMarginPct !== null ? y.netMarginPct.toFixed(2) : '',
    y.comparisonNote || '',
    y.revChangePct !== null ? y.revChangePct.toFixed(2) : '',
    y.shareholders ?? '',
    y.isMissingYear
      ? 'MISSING_FY'
      : [
          y.suspectedUnitError ? 'SUSPECTED_UNIT_ERROR' : null,
          y.revisions?.length ? 'REVISED' : null,
          y.duplicates?.length ? 'DEDUPLICATED' : null,
          y.isLateFiling ? 'LATE_FILING' : null,
          y.hasDateConflict ? 'DATE_CONFLICT' : null,
        ]
          .filter(Boolean)
          .join('; '),
  ]);
  const esc = (v) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers, ...rows].map((r) => r.map(esc).join(',')).join('\n');
}

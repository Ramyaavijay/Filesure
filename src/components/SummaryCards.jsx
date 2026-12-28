import React from 'react';
import {
  TrendingUp,
  TrendingDown,
  IndianRupee,
  Percent,
  Landmark,
  Scale,
  AlertTriangle,
  Minus,
} from 'lucide-react';
import { formatINR, formatPercent, isValidNumber } from '../utils/formatCurrency';

function TrendPill({ value, suffix = '', warning = false, label }) {
  if (value === null || value === undefined || !isValidNumber(value)) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400">
        <Minus className="w-3 h-3" />
        {label || 'No prior year data'}
      </span>
    );
  }
  const isPos = value > 0;
  const isNeg = value < 0;
  const colorClass = warning
    ? 'bg-amber-50 text-amber-800 border-amber-200/80'
    : isPos
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
    : isNeg
    ? 'bg-red-50 text-red-700 border-red-200/70'
    : 'bg-slate-100 text-slate-600 border-slate-200';

  const Icon = warning ? AlertTriangle : isPos ? TrendingUp : isNeg ? TrendingDown : Minus;

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums ${colorClass}`}>
      <Icon className="w-3 h-3 shrink-0" />
      {formatPercent(value, { signed: true })}
      {suffix}
    </span>
  );
}

function KPICard({
  title,
  value,
  subValue,
  badge,
  icon: Icon,
  iconTone = 'brand',
  unavailable = false,
  footnote,
}) {
  const toneClasses = {
    brand: 'bg-brand-50 text-brand-700 border-brand-100',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    red: 'bg-red-50 text-red-700 border-red-100',
    slate: 'bg-slate-100 text-slate-600 border-slate-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
  };

  return (
    <div className="card-surface card-surface-hover p-5 flex flex-col justify-between min-w-0">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide leading-snug">
          {title}
        </span>
        <div
          className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
            unavailable ? toneClasses.slate : toneClasses[iconTone]
          }`}
        >
          <Icon className="w-4 h-4" />
        </div>
      </div>

      <div className="mt-3">
        <div
          className={`text-2xl font-bold tracking-tight tabular-nums ${
            unavailable ? 'text-slate-400 text-lg italic font-semibold' : 'text-navy-900'
          }`}
        >
          {value}
        </div>
        {subValue && <div className="mt-1 text-xs text-slate-500 tabular-nums">{subValue}</div>}
      </div>

      <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-col gap-1">
        {badge}
        {footnote && <span className="text-[11px] text-slate-500 leading-snug">{footnote}</span>}
      </div>
    </div>
  );
}

export default function SummaryCards({
  series,
  selectedFY,
  displayUnit,
  hypothesisMode,
  loanMatches,
}) {
  const targetYear =
    (selectedFY !== 'all'
      ? series.years.find((y) => y.fyLabel === selectedFY)
      : null) || series.latest;

  const isMissing = !targetYear || targetYear.isMissingYear || !targetYear.hasAccounts;
  const fyLabel = targetYear?.fyLabel || '—';

  const mode = displayUnit === 'auto' ? 'auto' : displayUnit;
  const revDisplay = isMissing ? 'Data unavailable' : formatINR(targetYear.revenueInr, mode);
  const profDisplay = isMissing ? 'Data unavailable' : formatINR(targetYear.profitInr, mode);
  const marginDisplay = isMissing ? 'Data unavailable' : formatPercent(targetYear.netMarginPct);
  const assetsDisplay =
    !isMissing && isValidNumber(targetYear.assetsInr)
      ? formatINR(targetYear.assetsInr, mode)
      : 'Data unavailable';
  const liabilitiesDisplay =
    !isMissing && isValidNumber(targetYear.liabilitiesInr)
      ? formatINR(targetYear.liabilitiesInr, mode)
      : 'Data unavailable';

  const hasUnitDistortion = Boolean(
    !isMissing && targetYear.isUnitDistortedComparison && !hypothesisMode
  );
  const cleanRef =
    selectedFY === 'all' && hasUnitDistortion ? series.cleanReferenceForLatest : null;
  const cleanGrowthPct =
    cleanRef && targetYear ? series.latestCleanRevGrowthPct : null;

  const conflictLoan = loanMatches?.find((l) => l.hasDateConflict);
  const activeLoanConflict = Boolean(conflictLoan);

  return (
    <section aria-label="Financial summary indicators" className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-navy-900">
            Key Financial Summary{' '}
            <span className="text-sm font-medium text-slate-500">
              — FY {fyLabel}
              {selectedFY === 'all' ? ' (Latest Reported)' : ' (Filtered)'}
            </span>
          </h2>
        </div>
        {hypothesisMode && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            <AlertTriangle className="w-3.5 h-3.5" />
            Unit hypothesis preview active (source JSON unchanged)
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <KPICard
          title="Total Revenue"
          value={revDisplay}
          subValue={
            isMissing
              ? `No accounts filed for FY ${fyLabel}`
              : `Original filing: ${targetYear.rawRevenue?.toLocaleString('en-IN') ?? '—'} ${targetYear.unit || ''}`
          }
          icon={IndianRupee}
          iconTone={targetYear?.suspectedUnitError && !hypothesisMode ? 'amber' : 'brand'}
          unavailable={isMissing}
          badge={
            <TrendPill
              value={isMissing ? null : targetYear.revChangePct}
              warning={hasUnitDistortion}
              label={isMissing ? 'FY missing' : 'Baseline year'}
            />
          }
          footnote={
            !isMissing && targetYear.comparisonFY
              ? hasUnitDistortion
                ? `⚠ Distorted by suspected unit error in FY ${targetYear.comparisonFY}`
                : targetYear.comparisonNote
              : !isMissing
              ? 'First reported financial year'
              : 'Request Form AOC-4 to complete record'
          }
        />

        <KPICard
          title="Total Profit / Loss"
          value={profDisplay}
          subValue={
            isMissing
              ? `No accounts filed for FY ${fyLabel}`
              : targetYear.profitInr < 0
              ? 'Net loss reported'
              : `Implied expenses: ${formatINR(targetYear.expensesInr, mode)}`
          }
          icon={targetYear?.profitInr < 0 ? TrendingDown : TrendingUp}
          iconTone={targetYear?.profitInr < 0 ? 'red' : 'green'}
          unavailable={isMissing}
          badge={
            <TrendPill
              value={isMissing ? null : targetYear.profitChangePct}
              warning={hasUnitDistortion}
              label={isMissing ? 'FY missing' : 'Baseline year'}
            />
          }
          footnote={
            !isMissing && targetYear.profitSwingLabel
              ? `${targetYear.profitSwingLabel} (${targetYear.comparisonNote})`
              : !isMissing
              ? 'First reported profit/loss figure'
              : undefined
          }
        />

        <KPICard
          title="Net Profit Margin"
          value={marginDisplay}
          subValue={
            isMissing
              ? 'Cannot calculate without P&L'
              : 'Profit ÷ Revenue × 100'
          }
          icon={Percent}
          iconTone={targetYear?.netMarginPct < 0 ? 'red' : 'brand'}
          unavailable={isMissing}
          badge={
            !isMissing && isValidNumber(targetYear.marginChangePts) ? (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border tabular-nums ${
                  targetYear.marginChangePts >= 0
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                    : 'bg-red-50 text-red-700 border-red-200/70'
                }`}
              >
                {targetYear.marginChangePts >= 0 ? '▲' : '▼'}{' '}
                {Math.abs(targetYear.marginChangePts).toFixed(2)} pts vs FY {targetYear.comparisonFY}
              </span>
            ) : (
              <span className="text-[11px] font-medium text-slate-400">
                {isMissing ? 'FY missing' : 'Baseline year'}
              </span>
            )
          }
          footnote={
            !isMissing && targetYear.suspectedUnitError && !hypothesisMode
              ? 'Consistent margin hints at unit mislabeling'
              : !isMissing
              ? targetYear.netMarginPct >= 8
                ? 'Strong operating profitability'
                : targetYear.netMarginPct >= 0
                ? 'Positive but modest margin'
                : 'Expenses exceeded revenue'
              : undefined
          }
        />

        <KPICard
          title="Total Assets"
          value={assetsDisplay}
          icon={Landmark}
          unavailable={assetsDisplay === 'Data unavailable'}
          badge={
            <span className="text-[11px] font-medium text-slate-400">
              Balance sheet not in JSON
            </span>
          }
          footnote="Not silently converted to ₹0. Upload Balance Sheet data to calculate ROA & Current Ratio."
        />

        <KPICard
          title="Total Liabilities"
          value={liabilitiesDisplay}
          icon={Scale}
          iconTone={activeLoanConflict ? 'amber' : 'slate'}
          unavailable={liabilitiesDisplay === 'Data unavailable'}
          badge={
            activeLoanConflict ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80">
                <AlertTriangle className="w-3 h-3" />
                Loan date conflict flagged
              </span>
            ) : (
              <span className="text-[11px] font-medium text-slate-400">
                Balance sheet not in JSON
              </span>
            )
          }
          footnote={
            activeLoanConflict
              ? `A ${formatINR(conflictLoan.amountInr, 'auto')} ${conflictLoan.lender ? conflictLoan.lender + ' ' : ''}loan shows a repayment date earlier than registration; current balance unverified.`
              : 'Total debt and payables cannot be confirmed from current filings.'
          }
        />

        <KPICard
          title={
            hasUnitDistortion && cleanRef
              ? `2-Yr Revenue Growth (Clean)`
              : targetYear?.isGapComparison
              ? `${targetYear.comparisonGapYears}-Yr Revenue Growth`
              : 'YoY Revenue Growth'
          }
          value={
            isMissing
              ? 'Data unavailable'
              : hasUnitDistortion && cleanRef
              ? formatPercent(cleanGrowthPct, { signed: true })
              : targetYear.revChangePct !== null
              ? formatPercent(targetYear.revChangePct, { signed: true })
              : 'Data unavailable'
          }
          subValue={
            isMissing
              ? 'Missing FY'
              : hasUnitDistortion && cleanRef
              ? `vs FY ${cleanRef.fyLabel} (headline YoY: ${formatPercent(targetYear.revChangePct, { signed: true })})`
              : targetYear.comparisonFY
              ? `Compared to FY ${targetYear.comparisonFY}`
              : 'No prior year to compare'
          }
          icon={TrendingUp}
          iconTone={
            hasUnitDistortion
              ? 'amber'
              : (cleanGrowthPct ?? targetYear?.revChangePct) >= 0
              ? 'green'
              : 'red'
          }
          unavailable={isMissing || targetYear.revChangePct === null}
          badge={
            hasUnitDistortion ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80">
                <AlertTriangle className="w-3 h-3" />
                FY {targetYear.comparisonFY} unit anomaly bypassed
              </span>
            ) : (
              <TrendPill
                value={isMissing ? null : targetYear.revChangePct}
                label={isMissing ? 'FY missing' : 'Baseline year'}
              />
            )
          }
          footnote={
            series.cagrPct !== null
              ? `Full-period CAGR (${series.first?.fyLabel}–${series.latest?.fyLabel}): ${formatPercent(series.cagrPct)}`
              : undefined
          }
        />
      </div>
    </section>
  );
}

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Building2,
  UserMinus,
  UserPlus,
  Coins,
  Landmark,
  FileEdit,
  Copy,
  Clock,
  FileWarning,
  TrendingUp,
  TrendingDown,
  Users,
} from 'lucide-react';
import { formatINR, formatPercent, formatDate } from '../utils/formatCurrency';
import { generateYearStory } from '../utils/storyGenerator';

function getEventIcon(formKey) {
  switch (formKey) {
    case 'incorporation':
      return Building2;
    case 'share allotment':
      return Coins;
    case 'loan registered':
    case 'loan repaid':
      return Landmark;
    case 'director left':
      return UserMinus;
    case 'director joined':
      return UserPlus;
    default:
      return FileWarning;
  }
}

function formatEventDetails(ev) {
  if (ev.formKey === 'incorporation') {
    return `Initial capital ${formatINR(ev.capitalInr, 'auto')}${
      ev.directors?.length ? ` · Founding directors: ${ev.directors.join(', ')}` : ''
    }`;
  }
  if (ev.formKey === 'share allotment') {
    const price = ev.shares && ev.raisedInr ? ev.raisedInr / ev.shares : null;
    return `${ev.shares?.toLocaleString('en-IN') ?? '—'} shares allotted · Raised ${formatINR(ev.raisedInr, 'auto')}${
      price ? ` (₹${price.toLocaleString('en-IN')}/share)` : ''
    }`;
  }
  if (ev.formKey === 'loan registered') {
    return `${ev.lender || 'Lender'} · ${formatINR(ev.amountInr, 'auto')} charge registered`;
  }
  if (ev.formKey === 'loan repaid') {
    return `${ev.lender || 'Lender'} · ${formatINR(ev.amountInr, 'auto')} marked repaid${
      ev.tags.includes('Date Conflict') ? ' (⚠ date precedes registration!)' : ''
    }`;
  }
  if (ev.formKey === 'director left') return `${ev.personName || 'Director'} resigned / stepped down`;
  if (ev.formKey === 'director joined') return `${ev.personName || 'Director'} appointed`;
  return ev.note || '';
}

export default function CompanyTimeline({
  series,
  parsed,
  displayUnit,
  selectedFY,
  onSelectFY,
}) {
  const [expandedYears, setExpandedYears] = useState(() => {
    // Expand notable years by default (missing, unit error, revised, latest)
    const initial = new Set();
    for (const y of series.years) {
      if (y.isMissingYear || y.suspectedUnitError || y.revisions?.length || y.hasDateConflict) {
        initial.add(y.fyLabel);
      }
    }
    if (series.latest) initial.add(series.latest.fyLabel);
    return initial;
  });

  const toggleYear = (fy) => {
    setExpandedYears((prev) => {
      const next = new Set(prev);
      if (next.has(fy)) next.delete(fy);
      else next.add(fy);
      return next;
    });
  };

  const expandAll = () => setExpandedYears(new Set(series.years.map((y) => y.fyLabel)));
  const collapseAll = () => setExpandedYears(new Set());

  const mode = displayUnit === 'auto' ? 'auto' : displayUnit;
  const yearsToShow =
    selectedFY === 'all'
      ? series.years
      : series.years.filter((y) => y.fyLabel === selectedFY);

  return (
    <section id="timeline" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Year-by-Year Company Story</h2>
          <p className="text-sm text-slate-500">
            Interactive timeline translating every annual filing, corporate event, and anomaly into plain English
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={expandAll}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-navy-900"
          >
            Expand all
          </button>
          <button
            type="button"
            onClick={collapseAll}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-navy-900"
          >
            Collapse all
          </button>
        </div>
      </div>

      <div className="relative pl-5 sm:pl-7 space-y-4">
        {/* Vertical timeline rail */}
        <div
          className="absolute left-[9px] sm:left-[13px] top-3 bottom-3 w-0.5 bg-slate-200"
          aria-hidden="true"
        />

        {yearsToShow.map((yr) => {
          const isExpanded = expandedYears.has(yr.fyLabel);
          const story = generateYearStory(yr, parsed);

          const nodeColor = yr.isMissingYear
            ? 'bg-slate-300 border-white ring-amber-200'
            : yr.suspectedUnitError && !yr.applyingHypothesis
            ? 'bg-amber-500 border-white ring-amber-200'
            : yr.hasDateConflict
            ? 'bg-red-500 border-white ring-red-200'
            : yr.profitInr < 0
            ? 'bg-red-500 border-white ring-red-100'
            : 'bg-brand-600 border-white ring-brand-100';

          return (
            <div key={yr.fyLabel} className="relative">
              {/* Node dot */}
              <div
                className={`absolute -left-5 sm:-left-7 top-5 w-5 h-5 sm:w-[22px] sm:h-[22px] rounded-full border-2 ring-4 flex items-center justify-center ${nodeColor}`}
                aria-hidden="true"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-white" />
              </div>

              <div
                className={`card-surface overflow-hidden transition-all ${
                  yr.isMissingYear
                    ? 'border-dashed border-amber-300 bg-amber-50/25'
                    : yr.suspectedUnitError && !yr.applyingHypothesis
                    ? 'border-amber-300'
                    : yr.hasDateConflict
                    ? 'border-red-200'
                    : ''
                }`}
              >
                {/* Header Button */}
                <button
                  type="button"
                  onClick={() => toggleYear(yr.fyLabel)}
                  className="w-full text-left p-4 sm:p-5 flex flex-col md:flex-row md:items-center gap-3 hover:bg-slate-50/60 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-navy-900">
                        FY {yr.fyLabel}
                      </span>

                      {yr.isMissingYear && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 border border-amber-200">
                          <FileWarning className="w-3 h-3" />
                          Accounts Missing
                        </span>
                      )}
                      {yr.suspectedUnitError && !yr.applyingHypothesis && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                          <AlertTriangle className="w-3 h-3" />
                          Suspected Unit Error
                        </span>
                      )}
                      {yr.applyingHypothesis && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                          Hypothesis Preview (×100)
                        </span>
                      )}
                      {yr.revisions?.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-200">
                          <FileEdit className="w-3 h-3" />
                          Revised Filing
                        </span>
                      )}
                      {yr.duplicates?.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          <Copy className="w-3 h-3" />
                          Deduplicated
                        </span>
                      )}
                      {yr.isLateFiling && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                          <Clock className="w-3 h-3" />
                          Late Filing
                        </span>
                      )}
                      {yr.hasDateConflict && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                          <AlertTriangle className="w-3 h-3" />
                          Loan Date Conflict
                        </span>
                      )}
                      {yr.events?.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-100">
                          {yr.events.length} Corporate Event{yr.events.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>

                    {!isExpanded && (
                      <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 leading-relaxed">
                        {story}
                      </p>
                    )}
                  </div>

                  {/* Quick right-hand metrics */}
                  <div className="flex items-center gap-4 sm:gap-6 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                    {yr.isMissingYear ? (
                      <div className="text-right">
                        <div className="text-[11px] text-slate-400 uppercase font-medium">Revenue</div>
                        <div className="text-sm font-medium italic text-slate-400">Data unavailable</div>
                      </div>
                    ) : (
                      <>
                        <div className="text-left md:text-right">
                          <div className="text-[11px] text-slate-500 uppercase font-medium">Revenue</div>
                          <div className="text-sm font-bold text-navy-900 tabular-nums">
                            {formatINR(yr.revenueInr, mode)}
                          </div>
                        </div>
                        <div className="text-left md:text-right">
                          <div className="text-[11px] text-slate-500 uppercase font-medium">Profit / Loss</div>
                          <div
                            className={`text-sm font-bold tabular-nums inline-flex items-center gap-1 ${
                              yr.profitInr < 0 ? 'text-red-600' : 'text-emerald-600'
                            }`}
                          >
                            {yr.profitInr < 0 ? (
                              <TrendingDown className="w-3.5 h-3.5" />
                            ) : (
                              <TrendingUp className="w-3.5 h-3.5" />
                            )}
                            {formatINR(yr.profitInr, mode)}
                          </div>
                        </div>
                      </>
                    )}
                    <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 ml-auto md:ml-0">
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </div>
                </button>

                {/* Expanded Content */}
                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-1 border-t border-slate-100 space-y-4 bg-slate-50/40">
                    {/* Full plain-English narrative */}
                    <div className="pt-3 text-sm text-navy-800 leading-relaxed">
                      {story}
                    </div>

                    {/* Numeric snapshot grid */}
                    {!yr.isMissingYear && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                          <div className="text-[11px] text-slate-500 font-medium">Implied Expenses</div>
                          <div className="mt-0.5 text-sm font-bold text-navy-900 tabular-nums">
                            {formatINR(yr.expensesInr, mode)}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                          <div className="text-[11px] text-slate-500 font-medium">Net Margin</div>
                          <div
                            className={`mt-0.5 text-sm font-bold tabular-nums ${
                              yr.netMarginPct < 0 ? 'text-red-600' : 'text-emerald-600'
                            }`}
                          >
                            {formatPercent(yr.netMarginPct)}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                          <div className="text-[11px] text-slate-500 font-medium">
                            {yr.isGapComparison ? `${yr.comparisonGapYears}-Yr Rev Δ` : 'Rev Change'}
                          </div>
                          <div className="mt-0.5 text-sm font-bold text-navy-900 tabular-nums">
                            {yr.revChangePct !== null
                              ? formatPercent(yr.revChangePct, { signed: true })
                              : 'Baseline'}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-white border border-slate-200/80">
                          <div className="text-[11px] text-slate-500 font-medium">Filed On & Unit</div>
                          <div className="mt-0.5 text-xs font-semibold text-navy-800">
                            {yr.accounts?.filedIso ? formatDate(yr.accounts.filedIso) : '—'}
                            <span className="block text-[11px] text-slate-500 font-normal">
                              {yr.accounts?.id} · raw unit: {yr.unit || '—'}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Revision comparison callout */}
                    {yr.revisions?.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-brand-50/70 border border-brand-200/70 text-xs space-y-1.5">
                        <div className="font-semibold text-brand-800 flex items-center gap-1.5">
                          <FileEdit className="w-3.5 h-3.5" />
                          Filing Revision Comparison (Using Revised as Authoritative)
                        </div>
                        {yr.revisions.map((rev, idx) => (
                          <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-navy-800">
                            <div>
                              <span className="text-slate-500">Original ({rev.original.id}, {formatDate(rev.original.filedIso)}):</span>{' '}
                              Rev {formatINR(rev.original.revenueInr, mode)}, Profit {formatINR(rev.original.profitInr, mode)}
                            </div>
                            <div>
                              <span className="text-brand-700 font-semibold">Revised ({rev.revised.id}, {formatDate(rev.revised.filedIso)}):</span>{' '}
                              Rev {formatINR(rev.revised.revenueInr, mode)}, Profit {formatINR(rev.revised.profitInr, mode)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Corporate events in this FY */}
                    {yr.events?.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Corporate Events in FY {yr.fyLabel}
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {yr.events.map((ev) => {
                            const Icon = getEventIcon(ev.formKey);
                            const isConflict = ev.tags.includes('Date Conflict');
                            return (
                              <div
                                key={`${ev.id}-${ev.rawIndex}`}
                                className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs ${
                                  isConflict
                                    ? 'bg-red-50 border-red-200 text-red-900'
                                    : 'bg-white border-slate-200 text-navy-800'
                                }`}
                              >
                                <div
                                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                    isConflict
                                      ? 'bg-red-100 text-red-700'
                                      : 'bg-indigo-50 text-indigo-700'
                                  }`}
                                >
                                  <Icon className="w-3.5 h-3.5" />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold flex flex-wrap items-center gap-1.5">
                                    <span>{ev.form}</span>
                                    <span className="text-[10px] font-normal text-slate-500">
                                      ({ev.id} · {formatDate(ev.filedIso)})
                                    </span>
                                  </div>
                                  <div className={`mt-0.5 leading-snug ${isConflict ? 'text-red-800' : 'text-slate-600'}`}>
                                    {formatEventDetails(ev)}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Annual Return / Shareholders footer */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        Annual Return:{' '}
                        {yr.hasAnnualReturn ? (
                          <strong className="text-navy-800">
                            Filed ({yr.annualReturn.id}, {yr.shareholders} shareholders)
                          </strong>
                        ) : (
                          <span className="italic text-slate-400">Not available for this FY</span>
                        )}
                      </span>
                      {selectedFY !== yr.fyLabel && (
                        <button
                          type="button"
                          onClick={() => onSelectFY(yr.fyLabel)}
                          className="text-brand-700 hover:underline font-medium no-print"
                        >
                          Focus dashboard on FY {yr.fyLabel} →
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

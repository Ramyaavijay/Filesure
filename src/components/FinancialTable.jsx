import React, { useState } from 'react';
import {
  Table2,
  FileText,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  formatINR,
  formatOriginalUnitValue,
  formatPercent,
  formatDate,
} from '../utils/formatCurrency';

const TAG_STYLE = {
  Authoritative: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Revised: 'bg-brand-50 text-brand-700 border-brand-200',
  Superseded: 'bg-slate-100 text-slate-600 border-slate-200',
  Duplicate: 'bg-slate-100 text-slate-600 border-slate-300',
  'Non-ISO Date': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Late Filing': 'bg-amber-50 text-amber-800 border-amber-200',
  'Date Conflict': 'bg-red-50 text-red-700 border-red-200',
  'Suspected Unit Error': 'bg-red-50 text-red-700 border-red-200',
};

export default function FinancialTable({
  parsed,
  series,
  displayUnit,
  selectedFY,
  onSelectFY,
}) {
  const [activeTab, setActiveTab] = useState('annual'); // 'annual' | 'raw' | 'validation'
  const mode = displayUnit === 'auto' ? 'lakhs' : displayUnit;

  const filteredYears =
    selectedFY === 'all'
      ? series.years
      : series.years.filter((y) => y.fyLabel === selectedFY);

  const filteredRaw =
    selectedFY === 'all'
      ? parsed.rawFilings
      : parsed.rawFilings.filter((r) => r.effectiveFyLabel === selectedFY);

  return (
    <section id="transparency" className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Data Transparency & Filing Audit</h2>
          <p className="text-sm text-slate-500">
            Inspect the exact source filings, unit conversions, deduplication rules, and missing-data coverage
          </p>
        </div>

        {/* Tab Bar */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white border border-slate-200 text-xs font-semibold no-print">
          {[
            { id: 'annual', label: 'Financial Summary', icon: Table2 },
            { id: 'raw', label: `Raw Filings (${parsed.rawFilings.length})`, icon: FileText },
            {
              id: 'validation',
              label: `Validation & Schema`,
              icon: ShieldCheck,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
                  activeTab === tab.id
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* FY Selector bar */}
      <div className="flex flex-wrap items-center gap-1.5 no-print">
        <span className="text-xs font-semibold text-slate-500 mr-1">Filter FY:</span>
        <button
          type="button"
          onClick={() => onSelectFY('all')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
            selectedFY === 'all'
              ? 'bg-navy-900 text-white border-navy-900'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          All Years
        </button>
        {series.years.map((y) => (
          <button
            key={y.fyLabel}
            type="button"
            onClick={() => onSelectFY(y.fyLabel)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors ${
              selectedFY === y.fyLabel
                ? 'bg-brand-600 text-white border-brand-600'
                : y.isMissingYear
                ? 'bg-amber-50 text-amber-800 border-amber-200 border-dashed hover:bg-amber-100'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {y.fyLabel}
            {y.isMissingYear ? ' *' : ''}
          </button>
        ))}
      </div>

      <div className="card-surface overflow-hidden">
        {/* TAB 1: Annual Summary Table */}
        {activeTab === 'annual' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[760px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">FY</th>
                  <th className="py-3 px-4">Filing ID</th>
                  <th className="py-3 px-4">Raw Reported Unit</th>
                  <th className="py-3 px-4 text-right">Revenue ({mode === 'crores' ? 'Cr' : mode === 'rupees' ? '₹' : 'L'})</th>
                  <th className="py-3 px-4 text-right">Profit ({mode === 'crores' ? 'Cr' : mode === 'rupees' ? '₹' : 'L'})</th>
                  <th className="py-3 px-4 text-right">Implied Expenses</th>
                  <th className="py-3 px-4 text-right">Net Margin</th>
                  <th className="py-3 px-4 text-right">Rev Δ</th>
                  <th className="py-3 px-4">Status / Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredYears.map((y) => (
                  <tr
                    key={y.fyLabel}
                    className={`${
                      y.isMissingYear
                        ? 'bg-amber-50/40'
                        : y.suspectedUnitError && !y.applyingHypothesis
                        ? 'bg-red-50/30'
                        : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <td className="py-3 px-4 font-bold text-navy-900 whitespace-nowrap">
                      FY {y.fyLabel}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">
                      {y.accounts?.id || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                      {y.isMissingYear ? (
                        <span className="italic text-slate-400">Missing</span>
                      ) : (
                        <>
                          {formatOriginalUnitValue(y.rawRevenue, y.unit)}
                        </>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-navy-900 tabular-nums whitespace-nowrap">
                      {y.isMissingYear ? (
                        <span className="italic text-slate-400 font-normal">Data unavailable</span>
                      ) : (
                        formatINR(y.revenueInr, mode)
                      )}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-semibold tabular-nums whitespace-nowrap ${
                        y.isMissingYear
                          ? 'text-slate-400 italic font-normal'
                          : y.profitInr < 0
                          ? 'text-red-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {y.isMissingYear ? 'Data unavailable' : formatINR(y.profitInr, mode)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-700 tabular-nums whitespace-nowrap">
                      {y.isMissingYear ? '—' : formatINR(y.expensesInr, mode)}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-navy-800 tabular-nums whitespace-nowrap">
                      {y.isMissingYear ? '—' : formatPercent(y.netMarginPct)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-medium tabular-nums whitespace-nowrap ${
                        y.isUnitDistortedComparison
                          ? 'text-amber-700'
                          : y.revChangePct > 0
                          ? 'text-emerald-600'
                          : y.revChangePct < 0
                          ? 'text-red-600'
                          : 'text-slate-400'
                      }`}
                    >
                      {y.revChangePct !== null
                        ? `${formatPercent(y.revChangePct, { signed: true })}${y.isGapComparison ? ' (2y)' : ''}`
                        : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1">
                        {y.isMissingYear && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">
                            Missing Accounts
                          </span>
                        )}
                        {y.suspectedUnitError && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
                            {y.applyingHypothesis ? 'Hypothesis ×100' : 'Unit Anomaly'}
                          </span>
                        )}
                        {y.revisions?.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-50 text-brand-700 border border-brand-200">
                            Revised
                          </span>
                        )}
                        {y.duplicates?.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            Deduplicated
                          </span>
                        )}
                        {y.isLateFiling && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            Late
                          </span>
                        )}
                        {!y.isMissingYear &&
                          !y.suspectedUnitError &&
                          !y.revisions?.length &&
                          !y.duplicates?.length &&
                          !y.isLateFiling && (
                            <span className="text-slate-400">Clean</span>
                          )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-2.5 bg-slate-50/70 border-t border-slate-200/70 text-[11px] text-slate-500 flex flex-wrap justify-between gap-2">
              <span>* Asterisk indicates a financial year with missing Accounts filings.</span>
              <span>Implied Expenses = Revenue − Profit. Total Assets &amp; Liabilities unavailable in JSON.</span>
            </div>
          </div>
        )}

        {/* TAB 2: Raw Filings Audit Log */}
        {activeTab === 'raw' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[820px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Form</th>
                  <th className="py-3 px-4">Raw Date → Parsed</th>
                  <th className="py-3 px-4">FY (Explicit / Derived)</th>
                  <th className="py-3 px-4">Reported Values</th>
                  <th className="py-3 px-4">Audit Status & Tags</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRaw.map((rec) => {
                  const isExcluded = rec.status === 'duplicate' || rec.status === 'superseded';
                  return (
                    <tr
                      key={`${rec.id}-${rec.rawIndex}`}
                      className={isExcluded ? 'bg-slate-50/70 opacity-75' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-navy-900 whitespace-nowrap">
                        {rec.id}
                      </td>
                      <td className="py-3 px-4 font-medium text-navy-800 whitespace-nowrap">
                        {rec.form}
                        {rec.note && (
                          <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-brand-50 text-brand-700 font-semibold">
                            {rec.note}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600">
                        <span className={rec.dateFormat === 'DD/MM/YYYY' ? 'text-amber-700 font-semibold' : ''}>
                          {rec.rawFiled || '—'}
                        </span>
                        {rec.dateFormat !== 'ISO' && rec.filedIso && (
                          <span className="block text-[10px] text-slate-400">
                            Normalized: {formatDate(rec.filedIso)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {rec.fyLabel ? (
                          <span className="font-semibold text-navy-900">FY {rec.fyLabel}</span>
                        ) : rec.derivedFyLabel ? (
                          <span className="text-slate-500">
                            FY {rec.derivedFyLabel}{' '}
                            <span className="text-[10px] italic">(from date)</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 italic">null</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {rec.formKey === 'accounts' && (
                          <span className="tabular-nums">
                            Rev: <strong>{formatOriginalUnitValue(rec.rawRevenue, rec.unit)}</strong> · Profit:{' '}
                            <strong>{formatOriginalUnitValue(rec.rawProfit, rec.unit)}</strong>
                          </span>
                        )}
                        {rec.formKey === 'incorporation' && (
                          <span>Capital: {formatINR(rec.capitalInr, 'auto')} · Directors: {rec.directors?.join(', ')}</span>
                        )}
                        {rec.formKey === 'annual return' && (
                          <span>Shareholders: {rec.shareholders ?? '—'}</span>
                        )}
                        {rec.formKey === 'share allotment' && (
                          <span>{rec.shares?.toLocaleString('en-IN')} shares · {formatINR(rec.raisedInr, 'auto')}</span>
                        )}
                        {(rec.formKey === 'loan registered' || rec.formKey === 'loan repaid') && (
                          <span>{rec.lender} · {formatINR(rec.amountInr, 'auto')}</span>
                        )}
                        {(rec.formKey === 'director left' || rec.formKey === 'director joined') && (
                          <span>{rec.personName}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1">
                          {rec.tags.length > 0 ? (
                            rec.tags.map((tag) => (
                              <span
                                key={tag}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                                  TAG_STYLE[tag] || 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {tag}
                              </span>
                            ))
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Valid
                            </span>
                          )}
                        </div>
                        {rec.statusReason && (
                          <p className="mt-1 text-[10px] text-slate-500 max-w-xs leading-snug">
                            {rec.statusReason}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: Validation Warnings & Schema Coverage */}
        {activeTab === 'validation' && (
          <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-bold text-navy-900 mb-3">
                Dataset Field Coverage
              </h3>
              <div className="space-y-2">
                {parsed.schemaCoverage.map((row) => (
                  <div
                    key={row.field}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs"
                  >
                    <span className="flex items-center gap-2 font-medium text-navy-800">
                      {row.present ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      {row.field}
                    </span>
                    <span className={row.present ? 'text-slate-600 font-medium' : 'text-slate-400 italic'}>
                      {row.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-navy-900 mb-3">
                Parser & Format Warnings ({parsed.validationWarnings.length + parsed.parseErrors.length})
              </h3>
              <div className="space-y-2">
                {parsed.parseErrors.map((err, i) => (
                  <div
                    key={`pe-${i}`}
                    className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{err}</span>
                  </div>
                ))}
                {parsed.validationWarnings.map((w, i) => (
                  <div
                    key={`vw-${i}`}
                    className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-navy-800"
                  >
                    <div className="font-semibold text-amber-900">{w.title}</div>
                    <p className="mt-0.5 text-slate-600 leading-relaxed">{w.detail}</p>
                  </div>
                ))}
                {parsed.missingAccountsFYs.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-navy-800">
                    <div className="font-semibold text-amber-900">Missing Accounts Years</div>
                    <p className="mt-0.5 text-slate-600">
                      FY {parsed.missingAccountsFYs.join(', ')} has no Accounts filing and is shown as a gap rather than zero.
                    </p>
                  </div>
                )}
                {parsed.duplicateFilings.length > 0 && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-navy-800">
                    <div className="font-semibold text-navy-900">Automatic Deduplication</div>
                    <p className="mt-0.5 text-slate-600">
                      {parsed.duplicateFilings.length} exact duplicate filing(s) removed from financial calculations: {parsed.duplicateFilings.map((d) => d.id).join(', ')}.
                    </p>
                  </div>
                )}
                {parsed.validationWarnings.length === 0 &&
                  parsed.parseErrors.length === 0 &&
                  parsed.missingAccountsFYs.length === 0 &&
                  parsed.duplicateFilings.length === 0 && (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                      No structural or format warnings found.
                    </div>
                  )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

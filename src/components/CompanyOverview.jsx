import React from 'react';
import {
  Building2,
  Calendar,
  Hash,
  Factory,
  FileSpreadsheet,
  Sparkles,
  Users,
  Info,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import { formatDate, formatINR } from '../utils/formatCurrency';

function MetaItem({ icon: Icon, label, value, subtext, unavailable = false }) {
  return (
    <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/60">
      <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-slate-500 shrink-0">
        <Icon className="w-4 h-4" />
      </div>
      <div className="min-w-0">
        <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
          {label}
        </div>
        <div
          className={`mt-0.5 text-sm font-semibold leading-snug ${
            unavailable ? 'text-slate-400 italic font-medium' : 'text-navy-900'
          }`}
        >
          {value}
        </div>
        {subtext && <div className="text-[11px] text-slate-500 mt-0.5">{subtext}</div>}
      </div>
    </div>
  );
}

export default function CompanyOverview({
  company,
  narrative,
  highIssuesCount,
  displayUnit,
  onScrollToInsights,
  parsedStats,
}) {
  return (
    <section id="overview" className="animate-fade-up">
      <div className="card-surface p-6 sm:p-7">
        {/* Top Row */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-200/70">
                <FileSpreadsheet className="w-3 h-3" />
                {parsedStats.totalRawFilings} Filings Analyzed
              </span>
              {parsedStats.missingYearsCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80">
                  {parsedStats.missingYearsCount} Missing FY
                </span>
              )}
              {highIssuesCount > 0 && (
                <button
                  type="button"
                  onClick={onScrollToInsights}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200/80 hover:bg-red-100 transition-colors"
                >
                  <AlertTriangle className="w-3 h-3" />
                  {highIssuesCount} High-Severity Flag{highIssuesCount === 1 ? '' : 's'}
                </button>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-navy-900">
              {company.name}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Interactive annual filings report · Visual story covering FY {parsedStats.firstFY} to FY {company.latestFY}
            </p>
          </div>

          {company.datasetNote && (
            <div className="inline-flex items-start gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 lg:max-w-xs shrink-0">
              <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold text-navy-800">Source Note:</strong>{' '}
                {company.datasetNote}
              </span>
            </div>
          )}
        </div>

        {/* Metadata Grid */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <MetaItem
            icon={Hash}
            label="CIN / ID"
            value={company.cin || 'Data unavailable'}
            subtext={company.cin ? 'From master filing' : 'Not in filings JSON'}
            unavailable={!company.cin}
          />
          <MetaItem
            icon={Building2}
            label="Company Type"
            value={company.companyType?.value || 'Data unavailable'}
            subtext={company.companyType?.derived ? 'Derived from legal name' : undefined}
            unavailable={!company.companyType}
          />
          <MetaItem
            icon={Calendar}
            label="Registration Date"
            value={company.incorporationDate ? formatDate(company.incorporationDate) : 'Data unavailable'}
            subtext={company.incorporationFilingId ? `Filing ${company.incorporationFilingId}` : undefined}
            unavailable={!company.incorporationDate}
          />
          <MetaItem
            icon={Factory}
            label="Industry"
            value={company.industry || 'Data unavailable'}
            subtext={company.industry ? undefined : 'Not specified in JSON'}
            unavailable={!company.industry}
          />
          <MetaItem
            icon={FileSpreadsheet}
            label="Latest Financial Year"
            value={company.latestFY ? `FY ${company.latestFY}` : 'Data unavailable'}
            subtext={`${parsedStats.reportedYearsCount} of ${parsedStats.totalYearsCount} FYs filed`}
            unavailable={!company.latestFY}
          />
          <MetaItem
            icon={Wallet}
            label="Equity Capital Inflow"
            value={
              company.totalEquityInflowInr !== null
                ? formatINR(company.totalEquityInflowInr, displayUnit === 'rupees' ? 'lakhs' : displayUnit)
                : 'Data unavailable'
            }
            subtext={
              company.totalEquityInflowInr !== null
                ? 'Initial + share allotments'
                : 'No capital events'
            }
            unavailable={company.totalEquityInflowInr === null}
          />
        </div>

        {/* AI Overview Box */}
        <div className="mt-5 p-4 sm:p-5 rounded-xl bg-brand-50/60 border border-brand-200/60">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-brand-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                AI-Generated Business Journey Overview
              </div>
              <p className="mt-1.5 text-sm text-navy-800 leading-relaxed">{narrative}</p>
              {company.directors.length > 0 && (
                <div className="mt-3 pt-3 border-t border-brand-200/50 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                    <Users className="w-3.5 h-3.5" />
                    Directors:
                  </span>
                  {company.directors.map((d) => (
                    <span
                      key={d.name}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-medium ${
                        d.active
                          ? 'bg-white text-navy-800 border-slate-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200 line-through decoration-slate-400'
                      }`}
                    >
                      {d.name}
                      <span className={`text-[10px] no-underline ${d.active ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {d.active ? 'Active' : `Left ${d.left ? formatDate(d.left) : ''}`}
                      </span>
                    </span>
                  ))}
                  {company.latestShareholders !== null && (
                    <span className="ml-auto text-slate-500 font-medium">
                      Shareholders: <strong className="text-navy-800">{company.latestShareholders}</strong> (FY {company.latestShareholdersFY})
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

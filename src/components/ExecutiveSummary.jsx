import React from 'react';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Download,
  Printer,
  FileSpreadsheet,
} from 'lucide-react';

export default function ExecutiveSummary({
  summary,
  onDownloadMarkdown,
  onDownloadCSV,
  onPrint,
}) {
  if (!summary) return null;

  return (
    <section id="summary" className="space-y-4">
      <div className="card-surface p-6 sm:p-7 border-t-4 border-t-brand-600">
        {/* Header + Export Actions */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-200/70 mb-2">
              <Sparkles className="w-3 h-3" />
              AI-Generated Executive Brief
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-navy-900">
              The Company&apos;s Story in 60 Seconds
            </h2>
            <p className="mt-2 text-sm sm:text-base font-medium text-navy-800 leading-relaxed">
              {summary.headline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={onDownloadMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Summary (.md)
            </button>
            <button
              type="button"
              onClick={onDownloadCSV}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-navy-800 hover:bg-slate-50 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Data (.csv)
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-navy-800 hover:bg-slate-50 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* Key Snapshot Strip */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {[
            { label: 'Latest Revenue', value: summary.snapshot.latestRevenue },
            { label: 'Latest Profit', value: summary.snapshot.latestProfit },
            { label: 'Net Margin', value: summary.snapshot.latestMargin },
            { label: 'Cumulative Rev', value: summary.snapshot.cumulativeRevenue },
            { label: 'Cumulative Profit', value: summary.snapshot.cumulativeProfit },
            { label: 'High-Severity Flags', value: String(summary.snapshot.highIssues), warn: summary.snapshot.highIssues > 0 },
          ].map((item) => (
            <div
              key={item.label}
              className={`p-3 rounded-xl border ${
                item.warn
                  ? 'bg-red-50/70 border-red-200/80'
                  : 'bg-slate-50 border-slate-200/70'
              }`}
            >
              <div className="text-[11px] font-medium text-slate-500">{item.label}</div>
              <div
                className={`mt-0.5 text-sm font-bold tabular-nums ${
                  item.warn ? 'text-red-700' : 'text-navy-900'
                }`}
              >
                {item.value}
              </div>
            </div>
          ))}
        </div>

        {/* 3 Columns: Positives / Challenges / Watch Items */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200/60">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5 mb-3">
              <CheckCircle2 className="w-4 h-4" />
              Positive Developments
            </h3>
            <ul className="space-y-2 text-xs text-navy-800 leading-relaxed">
              {summary.positives.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-red-50/40 border border-red-200/60">
            <h3 className="text-xs font-bold uppercase tracking-wider text-red-800 flex items-center gap-1.5 mb-3">
              <AlertTriangle className="w-4 h-4" />
              Major Challenges & Gaps
            </h3>
            <ul className="space-y-2 text-xs text-navy-800 leading-relaxed">
              {summary.challenges.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-brand-50/50 border border-brand-200/60">
            <h3 className="text-xs font-bold uppercase tracking-wider text-brand-800 flex items-center gap-1.5 mb-3">
              <ArrowRight className="w-4 h-4" />
              What to Pay Attention To
            </h3>
            <ul className="space-y-2 text-xs text-navy-800 leading-relaxed">
              {summary.watchItems.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-brand-600 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

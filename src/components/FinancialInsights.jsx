import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Info,
  Lightbulb,
  ShieldAlert,
} from 'lucide-react';

const SEVERITY_META = {
  high: {
    label: 'High Severity',
    badge: 'bg-red-50 text-red-700 border-red-200',
    border: 'border-l-red-500',
    icon: AlertOctagon,
    iconBg: 'bg-red-50 text-red-600',
  },
  medium: {
    label: 'Medium Severity',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    border: 'border-l-amber-500',
    icon: AlertTriangle,
    iconBg: 'bg-amber-50 text-amber-600',
  },
  low: {
    label: 'Low Severity',
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    border: 'border-l-indigo-400',
    icon: Info,
    iconBg: 'bg-indigo-50 text-indigo-600',
  },
};

export default function FinancialInsights({ insights }) {
  const [filter, setFilter] = useState('all');

  const counts = {
    all: insights.length,
    high: insights.filter((i) => i.severity === 'high').length,
    medium: insights.filter((i) => i.severity === 'medium').length,
    low: insights.filter((i) => i.severity === 'low').length,
  };

  const filtered =
    filter === 'all' ? insights : insights.filter((i) => i.severity === filter);

  return (
    <section id="insights" className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-red-600 mb-1">
            <ShieldAlert className="w-3.5 h-3.5" />
            Automated Filing Diagnostics
          </div>
          <h2 className="text-xl font-bold text-navy-900">
            Hidden Problems & Financial Insights
          </h2>
          <p className="text-sm text-slate-500">
            Evidence-backed anomalies, missing data, date conflicts, and risks detected strictly from the uploaded JSON
          </p>
        </div>

        {/* Severity Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 no-print">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'high', label: `High (${counts.high})` },
            { id: 'medium', label: `Medium (${counts.medium})` },
            { id: 'low', label: `Low (${counts.low})` },
          ].map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => setFilter(btn.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                filter === btn.id
                  ? btn.id === 'high'
                    ? 'bg-red-600 text-white border-red-600'
                    : btn.id === 'medium'
                    ? 'bg-amber-500 text-white border-amber-500'
                    : 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card-surface p-6 text-center text-sm text-slate-500">
          No issues detected under the selected filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const meta = SEVERITY_META[item.severity] || SEVERITY_META.low;
            const Icon = meta.icon;
            return (
              <article
                key={item.id}
                className={`card-surface border-l-4 ${meta.border} p-5 flex flex-col justify-between gap-3`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${meta.iconBg}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-navy-900 leading-snug">
                          {item.title}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className={`px-2 py-0.5 rounded-full font-semibold border ${meta.badge}`}>
                            {meta.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                            {item.category}
                          </span>
                          <span className="text-slate-500 font-medium">
                            {item.fyLabel}
                            {item.filingId ? ` · ${item.filingId}` : ''}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Supporting figures bar */}
                  <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/70 text-[11px] font-medium text-navy-800 leading-relaxed tabular-nums">
                    {item.figures}
                  </div>

                  <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {item.explanation}
                  </p>
                </div>

                {/* Recommendation */}
                <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-navy-800">
                  <Lightbulb className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-brand-700">Suggested Action: </span>
                    <span className="text-slate-700">{item.recommendation}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

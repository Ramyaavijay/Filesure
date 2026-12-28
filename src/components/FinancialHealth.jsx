import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Activity,
} from 'lucide-react';

const STATUS_STYLE = {
  Healthy: {
    pill: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bar: 'bg-emerald-500',
    width: 'w-full',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  'Needs Attention': {
    pill: 'bg-amber-50 text-amber-800 border-amber-200',
    bar: 'bg-amber-500',
    width: 'w-2/3',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
  },
  Critical: {
    pill: 'bg-red-50 text-red-700 border-red-200',
    bar: 'bg-red-500',
    width: 'w-1/3',
    icon: XCircle,
    iconColor: 'text-red-600',
  },
  'Insufficient Data': {
    pill: 'bg-slate-100 text-slate-600 border-slate-200',
    bar: 'bg-slate-300',
    width: 'w-1/4',
    icon: HelpCircle,
    iconColor: 'text-slate-500',
  },
};

export default function FinancialHealth({ health }) {
  if (!health) return null;
  const overallMeta = STATUS_STYLE[health.overall.status] || STATUS_STYLE['Needs Attention'];
  const OverallIcon = overallMeta.icon;

  return (
    <section id="health" className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-navy-900">Financial Health Indicators</h2>
        <p className="text-sm text-slate-500">
          Transparent status ratings explaining what looks strong — and where data is insufficient to judge
        </p>
      </div>

      {/* Overall Health Banner */}
      <div className="card-surface p-5 sm:p-6 flex flex-col md:flex-row md:items-center gap-4 border-l-4 border-l-brand-600">
        <div className="w-12 h-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0">
          <Activity className="w-6 h-6" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Overall Financial Health
            </span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${overallMeta.pill}`}>
              <OverallIcon className="w-3.5 h-3.5" />
              {health.overall.status}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-navy-800 leading-relaxed">
            {health.overall.summary}
          </p>
        </div>
      </div>

      {/* Dimension Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {health.dimensions.map((dim) => {
          const meta = STATUS_STYLE[dim.status] || STATUS_STYLE['Insufficient Data'];
          const Icon = meta.icon;
          return (
            <div
              key={dim.key}
              className="card-surface p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 leading-snug">
                    {dim.label}
                  </h3>
                  <Icon className={`w-4 h-4 shrink-0 ${meta.iconColor}`} />
                </div>
                <div className="mt-2.5">
                  <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${meta.pill}`}>
                    {dim.status}
                  </span>
                </div>
                <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${meta.bar} ${meta.width}`} />
                </div>
                <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                  {dim.explanation}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

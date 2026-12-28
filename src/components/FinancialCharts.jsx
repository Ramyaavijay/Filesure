import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  Cell,
} from 'recharts';
import { AlertTriangle, Eye, EyeOff } from 'lucide-react';
import {
  formatINR,
  formatAxisINR,
  formatPercent,
  getUnitLabel,
  getScaleValue,
  isValidNumber,
} from '../utils/formatCurrency';

const COLORS = {
  revenue: '#6D28D9', // Violet
  revenueFill: '#8B5CF6',
  expenses: '#64748B', // Slate
  profitPos: '#059669', // Emerald
  profitNeg: '#DC2626', // Red
  margin: '#0F172A', // Navy
  missing: '#CBD5E1',
};

function CustomTooltip({ active, payload, label, displayUnit }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;

  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3.5 text-xs min-w-[210px]">
      <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-slate-100">
        <span className="font-bold text-navy-900">FY {label}</span>
        {row?.isMissingYear && (
          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
            Missing Filing
          </span>
        )}
        {row?.applyingHypothesis && (
          <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
            Hypothesis ×100
          </span>
        )}
        {row?.hasUnitWarning && !row?.applyingHypothesis && (
          <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[10px] font-semibold">
            Unit Anomaly
          </span>
        )}
      </div>

      {row?.isMissingYear ? (
        <p className="text-slate-500 leading-relaxed">
          No accounts filed for this financial year.
        </p>
      ) : (
        <div className="space-y-1.5">
          {payload.map((entry) => {
            const name = entry.name;
            let formatted = '—';
            if (name.includes('Growth') || name.includes('Margin')) {
              formatted = formatPercent(entry.value, { signed: name.includes('Growth') });
            } else {
              // Convert scaled value back to INR for consistent formatting
              const factor =
                displayUnit === 'crores' ? 10_000_000 : displayUnit === 'rupees' ? 1 : 100_000;
              formatted = isValidNumber(entry.value)
                ? formatINR(entry.value * factor, displayUnit === 'auto' ? 'lakhs' : displayUnit)
                : 'Data unavailable';
            }
            return (
              <div key={entry.dataKey} className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: entry.color || COLORS.revenue }}
                  />
                  {name}
                </span>
                <span className="font-semibold text-navy-900 tabular-nums">{formatted}</span>
              </div>
            );
          })}
          {row?.isImpliedExpenses && payload.some((p) => p.dataKey === 'expenses') && (
            <div className="pt-1.5 mt-1.5 border-t border-slate-100 text-[10px] text-slate-400">
              Implied expenses = Revenue − Profit
            </div>
          )}
          {row?.comparisonNote && payload.some((p) => p.dataKey === 'growthCapped' || p.dataKey === 'rawGrowth') && (
            <div className="pt-1.5 mt-1.5 border-t border-slate-100 text-[10px] text-slate-500">
              {row.comparisonNote}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function FinancialCharts({
  series,
  displayUnit,
  onDisplayUnitChange,
  hypothesisMode,
  onToggleHypothesis,
  suspectedUnitErrors = [],
  missingAccountsFYs = [],
  selectedFY,
}) {
  const hasSuspectedUnitErrors = suspectedUnitErrors.length > 0;
  const firstUnitErr = suspectedUnitErrors[0] || null;
  const effectiveUnit = displayUnit === 'auto' ? 'lakhs' : displayUnit;
  const unitFactor =
    effectiveUnit === 'crores' ? 10_000_000 : effectiveUnit === 'rupees' ? 1 : 100_000;

  // Build chart dataset preserving missing years as explicit nulls (never 0!)
  const chartData = series.years.map((y) => {
    const isHighlighted = selectedFY === 'all' || selectedFY === y.fyLabel;
    // Cap extreme distorted growth bar visually at 500% while displaying true value in tooltip
    const rawGrowth = isValidNumber(y.revChangePct) ? Number(y.revChangePct.toFixed(1)) : null;
    const growthPlot =
      rawGrowth === null ? null : Math.max(-150, Math.min(500, rawGrowth));

    return {
      fyLabel: y.fyLabel,
      revenue: getScaleValue(y.revenueInr, effectiveUnit),
      profit: getScaleValue(y.profitInr, effectiveUnit),
      expenses: getScaleValue(y.expensesInr, effectiveUnit),
      netMargin: isValidNumber(y.netMarginPct) ? Number(y.netMarginPct.toFixed(2)) : null,
      growthPlot,
      rawGrowth,
      isGrowthClipped: rawGrowth !== null && (rawGrowth > 500 || rawGrowth < -150),
      isMissingYear: y.isMissingYear,
      hasUnitWarning: Boolean(y.suspectedUnitError),
      applyingHypothesis: y.applyingHypothesis,
      isImpliedExpenses: y.isImpliedExpenses,
      comparisonNote: y.comparisonNote,
      isGapComparison: y.isGapComparison,
      isHighlighted,
    };
  });

  const hasGrowthOutlier = chartData.some((d) => d.isGrowthClipped);

  return (
    <section id="performance" className="space-y-4">
      {/* Header + Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Revenue & Profit Analysis</h2>
          <p className="text-sm text-slate-500">
            All filings normalized to {getUnitLabel(effectiveUnit)} · Gaps represent missing financial years (never plotted as zero)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {/* Unit Switcher */}
          <div className="inline-flex items-center p-1 rounded-xl bg-white border border-slate-200 text-xs font-semibold">
            {[
              { id: 'lakhs', label: 'Lakhs (L)' },
              { id: 'crores', label: 'Crores (Cr)' },
              { id: 'rupees', label: 'Rupees (₹)' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onDisplayUnitChange(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                  effectiveUnit === opt.id
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-navy-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Hypothesis Toggle (only when suspected unit error exists) */}
          {hasSuspectedUnitErrors && (
            <button
              type="button"
              onClick={onToggleHypothesis}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                hypothesisMode
                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-amber-50 hover:border-amber-200'
              }`}
              title="Compare reported FY 2023-24 values against unverified 'crores' hypothesis"
            >
              {hypothesisMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {hypothesisMode
                ? `Hypothesis: ${firstUnitErr?.fyLabel || 'FY'} as ${firstUnitErr?.suspectedUnit === 'crores' ? 'Cr' : firstUnitErr?.suspectedUnit}`
                : 'As Reported (Strict)'}
            </button>
          )}
        </div>
      </div>

      {/* Hypothesis disclaimer banner */}
      {hypothesisMode && firstUnitErr && (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p>
            <strong>Unverified Visual Hypothesis Active:</strong> FY {firstUnitErr.fyLabel} (filing {firstUnitErr.filingId}) is temporarily previewed as{' '}
            <strong>{firstUnitErr.suspectedUnit}</strong> ({formatINR(firstUnitErr.hypothesisRevenueInr, 'crores')} revenue / {formatINR(firstUnitErr.hypothesisProfitInr, 'crores')} profit) instead of the reported{' '}
            <strong>{firstUnitErr.reportedUnit}</strong> ({formatINR(firstUnitErr.reportedRevenueInr, 'lakhs')} / {formatINR(firstUnitErr.reportedProfitInr, 'lakhs')}).
            The underlying raw JSON and audit table remain strictly unchanged. Toggle back to <em>As Reported (Strict)</em> anytime.
          </p>
        </div>
      )}

      {/* 2x2 Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Revenue Trend */}
        <div className="card-surface p-5 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-navy-900">Revenue Trend Across Years</h3>
              <p className="text-xs text-slate-500">
                {missingAccountsFYs.length > 0
                  ? `Gap at FY ${missingAccountsFYs.join(', ')} reflects missing accounts filing`
                  : 'Normalized annual revenue trajectory'}
              </p>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-100">
              {getUnitLabel(effectiveUnit)}
            </span>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 26, left: 4, bottom: 4 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={COLORS.revenueFill} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={COLORS.revenueFill} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="fyLabel"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={18}
                  padding={{ right: 8 }}
                />
                <YAxis
                  tickFormatter={(v) => formatAxisINR(v * unitFactor, effectiveUnit)}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip content={<CustomTooltip displayUnit={effectiveUnit} />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke={COLORS.revenue}
                  strokeWidth={2.5}
                  fill="url(#revGrad)"
                  connectNulls={false}
                  dot={(props) => {
                    const { cx, cy, payload } = props;
                    if (!isValidNumber(cx) || !isValidNumber(cy)) return null;
                    const isWarn = payload.hasUnitWarning && !payload.applyingHypothesis;
                    return (
                      <circle
                        key={`rev-dot-${payload.fyLabel}`}
                        cx={cx}
                        cy={cy}
                        r={isWarn ? 6 : payload.isHighlighted ? 4.5 : 3}
                        fill={isWarn ? '#F59E0B' : COLORS.revenue}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                    );
                  }}
                  activeDot={{ r: 6, strokeWidth: 2, stroke: '#FFFFFF' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Profit / Loss Trend */}
        <div className="card-surface p-5 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-navy-900">Net Profit / Loss Trend</h3>
              <p className="text-xs text-slate-500">Green = profit · Red = loss · Dashed line = breakeven</p>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-100">
              Margin line overlay
            </span>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 14, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="fyLabel"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={18}
                  padding={{ right: 6 }}
                />
                <YAxis
                  yAxisId="left"
                  tickFormatter={(v) => formatAxisINR(v * unitFactor, effectiveUnit)}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={42}
                />
                <Tooltip content={<CustomTooltip displayUnit={effectiveUnit} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine yAxisId="left" y={0} stroke="#94A3B8" strokeDasharray="4 4" />
                <Bar yAxisId="left" dataKey="profit" name="Net Profit" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  {chartData.map((entry) => (
                    <Cell
                      key={`cell-profit-${entry.fyLabel}`}
                      fill={
                        entry.profit === null
                          ? COLORS.missing
                          : entry.profit < 0
                          ? COLORS.profitNeg
                          : entry.hasUnitWarning && !entry.applyingHypothesis
                          ? '#F59E0B'
                          : COLORS.profitPos
                      }
                      fillOpacity={entry.isHighlighted ? 0.92 : 0.35}
                    />
                  ))}
                </Bar>
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="netMargin"
                  name="Net Margin (%)"
                  stroke={COLORS.margin}
                  strokeWidth={2}
                  connectNulls={false}
                  dot={{ r: 3.5, fill: COLORS.margin, stroke: '#fff', strokeWidth: 1.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Revenue vs Implied Expenses */}
        <div className="card-surface p-5 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-navy-900">Revenue vs Implied Expenses</h3>
              <p className="text-xs text-slate-500">
                Expenses inferred as Revenue − Profit (explicit breakdown unavailable)
              </p>
            </div>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 4, bottom: 4 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="fyLabel"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={18}
                />
                <YAxis
                  tickFormatter={(v) => formatAxisINR(v * unitFactor, effectiveUnit)}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip content={<CustomTooltip displayUnit={effectiveUnit} />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="revenue"
                  name="Revenue"
                  fill={COLORS.revenue}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={22}
                />
                <Bar
                  dataKey="expenses"
                  name="Implied Expenses"
                  fill={COLORS.expenses}
                  radius={[5, 5, 0, 0]}
                  maxBarSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Period-over-Period Revenue Growth */}
        <div className="card-surface p-5 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-navy-900">Period-over-Period Revenue Growth (%)</h3>
              <p className="text-xs text-slate-500">
                {hasGrowthOutlier
                  ? 'Extreme unit-error spike visually capped at 500%; hover for exact figure'
                  : 'Compares each filed year to the most recent prior filed year'}
              </p>
            </div>
            {hasGrowthOutlier && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold shrink-0">
                <AlertTriangle className="w-3 h-3" />
                Scale capped
              </span>
            )}
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="fyLabel"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={18}
                />
                <YAxis
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
                    return (
                      <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 text-xs min-w-[200px]">
                        <div className="font-bold text-navy-900 pb-1.5 mb-1.5 border-b border-slate-100">
                          FY {label}
                        </div>
                        {row.rawGrowth === null ? (
                          <div className="text-slate-500">
                            {row.isMissingYear ? 'Missing financial year' : 'Baseline year (no prior filing)'}
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-slate-600">Revenue Growth</span>
                              <span className="font-bold text-navy-900 tabular-nums">
                                {formatPercent(row.rawGrowth, { signed: true })}
                              </span>
                            </div>
                            {row.isGrowthClipped && (
                              <div className="mt-1 text-[10px] text-amber-700">
                                Bar height capped at 500% for readability.
                              </div>
                            )}
                            {row.comparisonNote && (
                              <div className="mt-1.5 pt-1.5 border-t border-slate-100 text-[10px] text-slate-500">
                                {row.comparisonNote}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  }}
                />
                <ReferenceLine y={0} stroke="#94A3B8" strokeDasharray="4 4" />
                <Bar dataKey="growthPlot" name="Revenue Growth" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  {chartData.map((entry) => (
                    <Cell
                      key={`cell-growth-${entry.fyLabel}`}
                      fill={
                        entry.rawGrowth === null
                          ? COLORS.missing
                          : entry.isGrowthClipped || entry.hasUnitWarning && !entry.applyingHypothesis
                          ? '#F59E0B'
                          : entry.rawGrowth >= 0
                          ? COLORS.profitPos
                          : COLORS.profitNeg
                      }
                      fillOpacity={entry.isHighlighted ? 0.92 : 0.35}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}

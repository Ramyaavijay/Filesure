import React from 'react';
import { AlertTriangle, RotateCcw, Upload } from 'lucide-react';

export default function ErrorMessage({
  title = 'Unable to load financial data',
  message,
  details = [],
  onUpload,
  onReset,
}) {
  return (
    <div className="max-w-2xl mx-auto my-12 px-4">
      <div className="card-surface p-8 border-red-200/80 bg-white">
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-red-600 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold text-navy-900">{title}</h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">{message}</p>
            {details.length > 0 && (
              <ul className="mt-4 space-y-1.5 text-xs text-red-700 bg-red-50 border border-red-100 rounded-xl p-3">
                {details.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 w-1.5 h-1.5 rounded-full bg-red-500 shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-6 flex flex-wrap gap-3">
              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-brand-600 text-white hover:bg-brand-700 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  Load Default Dataset
                </button>
              )}
              {onUpload && (
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-slate-100 text-navy-900 hover:bg-slate-200 transition-colors cursor-pointer">
                  <Upload className="w-4 h-4" />
                  Upload Another JSON
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={onUpload}
                  />
                </label>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Menu, X, Upload, RotateCcw } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Financial Overview' },
  { id: 'performance', label: 'Annual Performance' },
  { id: 'timeline', label: 'Important Events' },
  { id: 'health', label: 'Financial Health' },
  { id: 'transparency', label: 'Data & Filings' },
];

function FileSureLogo() {
  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <div className="w-9 h-9 rounded-xl bg-brand-600 flex items-center justify-center shadow-sm">
        <svg viewBox="0 0 24 24" className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="m9 15 2 2 4-4" />
        </svg>
      </div>
      <div className="leading-tight">
        <div className="flex items-center gap-1">
          <span className="font-bold text-[17px] tracking-tight text-navy-900">File</span>
          <span className="font-bold text-[17px] tracking-tight text-brand-600">Sure</span>
        </div>
        <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
          Company Story
        </span>
      </div>
    </div>
  );
}

export default function Navbar({
  companyName,
  activeSection,
  onUploadFile,
  onResetAll,
  isCustomDataset,
  hasActiveFilters,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNavClick = (id) => {
    setMobileOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              handleNavClick('overview');
            }}
            className="flex items-center gap-3 min-w-0"
          >
            <FileSureLogo />
            <div className="hidden xl:flex items-center gap-3 pl-3 border-l border-slate-200 min-w-0">
              <span className="text-sm font-semibold text-navy-800 truncate max-w-[230px]">
                {companyName}
              </span>
            </div>
          </a>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.id);
                  }}
                  className={`px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100/80'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2 shrink-0">
            {(hasActiveFilters || isCustomDataset) && (
              <button
                type="button"
                onClick={onResetAll}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 hover:text-navy-900 transition-colors"
                title="Reset filters and controls"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}

            <label
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200/70 hover:bg-brand-100 transition-colors cursor-pointer"
              title="Inspect another company filings JSON file"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload JSON
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={onUploadFile}
              />
            </label>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-navy-900"
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-4 shadow-lg">
          <div className="pb-2 mb-2 border-b border-slate-100 text-xs font-semibold text-slate-500 truncate">
            {companyName}
          </div>
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.id);
                }}
                className={`px-3 py-2.5 rounded-lg text-sm font-medium ${
                  activeSection === item.id
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Upload JSON
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  setMobileOpen(false);
                  onUploadFile(e);
                }}
              />
            </label>
            {(hasActiveFilters || isCustomDataset) && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onResetAll();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 border border-slate-200"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

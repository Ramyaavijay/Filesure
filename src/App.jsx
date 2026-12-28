import React, { useMemo, useState, useEffect, useCallback } from 'react';
import defaultFilings from './data/filings.json';
import { parseCompanyDataset } from './utils/dataParser';
import { computeFinancialSeries } from './utils/financialCalculations';
import { detectFinancialInsights } from './utils/anomalyDetection';
import {
  generateCompanyOverviewNarrative,
  evaluateFinancialHealth,
  generateExecutiveSummary,
  buildMarkdownReport,
  buildCSVReport,
} from './utils/storyGenerator';
import Navbar from './components/Navbar';
import CompanyOverview from './components/CompanyOverview';
import SummaryCards from './components/SummaryCards';
import FinancialCharts from './components/FinancialCharts';
import CompanyTimeline from './components/CompanyTimeline';
import FinancialInsights from './components/FinancialInsights';
import FinancialHealth from './components/FinancialHealth';
import ExecutiveSummary from './components/ExecutiveSummary';
import FinancialTable from './components/FinancialTable';
import ErrorMessage from './components/ErrorMessage';

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const SECTION_IDS = ['overview', 'performance', 'timeline', 'insights', 'health', 'summary', 'transparency'];

export default function App() {
  const [rawDataset, setRawDataset] = useState(defaultFilings);
  const [isCustomDataset, setIsCustomDataset] = useState(false);
  const [uploadError, setUploadError] = useState(null);
  const [selectedFY, setSelectedFY] = useState('all');
  const [displayUnit, setDisplayUnit] = useState('lakhs');
  const [hypothesisMode, setHypothesisMode] = useState(false);
  const [activeSection, setActiveSection] = useState('overview');

  // Parse dataset once per JSON change
  const parsed = useMemo(() => parseCompanyDataset(rawDataset), [rawDataset]);

  // Compute financial series (strict "as reported" by default)
  const series = useMemo(
    () => (parsed.ok ? computeFinancialSeries(parsed, { hypothesisMode }) : null),
    [parsed, hypothesisMode]
  );

  // Run automated anomaly detection ALWAYS on strict as-reported series so warnings stay visible
  const strictSeries = useMemo(
    () => (parsed.ok ? computeFinancialSeries(parsed, { hypothesisMode: false }) : null),
    [parsed]
  );

  const insights = useMemo(
    () => (parsed.ok && strictSeries ? detectFinancialInsights(parsed, strictSeries) : []),
    [parsed, strictSeries]
  );

  const overviewNarrative = useMemo(
    () => (parsed.ok && series ? generateCompanyOverviewNarrative(parsed, series) : ''),
    [parsed, series]
  );

  const health = useMemo(
    () => (parsed.ok && strictSeries ? evaluateFinancialHealth(parsed, strictSeries, insights) : null),
    [parsed, strictSeries, insights]
  );

  const executiveSummary = useMemo(
    () =>
      parsed.ok && strictSeries && health
        ? generateExecutiveSummary(parsed, strictSeries, insights, health)
        : null,
    [parsed, strictSeries, insights, health]
  );

  // Track visible section in navbar
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          const id = visible[0].target.id;
          // Map sub-sections to closest navbar tab
          if (id === 'insights' || id === 'summary') setActiveSection('health');
          else setActiveSection(id);
        }
      },
      { rootMargin: '-20% 0px -60% 0px', threshold: [0.1, 0.25, 0.5] }
    );

    SECTION_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [parsed.ok]);

  const handleUploadFile = useCallback((event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = String(e.target?.result || '').trim();
        if (!text) {
          setUploadError({
            title: 'Empty JSON File',
            message: 'The selected file is empty. Please upload a valid company filings JSON file.',
          });
          return;
        }
        const json = JSON.parse(text);
        const testParse = parseCompanyDataset(json);
        if (!testParse.ok) {
          setUploadError({
            title: 'Invalid Filings Structure',
            message: testParse.error,
            details: testParse.parseErrors,
          });
          return;
        }
        setUploadError(null);
        setRawDataset(json);
        setIsCustomDataset(true);
        setSelectedFY('all');
        setHypothesisMode(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } catch (err) {
        setUploadError({
          title: 'Could Not Parse JSON',
          message: `The file "${file.name}" does not contain valid JSON syntax.`,
          details: [err.message],
        });
      }
    };
    reader.onerror = () => {
      setUploadError({
        title: 'File Read Error',
        message: `Unable to read "${file.name}". Please try again.`,
      });
    };
    reader.readAsText(file);
  }, []);

  const handleResetAll = useCallback(() => {
    setUploadError(null);
    setRawDataset(defaultFilings);
    setIsCustomDataset(false);
    setSelectedFY('all');
    setDisplayUnit('lakhs');
    setHypothesisMode(false);
  }, []);

  const handleDownloadMarkdown = useCallback(() => {
    if (!parsed.ok || !strictSeries || !executiveSummary || !health) return;
    const md = buildMarkdownReport(parsed, strictSeries, insights, health, executiveSummary);
    const safeName = parsed.company.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`${safeName}-filesure-summary.md`, md, 'text/markdown;charset=utf-8');
  }, [parsed, strictSeries, insights, health, executiveSummary]);

  const handleDownloadCSV = useCallback(() => {
    if (!strictSeries) return;
    const csv = buildCSVReport(strictSeries);
    const safeName = parsed.company.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    triggerDownload(`${safeName}-annual-financials.csv`, csv, 'text/csv;charset=utf-8');
  }, [parsed, strictSeries]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const hasActiveFilters = selectedFY !== 'all' || hypothesisMode || displayUnit !== 'lakhs';

  if (uploadError || !parsed.ok) {
    return (
      <div className="min-h-screen bg-[#F6F7FB]">
        <Navbar
          companyName="FileSure"
          activeSection="overview"
          onUploadFile={handleUploadFile}
          onResetAll={handleResetAll}
          isCustomDataset={isCustomDataset}
          hasActiveFilters={false}
        />
        <ErrorMessage
          title={uploadError?.title || 'Dataset Parsing Failed'}
          message={uploadError?.message || parsed.error}
          details={uploadError?.details || parsed.parseErrors}
          onUpload={handleUploadFile}
          onReset={handleResetAll}
        />
      </div>
    );
  }

  const parsedStats = {
    totalRawFilings: parsed.rawFilings.length,
    totalYearsCount: parsed.years.length,
    reportedYearsCount: parsed.years.filter((y) => y.hasAccounts).length,
    missingYearsCount: parsed.missingAccountsFYs.length,
    firstFY: parsed.years[0]?.fyLabel || '—',
  };

  const highIssuesCount = insights.filter((i) => i.severity === 'high').length;

  return (
    <div className="min-h-screen bg-[#F6F7FB] flex flex-col">
      <Navbar
        companyName={parsed.company.name}
        activeSection={activeSection}
        onUploadFile={handleUploadFile}
        onResetAll={handleResetAll}
        isCustomDataset={isCustomDataset}
        hasActiveFilters={hasActiveFilters}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {/* 1. Company Overview */}
        <CompanyOverview
          company={parsed.company}
          narrative={overviewNarrative}
          highIssuesCount={highIssuesCount}
          displayUnit={displayUnit}
          parsedStats={parsedStats}
          onScrollToInsights={() => {
            document.getElementById('insights')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
        />

        {/* Active filter bar */}
        {selectedFY !== 'all' && (
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-brand-50 border border-brand-200 text-xs text-brand-900 no-print">
            <span>
              Dashboard focused on <strong>FY {selectedFY}</strong>. Charts remain multi-year for context.
            </span>
            <button
              type="button"
              onClick={() => setSelectedFY('all')}
              className="font-semibold text-brand-700 hover:underline shrink-0"
            >
              Show all years
            </button>
          </div>
        )}

        {/* 2. Summary KPI Cards */}
        <SummaryCards
          series={series}
          selectedFY={selectedFY}
          displayUnit={displayUnit}
          hypothesisMode={hypothesisMode}
          loanMatches={parsed.loanMatches}
        />

        {/* 3. Revenue & Profit Analysis Charts */}
        <FinancialCharts
          series={series}
          displayUnit={displayUnit}
          onDisplayUnitChange={setDisplayUnit}
          hypothesisMode={hypothesisMode}
          onToggleHypothesis={() => setHypothesisMode((prev) => !prev)}
          suspectedUnitErrors={parsed.suspectedUnitErrors}
          missingAccountsFYs={parsed.missingAccountsFYs}
          selectedFY={selectedFY}
        />

        {/* 4. Year-by-Year Company Story Timeline */}
        <CompanyTimeline
          key={parsed.company.name + (isCustomDataset ? '-custom' : '')}
          series={series}
          parsed={parsed}
          displayUnit={displayUnit}
          selectedFY={selectedFY}
          onSelectFY={setSelectedFY}
        />

        {/* 5. Hidden Problems & Financial Insights */}
        <FinancialInsights insights={insights} />

        {/* 6. Financial Health Indicators */}
        <FinancialHealth health={health} />

        {/* 7. Executive Summary ("60 Seconds") */}
        <ExecutiveSummary
          summary={executiveSummary}
          onDownloadMarkdown={handleDownloadMarkdown}
          onDownloadCSV={handleDownloadCSV}
          onPrint={handlePrint}
        />

        {/* 8. Data Transparency & Audit Table */}
        <FinancialTable
          parsed={parsed}
          series={series}
          displayUnit={displayUnit}
          selectedFY={selectedFY}
          onSelectFY={setSelectedFY}
        />
      </main>

      <footer className="border-t border-slate-200/80 bg-white mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-bold text-navy-900">
              File<span className="text-brand-600">Sure</span>
            </span>
            <span>· Interactive Company Financial Story Dashboard</span>
          </div>
          <div className="text-center sm:text-right">
            {parsed.company.datasetNote
              ? `Note: ${parsed.company.datasetNote} `
              : ''}
            All calculations derived transparently from the provided JSON filings.
          </div>
        </div>
      </footer>
    </div>
  );
}

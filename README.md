# FileSure — A Company's Story (Interactive Financial Dashboard)

Repository: [github.com/Ramyaavijay/Filesure](https://github.com/Ramyaavijay/Filesure)

A responsive, fintech-style web application built for **FileSure** that turns a company's raw annual financial filings JSON into an easy-to-understand visual story — helping business owners, CAs, lawyers, and investors understand performance, milestones, and filing risks in under a minute.

Built around the provided dataset for **Tarangini Packaging Private Limited** (`src/data/filings.json`, 19 raw filings) without modifying source records or inventing missing financial values.

> **Dataset Note:** As stated in `src/data/filings.json`, *"This company and every figure are made up."*

---

## Tech Stack

- **React 18** + **Vite 6** (JavaScript)
- **Tailwind CSS 3**
- **Recharts 2** (responsive financial visualizations)
- **Lucide React** (icons)

---

## Key Features

1. **Company Overview**
   - Displays company name, derived entity type (`Private Limited`), registration date (`11 Jul 2016`), latest FY (`FY 2024-25`), equity inflows, directors history, shareholder count, and an AI-generated business journey summary.
   - Unavailable fields (`CIN`, `Industry`) are honestly labeled **`Data unavailable`**.
2. **Financial Summary Cards (6 KPIs)**
   - Total Revenue, Total Profit / Loss, Net Profit Margin, Total Assets, Total Liabilities, and Revenue Growth.
   - Distinguishes actual zero values, missing values, and invalid values; flags gap comparisons and unit-distorted YoY rates.
3. **Interactive Revenue & Profit Analysis (Recharts)**
   - Revenue Trend across financial years (explicit gap at missing `FY 2020-21`).
   - Net Profit / Loss Trend with Net Margin overlay and breakeven baseline.
   - Revenue vs Implied Expenses (`Revenue − Profit`).
   - Period-over-Period Revenue Growth (%) with outlier scale capping (`500%`) and exact tooltips.
   - Unit switcher (`Lakhs (L)` / `Crores (Cr)` / `Rupees (₹)`).
   - Non-mutating **"As Reported (Strict)" vs "Hypothesis: 2023-24 as Cr"** inspection toggle with a clear disclaimer banner.
4. **Year-by-Year Company Story Timeline**
   - Expandable vertical timeline covering `FY 2016-17` through `FY 2024-25` (including missing `FY 2020-21`), plain-English narratives, revision comparisons, corporate events, and quick FY focus.
5. **Hidden Problems & Financial Insights**
   - Automatically flags anomalies with severity levels (`High`, `Medium`, `Low`), supporting figures, explanations, and recommended actions, plus severity filter pills.
6. **Financial Health Indicators**
   - Rates Revenue Growth, Profitability, Expense Management, Asset & Liability Position, Filing & Data Reliability, and Overall Financial Health (`Healthy`, `Needs Attention`, `Critical`, `Insufficient Data`).
7. **The Company's Story in 60 Seconds (Executive Summary)**
   - Concise summary of wins, challenges, and watch-items with **Download Summary (`.md`)**, **Export Data (`.csv`)**, and **Print / PDF**.
8. **Data Transparency & Live JSON Upload**
   - Tabbed audit view: **Financial Summary**, **Raw Filings (19)**, and **Validation & Schema Coverage**.
   - FY filter pills, global Reset control, and live upload for any compatible filings JSON with robust error handling.

---

## Real-World Data Quirks Handled

| Issue Detected | Source Filing(s) | How It Is Handled |
| :--- | :--- | :--- |
| Duplicate filing & non-ISO date | `S1081` (`29/10/2019` vs `2019-10-29`) | Normalized to ISO, deduplicated automatically, flagged in audit & insights. |
| Mixed units | `rupees`, `lakhs`, `crores` | Converted to INR for comparison; raw reported unit always preserved. |
| Missing financial year | `FY 2020-21` | Preserved as an explicit gap (never converted to `0`). `FY 2021-22` labeled as a 2-year change vs `FY 2019-20`. |
| Revised accounts filing | `S1166` → `S1171` (`FY 2021-22`) | Uses revised `S1171` as authoritative; shows original vs revised delta (+₹10.00 L rev, −₹1.70 L profit). |
| Impossible loan chronology | `S1102` (`2020-01-20`) vs `S1190` (`2019-06-30`) | Flagged **High Severity** (repayment recorded 204 days before registration). |
| Suspected 100× unit mislabeling | `S1239` (`FY 2023-24`, `8.91 lakhs`) | Displayed strictly as reported and flagged **High Severity**; optional visual hypothesis toggle does not alter raw data. |
| Late submissions | `S1129` (`FY 2019-20`), revised `S1171` (`FY 2021-22`) | Flagged with filing lag and clearly distinguishes revised vs original submission dates. |
| Missing Balance Sheet & metadata | `Assets`, `Liabilities`, `CIN`, `Industry` | Displayed as `Data unavailable` without guessing or silently zeroing. |

---

## Project Structure

```text
filesure-dashboard/
├── .gitignore
├── index.html
├── netlify.toml
├── package.json
├── package-lock.json
├── postcss.config.js
├── tailwind.config.js
├── vercel.json
├── vite.config.js
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── index.css
    ├── data/
    │   └── filings.json              # Original untouched filings dataset
    ├── components/
    │   ├── CompanyOverview.jsx
    │   ├── CompanyTimeline.jsx
    │   ├── ErrorMessage.jsx
    │   ├── ExecutiveSummary.jsx
    │   ├── FinancialCharts.jsx
    │   ├── FinancialHealth.jsx
    │   ├── FinancialInsights.jsx
    │   ├── FinancialTable.jsx
    │   ├── Navbar.jsx
    │   └── SummaryCards.jsx
    └── utils/
        ├── anomalyDetection.js
        ├── dataParser.js
        ├── financialCalculations.js
        ├── formatCurrency.js
        └── storyGenerator.js
```

---

## Local Setup & Run Instructions

**Prerequisites:** Node.js `18+` (includes `npm`)

```bash
git clone https://github.com/Ramyaavijay/Filesure.git
cd filesure-dashboard
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

> **Windows PowerShell note:** If PowerShell blocks `npm.ps1` due to script execution policy, use `npm.cmd install` and `npm.cmd run dev` instead.

### Production Build & Preview

```bash
npm run build
npm run preview
```

---

## Deployment

### GitHub Pages
The repository includes a GitHub Actions workflow that builds and deploys every push to `main`. In the repository's **Settings → Pages**, choose **GitHub Actions** as the build and deployment source. Once the first deployment succeeds, the site is available at [ramyaavijay.github.io/Filesure](https://ramyaavijay.github.io/Filesure/).

### Vercel (Recommended)
`vercel.json` is pre-configured (`framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`, and SPA rewrite rules).

1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Click **Deploy** (settings are auto-detected from `vercel.json`).

### Netlify
`netlify.toml` is also pre-configured for one-click deployment (`npm run build` → `dist` with SPA redirects).

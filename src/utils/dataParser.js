import { isValidNumber, toINR } from './formatCurrency.js';

/**
 * Flexibly parses ISO (YYYY-MM-DD) and DD/MM/YYYY or DD-MM-YYYY dates.
 * Validates calendar dates (e.g., rejects 31/02/2020).
 */
export function parseDateFlexible(raw) {
  if (!raw || typeof raw !== 'string') {
    return { iso: null, date: null, format: 'missing', valid: false };
  }
  const trimmed = raw.trim();

  // ISO: YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, yStr, mStr, dStr] = isoMatch;
    const y = Number(yStr);
    const m = Number(mStr);
    const d = Number(dStr);
    const date = new Date(Date.UTC(y, m - 1, d));
    const valid =
      date.getUTCFullYear() === y &&
      date.getUTCMonth() === m - 1 &&
      date.getUTCDate() === d;
    return { iso: valid ? `${yStr}-${mStr}-${dStr}` : null, date: valid ? date : null, format: 'ISO', valid };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    const date = new Date(Date.UTC(y, m - 1, d));
    const valid =
      date.getUTCFullYear() === y &&
      date.getUTCMonth() === m - 1 &&
      date.getUTCDate() === d;
    const iso = valid
      ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      : null;
    return { iso, date: valid ? date : null, format: 'DD/MM/YYYY', valid };
  }

  return { iso: null, date: null, format: 'unrecognized', valid: false };
}

/**
 * Normalizes FY strings such as "2016-17", "2016-2017", "FY 2016-17".
 */
export function normalizeFY(rawFY) {
  if (!rawFY || typeof rawFY !== 'string') return null;
  const cleaned = rawFY.trim().replace(/^FY\s*/i, '');
  const match = cleaned.match(/^(\d{4})\s*[-–/]\s*(\d{2}|\d{4})$/);
  if (!match) return null;
  const startYear = Number(match[1]);
  const endPart = match[2];
  const endYear = endPart.length === 2 ? Math.floor(startYear / 100) * 100 + Number(endPart) : Number(endPart);
  if (endYear !== startYear + 1) return null;
  return {
    label: `${startYear}-${String(endYear % 100).padStart(2, '0')}`,
    startYear,
    endYear,
  };
}

/**
 * Derives Indian Financial Year (April 1 - March 31) from an ISO date.
 */
export function getIndianFYFromDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const startYear = month >= 4 ? year : year - 1;
  const endYear = startYear + 1;
  return {
    label: `${startYear}-${String(endYear % 100).padStart(2, '0')}`,
    startYear,
    endYear,
  };
}

export function buildFYLabel(startYear) {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

export function inferCompanyType(name) {
  if (!name || typeof name !== 'string') return null;
  const lower = name.toLowerCase();
  if (lower.includes('private limited') || lower.includes('pvt ltd') || lower.includes('pvt. ltd')) {
    return { value: 'Private Limited', derived: true, source: 'Derived from legal company name' };
  }
  if (lower.includes('public limited') || lower.endsWith(' limited') || lower.endsWith(' ltd')) {
    return { value: 'Public Limited', derived: true, source: 'Derived from legal company name' };
  }
  if (lower.includes('llp') || lower.includes('limited liability partnership')) {
    return { value: 'Limited Liability Partnership (LLP)', derived: true, source: 'Derived from legal company name' };
  }
  if (lower.includes('opc') || lower.includes('one person company')) {
    return { value: 'One Person Company (OPC)', derived: true, source: 'Derived from legal company name' };
  }
  return null;
}

/**
 * Computes months elapsed between FY end (March 31 of endYear) and filing date.
 */
export function getMonthsAfterFYEnd(isoDate, fyEndYear) {
  if (!isoDate || !fyEndYear) return null;
  const fyEnd = new Date(Date.UTC(fyEndYear, 2, 31)); // March 31
  const parsed = parseDateFlexible(isoDate);
  if (!parsed.valid) return null;
  const diffDays = (parsed.date.getTime() - fyEnd.getTime()) / (1000 * 60 * 60 * 24);
  return {
    days: Math.round(diffDays),
    months: Number((diffDays / 30.4375).toFixed(1)),
  };
}

/**
 * Main parser for raw FileSure-style annual filings JSON.
 * Handles empty input, corrupt types, mixed units, non-ISO dates,
 * duplicates, revisions, missing FYs, and missing balance-sheet fields.
 */
export function parseCompanyDataset(rawInput) {
  const parseErrors = [];
  const validationWarnings = [];

  if (!rawInput || typeof rawInput !== 'object' || Array.isArray(rawInput)) {
    return {
      ok: false,
      error: 'The provided JSON must be an object containing a "company" name and a "filings" array.',
      parseErrors: ['Invalid root JSON structure.'],
    };
  }

  const companyName = typeof rawInput.company === 'string' && rawInput.company.trim()
    ? rawInput.company.trim()
    : null;

  if (!companyName) {
    validationWarnings.push({
      code: 'missing_company_name',
      severity: 'medium',
      title: 'Company name missing',
      detail: 'The JSON file does not contain a valid "company" field.',
    });
  }

  if (!Array.isArray(rawInput.filings)) {
    return {
      ok: false,
      error: 'The JSON file is missing a valid "filings" array.',
      parseErrors: ['"filings" must be an array.'],
    };
  }

  if (rawInput.filings.length === 0) {
    return {
      ok: false,
      error: 'The "filings" array is empty. Please provide at least one filing record.',
      parseErrors: ['No filings found in dataset.'],
    };
  }

  // Step 1: Normalize each raw filing record without mutating the source
  const normalizedFilings = rawInput.filings.map((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      parseErrors.push(`Record at index ${index} is not a valid object and was skipped.`);
      return null;
    }

    const id = item.id !== undefined && item.id !== null ? String(item.id).trim() : `ROW-${index + 1}`;
    const form = typeof item.form === 'string' && item.form.trim() ? item.form.trim() : 'Unknown';
    const formKey = form.toLowerCase();
    const parsedDate = parseDateFlexible(item.filed);
    const fyObj = normalizeFY(item.financial_year);
    const derivedFyObj = !fyObj && parsedDate.valid ? getIndianFYFromDate(parsedDate.iso) : null;

    if (item.filed && !parsedDate.valid) {
      validationWarnings.push({
        code: 'invalid_date',
        severity: 'high',
        title: `Invalid filing date (${id})`,
        detail: `Filing ${id} (${form}) has an unrecognized date value: "${String(item.filed)}".`,
        filingId: id,
      });
    } else if (parsedDate.format === 'DD/MM/YYYY') {
      validationWarnings.push({
        code: 'non_iso_date',
        severity: 'low',
        title: `Non-ISO date format (${id})`,
        detail: `Filing ${id} (${form}) used "${item.filed}" (DD/MM/YYYY) instead of standard ISO YYYY-MM-DD. Parsed as ${parsedDate.iso}.`,
        filingId: id,
      });
    }

    // Parse Accounts-specific monetary values
    let revenueInr = null;
    let revenueStatus = 'not_applicable';
    let profitInr = null;
    let profitStatus = 'not_applicable';
    let assetsInr = null;
    let liabilitiesInr = null;
    let expensesInr = null;
    let unit = typeof item.unit === 'string' ? item.unit.trim().toLowerCase() : null;

    if (formKey === 'accounts') {
      const revConverted = toINR(item.revenue, unit);
      revenueInr = revConverted.value;
      revenueStatus = revConverted.status;

      const profConverted = toINR(item.profit, unit);
      profitInr = profConverted.value;
      profitStatus = profConverted.status;

      if (item.assets !== undefined && item.assets !== null) {
        const aConv = toINR(item.assets, unit);
        assetsInr = aConv.value;
      }
      if (item.liabilities !== undefined && item.liabilities !== null) {
        const lConv = toINR(item.liabilities, unit);
        liabilitiesInr = lConv.value;
      }
      if (item.expenses !== undefined && item.expenses !== null) {
        const eConv = toINR(item.expenses, unit);
        expensesInr = eConv.value;
      }

      if (revenueStatus === 'invalid') {
        validationWarnings.push({
          code: 'invalid_revenue',
          severity: 'high',
          title: `Invalid revenue value (${id})`,
          detail: `Filing ${id} (${fyObj?.label || 'unknown FY'}) has a non-numeric revenue value: ${JSON.stringify(item.revenue)}.`,
          filingId: id,
        });
      }
      if (profitStatus === 'invalid') {
        validationWarnings.push({
          code: 'invalid_profit',
          severity: 'high',
          title: `Invalid profit value (${id})`,
          detail: `Filing ${id} (${fyObj?.label || 'unknown FY'}) has a non-numeric profit value: ${JSON.stringify(item.profit)}.`,
          filingId: id,
        });
      }
      if (revenueStatus === 'unknown_unit' || profitStatus === 'unknown_unit') {
        validationWarnings.push({
          code: 'unknown_unit',
          severity: 'high',
          title: `Unrecognized currency unit (${id})`,
          detail: `Filing ${id} specifies unit "${String(item.unit)}", which could not be normalized automatically.`,
          filingId: id,
        });
      }
    }

    const isRevised =
      typeof item.note === 'string' && item.note.toLowerCase().includes('revised');

    return {
      rawIndex: index,
      raw: item,
      id,
      form,
      formKey,
      rawFiled: item.filed ?? null,
      filedIso: parsedDate.iso,
      dateFormat: parsedDate.format,
      dateValid: parsedDate.valid,
      rawFY: item.financial_year ?? null,
      fyLabel: fyObj?.label ?? null,
      fyStartYear: fyObj?.startYear ?? null,
      fyEndYear: fyObj?.endYear ?? null,
      derivedFyLabel: derivedFyObj?.label ?? null,
      derivedFyStartYear: derivedFyObj?.startYear ?? null,
      effectiveFyLabel: fyObj?.label ?? derivedFyObj?.label ?? null,
      unit,
      rawRevenue: item.revenue ?? null,
      rawProfit: item.profit ?? null,
      revenueInr,
      revenueStatus,
      profitInr,
      profitStatus,
      assetsInr,
      liabilitiesInr,
      expensesInr,
      note: typeof item.note === 'string' ? item.note : null,
      isRevised,
      // Corporate event fields
      directors: Array.isArray(item.directors) ? item.directors : null,
      capitalInr: isValidNumber(item.capital_inr) ? item.capital_inr : null,
      shareholders: isValidNumber(item.shareholders) ? item.shareholders : null,
      shares: isValidNumber(item.shares) ? item.shares : null,
      raisedInr: isValidNumber(item.raised_inr) ? item.raised_inr : null,
      lender: typeof item.lender === 'string' ? item.lender : null,
      amountInr: isValidNumber(item.amount_inr) ? item.amount_inr : null,
      personName: typeof item.name === 'string' ? item.name : null,
      // Classification populated in Step 2
      status: 'active', // 'authoritative' | 'duplicate' | 'superseded' | 'active'
      statusReason: null,
      tags: [],
      filingLag: null,
    };
  }).filter(Boolean);

  // Step 2: Detect duplicate filings & revised/superseded Accounts filings
  const accountsByFY = new Map();
  const seenSignatures = new Map();

  for (const rec of normalizedFilings) {
    if (rec.dateFormat === 'DD/MM/YYYY') {
      rec.tags.push('Non-ISO Date');
    }

    if (rec.formKey === 'accounts' && rec.fyLabel) {
      const signature = [
        rec.id,
        rec.formKey,
        rec.fyLabel,
        rec.filedIso,
        rec.revenueInr,
        rec.profitInr,
      ].join('|');

      if (seenSignatures.has(signature)) {
        const canonical = seenSignatures.get(signature);
        // Prefer the ISO-formatted record as authoritative
        if (canonical.dateFormat !== 'ISO' && rec.dateFormat === 'ISO') {
          canonical.status = 'duplicate';
          canonical.statusReason = `Exact duplicate of ${rec.id} (same FY, date, and figures; non-ISO date format "${canonical.rawFiled}"). Excluded from totals.`;
          canonical.tags.push('Duplicate');
          seenSignatures.set(signature, rec);
        } else {
          rec.status = 'duplicate';
          rec.statusReason = `Exact duplicate of ${canonical.id} (same FY, date, and figures). Excluded from totals.`;
          rec.tags.push('Duplicate');
          continue;
        }
      } else {
        seenSignatures.set(signature, rec);
      }

      if (!accountsByFY.has(rec.fyLabel)) accountsByFY.set(rec.fyLabel, []);
      accountsByFY.get(rec.fyLabel).push(rec);
    }
  }

  // Resolve duplicates inside accountsByFY and pick authoritative vs superseded
  const duplicateFilings = [];
  const revisions = [];
  const authoritativeAccountsByFY = new Map();

  for (const [fyLabel, list] of accountsByFY.entries()) {
    const dupes = list.filter((r) => r.status === 'duplicate');
    duplicateFilings.push(...dupes);

    const unique = list.filter((r) => r.status !== 'duplicate');
    if (unique.length === 0) continue;

    // Sort: revised last, then latest filing date last, then higher rawIndex last
    unique.sort((a, b) => {
      if (a.isRevised !== b.isRevised) return a.isRevised ? 1 : -1;
      if (a.filedIso && b.filedIso && a.filedIso !== b.filedIso) {
        return a.filedIso.localeCompare(b.filedIso);
      }
      return a.rawIndex - b.rawIndex;
    });

    const winner = unique[unique.length - 1];
    winner.status = 'authoritative';
    winner.tags.push('Authoritative');
    if (winner.isRevised) winner.tags.push('Revised');

    // Compute filing lag vs March 31 FY end
    const lag = getMonthsAfterFYEnd(winner.filedIso, winner.fyEndYear);
    winner.filingLag = lag;
    if (lag && lag.months > 8) {
      winner.tags.push('Late Filing');
    }

    if (unique.length > 1) {
      for (let i = 0; i < unique.length - 1; i++) {
        const old = unique[i];
        old.status = 'superseded';
        old.statusReason = `Superseded by ${winner.isRevised ? 'revised ' : ''}filing ${winner.id} on ${winner.filedIso || 'unknown date'}.`;
        old.tags.push('Superseded');
        const oldLag = getMonthsAfterFYEnd(old.filedIso, old.fyEndYear);
        old.filingLag = oldLag;

        revisions.push({
          fyLabel,
          original: old,
          revised: winner,
          revenueDiffInr:
            isValidNumber(winner.revenueInr) && isValidNumber(old.revenueInr)
              ? winner.revenueInr - old.revenueInr
              : null,
          profitDiffInr:
            isValidNumber(winner.profitInr) && isValidNumber(old.profitInr)
              ? winner.profitInr - old.profitInr
              : null,
        });
      }
      winner.statusReason = winner.isRevised
        ? `Revised filing replacing ${unique.slice(0, -1).map((u) => u.id).join(', ')}.`
        : `Latest filing for FY ${fyLabel}, superseding ${unique.slice(0, -1).map((u) => u.id).join(', ')}.`;
    }

    authoritativeAccountsByFY.set(fyLabel, winner);
  }

  // Step 3: Check Annual Returns by FY
  const annualReturnsByFY = new Map();
  for (const rec of normalizedFilings) {
    if (rec.formKey === 'annual return' && rec.fyLabel) {
      annualReturnsByFY.set(rec.fyLabel, rec);
    }
  }

  // Step 4: Detect chronological anomalies in loans (e.g., repaid before registered)
  const loanRegistrations = normalizedFilings.filter((r) => r.formKey === 'loan registered');
  const loanRepayments = normalizedFilings.filter((r) => r.formKey === 'loan repaid');
  const loanMatches = [];

  for (const rep of loanRepayments) {
    const matchReg = loanRegistrations.find(
      (reg) =>
        reg.lender === rep.lender &&
        reg.amountInr === rep.amountInr
    );
    const hasDateConflict = Boolean(
      matchReg &&
        matchReg.filedIso &&
        rep.filedIso &&
        rep.filedIso < matchReg.filedIso
    );
    if (hasDateConflict) {
      rep.tags.push('Date Conflict');
      rep.statusReason = `Repayment date (${rep.filedIso}) is earlier than loan registration date (${matchReg.filedIso}) in ${matchReg.id}.`;
    }
    loanMatches.push({
      registration: matchReg || null,
      repayment: rep,
      hasDateConflict,
      lender: rep.lender,
      amountInr: rep.amountInr,
      daysDifference:
        matchReg?.dateValid && rep.dateValid
          ? Math.round(
              (parseDateFlexible(rep.filedIso).date.getTime() -
                parseDateFlexible(matchReg.filedIso).date.getTime()) /
                (1000 * 60 * 60 * 24)
            )
          : null,
    });
  }

  // Step 5: Detect unit diversity & suspected unit mislabeling
  const authAccountsSorted = Array.from(authoritativeAccountsByFY.values()).sort(
    (a, b) => a.fyStartYear - b.fyStartYear
  );
  const unitsUsed = Array.from(new Set(authAccountsSorted.map((a) => a.unit).filter(Boolean)));
  const suspectedUnitErrors = [];

  for (let i = 0; i < authAccountsSorted.length; i++) {
    const curr = authAccountsSorted[i];
    const prev = i > 0 ? authAccountsSorted[i - 1] : null;
    const next = i < authAccountsSorted.length - 1 ? authAccountsSorted[i + 1] : null;

    if (!isValidNumber(curr.revenueInr) || curr.revenueInr <= 0) continue;

    // Check if multiplying curr by 100 (lakhs -> crores) bridges a massive ~100x cliff between neighbors
    if (curr.unit === 'lakhs' && prev && next && isValidNumber(prev.revenueInr) && isValidNumber(next.revenueInr)) {
      const dropFromPrev = (curr.revenueInr - prev.revenueInr) / prev.revenueInr;
      const jumpToNext = (next.revenueInr - curr.revenueInr) / curr.revenueInr;
      const hypoRev = curr.revenueInr * 100;
      const hypoFitsBetween = hypoRev >= prev.revenueInr * 0.6 && hypoRev <= next.revenueInr * 1.4;

      const currMargin = isValidNumber(curr.profitInr) ? (curr.profitInr / curr.revenueInr) * 100 : null;
      const prevMargin = isValidNumber(prev.profitInr) && prev.revenueInr > 0 ? (prev.profitInr / prev.revenueInr) * 100 : null;
      const nextMargin = isValidNumber(next.profitInr) && next.revenueInr > 0 ? (next.profitInr / next.revenueInr) * 100 : null;
      const marginConsistent =
        currMargin !== null &&
        prevMargin !== null &&
        nextMargin !== null &&
        Math.abs(currMargin - prevMargin) < 5 &&
        Math.abs(currMargin - nextMargin) < 5;

      if (dropFromPrev < -0.9 && jumpToNext > 9 && hypoFitsBetween) {
        curr.tags.push('Suspected Unit Error');
        suspectedUnitErrors.push({
          fyLabel: curr.fyLabel,
          filingId: curr.id,
          reportedUnit: curr.unit,
          suspectedUnit: 'crores',
          multiplier: 100,
          reportedRevenueInr: curr.revenueInr,
          reportedProfitInr: curr.profitInr,
          hypothesisRevenueInr: curr.revenueInr * 100,
          hypothesisProfitInr: isValidNumber(curr.profitInr) ? curr.profitInr * 100 : null,
          prevFY: prev.fyLabel,
          prevRevenueInr: prev.revenueInr,
          nextFY: next.fyLabel,
          nextRevenueInr: next.revenueInr,
          dropFromPrevPct: dropFromPrev * 100,
          jumpToNextPct: jumpToNext * 100,
          currMargin,
          prevMargin,
          nextMargin,
          marginConsistent,
        });
      }
    }
  }

  // Step 6: Build continuous FY timeline (including missing FYs such as 2020-21)
  const startYears = [];
  for (const r of normalizedFilings) {
    if (r.fyStartYear) startYears.push(r.fyStartYear);
    else if (r.derivedFyStartYear) startYears.push(r.derivedFyStartYear);
  }
  const minStartYear = startYears.length > 0 ? Math.min(...startYears) : null;
  const maxStartYear = startYears.length > 0 ? Math.max(...startYears) : null;

  const missingAccountsFYs = [];
  const missingAnnualReturnFYs = [];
  const years = [];

  if (minStartYear !== null && maxStartYear !== null) {
    for (let sy = minStartYear; sy <= maxStartYear; sy++) {
      const fyLabel = buildFYLabel(sy);
      const auth = authoritativeAccountsByFY.get(fyLabel) || null;
      const annualReturn = annualReturnsByFY.get(fyLabel) || null;
      const unitError = suspectedUnitErrors.find((e) => e.fyLabel === fyLabel) || null;
      const fyRevisions = revisions.filter((rev) => rev.fyLabel === fyLabel);
      const fyDuplicates = duplicateFilings.filter((d) => d.fyLabel === fyLabel);

      // Events mapped to this FY (either explicit FY or derived from filing date)
      const events = normalizedFilings.filter(
        (r) =>
          r.effectiveFyLabel === fyLabel &&
          r.formKey !== 'accounts' &&
          r.formKey !== 'annual return'
      );

      // Also track all filings tied to this FY for auditability
      const allFilingsForYear = normalizedFilings.filter(
        (r) => r.effectiveFyLabel === fyLabel
      );

      if (!auth) missingAccountsFYs.push(fyLabel);
      if (!annualReturn) missingAnnualReturnFYs.push(fyLabel);

      years.push({
        fyLabel,
        startYear: sy,
        endYear: sy + 1,
        hasAccounts: Boolean(auth),
        isMissingYear: !auth,
        accounts: auth,
        hasAnnualReturn: Boolean(annualReturn),
        annualReturn,
        shareholders: annualReturn?.shareholders ?? null,
        unit: auth?.unit ?? null,
        rawRevenue: auth?.rawRevenue ?? null,
        rawProfit: auth?.rawProfit ?? null,
        revenueInr: auth?.revenueInr ?? null,
        revenueStatus: auth?.revenueStatus ?? 'missing',
        profitInr: auth?.profitInr ?? null,
        profitStatus: auth?.profitStatus ?? 'missing',
        assetsInr: auth?.assetsInr ?? null,
        liabilitiesInr: auth?.liabilitiesInr ?? null,
        explicitExpensesInr: auth?.expensesInr ?? null,
        suspectedUnitError: unitError,
        revisions: fyRevisions,
        duplicates: fyDuplicates,
        events,
        allFilings: allFilingsForYear,
        filingLag: auth?.filingLag ?? null,
        isLateFiling: Boolean(auth?.filingLag && auth.filingLag.months > 8),
        hasDateConflict: events.some((e) => e.tags.includes('Date Conflict')),
      });
    }
  }

  // Step 7: Build company profile from actual records only
  const incFiling = normalizedFilings.find((r) => r.formKey === 'incorporation') || null;
  const directorEvents = normalizedFilings
    .filter((r) => r.formKey === 'director joined' || r.formKey === 'director left')
    .sort((a, b) => (a.filedIso || '').localeCompare(b.filedIso || ''));

  const directorsMap = new Map();
  if (incFiling?.directors) {
    for (const d of incFiling.directors) {
      directorsMap.set(d, {
        name: d,
        role: 'Founding Director',
        joined: incFiling.filedIso,
        left: null,
        active: true,
      });
    }
  }
  for (const ev of directorEvents) {
    if (!ev.personName) continue;
    if (ev.formKey === 'director joined') {
      const existing = directorsMap.get(ev.personName);
      if (!existing) {
        directorsMap.set(ev.personName, {
          name: ev.personName,
          role: 'Director',
          joined: ev.filedIso,
          left: null,
          active: true,
        });
      } else {
        existing.joined = ev.filedIso;
        existing.active = true;
      }
    } else if (ev.formKey === 'director left') {
      const existing = directorsMap.get(ev.personName);
      if (existing) {
        existing.left = ev.filedIso;
        existing.active = false;
      } else {
        directorsMap.set(ev.personName, {
          name: ev.personName,
          role: 'Director',
          joined: null,
          left: ev.filedIso,
          active: false,
        });
      }
    }
  }

  const shareAllotments = normalizedFilings.filter((r) => r.formKey === 'share allotment');
  const totalRaisedInr = shareAllotments.reduce(
    (sum, s) => sum + (isValidNumber(s.raisedInr) ? s.raisedInr : 0),
    0
  );
  const initialCapitalInr = incFiling?.capitalInr ?? null;
  const totalEquityInflowInr =
    initialCapitalInr !== null || shareAllotments.length > 0
      ? (initialCapitalInr || 0) + totalRaisedInr
      : null;

  const latestAccountsYear = [...years].reverse().find((y) => y.hasAccounts) || null;
  const latestShareholderYear = [...years].reverse().find((y) => y.shareholders !== null) || null;

  const schemaCoverage = [
    { field: 'Company Name', present: Boolean(companyName), detail: companyName || 'Missing' },
    { field: 'CIN / Registration ID', present: Boolean(rawInput.cin), detail: rawInput.cin || 'Not provided in JSON' },
    { field: 'Industry / Sector', present: Boolean(rawInput.industry), detail: rawInput.industry || 'Not provided in JSON' },
    { field: 'Incorporation Date', present: Boolean(incFiling?.filedIso), detail: incFiling?.filedIso || 'Not provided' },
    { field: 'Annual Revenue', present: authAccountsSorted.some((a) => isValidNumber(a.revenueInr)), detail: `${authAccountsSorted.filter((a) => isValidNumber(a.revenueInr)).length} of ${years.length} FYs` },
    { field: 'Annual Profit / Loss', present: authAccountsSorted.some((a) => isValidNumber(a.profitInr)), detail: `${authAccountsSorted.filter((a) => isValidNumber(a.profitInr)).length} of ${years.length} FYs` },
    { field: 'Total Assets', present: authAccountsSorted.some((a) => isValidNumber(a.assetsInr)), detail: authAccountsSorted.some((a) => isValidNumber(a.assetsInr)) ? 'Available' : 'Not provided in JSON' },
    { field: 'Total Liabilities', present: authAccountsSorted.some((a) => isValidNumber(a.liabilitiesInr)), detail: authAccountsSorted.some((a) => isValidNumber(a.liabilitiesInr)) ? 'Available' : 'Not provided in JSON' },
    { field: 'Explicit Expenses Breakdown', present: authAccountsSorted.some((a) => isValidNumber(a.expensesInr)), detail: 'Derived as Revenue − Profit' },
    { field: 'Annual Returns', present: annualReturnsByFY.size > 0, detail: `${annualReturnsByFY.size} of ${years.length} FYs` },
  ];

  const companyProfile = {
    name: companyName || 'Unnamed Company',
    datasetNote: typeof rawInput.note === 'string' ? rawInput.note : null,
    cin: rawInput.cin || null,
    industry: rawInput.industry || null,
    companyType: rawInput.company_type
      ? { value: rawInput.company_type, derived: false, source: 'Provided in JSON' }
      : inferCompanyType(companyName),
    incorporationDate: incFiling?.filedIso || null,
    incorporationFilingId: incFiling?.id || null,
    initialCapitalInr,
    totalRaisedInr: shareAllotments.length > 0 ? totalRaisedInr : null,
    totalEquityInflowInr,
    latestFY: latestAccountsYear?.fyLabel || years[years.length - 1]?.fyLabel || null,
    latestShareholders: latestShareholderYear?.shareholders ?? null,
    latestShareholdersFY: latestShareholderYear?.fyLabel ?? null,
    directors: Array.from(directorsMap.values()),
    shareAllotments,
    loanRegistrations,
    loanRepayments,
    loanMatches,
  };

  return {
    ok: true,
    raw: rawInput,
    company: companyProfile,
    rawFilings: normalizedFilings,
    years,
    revisions,
    duplicateFilings,
    suspectedUnitErrors,
    missingAccountsFYs,
    missingAnnualReturnFYs,
    unitsUsed,
    loanMatches,
    schemaCoverage,
    parseErrors,
    validationWarnings,
  };
}

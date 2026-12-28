/**
 * Currency, number, percentage, and date formatting utilities
 * tailored for Indian corporate filings (INR, Lakhs, Crores).
 * Never converts null/missing/invalid values into zero.
 */

export const UNIT_MULTIPLIERS = {
  rupees: 1,
  rupee: 1,
  inr: 1,
  rs: 1,
  'rs.': 1,
  '₹': 1,
  thousands: 1_000,
  thousand: 1_000,
  k: 1_000,
  lakhs: 100_000,
  lakh: 100_000,
  lacs: 100_000,
  lac: 100_000,
  l: 100_000,
  crores: 10_000_000,
  crore: 10_000_000,
  crs: 10_000_000,
  cr: 10_000_000,
  millions: 1_000_000,
  million: 1_000_000,
  mn: 1_000_000,
};

export const MONTH_NAMES_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function isValidNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

export function getUnitMultiplier(unit) {
  if (!unit || typeof unit !== 'string') return null;
  const key = unit.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(UNIT_MULTIPLIERS, key)
    ? UNIT_MULTIPLIERS[key]
    : null;
}

export function toINR(value, unit) {
  if (value === null || value === undefined) return { value: null, status: 'missing' };
  if (!isValidNumber(value)) return { value: null, status: 'invalid' };
  const mult = unit ? getUnitMultiplier(unit) : 1;
  if (mult === null) return { value: null, status: 'unknown_unit' };
  // Eliminate IEEE-754 floating-point dust (e.g. 1124.6 * 100000 -> 112459999.99999999)
  const inr = Math.round(value * mult * 100) / 100;
  return { value: inr, status: 'valid' };
}

/**
 * Formats an INR amount with Indian numbering rules.
 * Preserves distinction between actual 0, missing (null/undefined), and invalid values.
 */
export function formatINR(value, mode = 'auto', { decimals = null, signed = false } = {}) {
  if (value === null || value === undefined) return 'Data unavailable';
  if (!isValidNumber(value)) return 'Invalid value';

  const isNeg = value < 0;
  const abs = Math.abs(value);
  const sign = isNeg ? '−' : signed && value > 0 ? '+' : '';

  if (abs === 0) return '₹0';

  if (mode === 'crores') {
    const cr = abs / 10_000_000;
    const d = decimals !== null ? decimals : cr >= 100 ? 1 : 2;
    return `${sign}₹${cr.toFixed(d)} Cr`;
  }

  if (mode === 'lakhs') {
    const l = abs / 100_000;
    const d = decimals !== null ? decimals : 2;
    return `${sign}₹${l.toLocaleString('en-IN', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
    })} L`;
  }

  if (mode === 'rupees') {
    const hasFraction = Math.abs(abs - Math.round(abs)) > 0.001;
    return `${sign}₹${abs.toLocaleString('en-IN', {
      minimumFractionDigits: decimals !== null ? decimals : hasFraction ? 2 : 0,
      maximumFractionDigits: decimals !== null ? decimals : hasFraction ? 2 : 0,
    })}`;
  }

  // auto mode
  if (abs >= 10_000_000) {
    const cr = abs / 10_000_000;
    const d = decimals !== null ? decimals : cr >= 100 ? 1 : 2;
    return `${sign}₹${cr.toFixed(d)} Cr`;
  }
  if (abs >= 100_000) {
    const l = abs / 100_000;
    const d = decimals !== null ? decimals : 2;
    return `${sign}₹${l.toFixed(d)} L`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function formatAxisINR(value, displayUnit = 'lakhs') {
  if (!isValidNumber(value)) return '';
  if (value === 0) return '₹0';
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);

  if (displayUnit === 'crores') {
    const cr = abs / 10_000_000;
    return `${sign}₹${cr >= 10 ? cr.toFixed(0) : cr.toFixed(1)} Cr`;
  }
  if (displayUnit === 'rupees') {
    if (abs >= 10_000_000) return `${sign}₹${(abs / 10_000_000).toFixed(1)}Cr`;
    if (abs >= 100_000) return `${sign}₹${(abs / 100_000).toFixed(0)}L`;
    return `${sign}₹${Math.round(abs / 1000)}k`;
  }
  const l = abs / 100_000;
  return `${sign}₹${l >= 100 ? Math.round(l) : l.toFixed(1)} L`;
}

export function formatOriginalUnitValue(value, unit) {
  if (value === null || value === undefined) return 'Missing';
  if (!isValidNumber(value)) return `Invalid (${String(value)})`;
  const formattedNum = value.toLocaleString('en-IN', {
    maximumFractionDigits: 4,
  });
  return unit ? `${formattedNum} ${unit}` : formattedNum;
}

export function formatPercent(value, { signed = false, decimals = 1, fallback = 'Data unavailable' } = {}) {
  if (value === null || value === undefined) return fallback;
  if (!isValidNumber(value)) return 'Invalid value';
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : signed && value > 0 ? '+' : '';
  const d = abs >= 1000 ? 0 : decimals;
  return `${sign}${abs.toLocaleString('en-IN', {
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })}%`;
}

export function formatDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return 'Unknown date';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${String(day).padStart(2, '0')} ${MONTH_NAMES_SHORT[monthIdx]} ${year}`;
}

export function getScaleValue(valueInr, displayUnit = 'lakhs') {
  if (!isValidNumber(valueInr)) return null;
  if (displayUnit === 'crores') return Number((valueInr / 10_000_000).toFixed(4));
  if (displayUnit === 'rupees') return valueInr;
  return Number((valueInr / 100_000).toFixed(4));
}

export function getUnitLabel(displayUnit = 'lakhs') {
  if (displayUnit === 'crores') return 'Crores (₹ Cr)';
  if (displayUnit === 'rupees') return 'Rupees (₹)';
  return 'Lakhs (₹ L)';
}

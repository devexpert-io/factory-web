export interface FormatCentsOptions {
  showPositiveSign?: boolean;
}

export interface VatBreakdown {
  subtotalBaseCents: number;
  vatCents: number;
  vatRatePercent: number;
}

const NBSP = '\u00A0';

/**
 * Ensures a monetary value is a safe integer representing euro cents.
 * Prevents accidental floating-point arithmetic in billing or UI calculations.
 */
export function assertIntegerCents(value: number, fieldName = 'cents'): number {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${fieldName} must be a safe integer in cents, received: ${value}`);
  }
  return value;
}

function formatIntegerWithThousandsDot(integerPart: number): string {
  const digits = String(integerPart);
  let result = '';
  const length = digits.length;
  for (let i = 0; i < length; i += 1) {
    const remainingFromRight = length - i;
    if (i > 0 && remainingFromRight % 3 === 0) {
      result += '.';
    }
    result += digits[i];
  }
  return result;
}

/**
 * Formats integer euro cents in Spanish es-ES currency style without floating-point math.
 * Example: 49900 -> "499,00 €", 125005 -> "1.250,05 €", 0 -> "0,00 €"
 */
export function formatCentsEs(cents: number, options?: FormatCentsOptions): string {
  assertIntegerCents(cents, 'cents');

  const isNegative = cents < 0;
  const absCents = Math.abs(cents);
  const eurosPart = Math.trunc(absCents / 100);
  const centsPart = absCents % 100;

  const sign = isNegative ? '-' : options?.showPositiveSign && cents > 0 ? '+' : '';
  const formattedEuros = formatIntegerWithThousandsDot(eurosPart);
  const formattedCents = String(centsPart).padStart(2, '0');

  return `${sign}${formattedEuros},${formattedCents}${NBSP}€`;
}

/**
 * Formats integer cents as a plain Spanish decimal string suitable for form inputs.
 * Example: 49900 -> "499,00"
 */
export function centsToEurosInput(cents: number): string {
  assertIntegerCents(cents, 'cents');
  const isNegative = cents < 0;
  const absCents = Math.abs(cents);
  const eurosPart = Math.trunc(absCents / 100);
  const centsPart = String(absCents % 100).padStart(2, '0');
  return `${isNegative ? '-' : ''}${eurosPart},${centsPart}`;
}

/**
 * Parses a user-entered euro string (e.g. "499", "499,95", "1.250,50", "499.50")
 * strictly into integer cents using string manipulation (no float rounding drift).
 * Returns null if the input is invalid or negative.
 */
export function parseEurosInputToCents(raw: string): number | null {
  const cleaned = raw.replace(/\s+/g, '').replace(/€/g, '').trim();
  if (!cleaned) {
    return null;
  }
  if (cleaned.startsWith('-')) {
    return null;
  }

  let normalized = cleaned;
  const hasComma = normalized.includes(',');
  const hasDot = normalized.includes('.');

  if (hasComma && hasDot) {
    // Spanish format: 1.250,50 -> dots are thousands separators, comma is decimal
    if (normalized.lastIndexOf(',') < normalized.lastIndexOf('.')) {
      return null;
    }
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (hasComma) {
    // Only comma: decimal separator
    if (normalized.indexOf(',') !== normalized.lastIndexOf(',')) {
      return null;
    }
    normalized = normalized.replace(',', '.');
  } else if (hasDot) {
    // Only dot: check if multiple dots (thousands) or single dot
    const parts = normalized.split('.');
    if (parts.length > 2) {
      // Must be thousands grouping like 1.250.000
      if (parts.slice(1).some((segment) => segment.length !== 3)) {
        return null;
      }
      normalized = parts.join('');
    } else if (parts.length === 2 && (parts[1]?.length ?? 0) === 3 && (parts[0]?.length ?? 0) <= 3) {
      // Ambiguous like "1.250": treat as thousands in Spanish locale when 3 trailing digits
      normalized = parts.join('');
    }
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [eurosStr = '0', centsStr = ''] = normalized.split('.');
  const euros = Number.parseInt(eurosStr, 10);
  const centsPadded = centsStr.padEnd(2, '0');
  const cents = Number.parseInt(centsPadded, 10);

  const total = euros * 100 + cents;
  if (!Number.isSafeInteger(total)) {
    return null;
  }
  return total;
}

/**
 * Safely sums an array of integer cent values.
 */
export function sumCents(values: readonly number[]): number {
  let total = 0;
  for (const val of values) {
    assertIntegerCents(val, 'value');
    total += val;
    assertIntegerCents(total, 'total');
  }
  return total;
}

/**
 * Computes Spanish 21% VAT included breakdown matching factory-api legacy invoicing formula:
 * subtotal_base_cents = (total_cents * 100 + 60) / 121
 * vat_cents = total_cents - subtotal_base_cents
 */
export function calculateVatBreakdown(totalCents: number): VatBreakdown {
  assertIntegerCents(totalCents, 'totalCents');
  if (totalCents < 0) {
    throw new RangeError('totalCents cannot be negative');
  }
  const subtotalBaseCents = Math.trunc((totalCents * 100 + 60) / 121);
  const vatCents = totalCents - subtotalBaseCents;
  return {
    subtotalBaseCents,
    vatCents,
    vatRatePercent: 21,
  };
}

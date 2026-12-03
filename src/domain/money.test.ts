import { describe, expect, it } from 'vitest';
import {
  assertIntegerCents,
  calculateVatBreakdown,
  centsToEurosInput,
  formatCentsEs,
  parseEurosInputToCents,
  sumCents,
} from './money';

describe('domain/money', () => {
  it('formats standard euro cent amounts in es-ES format with non-breaking space', () => {
    expect(formatCentsEs(0)).toBe('0,00\u00A0€');
    expect(formatCentsEs(49900)).toBe('499,00\u00A0€');
    expect(formatCentsEs(99700)).toBe('997,00\u00A0€');
    expect(formatCentsEs(50316)).toBe('503,16\u00A0€');
    expect(formatCentsEs(5)).toBe('0,05\u00A0€');
  });

  it('formats thousands separators with dots for large amounts', () => {
    expect(formatCentsEs(125005)).toBe('1.250,05\u00A0€');
    expect(formatCentsEs(100000000)).toBe('1.000.000,00\u00A0€');
  });

  it('formats negative and signed positive amounts accurately', () => {
    expect(formatCentsEs(-11980)).toBe('-119,80\u00A0€');
    expect(formatCentsEs(2396, { showPositiveSign: true })).toBe('+23,96\u00A0€');
    expect(formatCentsEs(0, { showPositiveSign: true })).toBe('0,00\u00A0€');
  });

  it('rejects non-integer floating-point cent values', () => {
    expect(() => assertIntegerCents(499.99)).toThrow(RangeError);
    expect(() => formatCentsEs(10.5)).toThrow(RangeError);
    expect(() => formatCentsEs(Number.NaN)).toThrow(RangeError);
  });

  it('parses user euro inputs cleanly into integer cents without float drift', () => {
    expect(parseEurosInputToCents('499')).toBe(49900);
    expect(parseEurosInputToCents('499,00')).toBe(49900);
    expect(parseEurosInputToCents('499,5')).toBe(49950);
    expect(parseEurosInputToCents('1.250,25')).toBe(125025);
    expect(parseEurosInputToCents('997,00 €')).toBe(99700);
    expect(parseEurosInputToCents('19.99')).toBe(1999);
    expect(parseEurosInputToCents('0')).toBe(0);
  });

  it('returns null for malformed or negative euro strings', () => {
    expect(parseEurosInputToCents('')).toBeNull();
    expect(parseEurosInputToCents('-10,00')).toBeNull();
    expect(parseEurosInputToCents('12,345')).toBeNull();
    expect(parseEurosInputToCents('abc')).toBeNull();
    expect(parseEurosInputToCents('1,250.50')).toBeNull();
  });

  it('converts integer cents to Spanish decimal form input strings', () => {
    expect(centsToEurosInput(49900)).toBe('499,00');
    expect(centsToEurosInput(50316)).toBe('503,16');
    expect(centsToEurosInput(0)).toBe('0,00');
  });

  it('sums integer cent arrays safely', () => {
    expect(sumCents([16772, 16772, 16772])).toBe(50316);
    expect(sumCents([])).toBe(0);
    expect(() => sumCents([100, 12.5])).toThrow(RangeError);
  });

  it('matches canonical 21% Spanish VAT breakdown for all 4 seed invoices', () => {
    expect(calculateVatBreakdown(49900)).toEqual({
      subtotalBaseCents: 41240,
      vatCents: 8660,
      vatRatePercent: 21,
    });
    expect(calculateVatBreakdown(50316)).toEqual({
      subtotalBaseCents: 41583,
      vatCents: 8733,
      vatRatePercent: 21,
    });
    expect(calculateVatBreakdown(44900)).toEqual({
      subtotalBaseCents: 37107,
      vatCents: 7793,
      vatRatePercent: 21,
    });
    expect(calculateVatBreakdown(23920)).toEqual({
      subtotalBaseCents: 19769,
      vatCents: 4151,
      vatRatePercent: 21,
    });
  });

  it('preserves base + vat === total invariant across arbitrary cent totals', () => {
    for (const total of [0, 1, 99, 121, 1000, 37716, 64900, 99700]) {
      const { subtotalBaseCents, vatCents } = calculateVatBreakdown(total);
      expect(subtotalBaseCents + vatCents).toBe(total);
    }
  });
});

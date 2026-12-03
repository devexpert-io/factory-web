import { describe, expect, it } from 'vitest';
import {
  calculateCheckoutBreakdown,
  calculateCouponDiscount,
  calculateInstallmentSchedule,
  calculateInstallmentSurcharge,
  evaluateCoupon,
  normalizeCouponCode,
  previewThreeInstallmentPlan,
  type CouponRule,
} from './pricing';

describe('domain/pricing', () => {
  it('normalizes coupon codes by trimming whitespace and uppercasing', () => {
    expect(normalizeCouponCode('  campus20 ')).toBe('CAMPUS20');
    expect(normalizeCouponCode('Bienvenida50')).toBe('BIENVENIDA50');
  });

  it('computes percentage coupon discount with integer truncation', () => {
    expect(calculateCouponDiscount(59900, 'percentage', 20)).toBe(11980);
    expect(calculateCouponDiscount(44900, 'percentage', 20)).toBe(8980);
    expect(calculateCouponDiscount(333, 'percentage', 10)).toBe(33);
  });

  it('computes fixed_cents coupon discount capped at subtotal', () => {
    expect(calculateCouponDiscount(49900, 'fixed_cents', 5000)).toBe(5000);
    expect(calculateCouponDiscount(3000, 'fixed_cents', 5000)).toBe(3000);
  });

  it('rejects invalid coupon discount parameters', () => {
    expect(() => calculateCouponDiscount(10000, 'percentage', 0)).toThrow(RangeError);
    expect(() => calculateCouponDiscount(10000, 'percentage', 101)).toThrow(RangeError);
    expect(() => calculateCouponDiscount(-100, 'fixed_cents', 50)).toThrow(RangeError);
  });

  it('evaluates coupon rules in exact Section 6.1 validation order', () => {
    const now = '2027-02-22T12:00:00Z';

    const missing = evaluateCoupon(49900, 'NOEXISTE', null, now);
    expect(missing.valid).toBe(false);
    if (!missing.valid) {
      expect(missing.errorCode).toBe('coupon_not_found');
    }

    const inactiveRule: CouponRule = {
      code: 'INACTIVO',
      discountType: 'percentage',
      discountValue: 10,
      minOrderCents: 0,
      active: false,
      expiresAt: '2025-01-01T00:00:00Z',
    };
    const inactive = evaluateCoupon(49900, 'inactivo', inactiveRule, now);
    expect(inactive.valid).toBe(false);
    if (!inactive.valid) {
      expect(inactive.errorCode).toBe('coupon_inactive');
    }

    const expiredRule: CouponRule = {
      code: 'VERANO2025',
      discountType: 'percentage',
      discountValue: 30,
      minOrderCents: 0,
      active: true,
      maxUses: 50,
      currentUses: 50,
      expiresAt: '2025-09-01T00:00:00Z',
    };
    const expired = evaluateCoupon(49900, 'VERANO2025', expiredRule, now);
    expect(expired.valid).toBe(false);
    if (!expired.valid) {
      expect(expired.errorCode).toBe('coupon_expired');
    }

    const exhaustedRule: CouponRule = {
      code: 'LANZAMIENTO10',
      discountType: 'percentage',
      discountValue: 10,
      minOrderCents: 0,
      active: true,
      maxUses: 5,
      currentUses: 5,
      expiresAt: '2027-12-31T23:59:59Z',
    };
    const exhausted = evaluateCoupon(49900, 'LANZAMIENTO10', exhaustedRule, now);
    expect(exhausted.valid).toBe(false);
    if (!exhausted.valid) {
      expect(exhausted.errorCode).toBe('coupon_exhausted');
    }

    const minOrderRule: CouponRule = {
      code: 'BIENVENIDA50',
      discountType: 'fixed_cents',
      discountValue: 5000,
      minOrderCents: 30000,
      active: true,
      maxUses: 50,
      currentUses: 1,
      expiresAt: '2027-12-31T23:59:59Z',
    };
    const belowMin = evaluateCoupon(29900, 'BIENVENIDA50', minOrderRule, now);
    expect(belowMin.valid).toBe(false);
    if (!belowMin.valid) {
      expect(belowMin.errorCode).toBe('coupon_min_order_not_met');
    }

    const valid = evaluateCoupon(49900, 'bienvenida50', minOrderRule, now);
    expect(valid).toEqual({
      valid: true,
      normalizedCode: 'BIENVENIDA50',
      discountCents: 5000,
    });
  });

  it('computes +5% installment surcharge with half-up integer rounding', () => {
    expect(calculateInstallmentSurcharge(47920, 'single')).toBe(0);
    expect(calculateInstallmentSurcharge(47920, 'installments_3')).toBe(2396);
    expect(calculateInstallmentSurcharge(35920, 'installments_3')).toBe(1796);
    // 1010 * 5 = 5050 -> (5050 + 50) / 100 = 51 (half-up rounds up)
    expect(calculateInstallmentSurcharge(1010, 'installments_3')).toBe(51);
    // 1009 * 5 = 5045 -> (5045 + 50) / 100 = 50 (below half rounds down)
    expect(calculateInstallmentSurcharge(1009, 'installments_3')).toBe(50);
  });

  it('splits 3 installments so first installment absorbs residual cents and sum is exact', () => {
    expect(calculateInstallmentSchedule(50316, 'installments_3')).toEqual([16772, 16772, 16772]);
    expect(calculateInstallmentSchedule(10000, 'installments_3')).toEqual([3334, 3333, 3333]);
    expect(calculateInstallmentSchedule(10001, 'installments_3')).toEqual([3335, 3333, 3333]);
    expect(calculateInstallmentSchedule(49900, 'single')).toEqual([49900]);
  });

  it('matches canonical seed ord_002 (59900 + CAMPUS20 + installments_3)', () => {
    const discount = calculateCouponDiscount(59900, 'percentage', 20);
    const breakdown = calculateCheckoutBreakdown(59900, 'installments_3', discount);

    expect(breakdown).toEqual({
      subtotalCents: 59900,
      discountCents: 11980,
      netAfterDiscountCents: 47920,
      surchargeCents: 2396,
      totalCents: 50316,
      installmentAmountsCents: [16772, 16772, 16772],
    });
  });

  it('matches canonical E2E flow 4 (44900 + CAMPUS20 + installments_3)', () => {
    const discount = calculateCouponDiscount(44900, 'percentage', 20);
    const breakdown = calculateCheckoutBreakdown(44900, 'installments_3', discount);

    expect(breakdown).toEqual({
      subtotalCents: 44900,
      discountCents: 8980,
      netAfterDiscountCents: 35920,
      surchargeCents: 1796,
      totalCents: 37716,
      installmentAmountsCents: [12572, 12572, 12572],
    });
  });

  it('computes 3-installment preview for catalog cards', () => {
    const preview = previewThreeInstallmentPlan(49900);
    expect(preview).toEqual({
      firstInstallmentCents: 17465,
      regularInstallmentCents: 17465,
      surchargeCents: 2495,
      totalCents: 52395,
    });
  });
});

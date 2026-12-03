import { assertIntegerCents } from './money';

export type PaymentPlan = 'single' | 'installments_3';
export type DiscountType = 'percentage' | 'fixed_cents';

export type CouponValidationErrorCode =
  | 'coupon_not_found'
  | 'coupon_inactive'
  | 'coupon_expired'
  | 'coupon_exhausted'
  | 'coupon_min_order_not_met';

export interface CouponRule {
  code: string;
  discountType: DiscountType;
  discountValue: number;
  minOrderCents: number;
  active: boolean;
  maxUses?: number | null;
  currentUses?: number;
  expiresAt?: string | null;
}

export type CouponEvaluationResult =
  | {
      valid: true;
      normalizedCode: string;
      discountCents: number;
    }
  | {
      valid: false;
      normalizedCode: string;
      errorCode: CouponValidationErrorCode;
      reason: string;
    };

export interface CheckoutPriceBreakdown {
  subtotalCents: number;
  discountCents: number;
  netAfterDiscountCents: number;
  surchargeCents: number;
  totalCents: number;
  installmentAmountsCents: number[];
}

export interface InstallmentPreview {
  firstInstallmentCents: number;
  regularInstallmentCents: number;
  surchargeCents: number;
  totalCents: number;
}

/**
 * Normalizes a coupon code following Section 6.1: trimmed and uppercased.
 */
export function normalizeCouponCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Computes integer-cent discount for a coupon:
 * - percentage: integer division (subtotal * discountValue) / 100
 * - fixed_cents: min(discountValue, subtotal)
 */
export function calculateCouponDiscount(
  subtotalCents: number,
  discountType: DiscountType,
  discountValue: number,
): number {
  assertIntegerCents(subtotalCents, 'subtotalCents');
  assertIntegerCents(discountValue, 'discountValue');

  if (subtotalCents < 0) {
    throw new RangeError('subtotalCents cannot be negative');
  }
  if (discountValue <= 0) {
    throw new RangeError('discountValue must be greater than zero');
  }

  if (discountType === 'percentage') {
    if (discountValue > 100) {
      throw new RangeError('percentage discountValue must be between 1 and 100');
    }
    return Math.trunc((subtotalCents * discountValue) / 100);
  }

  return Math.min(discountValue, subtotalCents);
}

/**
 * Evaluates a coupon rule in the exact canonical validation order from Section 6.1.
 */
export function evaluateCoupon(
  subtotalCents: number,
  rawCode: string,
  coupon: CouponRule | null | undefined,
  nowIso: string = new Date().toISOString(),
): CouponEvaluationResult {
  assertIntegerCents(subtotalCents, 'subtotalCents');
  const normalizedCode = normalizeCouponCode(rawCode);

  if (!coupon) {
    return {
      valid: false,
      normalizedCode,
      errorCode: 'coupon_not_found',
      reason: `El cupón ${normalizedCode || '(vacío)'} no existe.`,
    };
  }

  if (!coupon.active) {
    return {
      valid: false,
      normalizedCode,
      errorCode: 'coupon_inactive',
      reason: `El cupón ${coupon.code} no está activo actualmente.`,
    };
  }

  if (coupon.expiresAt) {
    const expiresMs = Date.parse(coupon.expiresAt);
    const nowMs = Date.parse(nowIso);
    if (!Number.isNaN(expiresMs) && !Number.isNaN(nowMs) && nowMs > expiresMs) {
      return {
        valid: false,
        normalizedCode,
        errorCode: 'coupon_expired',
        reason: `El cupón ${coupon.code} ha caducado.`,
      };
    }
  }

  if (coupon.maxUses !== null && coupon.maxUses !== undefined) {
    const used = coupon.currentUses ?? 0;
    if (used >= coupon.maxUses) {
      return {
        valid: false,
        normalizedCode,
        errorCode: 'coupon_exhausted',
        reason: `El cupón ${coupon.code} ha alcanzado el límite máximo de usos.`,
      };
    }
  }

  if (subtotalCents < coupon.minOrderCents) {
    return {
      valid: false,
      normalizedCode,
      errorCode: 'coupon_min_order_not_met',
      reason: `El pedido no alcanza el importe mínimo requerido para el cupón ${coupon.code}.`,
    };
  }

  const discountCents = calculateCouponDiscount(
    subtotalCents,
    coupon.discountType,
    coupon.discountValue,
  );

  return {
    valid: true,
    normalizedCode: normalizeCouponCode(coupon.code),
    discountCents,
  };
}

/**
 * Computes installment financing surcharge in integer cents:
 * - single: 0
 * - installments_3: +5% over net_after_discount with integer half-up rounding:
 *   (netAfterDiscountCents * 5 + 50) / 100
 */
export function calculateInstallmentSurcharge(
  netAfterDiscountCents: number,
  plan: PaymentPlan,
): number {
  assertIntegerCents(netAfterDiscountCents, 'netAfterDiscountCents');
  if (netAfterDiscountCents < 0) {
    throw new RangeError('netAfterDiscountCents cannot be negative');
  }
  if (plan === 'single') {
    return 0;
  }
  return Math.trunc((netAfterDiscountCents * 5 + 50) / 100);
}

/**
 * Splits totalCents across the payment plan installments.
 * Guarantees sum(installments) === totalCents.
 * For installments_3, installment #1 absorbs the 0, 1, or 2 residual cents.
 */
export function calculateInstallmentSchedule(totalCents: number, plan: PaymentPlan): number[] {
  assertIntegerCents(totalCents, 'totalCents');
  if (totalCents < 0) {
    throw new RangeError('totalCents cannot be negative');
  }
  if (plan === 'single') {
    return [totalCents];
  }
  const base = Math.trunc(totalCents / 3);
  const remainder = totalCents % 3;
  return [base + remainder, base, base];
}

/**
 * Computes the complete integer-cent checkout breakdown matching Section 6.1.
 */
export function calculateCheckoutBreakdown(
  subtotalCents: number,
  plan: PaymentPlan,
  discountCents = 0,
): CheckoutPriceBreakdown {
  assertIntegerCents(subtotalCents, 'subtotalCents');
  assertIntegerCents(discountCents, 'discountCents');

  if (subtotalCents < 0) {
    throw new RangeError('subtotalCents cannot be negative');
  }
  if (discountCents < 0) {
    throw new RangeError('discountCents cannot be negative');
  }

  const clampedDiscount = Math.min(discountCents, subtotalCents);
  const netAfterDiscountCents = subtotalCents - clampedDiscount;
  const surchargeCents = calculateInstallmentSurcharge(netAfterDiscountCents, plan);
  const totalCents = netAfterDiscountCents + surchargeCents;
  const installmentAmountsCents = calculateInstallmentSchedule(totalCents, plan);

  return {
    subtotalCents,
    discountCents: clampedDiscount,
    netAfterDiscountCents,
    surchargeCents,
    totalCents,
    installmentAmountsCents,
  };
}

/**
 * Computes a quick 3-installment preview for catalog cards and course detail pages.
 */
export function previewThreeInstallmentPlan(priceCents: number): InstallmentPreview {
  const breakdown = calculateCheckoutBreakdown(priceCents, 'installments_3', 0);
  return {
    firstInstallmentCents: breakdown.installmentAmountsCents[0] ?? 0,
    regularInstallmentCents: breakdown.installmentAmountsCents[1] ?? 0,
    surchargeCents: breakdown.surchargeCents,
    totalCents: breakdown.totalCents,
  };
}

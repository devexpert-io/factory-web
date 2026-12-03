import { describe, expect, it } from 'vitest';
import {
  calculateProgressPercent,
  isCertificateUnlocked,
  remainingLessonsCount,
} from './progress';
import { computeInstallmentDueDates, formatDateEs, formatDateTimeEs } from './dates';

describe('domain/progress & dates', () => {
  it('calculates progress percentage matching Section 4.2 integer rounding', () => {
    expect(calculateProgressPercent(0, 0)).toBe(0);
    expect(calculateProgressPercent(0, 9)).toBe(0);
    expect(calculateProgressPercent(2, 9)).toBe(22);
    expect(calculateProgressPercent(7, 9)).toBe(78);
    expect(calculateProgressPercent(9, 9)).toBe(100);
    expect(calculateProgressPercent(1, 2)).toBe(50);
    expect(calculateProgressPercent(12, 9)).toBe(100);
  });

  it('rejects non-integer lesson counts', () => {
    expect(() => calculateProgressPercent(1.5, 9)).toThrow(RangeError);
  });

  it('unlocks certificate strictly when status is completed and progress is 100', () => {
    expect(isCertificateUnlocked('completed', 100)).toBe(true);
    expect(isCertificateUnlocked('active', 100)).toBe(false);
    expect(isCertificateUnlocked('completed', 78)).toBe(false);
    expect(isCertificateUnlocked('revoked', 100)).toBe(false);
  });

  it('calculates remaining lessons count safely', () => {
    expect(remainingLessonsCount(7, 9)).toBe(2);
    expect(remainingLessonsCount(9, 9)).toBe(0);
    expect(remainingLessonsCount(0, 0)).toBe(0);
  });

  it('computes 1-pay and 3-installment due dates (+0, +30, +60 days)', () => {
    expect(computeInstallmentDueDates('2027-02-01T10:00:00Z', 1)).toEqual(['2027-02-01']);
    expect(computeInstallmentDueDates('2027-02-01T10:00:00Z', 3)).toEqual([
      '2027-02-01',
      '2027-03-03',
      '2027-04-02',
    ]);
  });

  it('formats ISO dates and handles empty or invalid inputs gracefully', () => {
    expect(formatDateEs(null)).toBe('—');
    expect(formatDateEs('2027-02-15')).toContain('2027');
    expect(formatDateTimeEs(undefined)).toBe('—');
    expect(formatDateEs('not-a-date')).toBe('not-a-date');
  });
});

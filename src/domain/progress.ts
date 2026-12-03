/**
 * Calculates integer percentage progress matching Section 4.2:
 * - totalLessons <= 0 -> 0
 * - otherwise -> (completedLessons * 100 + floor(totalLessons / 2)) / totalLessons
 */
export function calculateProgressPercent(completedLessons: number, totalLessons: number): number {
  if (!Number.isSafeInteger(completedLessons) || !Number.isSafeInteger(totalLessons)) {
    throw new RangeError('Lesson counts must be safe integers');
  }
  if (totalLessons <= 0) {
    return 0;
  }
  const clampedCompleted = Math.min(Math.max(completedLessons, 0), totalLessons);
  return Math.trunc((clampedCompleted * 100 + Math.trunc(totalLessons / 2)) / totalLessons);
}

/**
 * Certificate unlock rule (Section 4.2):
 * Available strictly when status === 'completed' and progressPercent === 100.
 */
export function isCertificateUnlocked(status: string, progressPercent: number): boolean {
  return status === 'completed' && progressPercent === 100;
}

/**
 * Returns how many lessons remain before reaching 100%.
 */
export function remainingLessonsCount(completedLessons: number, totalLessons: number): number {
  if (totalLessons <= 0) {
    return 0;
  }
  return Math.max(0, totalLessons - Math.max(0, completedLessons));
}

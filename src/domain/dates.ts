const DATE_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const DATETIME_FORMATTER = new Intl.DateTimeFormat('es-ES', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Formats an ISO date ("2027-02-15") or ISO timestamp into Spanish short date ("15 feb 2027").
 */
export function formatDateEs(isoDate: string | null | undefined): string {
  if (!isoDate) {
    return '—';
  }
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ? new Date(`${isoDate}T00:00:00Z`)
    : new Date(isoDate);

  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return DATE_FORMATTER.format(parsed);
}

/**
 * Formats an ISO timestamp into Spanish date and time ("22 feb 2027, 19:04").
 */
export function formatDateTimeEs(isoDateTime: string | null | undefined): string {
  if (!isoDateTime) {
    return '—';
  }
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) {
    return isoDateTime;
  }
  return DATETIME_FORMATTER.format(parsed);
}

/**
 * Computes expected installment due dates (today, +30d, +60d) in YYYY-MM-DD format.
 */
export function computeInstallmentDueDates(
  baseDateIso: string,
  count: 1 | 3,
): string[] {
  const base = new Date(baseDateIso);
  if (Number.isNaN(base.getTime())) {
    return [];
  }
  const dayMs = 24 * 60 * 60 * 1000;
  const offsets = count === 1 ? [0] : [0, 30, 60];
  return offsets.map((days) => {
    const d = new Date(base.getTime() + days * dayMs);
    return d.toISOString().slice(0, 10);
  });
}

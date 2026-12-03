import type { BadgeTone, StatusPresentation } from '../domain';

export interface StatusBadgeProps {
  label: string;
  tone: BadgeTone;
  className?: string;
}

const TONE_STYLES: Record<BadgeTone, { color: string; backgroundColor: string; borderColor: string }> = {
  success: {
    color: '#15803D',
    backgroundColor: '#DCFCE7',
    borderColor: '#BBF7D0',
  },
  warning: {
    color: '#B45309',
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  info: {
    color: '#1D4ED8',
    backgroundColor: '#DBEAFE',
    borderColor: '#BFDBFE',
  },
  danger: {
    color: '#B91C1C',
    backgroundColor: '#FEE2E2',
    borderColor: '#FECACA',
  },
  neutral: {
    color: '#334155',
    backgroundColor: '#F1F5F9',
    borderColor: '#CBD5E1',
  },
};

export function StatusBadge({ label, tone, className = '' }: StatusBadgeProps) {
  const palette = TONE_STYLES[tone];
  return (
    <span
      data-tone={tone}
      style={{
        color: palette.color,
        backgroundColor: palette.backgroundColor,
        borderColor: palette.borderColor,
      }}
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-4 whitespace-nowrap ${className}`}
    >
      {label}
    </span>
  );
}

export function StatusPresentationBadge({
  meta,
  className,
}: {
  meta: StatusPresentation;
  className?: string;
}) {
  return <StatusBadge label={meta.label} tone={meta.tone} className={className} />;
}

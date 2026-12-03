export interface ProgressBarProps {
  percent: number;
  label?: string;
  showPercent?: boolean;
  className?: string;
}

export function ProgressBar({
  percent,
  label,
  showPercent = true,
  className = '',
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className={`w-full ${className}`}>
      {(label || showPercent) && (
        <div className="mb-1.5 flex items-center justify-between text-xs text-[#475569]">
          <span>{label ?? 'Progreso'}</span>
          {showPercent && (
            <span className="font-mono-code font-semibold text-[#0F172A]">{clamped}%</span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? 'Progreso del curso'}
        className="h-2 w-full overflow-hidden rounded-full bg-[#E2E8F0]"
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${clamped}%`,
            backgroundColor: clamped === 100 ? '#0D9488' : '#2563EB',
          }}
        />
      </div>
    </div>
  );
}

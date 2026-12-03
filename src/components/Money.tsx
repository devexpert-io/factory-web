import { formatCentsEs } from '../domain';

export interface MoneyProps {
  cents: number;
  mono?: boolean;
  showPositiveSign?: boolean;
  className?: string;
}

export function Money({
  cents,
  mono = false,
  showPositiveSign = false,
  className = '',
}: MoneyProps) {
  const formatted = formatCentsEs(cents, { showPositiveSign });
  return (
    <span className={`${mono ? 'font-mono-code' : 'tabular-nums'} ${className}`}>
      {formatted}
    </span>
  );
}

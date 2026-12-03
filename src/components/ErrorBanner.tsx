import { AlertCircle } from 'lucide-react';

export interface ErrorBannerProps {
  message: string;
  code?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorBanner({ message, code, onRetry, className = '' }: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={`flex flex-wrap items-start justify-between gap-3 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] px-4 py-3 text-[#B91C1C] ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="text-[14px] font-medium leading-[20px]">{message}</p>
          {code && (
            <p className="mt-0.5 font-mono-code text-[12px] text-[#991B1B]">Código: {code}</p>
          )}
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-[8px] border border-[#FCA5A5] bg-white px-3 py-1 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
        >
          Reintentar
        </button>
      )}
    </div>
  );
}

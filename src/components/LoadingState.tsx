import { Loader2 } from 'lucide-react';

export function LoadingState({ label = 'Cargando datos...' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 py-16 text-[#475569]"
    >
      <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
      <span className="text-[14px] font-medium">{label}</span>
    </div>
  );
}

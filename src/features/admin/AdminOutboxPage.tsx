import { useCallback, useEffect, useState } from 'react';
import { Code2, Mail, RefreshCw } from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type OutboxNotification,
  type OutboxStatus,
} from '../../api';
import {
  formatDateTimeEs,
  getOutboxEventLabel,
  getOutboxStatusMeta,
} from '../../domain';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  StatusPresentationBadge,
} from '../../components';

const EVENT_TYPE_OPTIONS = [
  { value: '', label: 'Todos los eventos' },
  { value: 'order.paid', label: 'order.paid · Pedido pagado' },
  { value: 'installment.paid', label: 'installment.paid · Cuota pagada' },
  { value: 'order.refunded', label: 'order.refunded · Pedido reembolsado' },
  { value: 'ticket.created', label: 'ticket.created · Ticket abierto' },
  { value: 'ticket.replied', label: 'ticket.replied · Respuesta soporte' },
] as const;

const OUTBOX_STATUS_OPTIONS: ReadonlyArray<{ value: '' | OutboxStatus; label: string }> = [
  { value: '', label: 'Todos los estados' },
  { value: 'pending', label: 'Pendiente' },
  { value: 'sent', label: 'Enviado' },
  { value: 'failed', label: 'Fallido' },
];

function formatPayloadJson(raw: string | undefined): string {
  if (!raw) {
    return '{}';
  }
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export function AdminOutboxPage() {
  const [notifications, setNotifications] = useState<OutboxNotification[]>([]);
  const [total, setTotal] = useState(0);
  const [eventTypeFilter, setEventTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | OutboxStatus>('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOutbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listOutboxNotifications({
        event_type: eventTypeFilter || undefined,
        status: statusFilter || undefined,
        limit: 50,
        offset: 0,
      });
      setNotifications(response.items);
      setTotal(response.total);
      setSelectedId((prev) => {
        if (prev && response.items.some((item) => item.id === prev)) {
          return prev;
        }
        return response.items[0]?.id ?? null;
      });
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [eventTypeFilter, statusFilter]);

  useEffect(() => {
    void loadOutbox();
  }, [loadOutbox]);

  const selectedNotification =
    notifications.find((item) => item.id === selectedId) ?? notifications[0] ?? null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[18px] font-semibold leading-[26px] tracking-[-0.01em] text-[#0F172A]">
            Visor Dev Outbox (correos simulados)
          </h2>
          <p className="text-[13px] text-[#475569]">
            Inspección en solo lectura de la tabla transaccional{' '}
            <code className="font-mono-code text-[12px] text-[#0F172A]">notifications_outbox</code>{' '}
            sin servidor SMTP externo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOutbox()}
          className="fc-btn-secondary text-[13px]"
        >
          <RefreshCw className="h-4 w-4" />
          Actualizar
        </button>
      </div>

      <div className="fc-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filtrar por tipo de evento"
            value={eventTypeFilter}
            onChange={(e) => setEventTypeFilter(e.target.value)}
            className="fc-input !w-auto min-w-[240px]"
          >
            {EVENT_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por estado de envío"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | OutboxStatus)}
            className="fc-input !w-auto min-w-[170px]"
          >
            {OUTBOX_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value || 'all'} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <span className="font-mono-code text-[12px] text-[#64748B]">
          {total} {total === 1 ? 'evento' : 'eventos'}
        </span>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadOutbox()} />}

      {loading ? (
        <LoadingState label="Cargando notificaciones del outbox..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-6 w-6" />}
          title="No hay correos en el outbox con estos filtros"
          description="Las notificaciones se generan automáticamente al completar un checkout, pagar una cuota, ejecutar un reembolso o responder un ticket."
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          {/* Lista de mensajes */}
          <div className="fc-card divide-y divide-[#E2E8F0] overflow-hidden lg:col-span-5">
            {notifications.map((item) => {
              const isSelected = selectedNotification?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`block w-full p-4 text-left transition-colors cursor-pointer ${
                    isSelected ? 'bg-[#EFF6FF]/70' : 'bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code text-[12px] font-semibold text-[#2563EB]">
                      {item.event_type}
                    </span>
                    <StatusPresentationBadge meta={getOutboxStatusMeta(item.status)} />
                  </div>
                  <p className="mt-1 text-[14px] font-semibold text-[#0F172A] line-clamp-1">
                    {item.subject}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-[#64748B]">
                    <span className="truncate">{item.recipient_email}</span>
                    <span className="shrink-0">{formatDateTimeEs(item.created_at)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Inspector de correo simulado */}
          <section className="fc-card p-6 lg:col-span-7 space-y-5">
            {selectedNotification && (
              <>
                <div className="border-b border-[#E2E8F0] pb-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#EFF6FF] px-2 py-0.5 font-mono-code text-[12px] font-semibold text-[#1D4ED8]">
                        {selectedNotification.event_type}
                      </span>
                      <span className="text-[12px] text-[#64748B]">
                        {getOutboxEventLabel(selectedNotification.event_type)}
                      </span>
                    </div>
                    <StatusPresentationBadge
                      meta={getOutboxStatusMeta(selectedNotification.status)}
                    />
                  </div>

                  <h3 className="text-[18px] font-semibold text-[#0F172A]">
                    {selectedNotification.subject}
                  </h3>

                  <dl className="grid gap-1 text-[13px] text-[#475569] sm:grid-cols-2">
                    <div>
                      <dt className="inline text-[#64748B]">Para: </dt>
                      <dd className="inline font-mono-code text-[#0F172A]">
                        {selectedNotification.recipient_email}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-[#64748B]">ID evento: </dt>
                      <dd className="inline font-mono-code text-[#0F172A]">
                        {selectedNotification.id}
                      </dd>
                    </div>
                    <div>
                      <dt className="inline text-[#64748B]">Creado: </dt>
                      <dd className="inline">{formatDateTimeEs(selectedNotification.created_at)}</dd>
                    </div>
                    {selectedNotification.processed_at && (
                      <div>
                        <dt className="inline text-[#64748B]">Procesado: </dt>
                        <dd className="inline">
                          {formatDateTimeEs(selectedNotification.processed_at)}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div>
                  <h4 className="mb-2 text-[12px] font-semibold uppercase tracking-wider text-[#64748B]">
                    Cuerpo del correo simulado
                  </h4>
                  <div className="rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-[14px] leading-[22px] text-[#0F172A] whitespace-pre-wrap">
                    {selectedNotification.body}
                  </div>
                </div>

                {selectedNotification.payload_json && (
                  <div>
                    <h4 className="mb-2 inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[#64748B]">
                      <Code2 className="h-3.5 w-3.5" />
                      Payload JSON
                    </h4>
                    <pre className="overflow-x-auto rounded-[10px] border border-[#E2E8F0] bg-[#0F172A] p-4 text-[12px] leading-[19px] text-[#F8FAFC]">
                      {formatPayloadJson(selectedNotification.payload_json)}
                    </pre>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

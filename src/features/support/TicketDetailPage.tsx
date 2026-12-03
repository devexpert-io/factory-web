import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Send, ShieldCheck } from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type TicketDetail,
  type TicketPriority,
  type TicketStatus,
} from '../../api';
import {
  formatDateTimeEs,
  getTicketCategoryLabel,
  getTicketPriorityMeta,
  getTicketStatusMeta,
  getUserRoleLabel,
  isStaffRole,
} from '../../domain';
import {
  ErrorBanner,
  LoadingState,
  StatusBadge,
  StatusPresentationBadge,
  useToast,
} from '../../components';
import { useAuth } from '../auth/AuthContext';

export function TicketDetailPage() {
  const { ticketId = '' } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [updatingMeta, setUpdatingMeta] = useState(false);

  const loadTicket = useCallback(async () => {
    if (!ticketId) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const detail = await api.getTicketDetail(ticketId);
      setTicket(detail);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    void loadTicket();
  }, [loadTicket]);

  async function handleSendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ticket || !replyBody.trim()) {
      return;
    }

    setSending(true);
    try {
      const created = await api.createTicketMessage(ticket.id, {
        body: replyBody.trim(),
      });
      setTicket((prev) => {
        if (!prev) {
          return prev;
        }
        const nextStatus: TicketStatus =
          created.is_staff && prev.status === 'open' ? 'in_progress' : prev.status;
        return {
          ...prev,
          status: nextStatus,
          messages_count: prev.messages_count + 1,
          updated_at: created.created_at,
          messages: [...prev.messages, created],
        };
      });
      setReplyBody('');
      showToast('Respuesta añadida al hilo.', 'success');
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    } finally {
      setSending(false);
    }
  }

  async function handleUpdateTicket(patch: { status?: TicketStatus; priority?: TicketPriority }) {
    if (!ticket) {
      return;
    }
    setUpdatingMeta(true);
    try {
      const updated = await api.updateTicket(ticket.id, patch);
      setTicket((prev) => (prev ? { ...prev, ...updated } : prev));
      showToast('Estado del ticket actualizado.', 'success');
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    } finally {
      setUpdatingMeta(false);
    }
  }

  if (loading) {
    return <LoadingState label="Cargando conversación..." />;
  }

  if (error || !ticket) {
    return (
      <div className="space-y-4">
        <Link to="/support" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB]">
          <ArrowLeft className="h-4 w-4" />
          Volver a soporte
        </Link>
        <ErrorBanner
          message={error ?? 'No se ha encontrado el ticket solicitado.'}
          onRetry={() => void loadTicket()}
        />
      </div>
    );
  }

  const canManage = isStaffRole(user?.role);
  const statusMeta = getTicketStatusMeta(ticket.status);
  const priorityMeta = getTicketPriorityMeta(ticket.priority);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link
        to="/support"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#2563EB]"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver a soporte
      </Link>

      <section className="fc-card p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-code text-[13px] font-semibold text-[#2563EB]">
                {ticket.ticket_number}
              </span>
              <StatusPresentationBadge meta={statusMeta} />
              <StatusPresentationBadge meta={priorityMeta} />
              <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-medium text-[#475569]">
                {getTicketCategoryLabel(ticket.category)}
              </span>
            </div>
            <h1 className="text-[22px] font-bold leading-[30px] tracking-[-0.02em] text-[#0F172A]">
              {ticket.subject}
            </h1>
            <p className="text-[13px] text-[#64748B]">
              Abierto por <strong className="text-[#475569]">{ticket.author_name}</strong> el{' '}
              {formatDateTimeEs(ticket.created_at)}
            </p>
          </div>

          {(ticket.course_id || ticket.order_id) && (
            <div className="flex flex-wrap gap-2">
              {ticket.course_id && (
                <Link
                  to={`/courses/${ticket.course_id}`}
                  className="rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF]"
                >
                  Curso: {ticket.course_id}
                </Link>
              )}
              {ticket.order_id && (
                <Link
                  to={`/orders/${ticket.order_id}`}
                  className="rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 font-mono-code text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF]"
                >
                  Pedido: {ticket.order_id}
                </Link>
              )}
            </div>
          )}
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center gap-3 border-t border-[#E2E8F0] pt-4">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B]">
              Gestión staff:
            </span>
            <select
              aria-label="Cambiar estado del ticket"
              value={ticket.status}
              disabled={updatingMeta}
              onChange={(e) =>
                void handleUpdateTicket({ status: e.target.value as TicketStatus })
              }
              className="fc-input !w-auto !py-1.5 text-[13px]"
            >
              <option value="open">Abierto</option>
              <option value="in_progress">En curso</option>
              <option value="resolved">Resuelto</option>
              <option value="closed">Cerrado</option>
            </select>

            <select
              aria-label="Cambiar prioridad del ticket"
              value={ticket.priority}
              disabled={updatingMeta}
              onChange={(e) =>
                void handleUpdateTicket({ priority: e.target.value as TicketPriority })
              }
              className="fc-input !w-auto !py-1.5 text-[13px]"
            >
              <option value="low">Prioridad baja</option>
              <option value="normal">Prioridad normal</option>
              <option value="high">Prioridad alta</option>
            </select>
          </div>
        )}
      </section>

      {/* Hilo de mensajes */}
      <section className="space-y-3">
        {ticket.messages.map((msg) => (
          <article
            key={msg.id}
            className={`rounded-[12px] border p-4 sm:p-5 ${
              msg.is_staff
                ? 'border-[#BFDBFE] bg-[#EFF6FF]/60'
                : 'border-[#E2E8F0] bg-white'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0]/80 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-semibold text-[#0F172A]">
                  {msg.author_name}
                </span>
                {msg.is_staff ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#DBEAFE] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                    <ShieldCheck className="h-3 w-3" />
                    Staff · {getUserRoleLabel(msg.author_role)}
                  </span>
                ) : (
                  <StatusBadge label="Alumna" tone="neutral" />
                )}
              </div>
              <time className="text-[12px] text-[#64748B]">
                {formatDateTimeEs(msg.created_at)}
              </time>
            </div>
            <p className="mt-3 text-[14px] leading-[22px] text-[#334155] whitespace-pre-wrap">
              {msg.body}
            </p>
          </article>
        ))}
      </section>

      {/* Formulario de respuesta */}
      <section className="fc-card p-5">
        {ticket.status === 'closed' ? (
          <p className="text-[13px] text-[#64748B]">
            Este ticket está cerrado. Si necesitas ayuda adicional, abre un nuevo ticket desde la
            bandeja de soporte.
          </p>
        ) : (
          <form onSubmit={(e) => void handleSendMessage(e)} className="space-y-3">
            <label
              htmlFor="ticket-reply"
              className="block text-[13px] font-semibold text-[#0F172A]"
            >
              Añadir respuesta
            </label>
            <textarea
              id="ticket-reply"
              rows={3}
              required
              maxLength={4000}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder="Escribe tu mensaje..."
              className="fc-input"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sending || !replyBody.trim()}
                className="fc-btn-primary"
              >
                <Send className="h-4 w-4" />
                {sending ? 'Enviando...' : 'Enviar mensaje'}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

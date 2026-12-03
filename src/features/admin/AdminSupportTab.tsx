import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, MessageSquarePlus } from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type TicketCategory,
  type TicketStatus,
  type TicketSummary,
} from '../../api';
import {
  formatDateTimeEs,
  getTicketCategoryLabel,
  getTicketPriorityMeta,
  getTicketStatusMeta,
} from '../../domain';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  StatusPresentationBadge,
  useToast,
} from '../../components';

export function AdminSupportTab() {
  const { showToast } = useToast();

  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | TicketStatus>('');
  const [categoryFilter, setCategoryFilter] = useState<'' | TicketCategory>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick reply modal
  const [replyTicket, setReplyTicket] = useState<TicketSummary | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listTickets({
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
      });
      setTickets(response.items);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, categoryFilter]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  async function handleStatusChange(ticket: TicketSummary, nextStatus: TicketStatus) {
    try {
      const updated = await api.updateTicket(ticket.id, { status: nextStatus });
      setTickets((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showToast(`Ticket ${updated.ticket_number} actualizado.`, 'success');
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    }
  }

  async function handleQuickReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!replyTicket || !replyText.trim()) {
      return;
    }
    setSendingReply(true);
    try {
      await api.createTicketMessage(replyTicket.id, { body: replyText.trim() });
      showToast(`Respuesta enviada en ${replyTicket.ticket_number}.`, 'success');
      setReplyTicket(null);
      setReplyText('');
      void loadTickets();
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    } finally {
      setSendingReply(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="fc-card p-4 flex flex-wrap items-center gap-3">
        <select
          aria-label="Filtrar cola por estado"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | TicketStatus)}
          className="fc-input !w-auto min-w-[180px]"
        >
          <option value="">Todos los estados</option>
          <option value="open">Abierto</option>
          <option value="in_progress">En curso</option>
          <option value="resolved">Resuelto</option>
          <option value="closed">Cerrado</option>
        </select>

        <select
          aria-label="Filtrar cola por categoría"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as '' | TicketCategory)}
          className="fc-input !w-auto min-w-[180px]"
        >
          <option value="">Todas las categorías</option>
          <option value="billing">Facturación</option>
          <option value="technical">Técnico</option>
          <option value="content">Contenido</option>
          <option value="certificate">Certificado</option>
          <option value="other">Otro</option>
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadTickets()} />}

      {loading ? (
        <LoadingState label="Cargando cola de soporte..." />
      ) : tickets.length === 0 ? (
        <EmptyState
          title="No hay tickets en esta vista"
          description="No existen consultas registradas para los filtros seleccionados."
        />
      ) : (
        <div className="fc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F1F5F9] text-[12px] font-semibold uppercase tracking-wider text-[#475569]">
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Asunto / Autora</th>
                  <th className="px-4 py-3">Categoría / Prioridad</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {tickets.map((ticket) => (
                  <tr key={ticket.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5 align-top">
                      <Link
                        to={`/support/${ticket.id}`}
                        className="font-mono-code font-semibold text-[#2563EB] hover:underline"
                      >
                        {ticket.ticket_number}
                      </Link>
                      <div className="text-[12px] text-[#64748B]">
                        {formatDateTimeEs(ticket.updated_at)}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-semibold text-[#0F172A]">{ticket.subject}</p>
                      <p className="text-[12px] text-[#64748B]">
                        {ticket.author_name} · {ticket.messages_count}{' '}
                        {ticket.messages_count === 1 ? 'mensaje' : 'mensajes'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-xs font-medium text-[#475569]">
                          {getTicketCategoryLabel(ticket.category)}
                        </span>
                        <StatusPresentationBadge meta={getTicketPriorityMeta(ticket.priority)} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-2">
                        <StatusPresentationBadge meta={getTicketStatusMeta(ticket.status)} />
                        <select
                          aria-label={`Estado de ${ticket.ticket_number}`}
                          value={ticket.status}
                          onChange={(e) =>
                            void handleStatusChange(ticket, e.target.value as TicketStatus)
                          }
                          className="fc-input !w-auto !py-1 !px-2 text-[12px]"
                        >
                          <option value="open">Abierto</option>
                          <option value="in_progress">En curso</option>
                          <option value="resolved">Resuelto</option>
                          <option value="closed">Cerrado</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      <div className="flex items-center justify-end gap-1.5">
                        {ticket.status !== 'closed' && (
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTicket(ticket);
                              setReplyText('');
                            }}
                            className="fc-btn-secondary !px-2.5 !py-1.5 text-[12px]"
                          >
                            <MessageSquarePlus className="h-3.5 w-3.5" />
                            Responder
                          </button>
                        )}
                        <Link
                          to={`/support/${ticket.id}`}
                          className="fc-btn-secondary !px-2.5 !py-1.5 text-[12px]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Hilo
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(replyTicket)}
        onClose={() => setReplyTicket(null)}
        title={replyTicket ? `Responder a ${replyTicket.ticket_number}` : 'Responder ticket'}
        description={replyTicket?.subject}
      >
        <form onSubmit={(e) => void handleQuickReply(e)} className="space-y-4">
          <textarea
            rows={4}
            required
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Escribe tu respuesta como staff (los tickets abiertos pasarán automáticamente a «En curso» y se registrará un evento en el outbox)..."
            className="fc-input"
          />
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setReplyTicket(null)}
              className="fc-btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={sendingReply || !replyText.trim()} className="fc-btn-primary">
              {sendingReply ? 'Enviando...' : 'Enviar respuesta'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

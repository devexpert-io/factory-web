import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LifeBuoy, MessageSquare, Plus } from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type CourseSummary,
  type OrderSummary,
  type TicketCategory,
  type TicketPriority,
  type TicketStatus,
  type TicketSummary,
} from '../../api';
import {
  formatDateTimeEs,
  getTicketCategoryLabel,
  getTicketPriorityMeta,
  getTicketStatusMeta,
  isStaffRole,
} from '../../domain';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  StatusPresentationBadge,
  useToast,
} from '../../components';
import { useAuth } from '../auth/AuthContext';

const STATUS_OPTIONS: ReadonlyArray<{ value: '' | TicketStatus; label: string }> = [
  { value: '', label: 'Todos los estados' },
  { value: 'open', label: 'Abierto' },
  { value: 'in_progress', label: 'En curso' },
  { value: 'resolved', label: 'Resuelto' },
  { value: 'closed', label: 'Cerrado' },
];

const CATEGORY_OPTIONS: ReadonlyArray<{ value: TicketCategory; label: string }> = [
  { value: 'technical', label: 'Técnico' },
  { value: 'billing', label: 'Facturación' },
  { value: 'content', label: 'Contenido' },
  { value: 'certificate', label: 'Certificado' },
  { value: 'other', label: 'Otro' },
];

const PRIORITY_OPTIONS: ReadonlyArray<{ value: TicketPriority; label: string }> = [
  { value: 'low', label: 'Baja' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'Alta' },
];

export function SupportPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | TicketStatus>('');
  const [categoryFilter, setCategoryFilter] = useState<'' | TicketCategory>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<TicketCategory>('technical');
  const [priority, setPriority] = useState<TicketPriority>('normal');
  const [courseId, setCourseId] = useState('');
  const [orderId, setOrderId] = useState('');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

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

  async function openCreateModal() {
    setCreateOpen(true);
    setCreateError(null);
    try {
      const [coursesRes, ordersRes] = await Promise.all([api.listCourses(), api.listOrders()]);
      setCourses(coursesRes.items);
      setOrders(ordersRes.items);
    } catch {
      // Optional selectors: ignore if unable to preload
    }
  }

  async function handleCreateSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);

    if (subject.trim().length < 4) {
      setCreateError('El asunto debe tener al menos 4 caracteres.');
      return;
    }
    if (message.trim().length < 5) {
      setCreateError('Describe tu consulta con al menos 5 caracteres.');
      return;
    }

    setCreating(true);
    try {
      const created = await api.createTicket({
        subject: subject.trim(),
        category,
        priority,
        course_id: courseId || null,
        order_id: orderId || null,
        message: message.trim(),
      });
      showToast(`Ticket ${created.ticket_number} creado correctamente.`, 'success');
      setCreateOpen(false);
      setSubject('');
      setMessage('');
      setCourseId('');
      setOrderId('');
      navigate(`/support/${created.id}`);
    } catch (err) {
      setCreateError(getReadableErrorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  const staffView = isStaffRole(user?.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#0F172A]">
            {staffView ? 'Soporte · Bandeja de consultas' : 'Soporte y consultas'}
          </h1>
          <p className="mt-1 text-[14px] text-[#475569]">
            {staffView
              ? 'Gestiona y responde los hilos abiertos por las alumnas del campus.'
              : 'Abre un ticket vinculado a un curso o pedido y conversa directamente con el equipo.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void openCreateModal()}
          className="fc-btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Nuevo ticket
        </button>
      </div>

      <section className="fc-card p-4 flex flex-wrap items-center gap-3">
        <select
          aria-label="Filtrar por estado"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | TicketStatus)}
          className="fc-input !w-auto min-w-[180px]"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value || 'all'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por categoría"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as '' | TicketCategory)}
          className="fc-input !w-auto min-w-[180px]"
        >
          <option value="">Todas las categorías</option>
          {CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </section>

      {error && <ErrorBanner message={error} onRetry={() => void loadTickets()} />}

      {loading ? (
        <LoadingState label="Cargando tickets de soporte..." />
      ) : tickets.length === 0 ? (
        <EmptyState
          icon={<LifeBuoy className="h-6 w-6" />}
          title="No hay tickets con los filtros actuales"
          description="Si tienes dudas técnicas, sobre cuotas, facturas o certificados, abre un nuevo ticket."
          action={
            <button
              type="button"
              onClick={() => void openCreateModal()}
              className="fc-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Abrir primer ticket
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {tickets.map((ticket) => {
            const statusMeta = getTicketStatusMeta(ticket.status);
            const priorityMeta = getTicketPriorityMeta(ticket.priority);

            return (
              <Link
                key={ticket.id}
                to={`/support/${ticket.id}`}
                className="fc-card block p-4 sm:p-5 transition-all hover:border-[#2563EB] hover:shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-[12px] font-semibold text-[#2563EB]">
                        {ticket.ticket_number}
                      </span>
                      <StatusPresentationBadge meta={statusMeta} />
                      <StatusPresentationBadge meta={priorityMeta} />
                      <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                        {getTicketCategoryLabel(ticket.category)}
                      </span>
                    </div>
                    <h2 className="text-[15px] font-semibold text-[#0F172A]">{ticket.subject}</h2>
                    <p className="text-[12px] text-[#64748B]">
                      Autor: <strong className="text-[#475569]">{ticket.author_name}</strong> ·
                      Actualizado {formatDateTimeEs(ticket.updated_at)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 rounded-[8px] bg-[#F8FAFC] border border-[#E2E8F0] px-2.5 py-1.5 text-[12px] font-semibold text-[#475569] tabular-nums">
                    <MessageSquare className="h-3.5 w-3.5 text-[#64748B]" />
                    {ticket.messages_count}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Abrir ticket de soporte"
        description="Cuéntanos en qué podemos ayudarte. Puedes vincular un curso o un pedido si aplica."
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-4">
          {createError && <ErrorBanner message={createError} />}

          <div>
            <label
              htmlFor="ticket-subject"
              className="mb-1 block text-[13px] font-medium text-[#0F172A]"
            >
              Asunto
            </label>
            <input
              id="ticket-subject"
              type="text"
              required
              minLength={4}
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ej. Consulta sobre el calendario de la tercera cuota"
              className="fc-input"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ticket-category"
                className="mb-1 block text-[13px] font-medium text-[#0F172A]"
              >
                Categoría
              </label>
              <select
                id="ticket-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className="fc-input"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ticket-priority"
                className="mb-1 block text-[13px] font-medium text-[#0F172A]"
              >
                Prioridad
              </label>
              <select
                id="ticket-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="fc-input"
              >
                {PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="ticket-course"
                className="mb-1 block text-[13px] font-medium text-[#0F172A]"
              >
                Curso relacionado (opcional)
              </label>
              <select
                id="ticket-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="fc-input"
              >
                <option value="">Ninguno</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="ticket-order"
                className="mb-1 block text-[13px] font-medium text-[#0F172A]"
              >
                Pedido relacionado (opcional)
              </label>
              <select
                id="ticket-order"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="fc-input"
              >
                <option value="">Ninguno</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.order_number} · {o.course_title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="ticket-message"
              className="mb-1 block text-[13px] font-medium text-[#0F172A]"
            >
              Mensaje
            </label>
            <textarea
              id="ticket-message"
              required
              rows={4}
              minLength={5}
              maxLength={4000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Explica los detalles de tu duda o incidencia..."
              className="fc-input"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="fc-btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={creating} className="fc-btn-primary">
              {creating ? 'Enviando...' : 'Crear ticket'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

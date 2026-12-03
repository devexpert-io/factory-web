import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Euro,
  GraduationCap,
  LifeBuoy,
  Mail,
  RotateCcw,
} from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type EnrollmentSummary,
  type OrderSummary,
  type OutboxNotification,
  type TicketSummary,
} from '../../api';
import {
  formatDateTimeEs,
  getOrderStatusMeta,
  getOutboxEventLabel,
  getOutboxStatusMeta,
  sumCents,
} from '../../domain';
import {
  ErrorBanner,
  LoadingState,
  Money,
  StatusPresentationBadge,
} from '../../components';

export function AdminDashboardPage() {
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [enrollments, setEnrollments] = useState<EnrollmentSummary[]>([]);
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [outbox, setOutbox] = useState<OutboxNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [ordersRes, enrollmentsRes, ticketsRes, outboxRes] = await Promise.all([
        api.listOrders(),
        api.listEnrollments(),
        api.listTickets(),
        api.listOutboxNotifications({ limit: 5, offset: 0 }),
      ]);
      setOrders(ordersRes.items);
      setEnrollments(enrollmentsRes.items);
      setTickets(ticketsRes.items);
      setOutbox(outboxRes.items);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return <LoadingState label="Calculando métricas de administración..." />;
  }

  if (error) {
    return <ErrorBanner message={error} onRetry={() => void loadDashboard()} />;
  }

  const grossPaidCents = sumCents(orders.map((o) => o.paid_cents));
  const totalRefundedCents = sumCents(orders.map((o) => o.refunded_cents));
  const netRevenueCents = grossPaidCents - totalRefundedCents;

  const activeEnrollmentsCount = enrollments.filter(
    (e) => e.status === 'active' || e.status === 'completed',
  ).length;
  const completedEnrollmentsCount = enrollments.filter((e) => e.status === 'completed').length;
  const refundedOrdersCount = orders.filter((o) => o.status === 'refunded').length;
  const openTicketsCount = tickets.filter(
    (t) => t.status === 'open' || t.status === 'in_progress',
  ).length;

  return (
    <div className="space-y-6">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="fc-card p-5">
          <div className="flex items-center justify-between text-[#475569]">
            <span className="text-[13px] font-medium">Ingresos netos</span>
            <Euro className="h-4 w-4 text-[#2563EB]" />
          </div>
          <div className="mt-2 text-[24px] font-bold tracking-[-0.02em] text-[#0F172A]">
            <Money cents={netRevenueCents} mono />
          </div>
          <p className="mt-1 text-[12px] text-[#64748B]">
            Bruto cobrado: <Money cents={grossPaidCents} mono />
          </p>
        </div>

        <div className="fc-card p-5">
          <div className="flex items-center justify-between text-[#475569]">
            <span className="text-[13px] font-medium">Matrículas activas</span>
            <GraduationCap className="h-4 w-4 text-[#0D9488]" />
          </div>
          <div className="mt-2 font-mono-code text-[24px] font-bold text-[#0F172A]">
            {activeEnrollmentsCount}
          </div>
          <p className="mt-1 text-[12px] text-[#64748B]">
            {completedEnrollmentsCount} completadas al 100 %
          </p>
        </div>

        <div className="fc-card p-5">
          <div className="flex items-center justify-between text-[#475569]">
            <span className="text-[13px] font-medium">Pedidos reembolsados</span>
            <RotateCcw className="h-4 w-4 text-[#64748B]" />
          </div>
          <div className="mt-2 font-mono-code text-[24px] font-bold text-[#0F172A]">
            {refundedOrdersCount}
          </div>
          <p className="mt-1 text-[12px] text-[#64748B]">
            Importe devuelto: <Money cents={totalRefundedCents} mono />
          </p>
        </div>

        <div className="fc-card p-5">
          <div className="flex items-center justify-between text-[#475569]">
            <span className="text-[13px] font-medium">Tickets abiertos</span>
            <LifeBuoy className="h-4 w-4 text-[#B45309]" />
          </div>
          <div className="mt-2 font-mono-code text-[24px] font-bold text-[#0F172A]">
            {openTicketsCount}
          </div>
          <p className="mt-1 text-[12px] text-[#64748B]">
            De un total de {tickets.length} tickets registrados
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="fc-card p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">Últimos pedidos</h2>
            <Link
              to="/admin/orders"
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              Ver todos
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {orders.slice(0, 5).map((order) => (
              <div
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-[13px]"
              >
                <div className="min-w-0">
                  <Link
                    to={`/orders/${order.id}`}
                    className="font-mono-code font-semibold text-[#2563EB] hover:underline"
                  >
                    {order.order_number}
                  </Link>
                  <p className="text-[#0F172A] font-medium truncate">{order.course_title}</p>
                  <p className="text-[12px] text-[#64748B]">{order.buyer_name}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Money cents={order.paid_cents} mono className="font-semibold text-[#0F172A]" />
                  <StatusPresentationBadge meta={getOrderStatusMeta(order.status)} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="fc-card p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="inline-flex items-center gap-2 text-[16px] font-semibold text-[#0F172A]">
              <Mail className="h-4 w-4 text-[#2563EB]" />
              Últimos eventos Outbox
            </h2>
            <Link
              to="/admin/outbox"
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              Abrir visor
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#E2E8F0]">
            {outbox.map((item) => (
              <div key={item.id} className="py-3 text-[13px] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-code text-[12px] font-semibold text-[#0F172A]">
                    {getOutboxEventLabel(item.event_type)}
                  </span>
                  <StatusPresentationBadge meta={getOutboxStatusMeta(item.status)} />
                </div>
                <p className="text-[#334155] truncate">{item.subject}</p>
                <p className="text-[12px] text-[#64748B]">
                  {item.recipient_email} · {formatDateTimeEs(item.created_at)}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

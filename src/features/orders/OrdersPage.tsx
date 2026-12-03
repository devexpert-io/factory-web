import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Receipt, Tag } from 'lucide-react';
import { api, getReadableErrorMessage, type OrderStatus, type OrderSummary } from '../../api';
import {
  formatDateEs,
  getOrderStatusMeta,
  getPaymentPlanLabel,
} from '../../domain';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  Money,
  StatusPresentationBadge,
} from '../../components';
import { useAuth } from '../auth/AuthContext';

const ORDER_FILTERS: ReadonlyArray<{ value: '' | OrderStatus; label: string }> = [
  { value: '', label: 'Todos' },
  { value: 'paid', label: 'Pagados' },
  { value: 'partially_paid', label: 'Pago parcial' },
  { value: 'refunded', label: 'Reembolsados' },
  { value: 'failed', label: 'Fallidos' },
];

export function OrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listOrders({
        status: statusFilter || undefined,
      });
      setOrders(response.items);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const isAdmin = user?.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#0F172A]">
            {isAdmin ? 'Pedidos de la academia' : 'Mis pedidos y facturas'}
          </h1>
          <p className="mt-1 text-[14px] text-[#475569]">
            Consulta el estado de tus pagos, abona cuotas programadas y descarga tus facturas con
            IVA desglosado.
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar pedidos por estado">
          {ORDER_FILTERS.map((opt) => (
            <button
              key={opt.value || 'all'}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === opt.value
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadOrders()} />}

      {loading ? (
        <LoadingState label="Cargando historial de pedidos..." />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-6 w-6" />}
          title="No hay pedidos en esta vista"
          description="Cuando te matricules en un curso aparecerá aquí su recibo, calendario de cuotas y factura."
          action={
            <Link to="/" className="fc-btn-primary">
              Ver catálogo de cursos
            </Link>
          }
        />
      ) : (
        <div className="fc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F1F5F9] text-[12px] font-semibold uppercase tracking-wider text-[#475569]">
                  <th className="px-4 py-3">Pedido</th>
                  <th className="px-4 py-3">Curso y edición</th>
                  {isAdmin && <th className="px-4 py-3">Alumna</th>}
                  <th className="px-4 py-3">Plan / Cupón</th>
                  <th className="px-4 py-3 text-right">Pagado / Total</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {orders.map((order) => {
                  const statusMeta = getOrderStatusMeta(order.status);
                  return (
                    <tr key={order.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-4 py-3.5 align-top">
                        <Link
                          to={`/orders/${order.id}`}
                          className="font-mono-code font-semibold text-[#2563EB] hover:underline"
                        >
                          {order.order_number}
                        </Link>
                        <div className="mt-0.5 text-[12px] text-[#64748B]">
                          {formatDateEs(order.created_at)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-semibold text-[#0F172A]">{order.course_title}</p>
                        <p className="text-[12px] text-[#64748B]">{order.edition_name}</p>
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3.5 align-top">
                          <p className="font-medium text-[#0F172A]">{order.buyer_name}</p>
                          <p className="text-[12px] text-[#64748B]">{order.buyer_email}</p>
                        </td>
                      )}
                      <td className="px-4 py-3.5 align-top">
                        <span className="text-[#334155]">
                          {getPaymentPlanLabel(order.payment_plan)}
                        </span>
                        {order.coupon_code && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono-code text-[11px] font-semibold text-[#1D4ED8]">
                            <Tag className="h-3 w-3" />
                            {order.coupon_code}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="font-semibold text-[#0F172A]">
                          <Money cents={order.paid_cents} mono />
                        </div>
                        <div className="text-[12px] text-[#64748B]">
                          de <Money cents={order.total_cents} mono />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <StatusPresentationBadge meta={statusMeta} />
                      </td>
                      <td className="px-4 py-3.5 text-right align-top">
                        <Link
                          to={`/orders/${order.id}`}
                          className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                        >
                          Detalle
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, RotateCcw, Search, Tag } from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type OrderStatus,
  type OrderSummary,
} from '../../api';
import {
  formatDateEs,
  getOrderStatusMeta,
  getPaymentPlanLabel,
} from '../../domain';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  Money,
  StatusPresentationBadge,
  useToast,
} from '../../components';

const STATUS_OPTIONS: ReadonlyArray<{ value: '' | OrderStatus; label: string }> = [
  { value: '', label: 'Todos los estados' },
  { value: 'paid', label: 'Pagados' },
  { value: 'partially_paid', label: 'Pago parcial' },
  { value: 'refunded', label: 'Reembolsados' },
  { value: 'failed', label: 'Fallidos' },
];

export function AdminOrdersTab() {
  const { showToast } = useToast();

  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Full refund modal (Día 0: full refund ONLY)
  const [refundTarget, setRefundTarget] = useState<OrderSummary | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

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

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return orders;
    }
    return orders.filter(
      (order) =>
        order.order_number.toLowerCase().includes(q) ||
        order.buyer_name.toLowerCase().includes(q) ||
        order.buyer_email.toLowerCase().includes(q) ||
        order.course_title.toLowerCase().includes(q),
    );
  }, [orders, searchQuery]);

  async function handleConfirmFullRefund() {
    if (!refundTarget) {
      return;
    }
    setSubmittingRefund(true);
    try {
      const updated = await api.fullRefundOrder(refundTarget.id, {
        reason: refundReason.trim() || undefined,
      });
      setOrders((prev) =>
        prev.map((item) =>
          item.id === updated.id
            ? {
                ...item,
                status: updated.status,
                refunded_cents: updated.refunded_cents,
                refundable_cents: updated.refundable_cents,
                can_full_refund: updated.can_full_refund,
                refund_reason: updated.refund_reason,
                refunded_at: updated.refunded_at,
              }
            : item,
        ),
      );
      showToast(
        `Reembolso total aplicado al pedido ${updated.order_number}. Matrícula revocada.`,
        'success',
      );
      setRefundTarget(null);
      setRefundReason('');
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    } finally {
      setSubmittingRefund(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="fc-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nº pedido, alumna, email o curso..."
            aria-label="Buscar pedidos"
            className="fc-input !pl-9"
          />
        </div>

        <select
          aria-label="Filtrar pedidos por estado"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as '' | OrderStatus)}
          className="fc-input !w-auto min-w-[180px]"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value || 'all'} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadOrders()} />}

      {loading ? (
        <LoadingState label="Cargando pedidos globales..." />
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          title="No hay pedidos que coincidan"
          description="Ajusta el estado o el término de búsqueda para ver otros pedidos."
        />
      ) : (
        <div className="fc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F1F5F9] text-[12px] font-semibold uppercase tracking-wider text-[#475569]">
                  <th className="px-4 py-3">Pedido</th>
                  <th className="px-4 py-3">Comprador</th>
                  <th className="px-4 py-3">Curso / Plan</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Pagado / Total</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <Link
                        to={`/orders/${order.id}`}
                        className="font-mono-code font-semibold whitespace-nowrap text-[#2563EB] hover:underline"
                      >
                        {order.order_number}
                      </Link>
                      <div className="text-[12px] text-[#64748B]">
                        {formatDateEs(order.created_at)}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-[#0F172A]">{order.buyer_name}</p>
                      <p className="text-[12px] text-[#64748B]">{order.buyer_email}</p>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-[#0F172A]">{order.course_title}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[#64748B]">
                        <span>{getPaymentPlanLabel(order.payment_plan)}</span>
                        {order.coupon_code && (
                          <span className="inline-flex items-center gap-1 rounded bg-[#EFF6FF] px-1.5 py-0.5 font-mono-code text-[11px] font-semibold text-[#1D4ED8]">
                            <Tag className="h-3 w-3" />
                            {order.coupon_code}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 text-right align-top whitespace-nowrap">
                      <div className="font-semibold text-[#0F172A]">
                        <Money cents={order.paid_cents} mono />
                      </div>
                      <div className="text-[12px] text-[#64748B]">
                        de <Money cents={order.total_cents} mono />
                      </div>
                      {order.refunded_cents > 0 && (
                        <div className="text-[11px] text-[#B91C1C]">
                          Reemb. <Money cents={order.refunded_cents} mono />
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <StatusPresentationBadge meta={getOrderStatusMeta(order.status)} />
                    </td>

                    <td className="px-4 py-3.5 text-right align-top whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/orders/${order.id}`}
                          className="fc-btn-secondary whitespace-nowrap !px-2.5 !py-1.5 text-[12px]"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          Detalle
                        </Link>
                        {order.can_full_refund && (
                          <button
                            type="button"
                            onClick={() => {
                              setRefundTarget(order);
                              setRefundReason('');
                            }}
                            className="fc-btn-danger whitespace-nowrap !px-2.5 !py-1.5 text-[12px]"
                          >
                            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                            Reembolso total
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de confirmación de Reembolso total (Día 0: solo reembolso íntegro) */}
      <Modal
        open={Boolean(refundTarget)}
        onClose={() => {
          if (!submittingRefund) {
            setRefundTarget(null);
          }
        }}
        title={
          refundTarget ? `Reembolso total · ${refundTarget.order_number}` : 'Reembolso total'
        }
        description="Devuelve el 100 % del importe cobrado, cancela cuotas programadas y revoca la matrícula."
        footer={
          <>
            <button
              type="button"
              disabled={submittingRefund}
              onClick={() => setRefundTarget(null)}
              className="fc-btn-secondary"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={submittingRefund}
              onClick={() => void handleConfirmFullRefund()}
              className="fc-btn-danger"
            >
              {submittingRefund ? 'Procesando...' : 'Confirmar reembolso total'}
            </button>
          </>
        }
      >
        {refundTarget && (
          <div className="space-y-4">
            <div className="rounded-[8px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-[13px] text-[#B91C1C]">
              Se reembolsarán{' '}
              <strong className="font-mono-code">
                <Money cents={refundTarget.refundable_cents} mono />
              </strong>{' '}
              a <strong>{refundTarget.buyer_name}</strong> por el curso{' '}
              <strong>{refundTarget.course_title}</strong>.
            </div>

            <div>
              <label
                htmlFor="admin-refund-reason"
                className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
              >
                Motivo del reembolso
              </label>
              <textarea
                id="admin-refund-reason"
                rows={3}
                maxLength={500}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Ej. Desistimiento solicitado por la alumna"
                className="fc-input"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

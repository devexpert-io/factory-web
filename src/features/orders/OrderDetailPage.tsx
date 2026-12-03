import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  RotateCcw,
  Tag,
} from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type OrderDetail,
  type PaymentInstallment,
} from '../../api';
import {
  formatDateEs,
  formatDateTimeEs,
  getInstallmentStatusMeta,
  getOrderStatusMeta,
  getPaymentPlanLabel,
} from '../../domain';
import {
  ErrorBanner,
  LoadingState,
  Modal,
  Money,
  StatusPresentationBadge,
  useToast,
} from '../../components';
import { useAuth } from '../auth/AuthContext';

export function OrderDetailPage() {
  const { orderId = '' } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payingInstallmentNumber, setPayingInstallmentNumber] = useState<number | null>(null);

  // Invoice modal state
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invoiceText, setInvoiceText] = useState('');
  const [invoiceFilename, setInvoiceFilename] = useState('');
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [invoiceError, setInvoiceError] = useState<string | null>(null);

  // Admin full refund modal (Día 0: full refund ONLY)
  const [refundModalOpen, setRefundModalOpen] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const loadOrder = useCallback(async () => {
    if (!orderId) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const detail = await api.getOrderDetail(orderId);
      setOrder(detail);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  async function handlePayInstallment(installment: PaymentInstallment) {
    if (!order) {
      return;
    }
    setPayingInstallmentNumber(installment.installment_number);
    try {
      const updated = await api.payInstallment(order.id, installment.installment_number, {
        payment_token: 'tok_ok',
      });
      setOrder(updated);
      showToast(
        `Cuota #${installment.installment_number} pagada correctamente.`,
        'success',
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    } finally {
      setPayingInstallmentNumber(null);
    }
  }

  async function handleOpenInvoice() {
    if (!order) {
      return;
    }
    setInvoiceModalOpen(true);
    setLoadingInvoice(true);
    setInvoiceError(null);
    try {
      const result = await api.getOrderInvoice(order.id);
      setInvoiceText(result.content);
      setInvoiceFilename(
        result.filename ?? `factura-${order.invoice_number ?? order.order_number}.txt`,
      );
    } catch (err) {
      setInvoiceError(getReadableErrorMessage(err));
    } finally {
      setLoadingInvoice(false);
    }
  }

  function handleDownloadInvoiceFile() {
    if (!invoiceText) {
      return;
    }
    const blob = new Blob([invoiceText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = invoiceFilename || 'factura.txt';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleConfirmFullRefund() {
    if (!order) {
      return;
    }
    setSubmittingRefund(true);
    try {
      const updated = await api.fullRefundOrder(order.id, {
        reason: refundReason.trim() || undefined,
      });
      setOrder(updated);
      setRefundModalOpen(false);
      setRefundReason('');
      showToast(
        `Reembolso total ejecutado para ${updated.order_number}. Matrícula revocada.`,
        'success',
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    } finally {
      setSubmittingRefund(false);
    }
  }

  if (loading) {
    return <LoadingState label="Cargando detalle del pedido..." />;
  }

  if (error || !order) {
    return (
      <div className="space-y-4">
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB]">
          <ArrowLeft className="h-4 w-4" />
          Volver a pedidos
        </Link>
        <ErrorBanner
          message={error ?? 'No se ha encontrado el pedido solicitado.'}
          onRetry={() => void loadOrder()}
        />
      </div>
    );
  }

  const orderStatusMeta = getOrderStatusMeta(order.status);
  const canDownloadInvoice =
    Boolean(order.invoice_number) ||
    order.status === 'paid' ||
    order.status === 'partially_paid' ||
    order.status === 'refunded';
  const showAdminFullRefund = user?.role === 'admin' && order.can_full_refund;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/orders"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a pedidos
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {order.enrollment_id && (
            <Link
              to={`/campus/${order.enrollment_id}`}
              className="fc-btn-secondary text-[13px]"
            >
              <GraduationCap className="h-4 w-4" />
              Ir a la matrícula
            </Link>
          )}
          {canDownloadInvoice && (
            <button
              type="button"
              onClick={() => void handleOpenInvoice()}
              className="fc-btn-secondary text-[13px]"
            >
              <FileText className="h-4 w-4" />
              Descargar factura (.txt)
            </button>
          )}
          {showAdminFullRefund && (
            <button
              type="button"
              onClick={() => setRefundModalOpen(true)}
              className="fc-btn-danger text-[13px]"
            >
              <RotateCcw className="h-4 w-4" />
              Reembolso total
            </button>
          )}
        </div>
      </div>

      {/* Cabecera del pedido */}
      <section className="fc-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono-code text-[22px] font-bold leading-[30px] text-[#0F172A]">
                {order.order_number}
              </h1>
              <StatusPresentationBadge meta={orderStatusMeta} />
            </div>
            <p className="mt-1 text-[15px] font-semibold text-[#0F172A]">{order.course_title}</p>
            <p className="text-[13px] text-[#475569]">
              {order.edition_name} · Comprador: <strong>{order.buyer_name}</strong> (
              {order.buyer_email})
            </p>
          </div>

          <div className="text-left sm:text-right text-[13px] text-[#475569] space-y-1">
            <p>
              Fecha: <strong className="text-[#0F172A]">{formatDateTimeEs(order.created_at)}</strong>
            </p>
            <p>
              Plan: <strong className="text-[#0F172A]">{getPaymentPlanLabel(order.payment_plan)}</strong>
            </p>
            {order.invoice_number && (
              <p>
                Factura:{' '}
                <code className="font-mono-code font-semibold text-[#0F172A]">
                  {order.invoice_number}
                </code>
              </p>
            )}
          </div>
        </div>

        {order.status === 'refunded' && (
          <div className="mt-5 rounded-[10px] border border-[#CBD5E1] bg-[#F1F5F9] p-4 text-[13px] text-[#334155]">
            <p className="font-semibold text-[#0F172A]">
              Pedido reembolsado íntegramente (<Money cents={order.refunded_cents} mono />)
            </p>
            <p className="mt-1">
              Fecha de reembolso: {formatDateTimeEs(order.refunded_at)}
              {order.refund_reason ? ` · Motivo: «${order.refund_reason}»` : ''}
            </p>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Desglose financiero */}
        <section className="fc-card p-6 lg:col-span-5 space-y-4">
          <h2 className="text-[18px] font-semibold leading-[26px] tracking-[-0.01em] text-[#0F172A]">
            Desglose económico
          </h2>

          <dl className="space-y-2.5 text-[14px]">
            <div className="flex items-center justify-between">
              <dt className="text-[#475569]">Subtotal</dt>
              <dd className="font-medium text-[#0F172A]">
                <Money cents={order.subtotal_cents} mono />
              </dd>
            </div>

            {order.discount_cents > 0 && (
              <div className="flex items-center justify-between text-[#15803D]">
                <dt className="flex items-center gap-1.5">
                  Descuento cupón
                  {order.coupon_code && (
                    <span className="inline-flex items-center gap-1 rounded bg-[#DCFCE7] px-1.5 py-0.5 font-mono-code text-[11px] font-semibold">
                      <Tag className="h-3 w-3" />
                      {order.coupon_code}
                    </span>
                  )}
                </dt>
                <dd className="font-semibold">
                  <Money cents={-order.discount_cents} mono />
                </dd>
              </div>
            )}

            {order.surcharge_cents > 0 && (
              <div className="flex items-center justify-between text-[#B45309]">
                <dt>Recargo 3 cuotas (+5 %)</dt>
                <dd className="font-medium">
                  <Money cents={order.surcharge_cents} mono showPositiveSign />
                </dd>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-[16px] font-bold text-[#0F172A]">
              <dt>Total pedido</dt>
              <dd>
                <Money cents={order.total_cents} mono />
              </dd>
            </div>

            <div className="flex items-center justify-between pt-2 text-[14px]">
              <dt className="text-[#475569]">Importe pagado</dt>
              <dd className="font-semibold text-[#15803D]">
                <Money cents={order.paid_cents} mono />
              </dd>
            </div>

            {order.refunded_cents > 0 && (
              <div className="flex items-center justify-between text-[14px]">
                <dt className="text-[#475569]">Importe reembolsado</dt>
                <dd className="font-semibold text-[#334155]">
                  <Money cents={order.refunded_cents} mono />
                </dd>
              </div>
            )}

            {order.total_cents > order.paid_cents && order.status === 'partially_paid' && (
              <div className="flex items-center justify-between text-[14px]">
                <dt className="text-[#475569]">Pendiente de cobro</dt>
                <dd className="font-semibold text-[#B45309]">
                  <Money cents={order.total_cents - order.paid_cents} mono />
                </dd>
              </div>
            )}
          </dl>
        </section>

        {/* Cronograma de cuotas */}
        <section className="fc-card p-6 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[18px] font-semibold leading-[26px] tracking-[-0.01em] text-[#0F172A]">
              Cronograma de cuotas
            </h2>
            <span className="text-[12px] text-[#64748B]">
              {order.installments.length}{' '}
              {order.installments.length === 1 ? 'cuota' : 'cuotas'}
            </span>
          </div>

          <div className="space-y-3">
            {order.installments.map((inst) => {
              const instMeta = getInstallmentStatusMeta(inst.status);
              const canPayNow =
                order.status === 'partially_paid' && inst.status === 'scheduled';
              const isPaying = payingInstallmentNumber === inst.installment_number;

              return (
                <div
                  key={inst.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="text-[14px] font-semibold text-[#0F172A]">
                        Cuota #{inst.installment_number}
                      </span>
                      <StatusPresentationBadge meta={instMeta} />
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#64748B]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        Vencimiento: {formatDateEs(inst.due_date)}
                      </span>
                      {inst.paid_at && (
                        <span>Pagada: {formatDateTimeEs(inst.paid_at)}</span>
                      )}
                      {inst.payment_reference && (
                        <code className="font-mono-code text-[11px]">
                          Ref: {inst.payment_reference}
                        </code>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[16px] font-bold text-[#0F172A]">
                      <Money cents={inst.amount_cents} mono />
                    </span>
                    {canPayNow && (
                      <button
                        type="button"
                        disabled={payingInstallmentNumber !== null}
                        onClick={() => void handlePayInstallment(inst)}
                        className="fc-btn-primary !py-1.5 !px-3 text-[13px]"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        {isPaying ? 'Cobrando...' : 'Pagar cuota'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Modal visor de factura legacy (.txt) */}
      <Modal
        open={invoiceModalOpen}
        onClose={() => setInvoiceModalOpen(false)}
        title="Factura simplificada (módulo legacy)"
        description={
          order.invoice_number
            ? `Número ${order.invoice_number} · Desglose IVA 21 % incluido`
            : 'Recibo en texto plano UTF-8'
        }
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setInvoiceModalOpen(false)}
              className="fc-btn-secondary"
            >
              Cerrar
            </button>
            <button
              type="button"
              disabled={!invoiceText || loadingInvoice}
              onClick={handleDownloadInvoiceFile}
              className="fc-btn-primary"
            >
              <Download className="h-4 w-4" />
              Descargar .txt
            </button>
          </>
        }
      >
        {invoiceError && <ErrorBanner message={invoiceError} />}
        {loadingInvoice ? (
          <LoadingState label="Recuperando factura..." />
        ) : (
          <pre className="overflow-x-auto rounded-[10px] border border-[#E2E8F0] bg-[#0F172A] p-4 text-[13px] leading-[20px] text-[#F8FAFC] whitespace-pre">
            {invoiceText}
          </pre>
        )}
      </Modal>

      {/* Modal de confirmación de reembolso total (solo admin, Día 0) */}
      <Modal
        open={refundModalOpen}
        onClose={() => setRefundModalOpen(false)}
        title={`Confirmar reembolso total · ${order.order_number}`}
        description="Esta acción devuelve el 100 % de lo pagado, cancela cuotas pendientes y revoca la matrícula."
        footer={
          <>
            <button
              type="button"
              onClick={() => setRefundModalOpen(false)}
              disabled={submittingRefund}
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
              {submittingRefund ? 'Procesando...' : 'Ejecutar reembolso total'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-[8px] border border-[#FECACA] bg-[#FEE2E2] p-3 text-[13px] text-[#B91C1C]">
            Se reembolsarán{' '}
            <strong className="font-mono-code">
              <Money cents={order.refundable_cents} mono />
            </strong>{' '}
            al comprador <strong>{order.buyer_name}</strong> y se encolará el aviso{' '}
            <code className="font-mono-code">order.refunded</code> en el outbox.
          </div>

          <div>
            <label
              htmlFor="order-refund-reason"
              className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
            >
              Motivo del reembolso (opcional)
            </label>
            <textarea
              id="order-refund-reason"
              rows={3}
              maxLength={500}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Ej. Solicitud de desistimiento dentro del plazo legal"
              className="fc-input"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}

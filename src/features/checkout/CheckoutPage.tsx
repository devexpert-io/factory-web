import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Tag,
  XCircle,
} from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  isApiError,
  type CouponValidationResponse,
  type CourseDetail,
  type PaymentPlan,
} from '../../api';
import {
  calculateCheckoutBreakdown,
  computeInstallmentDueDates,
  formatDateEs,
  getEditionRemainingSeats,
  isEditionEnrollable,
  normalizeCouponCode,
} from '../../domain';
import {
  ErrorBanner,
  LoadingState,
  Money,
  StatusBadge,
  useToast,
} from '../../components';

type PaymentTokenOption = 'tok_ok' | 'tok_decline';

export function CheckoutPage() {
  const { courseId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [selectedEditionId, setSelectedEditionId] = useState('');
  const [paymentPlan, setPaymentPlan] = useState<PaymentPlan>('single');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<CouponValidationResponse | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const [paymentToken, setPaymentToken] = useState<PaymentTokenOption>('tok_ok');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<{ message: string; code?: string } | null>(null);

  const loadCourse = useCallback(async () => {
    if (!courseId) {
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const detail = await api.getCourseDetail(courseId);
      setCourse(detail);

      const requestedEdition = searchParams.get('editionId');
      const matchedRequested = detail.editions.find(
        (ed) =>
          ed.id === requestedEdition &&
          isEditionEnrollable({
            status: ed.status,
            capacity: ed.capacity,
            enrolledCount: ed.enrolled_count,
          }),
      );
      const firstOpen = detail.editions.find((ed) =>
        isEditionEnrollable({
          status: ed.status,
          capacity: ed.capacity,
          enrolledCount: ed.enrolled_count,
        }),
      );
      setSelectedEditionId(matchedRequested?.id ?? firstOpen?.id ?? '');
    } catch (err) {
      setLoadError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [courseId, searchParams]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  const runCouponValidation = useCallback(
    async (targetCourseId: string, plan: PaymentPlan, code: string) => {
      const normalized = normalizeCouponCode(code);
      if (!normalized) {
        setAppliedCouponCode(null);
        setValidationResult(null);
        setCouponError(null);
        return;
      }

      setValidatingCoupon(true);
      setCouponError(null);
      try {
        const res = await api.validateCoupon({
          course_id: targetCourseId,
          payment_plan: plan,
          coupon_code: normalized,
        });
        setValidationResult(res);
        if (res.valid) {
          setAppliedCouponCode(res.coupon_code ?? normalized);
          setCouponError(null);
        } else {
          setAppliedCouponCode(null);
          setCouponError(res.reason ?? 'El cupón introducido no es válido.');
        }
      } catch (err) {
        setAppliedCouponCode(null);
        setValidationResult(null);
        setCouponError(getReadableErrorMessage(err));
      } finally {
        setValidatingCoupon(false);
      }
    },
    [],
  );

  // Re-sync breakdown with backend whenever payment plan changes while a coupon is active
  useEffect(() => {
    if (course && appliedCouponCode) {
      void runCouponValidation(course.id, paymentPlan, appliedCouponCode);
    }
  }, [course, paymentPlan, appliedCouponCode, runCouponValidation]);

  const pricing = useMemo(() => {
    if (!course) {
      return null;
    }
    if (validationResult && validationResult.valid) {
      return {
        subtotalCents: validationResult.subtotal_cents,
        discountCents: validationResult.discount_cents,
        surchargeCents: validationResult.surcharge_cents,
        totalCents: validationResult.total_cents,
        installmentAmountsCents: validationResult.installment_amounts_cents,
      };
    }
    const local = calculateCheckoutBreakdown(course.price_cents, paymentPlan, 0);
    return {
      subtotalCents: local.subtotalCents,
      discountCents: local.discountCents,
      surchargeCents: local.surchargeCents,
      totalCents: local.totalCents,
      installmentAmountsCents: local.installmentAmountsCents,
    };
  }, [course, paymentPlan, validationResult]);

  const dueDates = useMemo(
    () =>
      computeInstallmentDueDates(
        new Date().toISOString(),
        paymentPlan === 'installments_3' ? 3 : 1,
      ),
    [paymentPlan],
  );

  async function handleApplyCoupon(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!course) {
      return;
    }
    const normalized = normalizeCouponCode(couponInput);
    if (!normalized) {
      setCouponError('Introduce un código de cupón para validarlo.');
      return;
    }
    await runCouponValidation(course.id, paymentPlan, normalized);
  }

  function handleRemoveCoupon() {
    setCouponInput('');
    setAppliedCouponCode(null);
    setValidationResult(null);
    setCouponError(null);
  }

  async function handleCheckoutSubmit() {
    if (!course || !selectedEditionId) {
      setSubmitError({ message: 'Selecciona una edición disponible para completar la matrícula.' });
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const result = await api.checkoutOrder({
        course_id: course.id,
        edition_id: selectedEditionId,
        payment_plan: paymentPlan,
        coupon_code: appliedCouponCode,
        payment_token: paymentToken,
      });

      showToast(
        `¡Matrícula confirmada! Pedido ${result.order.order_number} procesado correctamente.`,
        'success',
      );
      navigate(`/campus/${result.enrollment.id}`, { replace: true });
    } catch (err) {
      setSubmitError({
        message: getReadableErrorMessage(err),
        code: isApiError(err) ? err.code : undefined,
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <LoadingState label="Preparando el checkout..." />;
  }

  if (loadError || !course || !pricing) {
    return (
      <div className="space-y-4">
        <Link to="/" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB]">
          <ArrowLeft className="h-4 w-4" />
          Volver al catálogo
        </Link>
        <ErrorBanner
          message={loadError ?? 'No se ha podido cargar el curso para checkout.'}
          onRetry={() => void loadCourse()}
        />
      </div>
    );
  }

  const enrollableEditions = course.editions.filter((ed) =>
    isEditionEnrollable({
      status: ed.status,
      capacity: ed.capacity,
      enrolledCount: ed.enrolled_count,
    }),
  );

  const chargeTodayCents = pricing.installmentAmountsCents[0] ?? pricing.totalCents;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={`/courses/${course.slug}`}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver al curso
        </Link>
        <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#64748B]">
          <ShieldCheck className="h-4 w-4 text-[#0D9488]" />
          Pasarela simulada determinista (entorno local)
        </span>
      </div>

      <div>
        <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#0F172A]">
          Finalizar matrícula
        </h1>
        <p className="mt-1 text-[14px] text-[#475569]">
          Revisa la edición, elige tu modalidad de pago y confirma tu acceso inmediato a{' '}
          <strong className="text-[#0F172A]">{course.title}</strong>.
        </p>
      </div>

      {submitError && (
        <ErrorBanner message={submitError.message} code={submitError.code} />
      )}

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-5 lg:col-span-7">
          {/* 1. Edición */}
          <section className="fc-card p-5 space-y-3">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">1. Edición seleccionada</h2>
            {enrollableEditions.length === 0 ? (
              <ErrorBanner message="No hay ediciones con plazas disponibles para este curso." />
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {enrollableEditions.map((edition) => {
                  const seats = getEditionRemainingSeats({
                    capacity: edition.capacity,
                    enrolledCount: edition.enrolled_count,
                  });
                  const selected = selectedEditionId === edition.id;
                  return (
                    <label
                      key={edition.id}
                      className={`flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3.5 transition-colors ${
                        selected
                          ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                          : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="checkout-edition"
                        value={edition.id}
                        checked={selected}
                        onChange={() => setSelectedEditionId(edition.id)}
                        className="mt-1 accent-[#2563EB]"
                      />
                      <div>
                        <p className="text-[14px] font-semibold text-[#0F172A]">{edition.name}</p>
                        <p className="text-[12px] text-[#475569]">
                          {formatDateEs(edition.start_date)} – {formatDateEs(edition.end_date)}
                        </p>
                        <p className="mt-1 font-mono-code text-[11px] text-[#64748B]">
                          {edition.code} · {seats} plazas libres
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. Modalidad de pago */}
          <section className="fc-card p-5 space-y-3">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">2. Modalidad de pago</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentPlan('single')}
                aria-pressed={paymentPlan === 'single'}
                className={`rounded-[10px] border p-4 text-left transition-colors cursor-pointer ${
                  paymentPlan === 'single'
                    ? 'border-[#2563EB] bg-[#EFF6FF]/70 ring-1 ring-[#2563EB]'
                    : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold text-[#0F172A]">Pago único</span>
                  <StatusBadge label="Sin recargo" tone="success" />
                </div>
                <p className="mt-1.5 text-[12px] text-[#475569]">
                  Un solo cargo íntegro en el momento de la matrícula.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentPlan('installments_3')}
                aria-pressed={paymentPlan === 'installments_3'}
                className={`rounded-[10px] border p-4 text-left transition-colors cursor-pointer ${
                  paymentPlan === 'installments_3'
                    ? 'border-[#2563EB] bg-[#EFF6FF]/70 ring-1 ring-[#2563EB]'
                    : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[14px] font-semibold text-[#0F172A]">3 cuotas</span>
                  <StatusBadge label="+5 % recargo" tone="warning" />
                </div>
                <p className="mt-1.5 text-[12px] text-[#475569]">
                  Paga la primera cuota hoy y las siguientes a 30 y 60 días.
                </p>
              </button>
            </div>
          </section>

          {/* 3. Cupón de descuento */}
          <section className="fc-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#0F172A]">3. Cupón de descuento</h2>
              <span className="text-[12px] text-[#64748B]">
                Demo: <code className="font-mono-code">CAMPUS20</code> ·{' '}
                <code className="font-mono-code">BIENVENIDA50</code>
              </span>
            </div>

            <form onSubmit={(e) => void handleApplyCoupon(e)} className="flex gap-2.5">
              <div className="relative flex-1">
                <Tag className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Introduce tu código (ej. CAMPUS20)"
                  aria-label="Código de cupón"
                  className="fc-input !pl-9 font-mono-code uppercase"
                />
              </div>
              <button
                type="submit"
                disabled={validatingCoupon}
                className="fc-btn-secondary shrink-0"
              >
                {validatingCoupon ? 'Validando...' : 'Aplicar'}
              </button>
              {appliedCouponCode && (
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="fc-btn-secondary shrink-0 text-[#B91C1C]"
                >
                  Quitar
                </button>
              )}
            </form>

            {appliedCouponCode && validationResult?.valid && (
              <div className="flex items-center gap-2 rounded-[8px] border border-[#BBF7D0] bg-[#DCFCE7] px-3 py-2 text-[13px] font-medium text-[#15803D]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Cupón <strong className="font-mono-code">{appliedCouponCode}</strong> aplicado:
                  ahorras <Money cents={validationResult.discount_cents} mono />.
                </span>
              </div>
            )}

            {couponError && (
              <div className="flex items-center gap-2 rounded-[8px] border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-[13px] font-medium text-[#B91C1C]">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{couponError}</span>
              </div>
            )}
          </section>

          {/* 4. Tarjeta simulada */}
          <section className="fc-card p-5 space-y-3">
            <h2 className="text-[16px] font-semibold text-[#0F172A]">
              4. Tarjeta de pago simulada
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3.5 transition-colors ${
                  paymentToken === 'tok_ok'
                    ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                    : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                }`}
              >
                <input
                  type="radio"
                  name="payment-token"
                  value="tok_ok"
                  checked={paymentToken === 'tok_ok'}
                  onChange={() => setPaymentToken('tok_ok')}
                  className="mt-1 accent-[#2563EB]"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <CreditCard className="h-4 w-4 text-[#15803D]" />
                    <span className="text-[14px] font-semibold text-[#0F172A]">Tarjeta válida</span>
                  </div>
                  <p className="mt-1 font-mono-code text-[12px] text-[#64748B]">tok_ok</p>
                  <p className="mt-0.5 text-[12px] text-[#475569]">
                    Aprueba el pago y activa tu matrícula al instante.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-2.5 rounded-[10px] border p-3.5 transition-colors ${
                  paymentToken === 'tok_decline'
                    ? 'border-[#B91C1C] bg-[#FEE2E2]/40'
                    : 'border-[#E2E8F0] hover:bg-[#F8FAFC]'
                }`}
              >
                <input
                  type="radio"
                  name="payment-token"
                  value="tok_decline"
                  checked={paymentToken === 'tok_decline'}
                  onChange={() => setPaymentToken('tok_decline')}
                  className="mt-1 accent-[#B91C1C]"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <CreditCard className="h-4 w-4 text-[#B91C1C]" />
                    <span className="text-[14px] font-semibold text-[#0F172A]">
                      Tarjeta rechazada
                    </span>
                  </div>
                  <p className="mt-1 font-mono-code text-[12px] text-[#64748B]">tok_decline</p>
                  <p className="mt-0.5 text-[12px] text-[#475569]">
                    Simula un rechazo 402 sin consumir el cupón.
                  </p>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* Resumen económico */}
        <aside className="fc-card p-6 lg:col-span-5 lg:sticky lg:top-22 space-y-5">
          <div>
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B]">
              Resumen del pedido
            </span>
            <h2 className="mt-1 text-[17px] font-semibold text-[#0F172A]">{course.title}</h2>
            <p className="text-[13px] text-[#475569]">{course.instructor_name}</p>
          </div>

          <dl className="space-y-2.5 border-y border-[#E2E8F0] py-4 text-[14px]">
            <div className="flex items-center justify-between">
              <dt className="text-[#475569]">Subtotal del curso</dt>
              <dd className="font-medium text-[#0F172A]">
                <Money cents={pricing.subtotalCents} mono />
              </dd>
            </div>

            {pricing.discountCents > 0 && (
              <div className="flex items-center justify-between text-[#15803D]">
                <dt className="flex items-center gap-1.5">
                  Descuento
                  {appliedCouponCode && (
                    <span className="rounded bg-[#DCFCE7] px-1.5 py-0.5 font-mono-code text-[11px] font-semibold">
                      {appliedCouponCode}
                    </span>
                  )}
                </dt>
                <dd className="font-semibold">
                  <Money cents={-pricing.discountCents} mono />
                </dd>
              </div>
            )}

            {pricing.surchargeCents > 0 && (
              <div className="flex items-center justify-between text-[#B45309]">
                <dt>Recargo fraccionamiento (+5 %)</dt>
                <dd className="font-medium">
                  <Money cents={pricing.surchargeCents} mono showPositiveSign />
                </dd>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-[16px] font-bold text-[#0F172A]">
              <dt>Total del pedido</dt>
              <dd>
                <Money cents={pricing.totalCents} mono />
              </dd>
            </div>
          </dl>

          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#0F172A]">
              <CalendarClock className="h-4 w-4 text-[#2563EB]" />
              Calendario de cobros
            </div>
            <ul className="space-y-2">
              {pricing.installmentAmountsCents.map((amountCents, index) => (
                <li
                  key={index}
                  className="flex items-center justify-between rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13px]"
                >
                  <div>
                    <span className="font-semibold text-[#0F172A]">
                      {pricing.installmentAmountsCents.length === 1
                        ? 'Pago único'
                        : `Cuota ${index + 1} de 3`}
                    </span>
                    <span className="ml-2 text-[#64748B]">
                      {index === 0 ? 'Hoy' : formatDateEs(dueDates[index])}
                    </span>
                  </div>
                  <Money cents={amountCents} mono className="font-semibold text-[#0F172A]" />
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[10px] border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#1E3A8A]">A cobrar ahora</span>
            <span className="text-[20px] font-bold text-[#1D4ED8]">
              <Money cents={chargeTodayCents} mono />
            </span>
          </div>

          <button
            type="button"
            disabled={submitting || !selectedEditionId}
            onClick={() => void handleCheckoutSubmit()}
            className="fc-btn-primary w-full py-3 text-[15px]"
          >
            {submitting ? 'Procesando pago...' : 'Confirmar matrícula'}
          </button>
        </aside>
      </div>
    </div>
  );
}

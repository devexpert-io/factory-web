import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, type CourseDetail } from '../../api';
import { ToastProvider } from '../../components';
import { CheckoutPage } from './CheckoutPage';

const COURSE_TESTING: CourseDetail = {
  id: 'crs_testing_ci',
  slug: 'testing-calidad-determinista',
  title: 'Testing Determinista y Calidad en CI/CD',
  subtitle: 'Suites deterministas',
  description: 'Descripción del curso.',
  level: 'advanced',
  category: 'Calidad',
  instructor_id: 'usr_instructor_nino',
  instructor_name: 'Nino Ruano Martín',
  price_cents: 59900,
  currency: 'EUR',
  duration_hours: 40,
  cover_accent: '#D97706',
  published: true,
  lessons_count: 9,
  editions: [
    {
      id: 'ed_testing_2027_q1',
      course_id: 'crs_testing_ci',
      code: 'TEST-2027-01',
      name: 'Edición Febrero 2027',
      start_date: '2027-02-22',
      end_date: '2027-04-22',
      capacity: 25,
      enrolled_count: 1,
      status: 'active',
    },
  ],
  modules: [],
};

function renderCheckout() {
  return render(
    <MemoryRouter initialEntries={['/checkout/crs_testing_ci?editionId=ed_testing_2027_q1']}>
      <ToastProvider>
        <Routes>
          <Route path="/checkout/:courseId" element={<CheckoutPage />} />
          <Route path="/campus/:enrollmentId" element={<div>Enrolled Campus View</div>} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('features/checkout/CheckoutPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates CAMPUS20 coupon and recalculates exact 3-installment (+5%) breakdown', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'getCourseDetail').mockResolvedValue(COURSE_TESTING);
    const validateSpy = vi.spyOn(api, 'validateCoupon').mockResolvedValue({
      valid: true,
      coupon_code: 'CAMPUS20',
      reason: null,
      subtotal_cents: 59900,
      discount_cents: 11980,
      surcharge_cents: 2396,
      total_cents: 50316,
      currency: 'EUR',
      installment_amounts_cents: [16772, 16772, 16772],
    });

    renderCheckout();
    await screen.findByText('Finalizar matrícula');

    await user.click(screen.getByRole('button', { name: /3 cuotas/i }));
    await user.type(screen.getByLabelText(/Código de cupón/i), 'campus20');
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    await waitFor(() => {
      expect(validateSpy).toHaveBeenCalledTimes(1);
      expect(validateSpy).toHaveBeenCalledWith({
        course_id: 'crs_testing_ci',
        payment_plan: 'installments_3',
        coupon_code: 'CAMPUS20',
      });
    });

    expect(await screen.findByText('503,16 €')).toBeInTheDocument();
    expect(screen.getByText('-119,80 €')).toBeInTheDocument();
    expect(screen.getByText('+23,96 €')).toBeInTheDocument();
    expect(screen.getAllByText('167,72 €').length).toBeGreaterThanOrEqual(3);
    expect(validateSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Pago único/i }));
    await waitFor(() => {
      expect(validateSpy).toHaveBeenCalledTimes(2);
      expect(validateSpy).toHaveBeenLastCalledWith({
        course_id: 'crs_testing_ci',
        payment_plan: 'single',
        coupon_code: 'CAMPUS20',
      });
    });
  });

  it('displays Spanish reason when coupon is expired or invalid', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'getCourseDetail').mockResolvedValue(COURSE_TESTING);
    vi.spyOn(api, 'validateCoupon').mockResolvedValue({
      valid: false,
      coupon_code: 'VERANO2025',
      reason: 'El cupón VERANO2025 ha caducado.',
      subtotal_cents: 59900,
      discount_cents: 0,
      surcharge_cents: 0,
      total_cents: 59900,
      currency: 'EUR',
      installment_amounts_cents: [59900],
    });

    renderCheckout();
    await screen.findByText('Finalizar matrícula');

    await user.type(screen.getByLabelText(/Código de cupón/i), 'VERANO2025');
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(await screen.findByText('El cupón VERANO2025 ha caducado.')).toBeInTheDocument();
  });

  it('submits checkout with tok_ok and redirects immediately to the new enrollment', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'getCourseDetail').mockResolvedValue(COURSE_TESTING);
    const checkoutSpy = vi.spyOn(api, 'checkoutOrder').mockResolvedValue({
      order: {
        id: 'ord_new_1',
        order_number: 'FC-ORD-2027-0010',
        user_id: 'usr_student_ana',
        buyer_name: 'Ana García López',
        buyer_email: 'ana.test@example.com',
        course_id: 'crs_testing_ci',
        course_title: COURSE_TESTING.title,
        edition_id: 'ed_testing_2027_q1',
        edition_name: 'Edición Febrero 2027',
        coupon_code: null,
        payment_plan: 'single',
        subtotal_cents: 59900,
        discount_cents: 0,
        surcharge_cents: 0,
        total_cents: 59900,
        paid_cents: 59900,
        refunded_cents: 0,
        refundable_cents: 59900,
        currency: 'EUR',
        status: 'paid',
        invoice_number: 'FC-2027-000004',
        can_full_refund: true,
        created_at: '2027-02-22T18:00:00Z',
        enrollment_id: 'enr_new_1',
        installments: [],
      },
      enrollment: {
        id: 'enr_new_1',
        user_id: 'usr_student_ana',
        student_name: 'Ana García López',
        course_id: 'crs_testing_ci',
        course_slug: COURSE_TESTING.slug,
        course_title: COURSE_TESTING.title,
        course_accent: '#D97706',
        edition_id: 'ed_testing_2027_q1',
        edition_name: 'Edición Febrero 2027',
        order_id: 'ord_new_1',
        status: 'active',
        progress_percent: 0,
        completed_lessons: 0,
        total_lessons: 9,
        certificate_available: false,
        enrolled_at: '2027-02-22T18:00:00Z',
      },
    });

    renderCheckout();
    await screen.findByText('Finalizar matrícula');

    await user.click(screen.getByRole('button', { name: /Confirmar matrícula/i }));

    expect(checkoutSpy).toHaveBeenCalledWith({
      course_id: 'crs_testing_ci',
      edition_id: 'ed_testing_2027_q1',
      payment_plan: 'single',
      coupon_code: null,
      payment_token: 'tok_ok',
    });
    expect(await screen.findByText('Enrolled Campus View')).toBeInTheDocument();
  });

  it('displays 402 payment_declined banner when using tok_decline', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'getCourseDetail').mockResolvedValue(COURSE_TESTING);
    vi.spyOn(api, 'checkoutOrder').mockRejectedValue(
      new ApiError({
        status: 402,
        code: 'payment_declined',
        message: 'El pago ha sido rechazado por la pasarela simulada (tok_decline).',
      }),
    );

    renderCheckout();
    await screen.findByText('Finalizar matrícula');

    await user.click(screen.getByLabelText(/Tarjeta rechazada/i));
    await user.click(screen.getByRole('button', { name: /Confirmar matrícula/i }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('payment_declined');
    expect(alert).toHaveTextContent('tok_decline');
  });
});

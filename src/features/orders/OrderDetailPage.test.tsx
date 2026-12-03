import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, apiClient, type OrderDetail, type User } from '../../api';
import { ToastProvider } from '../../components';
import { AuthProvider } from '../auth/AuthContext';
import { OrderDetailPage } from './OrderDetailPage';

const ORDER_WITH_INSTALLMENTS: OrderDetail = {
  id: 'ord_002',
  order_number: 'FC-ORD-2027-0002',
  user_id: 'usr_student_ana',
  buyer_name: 'Ana García López',
  buyer_email: 'ana.test@example.com',
  course_id: 'crs_testing_ci',
  course_title: 'Testing Determinista y Calidad en CI/CD',
  edition_id: 'ed_testing_2027_q1',
  edition_name: 'Edición Febrero 2027',
  coupon_code: 'CAMPUS20',
  payment_plan: 'installments_3',
  subtotal_cents: 59900,
  discount_cents: 11980,
  surcharge_cents: 2396,
  total_cents: 50316,
  paid_cents: 33544,
  refunded_cents: 0,
  refundable_cents: 33544,
  currency: 'EUR',
  status: 'partially_paid',
  invoice_number: 'FC-2027-000002',
  can_full_refund: true,
  created_at: '2027-02-01T10:00:00Z',
  enrollment_id: 'enr_002',
  installments: [
    {
      id: 'inst_002_1',
      order_id: 'ord_002',
      installment_number: 1,
      amount_cents: 16772,
      due_date: '2027-02-01',
      status: 'paid',
      paid_at: '2027-02-01T10:00:00Z',
      payment_reference: 'pay_sim_002_1',
    },
    {
      id: 'inst_002_2',
      order_id: 'ord_002',
      installment_number: 2,
      amount_cents: 16772,
      due_date: '2027-03-03',
      status: 'paid',
      paid_at: '2027-03-03T10:00:00Z',
      payment_reference: 'pay_sim_002_2',
    },
    {
      id: 'inst_002_3',
      order_id: 'ord_002',
      installment_number: 3,
      amount_cents: 16772,
      due_date: '2027-04-02',
      status: 'scheduled',
      paid_at: null,
      payment_reference: null,
    },
  ],
};

function renderOrderDetail(currentUser: User) {
  apiClient.setTokens({ accessToken: 'jwt_test', refreshToken: 'rt_test_1234567890123456' });
  vi.spyOn(api, 'getCurrentUser').mockResolvedValue(currentUser);

  return render(
    <MemoryRouter initialEntries={['/orders/ord_002']}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/orders/:orderId" element={<OrderDetailPage />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('features/orders/OrderDetailPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    apiClient.clearTokens();
  });

  it('displays coupon, installment timeline, and pays scheduled installment #3', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'getOrderDetail').mockResolvedValue(ORDER_WITH_INSTALLMENTS);
    const paySpy = vi.spyOn(api, 'payInstallment').mockResolvedValue({
      ...ORDER_WITH_INSTALLMENTS,
      paid_cents: 50316,
      refundable_cents: 50316,
      status: 'paid',
      installments: ORDER_WITH_INSTALLMENTS.installments.map((inst) =>
        inst.installment_number === 3
          ? { ...inst, status: 'paid', payment_reference: 'pay_sim_002_3' }
          : inst,
      ),
    });

    renderOrderDetail({
      id: 'usr_student_ana',
      email: 'ana.test@example.com',
      full_name: 'Ana García López',
      role: 'student',
      avatar_initials: 'AG',
      created_at: '2027-01-10T09:00:00Z',
    });

    expect(await screen.findByText('FC-ORD-2027-0002')).toBeInTheDocument();
    expect(screen.getByText('CAMPUS20')).toBeInTheDocument();
    expect(screen.getByText('503,16 €')).toBeInTheDocument();

    // Student must NOT see admin refund button or any partial refund UI on Día 0
    expect(screen.queryByRole('button', { name: /Reembolso/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Pagar cuota/i }));

    await waitFor(() => {
      expect(paySpy).toHaveBeenCalledWith('ord_002', 3, { payment_token: 'tok_ok' });
    });
    expect(screen.queryByRole('button', { name: /Pagar cuota/i })).not.toBeInTheDocument();
  });

  it('opens legacy plain-text invoice modal with 21% VAT receipt', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'getOrderDetail').mockResolvedValue(ORDER_WITH_INSTALLMENTS);
    vi.spyOn(api, 'getOrderInvoice').mockResolvedValue({
      content: 'FACTORY CAMPUS S.L.\nNumero: FC-2027-000002\nIVA (21%): 87,33 EUR\nTOTAL: 503,16 EUR',
      contentType: 'text/plain; charset=utf-8',
      filename: 'factura-FC-2027-000002.txt',
    });

    renderOrderDetail({
      id: 'usr_student_ana',
      email: 'ana.test@example.com',
      full_name: 'Ana García López',
      role: 'student',
      avatar_initials: 'AG',
      created_at: '2027-01-10T09:00:00Z',
    });

    await screen.findByText('FC-ORD-2027-0002');
    await user.click(screen.getByRole('button', { name: /Descargar factura/i }));

    expect(await screen.findByText(/IVA \(21%\): 87,33 EUR/)).toBeInTheDocument();
  });

  it('shows Día 0 Reembolso total button for admin and never partial refund', async () => {
    vi.spyOn(api, 'getOrderDetail').mockResolvedValue(ORDER_WITH_INSTALLMENTS);

    renderOrderDetail({
      id: 'usr_admin_campus',
      email: 'admin@factory-campus.example',
      full_name: 'Elena Vidal Ruiz',
      role: 'admin',
      avatar_initials: 'EV',
      created_at: '2027-01-10T09:00:00Z',
    });

    expect(await screen.findByRole('button', { name: /Reembolso total/i })).toBeInTheDocument();
    expect(screen.queryByText(/Reembolso parcial/i)).not.toBeInTheDocument();
  });
});

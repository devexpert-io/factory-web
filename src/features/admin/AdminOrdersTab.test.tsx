import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, type OrderSummary } from '../../api';
import { ToastProvider } from '../../components';
import { AdminOrdersTab } from './AdminOrdersTab';

const MOCK_ORDER: OrderSummary = {
  id: 'ord_001',
  order_number: 'FC-ORD-2027-0001',
  user_id: 'usr_student_ana',
  buyer_name: 'Ana García López',
  buyer_email: 'ana.test@example.com',
  course_id: 'crs_go_backend',
  course_title: 'Arquitectura de APIs en Go en Producción',
  edition_id: 'ed_go_2027_q1',
  edition_name: 'Edición Primavera 2027',
  coupon_code: null,
  payment_plan: 'single',
  subtotal_cents: 49900,
  discount_cents: 0,
  surcharge_cents: 0,
  total_cents: 49900,
  paid_cents: 49900,
  refunded_cents: 0,
  refundable_cents: 49900,
  currency: 'EUR',
  status: 'paid',
  invoice_number: 'FC-2027-000001',
  can_full_refund: true,
  created_at: '2027-02-10T10:00:00Z',
};

describe('features/admin/AdminOrdersTab', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('executes full refund via confirmation modal and updates row status to Reembolsado', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'listOrders').mockResolvedValue({
      items: [MOCK_ORDER],
      total: 1,
    });
    const refundSpy = vi.spyOn(api, 'fullRefundOrder').mockResolvedValue({
      ...MOCK_ORDER,
      status: 'refunded',
      refunded_cents: 49900,
      refundable_cents: 0,
      can_full_refund: false,
      refund_reason: 'Desistimiento en plazo',
      refunded_at: '2027-02-22T20:00:00Z',
      installments: [],
    });

    render(
      <MemoryRouter>
        <ToastProvider>
          <AdminOrdersTab />
        </ToastProvider>
      </MemoryRouter>,
    );

    const refundButton = await screen.findByRole('button', { name: /Reembolso total/i });
    await user.click(refundButton);

    await user.type(screen.getByLabelText(/Motivo del reembolso/i), 'Desistimiento en plazo');
    await user.click(screen.getByRole('button', { name: /Confirmar reembolso total/i }));

    await waitFor(() => {
      expect(refundSpy).toHaveBeenCalledWith('ord_001', {
        reason: 'Desistimiento en plazo',
      });
    });

    expect(await screen.findByText('Reembolsado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reembolso total/i })).not.toBeInTheDocument();
  });
});

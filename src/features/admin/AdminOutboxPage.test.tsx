import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, type OutboxNotification } from '../../api';
import { AdminOutboxPage } from './AdminOutboxPage';

const MOCK_OUTBOX: OutboxNotification[] = [
  {
    id: 'ntf_001',
    event_type: 'order.paid',
    recipient_email: 'ana.test@example.com',
    recipient_user_id: 'usr_student_ana',
    subject: 'Confirmación de matrícula · Arquitectura de APIs en Go',
    body: 'Hola Ana, tu matrícula en Arquitectura de APIs en Go está activa.',
    payload_json: '{"order_id":"ord_001","total_cents":49900}',
    status: 'sent',
    created_at: '2027-02-10T10:00:00Z',
    processed_at: '2027-02-10T10:00:05Z',
  },
  {
    id: 'ntf_003',
    event_type: 'order.refunded',
    recipient_email: 'ana.test@example.com',
    recipient_user_id: 'usr_student_ana',
    subject: 'Confirmación de reembolso · FC-ORD-2027-0003',
    body: 'Se ha tramitado el reembolso íntegro de 449,00 €.',
    payload_json: '{"order_id":"ord_003","refunded_cents":44900}',
    status: 'pending',
    created_at: '2027-02-13T11:30:00Z',
    processed_at: null,
  },
];

describe('features/admin/AdminOutboxPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists simulated outbox emails and inspects selected email body and JSON payload', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'listOutboxNotifications').mockResolvedValue({
      items: MOCK_OUTBOX,
      total: 2,
      limit: 50,
      offset: 0,
    });

    render(<AdminOutboxPage />);

    expect(
      await screen.findByText(/Hola Ana, tu matrícula en Arquitectura de APIs en Go está activa/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/"order_id": "ord_001"/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirmación de reembolso/i }));
    expect(
      await screen.findByText(/Se ha tramitado el reembolso íntegro de 449,00 €/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/"refunded_cents": 44900/)).toBeInTheDocument();
  });

  it('filters outbox notifications by event_type and status', async () => {
    const user = userEvent.setup();
    const outboxSpy = vi.spyOn(api, 'listOutboxNotifications').mockResolvedValue({
      items: [MOCK_OUTBOX[1]!],
      total: 1,
      limit: 50,
      offset: 0,
    });

    render(<AdminOutboxPage />);
    await screen.findByText('Visor Dev Outbox (correos simulados)');

    await user.selectOptions(screen.getByLabelText(/Filtrar por tipo de evento/i), 'order.refunded');
    await user.selectOptions(screen.getByLabelText(/Filtrar por estado de envío/i), 'pending');

    await waitFor(() => {
      expect(outboxSpy).toHaveBeenLastCalledWith({
        event_type: 'order.refunded',
        status: 'pending',
        limit: 50,
        offset: 0,
      });
    });
  });
});

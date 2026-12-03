import { describe, expect, it } from 'vitest';
import {
  canOrderBeFullRefunded,
  getCourseLevelMeta,
  getEditionRemainingSeats,
  getEditionStatusMeta,
  getEnrollmentStatusMeta,
  getInstallmentStatusMeta,
  getOrderStatusMeta,
  getOutboxEventLabel,
  getOutboxStatusMeta,
  getPaymentPlanLabel,
  getTicketCategoryLabel,
  getTicketPriorityMeta,
  getTicketStatusMeta,
  getUserRoleLabel,
  isEditionEnrollable,
  isStaffRole,
} from './status';

describe('domain/status', () => {
  it('maps order statuses to exact Section 9.2 labels and semantic tones', () => {
    expect(getOrderStatusMeta('paid')).toEqual({ label: 'Pagado', tone: 'success' });
    expect(getOrderStatusMeta('partially_paid')).toEqual({ label: 'Pago parcial', tone: 'warning' });
    expect(getOrderStatusMeta('pending')).toEqual({ label: 'Pendiente', tone: 'warning' });
    expect(getOrderStatusMeta('failed')).toEqual({ label: 'Fallido', tone: 'danger' });
    expect(getOrderStatusMeta('refunded')).toEqual({ label: 'Reembolsado', tone: 'neutral' });
  });

  it('maps installment, enrollment, edition, and course level statuses accurately', () => {
    expect(getInstallmentStatusMeta('scheduled')).toEqual({ label: 'Programada', tone: 'warning' });
    expect(getInstallmentStatusMeta('cancelled')).toEqual({ label: 'Cancelada', tone: 'neutral' });
    expect(getEnrollmentStatusMeta('active')).toEqual({ label: 'Activa', tone: 'success' });
    expect(getEnrollmentStatusMeta('completed')).toEqual({ label: 'Completado', tone: 'success' });
    expect(getEnrollmentStatusMeta('revoked')).toEqual({ label: 'Revocada', tone: 'danger' });
    expect(getEditionStatusMeta('upcoming')).toEqual({ label: 'Próxima', tone: 'warning' });
    expect(getEditionStatusMeta('archived')).toEqual({ label: 'Archivada', tone: 'neutral' });
    expect(getCourseLevelMeta('beginner')).toEqual({ label: 'Inicial', tone: 'info' });
    expect(getCourseLevelMeta('intermediate')).toEqual({ label: 'Intermedio', tone: 'info' });
    expect(getCourseLevelMeta('advanced')).toEqual({ label: 'Avanzado', tone: 'danger' });
  });

  it('maps ticket, outbox, payment plan, and role metadata accurately', () => {
    expect(getTicketStatusMeta('open')).toEqual({ label: 'Abierto', tone: 'info' });
    expect(getTicketStatusMeta('in_progress')).toEqual({ label: 'En curso', tone: 'warning' });
    expect(getTicketStatusMeta('resolved')).toEqual({ label: 'Resuelto', tone: 'success' });
    expect(getTicketStatusMeta('closed')).toEqual({ label: 'Cerrado', tone: 'neutral' });
    expect(getTicketPriorityMeta('high')).toEqual({ label: 'Alta', tone: 'danger' });
    expect(getTicketPriorityMeta('normal')).toEqual({ label: 'Normal', tone: 'neutral' });
    expect(getTicketPriorityMeta('low')).toEqual({ label: 'Baja', tone: 'neutral' });
    expect(getOutboxStatusMeta('sent')).toEqual({ label: 'Enviado', tone: 'success' });
    expect(getOutboxStatusMeta('pending')).toEqual({ label: 'Pendiente', tone: 'warning' });
    expect(getTicketCategoryLabel('billing')).toBe('Facturación');
    expect(getPaymentPlanLabel('single')).toBe('Pago único');
    expect(getPaymentPlanLabel('installments_3')).toBe('3 cuotas (+5 %)');
    expect(getOutboxEventLabel('order.refunded')).toBe('Pedido reembolsado');
    expect(getOutboxEventLabel('custom.event')).toBe('custom.event');
    expect(getUserRoleLabel('instructor')).toBe('Profesor');
  });

  it('enforces Día 0 full refund eligibility strictly', () => {
    expect(
      canOrderBeFullRefunded({ status: 'paid', paidCents: 49900, refundedCents: 0 }),
    ).toBe(true);
    expect(
      canOrderBeFullRefunded({ status: 'partially_paid', paidCents: 33544, refundedCents: 0 }),
    ).toBe(true);
    expect(
      canOrderBeFullRefunded({ status: 'refunded', paidCents: 44900, refundedCents: 44900 }),
    ).toBe(false);
    expect(
      canOrderBeFullRefunded({ status: 'failed', paidCents: 0, refundedCents: 0 }),
    ).toBe(false);
    expect(
      canOrderBeFullRefunded({ status: 'paid', paidCents: 49900, refundedCents: 1000 }),
    ).toBe(false);
  });

  it('checks edition enrollability and remaining seats', () => {
    expect(isEditionEnrollable({ status: 'active', capacity: 40, enrolledCount: 1 })).toBe(true);
    expect(isEditionEnrollable({ status: 'upcoming', capacity: 25, enrolledCount: 24 })).toBe(true);
    expect(isEditionEnrollable({ status: 'active', capacity: 25, enrolledCount: 25 })).toBe(false);
    expect(isEditionEnrollable({ status: 'completed', capacity: 50, enrolledCount: 1 })).toBe(false);
    expect(getEditionRemainingSeats({ capacity: 40, enrolledCount: 1 })).toBe(39);
    expect(getEditionRemainingSeats({ capacity: 10, enrolledCount: 12 })).toBe(0);
  });

  it('identifies staff roles correctly', () => {
    expect(isStaffRole('admin')).toBe(true);
    expect(isStaffRole('instructor')).toBe(true);
    expect(isStaffRole('student')).toBe(false);
    expect(isStaffRole(null)).toBe(false);
  });
});

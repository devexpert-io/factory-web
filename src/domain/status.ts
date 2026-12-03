export type BadgeTone = 'success' | 'warning' | 'info' | 'danger' | 'neutral';

export interface StatusPresentation {
  label: string;
  tone: BadgeTone;
}

export type OrderStatus = 'pending' | 'paid' | 'partially_paid' | 'failed' | 'refunded';
export type InstallmentStatus = 'scheduled' | 'paid' | 'cancelled' | 'refunded';
export type EnrollmentStatus = 'active' | 'completed' | 'revoked';
export type EditionStatus = 'upcoming' | 'active' | 'completed' | 'archived';
export type CourseLevel = 'beginner' | 'intermediate' | 'advanced';
export type TicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'normal' | 'high';
export type TicketCategory = 'billing' | 'technical' | 'content' | 'certificate' | 'other';
export type OutboxStatus = 'pending' | 'sent' | 'failed';
export type UserRole = 'student' | 'instructor' | 'admin';

const ORDER_STATUS_MAP: Record<OrderStatus, StatusPresentation> = {
  pending: { label: 'Pendiente', tone: 'warning' },
  paid: { label: 'Pagado', tone: 'success' },
  partially_paid: { label: 'Pago parcial', tone: 'warning' },
  failed: { label: 'Fallido', tone: 'danger' },
  refunded: { label: 'Reembolsado', tone: 'neutral' },
};

const INSTALLMENT_STATUS_MAP: Record<InstallmentStatus, StatusPresentation> = {
  scheduled: { label: 'Programada', tone: 'warning' },
  paid: { label: 'Pagado', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'neutral' },
  refunded: { label: 'Reembolsado', tone: 'neutral' },
};

const ENROLLMENT_STATUS_MAP: Record<EnrollmentStatus, StatusPresentation> = {
  active: { label: 'Activa', tone: 'success' },
  completed: { label: 'Completado', tone: 'success' },
  revoked: { label: 'Revocada', tone: 'danger' },
};

const EDITION_STATUS_MAP: Record<EditionStatus, StatusPresentation> = {
  upcoming: { label: 'Próxima', tone: 'warning' },
  active: { label: 'Activa', tone: 'success' },
  completed: { label: 'Completado', tone: 'success' },
  archived: { label: 'Archivada', tone: 'neutral' },
};

const COURSE_LEVEL_MAP: Record<CourseLevel, StatusPresentation> = {
  beginner: { label: 'Inicial', tone: 'info' },
  intermediate: { label: 'Intermedio', tone: 'info' },
  advanced: { label: 'Avanzado', tone: 'danger' },
};

const TICKET_STATUS_MAP: Record<TicketStatus, StatusPresentation> = {
  open: { label: 'Abierto', tone: 'info' },
  in_progress: { label: 'En curso', tone: 'warning' },
  resolved: { label: 'Resuelto', tone: 'success' },
  closed: { label: 'Cerrado', tone: 'neutral' },
};

const TICKET_PRIORITY_MAP: Record<TicketPriority, StatusPresentation> = {
  low: { label: 'Baja', tone: 'neutral' },
  normal: { label: 'Normal', tone: 'neutral' },
  high: { label: 'Alta', tone: 'danger' },
};

const OUTBOX_STATUS_MAP: Record<OutboxStatus, StatusPresentation> = {
  pending: { label: 'Pendiente', tone: 'warning' },
  sent: { label: 'Enviado', tone: 'success' },
  failed: { label: 'Fallido', tone: 'danger' },
};

const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  billing: 'Facturación',
  technical: 'Técnico',
  content: 'Contenido',
  certificate: 'Certificado',
  other: 'Otro',
};

const OUTBOX_EVENT_LABELS: Record<string, string> = {
  'order.paid': 'Pedido pagado',
  'installment.paid': 'Cuota pagada',
  'order.refunded': 'Pedido reembolsado',
  'ticket.created': 'Ticket abierto',
  'ticket.replied': 'Respuesta de soporte',
};

const USER_ROLE_LABELS: Record<UserRole, string> = {
  student: 'Alumna',
  instructor: 'Profesor',
  admin: 'Admin',
};

export function getOrderStatusMeta(status: OrderStatus): StatusPresentation {
  return ORDER_STATUS_MAP[status];
}

export function getInstallmentStatusMeta(status: InstallmentStatus): StatusPresentation {
  return INSTALLMENT_STATUS_MAP[status];
}

export function getEnrollmentStatusMeta(status: EnrollmentStatus): StatusPresentation {
  return ENROLLMENT_STATUS_MAP[status];
}

export function getEditionStatusMeta(status: EditionStatus): StatusPresentation {
  return EDITION_STATUS_MAP[status];
}

export function getCourseLevelMeta(level: CourseLevel): StatusPresentation {
  return COURSE_LEVEL_MAP[level];
}

export function getTicketStatusMeta(status: TicketStatus): StatusPresentation {
  return TICKET_STATUS_MAP[status];
}

export function getTicketPriorityMeta(priority: TicketPriority): StatusPresentation {
  return TICKET_PRIORITY_MAP[priority];
}

export function getOutboxStatusMeta(status: OutboxStatus): StatusPresentation {
  return OUTBOX_STATUS_MAP[status];
}

export function getTicketCategoryLabel(category: TicketCategory): string {
  return TICKET_CATEGORY_LABELS[category];
}

export function getPaymentPlanLabel(plan: 'single' | 'installments_3'): string {
  return plan === 'installments_3' ? '3 cuotas (+5 %)' : 'Pago único';
}

export function getOutboxEventLabel(eventType: string): string {
  return OUTBOX_EVENT_LABELS[eventType] ?? eventType;
}

export function getUserRoleLabel(role: UserRole): string {
  return USER_ROLE_LABELS[role];
}

/**
 * Día 0 Full Refund eligibility rule (Section 6.3):
 * Only paid or partially_paid orders with paid_cents > 0 and refunded_cents === 0.
 */
export function canOrderBeFullRefunded(order: {
  status: OrderStatus;
  paidCents: number;
  refundedCents: number;
}): boolean {
  const refundableStatus = order.status === 'paid' || order.status === 'partially_paid';
  return refundableStatus && order.paidCents > 0 && order.refundedCents === 0;
}

/**
 * Checks whether an edition accepts new enrollments (Section 6.2).
 */
export function isEditionEnrollable(edition: {
  status: EditionStatus;
  capacity: number;
  enrolledCount: number;
}): boolean {
  const openStatus = edition.status === 'upcoming' || edition.status === 'active';
  return openStatus && edition.enrolledCount < edition.capacity;
}

/**
 * Computes remaining seats for an edition (never negative).
 */
export function getEditionRemainingSeats(edition: {
  capacity: number;
  enrolledCount: number;
}): number {
  return Math.max(0, edition.capacity - edition.enrolledCount);
}

/**
 * Checks whether a user role has staff privileges (instructor or admin).
 */
export function isStaffRole(role: UserRole | null | undefined): boolean {
  return role === 'instructor' || role === 'admin';
}

import type { components, operations, paths } from './schema';

export type { components, operations, paths };

export type Schemas = components['schemas'];

export type ErrorDetail = Schemas['ErrorDetail'];
export type ErrorResponse = Schemas['ErrorResponse'];
export type HealthResponse = Schemas['HealthResponse'];

export type UserRole = Schemas['UserRole'];
export type User = Schemas['User'];
export type RegisterRequest = Schemas['RegisterRequest'];
export type LoginRequest = Schemas['LoginRequest'];
export type RefreshRequest = Schemas['RefreshRequest'];
export type LogoutRequest = Schemas['LogoutRequest'];
export type AuthResponse = Schemas['AuthResponse'];

export type CourseLevel = Schemas['CourseLevel'];
export type EditionStatus = Schemas['EditionStatus'];
export type Edition = Schemas['Edition'];
export type LessonSummary = Schemas['LessonSummary'];
export type CourseModule = Schemas['CourseModule'];
export type CourseSummary = Schemas['CourseSummary'];
export type CourseListResponse = Schemas['CourseListResponse'];
export type CourseDetail = Schemas['CourseDetail'];
export type CreateCourseRequest = Schemas['CreateCourseRequest'];
export type UpdateCourseRequest = Schemas['UpdateCourseRequest'];
export type CreateEditionRequest = Schemas['CreateEditionRequest'];

export type EnrollmentStatus = Schemas['EnrollmentStatus'];
export type EnrollmentSummary = Schemas['EnrollmentSummary'];
export type EnrollmentListResponse = Schemas['EnrollmentListResponse'];
export type EnrollmentLessonItem = Schemas['EnrollmentLessonItem'];
export type EnrollmentModuleItem = Schemas['EnrollmentModuleItem'];
export type EnrollmentDetail = Schemas['EnrollmentDetail'];
export type LessonProgressRequest = Schemas['LessonProgressRequest'];
export type LessonProgressResponse = Schemas['LessonProgressResponse'];

export type DiscountType = Schemas['DiscountType'];
export type PaymentPlan = Schemas['PaymentPlan'];
export type Coupon = Schemas['Coupon'];
export type CouponListResponse = Schemas['CouponListResponse'];
export type CreateCouponRequest = Schemas['CreateCouponRequest'];
export type UpdateCouponRequest = Schemas['UpdateCouponRequest'];
export type ValidateCouponRequest = Schemas['ValidateCouponRequest'];
export type CouponValidationResponse = Schemas['CouponValidationResponse'];

export type OrderStatus = Schemas['OrderStatus'];
export type InstallmentStatus = Schemas['InstallmentStatus'];
export type PaymentInstallment = Schemas['PaymentInstallment'];
export type OrderSummary = Schemas['OrderSummary'];
export type OrderDetail = Schemas['OrderDetail'];
export type OrderListResponse = Schemas['OrderListResponse'];
export type CheckoutRequest = Schemas['CheckoutRequest'];
export type CheckoutResponse = Schemas['CheckoutResponse'];
export type PayInstallmentRequest = Schemas['PayInstallmentRequest'];
export type FullRefundRequest = Schemas['FullRefundRequest'];

export type TicketCategory = Schemas['TicketCategory'];
export type TicketStatus = Schemas['TicketStatus'];
export type TicketPriority = Schemas['TicketPriority'];
export type TicketMessage = Schemas['TicketMessage'];
export type TicketSummary = Schemas['TicketSummary'];
export type TicketDetail = Schemas['TicketDetail'];
export type TicketListResponse = Schemas['TicketListResponse'];
export type CreateTicketRequest = Schemas['CreateTicketRequest'];
export type CreateTicketMessageRequest = Schemas['CreateTicketMessageRequest'];
export type UpdateTicketRequest = Schemas['UpdateTicketRequest'];

export type OutboxStatus = Schemas['OutboxStatus'];
export type OutboxNotification = Schemas['OutboxNotification'];
export type OutboxListResponse = Schemas['OutboxListResponse'];

export type ListCoursesQuery = operations['listCourses']['parameters']['query'];
export type ListEnrollmentsQuery = operations['listEnrollments']['parameters']['query'];
export type ListOrdersQuery = operations['listOrders']['parameters']['query'];
export type ListTicketsQuery = operations['listTickets']['parameters']['query'];
export type ListOutboxQuery = operations['listOutboxNotifications']['parameters']['query'];
export type CertificateFormat = NonNullable<
  operations['downloadCertificate']['parameters']['query']
>['format'];

import { ApiClient, type TextDownloadResult, apiClient } from './client';
import type {
  AuthResponse,
  CertificateFormat,
  CheckoutRequest,
  CheckoutResponse,
  Coupon,
  CouponListResponse,
  CouponValidationResponse,
  CourseDetail,
  CourseListResponse,
  CourseSummary,
  CreateCouponRequest,
  CreateCourseRequest,
  CreateEditionRequest,
  CreateTicketMessageRequest,
  CreateTicketRequest,
  Edition,
  EnrollmentDetail,
  EnrollmentListResponse,
  FullRefundRequest,
  HealthResponse,
  LessonProgressRequest,
  LessonProgressResponse,
  ListCoursesQuery,
  ListEnrollmentsQuery,
  ListOrdersQuery,
  ListOutboxQuery,
  ListTicketsQuery,
  LoginRequest,
  LogoutRequest,
  OrderDetail,
  OrderListResponse,
  OutboxListResponse,
  PayInstallmentRequest,
  RefreshRequest,
  RegisterRequest,
  TicketDetail,
  TicketListResponse,
  TicketMessage,
  TicketSummary,
  UpdateCouponRequest,
  UpdateCourseRequest,
  UpdateTicketRequest,
  User,
  ValidateCouponRequest,
} from './types';

export function createApiEndpoints(client: ApiClient) {
  return {
    // 1. System
    getHealth(): Promise<HealthResponse> {
      return client.requestJson<HealthResponse>('/healthz', { skipAuth: true });
    },

    // 2–6. Auth
    registerUser(body: RegisterRequest): Promise<AuthResponse> {
      return client.requestJson<AuthResponse>('/api/v1/auth/register', {
        method: 'POST',
        body,
        skipAuth: true,
      });
    },

    loginUser(body: LoginRequest): Promise<AuthResponse> {
      return client.requestJson<AuthResponse>('/api/v1/auth/login', {
        method: 'POST',
        body,
        skipAuth: true,
      });
    },

    refreshAuthToken(body: RefreshRequest): Promise<AuthResponse> {
      return client.requestJson<AuthResponse>('/api/v1/auth/refresh', {
        method: 'POST',
        body,
        skipAuth: true,
      });
    },

    logoutUser(body: LogoutRequest): Promise<void> {
      return client.requestVoid('/api/v1/auth/logout', {
        method: 'POST',
        body,
      });
    },

    getCurrentUser(): Promise<User> {
      return client.requestJson<User>('/api/v1/auth/me');
    },

    // 7–8. Public Catalog
    listCourses(query?: ListCoursesQuery): Promise<CourseListResponse> {
      return client.requestJson<CourseListResponse>('/api/v1/courses', {
        query: query
          ? {
              q: query.q,
              category: query.category,
              level: query.level,
              include_unpublished: query.include_unpublished,
            }
          : undefined,
      });
    },

    getCourseDetail(courseId: string): Promise<CourseDetail> {
      return client.requestJson<CourseDetail>(
        `/api/v1/courses/${encodeURIComponent(courseId)}`,
      );
    },

    // 9–12. Admin Catalog
    createCourse(body: CreateCourseRequest): Promise<CourseSummary> {
      return client.requestJson<CourseSummary>('/api/v1/admin/courses', {
        method: 'POST',
        body,
      });
    },

    updateCourse(courseId: string, body: UpdateCourseRequest): Promise<CourseSummary> {
      return client.requestJson<CourseSummary>(
        `/api/v1/admin/courses/${encodeURIComponent(courseId)}`,
        {
          method: 'PUT',
          body,
        },
      );
    },

    deleteCourse(courseId: string): Promise<void> {
      return client.requestVoid(
        `/api/v1/admin/courses/${encodeURIComponent(courseId)}`,
        {
          method: 'DELETE',
        },
      );
    },

    createCourseEdition(courseId: string, body: CreateEditionRequest): Promise<Edition> {
      return client.requestJson<Edition>(
        `/api/v1/admin/courses/${encodeURIComponent(courseId)}/editions`,
        {
          method: 'POST',
          body,
        },
      );
    },

    // 13–16. Learning
    listEnrollments(query?: ListEnrollmentsQuery): Promise<EnrollmentListResponse> {
      return client.requestJson<EnrollmentListResponse>('/api/v1/enrollments', {
        query: query
          ? {
              status: query.status,
              course_id: query.course_id,
            }
          : undefined,
      });
    },

    getEnrollmentDetail(enrollmentId: string): Promise<EnrollmentDetail> {
      return client.requestJson<EnrollmentDetail>(
        `/api/v1/enrollments/${encodeURIComponent(enrollmentId)}`,
      );
    },

    updateLessonProgress(
      enrollmentId: string,
      lessonId: string,
      body: LessonProgressRequest,
    ): Promise<LessonProgressResponse> {
      return client.requestJson<LessonProgressResponse>(
        `/api/v1/enrollments/${encodeURIComponent(enrollmentId)}/lessons/${encodeURIComponent(lessonId)}/progress`,
        {
          method: 'PUT',
          body,
        },
      );
    },

    downloadCertificate(
      enrollmentId: string,
      format: CertificateFormat = 'html',
    ): Promise<TextDownloadResult> {
      return client.requestText(
        `/api/v1/enrollments/${encodeURIComponent(enrollmentId)}/certificate`,
        {
          query: { format },
          accept: format === 'text' ? 'text/plain' : 'text/html',
        },
      );
    },

    // 17–20. Coupons & Admin Coupons
    validateCoupon(body: ValidateCouponRequest): Promise<CouponValidationResponse> {
      return client.requestJson<CouponValidationResponse>('/api/v1/coupons/validate', {
        method: 'POST',
        body,
      });
    },

    listCoupons(): Promise<CouponListResponse> {
      return client.requestJson<CouponListResponse>('/api/v1/admin/coupons');
    },

    createCoupon(body: CreateCouponRequest): Promise<Coupon> {
      return client.requestJson<Coupon>('/api/v1/admin/coupons', {
        method: 'POST',
        body,
      });
    },

    updateCoupon(couponId: string, body: UpdateCouponRequest): Promise<Coupon> {
      return client.requestJson<Coupon>(
        `/api/v1/admin/coupons/${encodeURIComponent(couponId)}`,
        {
          method: 'PATCH',
          body,
        },
      );
    },

    // 21–26. Billing, Installments, Full Refund & Legacy Invoicing
    checkoutOrder(body: CheckoutRequest): Promise<CheckoutResponse> {
      return client.requestJson<CheckoutResponse>('/api/v1/orders/checkout', {
        method: 'POST',
        body,
      });
    },

    listOrders(query?: ListOrdersQuery): Promise<OrderListResponse> {
      return client.requestJson<OrderListResponse>('/api/v1/orders', {
        query: query
          ? {
              status: query.status,
              user_id: query.user_id,
            }
          : undefined,
      });
    },

    getOrderDetail(orderId: string): Promise<OrderDetail> {
      return client.requestJson<OrderDetail>(
        `/api/v1/orders/${encodeURIComponent(orderId)}`,
      );
    },

    payInstallment(
      orderId: string,
      installmentNumber: number,
      body: PayInstallmentRequest,
    ): Promise<OrderDetail> {
      return client.requestJson<OrderDetail>(
        `/api/v1/orders/${encodeURIComponent(orderId)}/installments/${installmentNumber}/pay`,
        {
          method: 'POST',
          body,
        },
      );
    },

    fullRefundOrder(orderId: string, body?: FullRefundRequest): Promise<OrderDetail> {
      return client.requestJson<OrderDetail>(
        `/api/v1/orders/${encodeURIComponent(orderId)}/refund`,
        {
          method: 'POST',
          body: body ?? {},
        },
      );
    },

    getOrderInvoice(orderId: string): Promise<TextDownloadResult> {
      return client.requestText(
        `/api/v1/orders/${encodeURIComponent(orderId)}/invoice`,
        {
          accept: 'text/plain',
        },
      );
    },

    // 27–31. Support Tickets
    listTickets(query?: ListTicketsQuery): Promise<TicketListResponse> {
      return client.requestJson<TicketListResponse>('/api/v1/tickets', {
        query: query
          ? {
              status: query.status,
              category: query.category,
            }
          : undefined,
      });
    },

    createTicket(body: CreateTicketRequest): Promise<TicketDetail> {
      return client.requestJson<TicketDetail>('/api/v1/tickets', {
        method: 'POST',
        body,
      });
    },

    getTicketDetail(ticketId: string): Promise<TicketDetail> {
      return client.requestJson<TicketDetail>(
        `/api/v1/tickets/${encodeURIComponent(ticketId)}`,
      );
    },

    createTicketMessage(
      ticketId: string,
      body: CreateTicketMessageRequest,
    ): Promise<TicketMessage> {
      return client.requestJson<TicketMessage>(
        `/api/v1/tickets/${encodeURIComponent(ticketId)}/messages`,
        {
          method: 'POST',
          body,
        },
      );
    },

    updateTicket(ticketId: string, body: UpdateTicketRequest): Promise<TicketSummary> {
      return client.requestJson<TicketSummary>(
        `/api/v1/tickets/${encodeURIComponent(ticketId)}`,
        {
          method: 'PATCH',
          body,
        },
      );
    },

    // 32. Admin Outbox
    listOutboxNotifications(query?: ListOutboxQuery): Promise<OutboxListResponse> {
      return client.requestJson<OutboxListResponse>('/api/v1/admin/outbox', {
        query: query
          ? {
              event_type: query.event_type,
              status: query.status,
              limit: query.limit,
              offset: query.offset,
            }
          : undefined,
      });
    },
  };
}

export const api = createApiEndpoints(apiClient);
export type FactoryApi = ReturnType<typeof createApiEndpoints>;

import { useCallback } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { AppShell, EmptyState, ToastProvider } from './components';
import { AuthProvider, useAuth } from './features/auth/AuthContext';
import { ProtectedRoute } from './features/auth/ProtectedRoute';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { CatalogPage } from './features/catalog/CatalogPage';
import { CourseDetailPage } from './features/catalog/CourseDetailPage';
import { CheckoutPage } from './features/checkout/CheckoutPage';
import { CampusPage } from './features/learning/CampusPage';
import { EnrollmentDetailPage } from './features/learning/EnrollmentDetailPage';
import { OrdersPage } from './features/orders/OrdersPage';
import { OrderDetailPage } from './features/orders/OrderDetailPage';
import { SupportPage } from './features/support/SupportPage';
import { TicketDetailPage } from './features/support/TicketDetailPage';
import { AdminLayout } from './features/admin/AdminLayout';
import { AdminDashboardPage } from './features/admin/AdminDashboardPage';
import { AdminOrdersTab } from './features/admin/AdminOrdersTab';
import { AdminCoursesTab } from './features/admin/AdminCoursesTab';
import { AdminCouponsTab } from './features/admin/AdminCouponsTab';
import { AdminSupportTab } from './features/admin/AdminSupportTab';
import { AdminOutboxPage } from './features/admin/AdminOutboxPage';

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-xl py-12">
      <EmptyState
        icon={<Compass className="h-6 w-6" />}
        title="Página no encontrada"
        description="La ruta que has solicitado no existe en Factory Campus."
        action={
          <Link to="/" className="fc-btn-primary">
            Volver al catálogo
          </Link>
        }
      />
    </div>
  );
}

function AppRoutes() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = useCallback(async () => {
    await logout();
    navigate('/login', { replace: true, state: null });
  }, [logout, navigate]);

  return (
    <AppShell
      user={
        user
          ? {
              id: user.id,
              fullName: user.full_name,
              email: user.email,
              role: user.role,
              avatarInitials: user.avatar_initials,
            }
          : null
      }
      onLogout={handleLogout}
    >
      <Routes>
        <Route path="/" element={<CatalogPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/courses/:courseId" element={<CourseDetailPage />} />

        <Route
          path="/checkout/:courseId"
          element={
            <ProtectedRoute>
              <CheckoutPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/campus"
          element={
            <ProtectedRoute>
              <CampusPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/campus/:enrollmentId"
          element={
            <ProtectedRoute>
              <EnrollmentDetailPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <OrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:orderId"
          element={
            <ProtectedRoute>
              <OrderDetailPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/support"
          element={
            <ProtectedRoute>
              <SupportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/support/:ticketId"
          element={
            <ProtectedRoute>
              <TicketDetailPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdminDashboardPage />} />
          <Route path="orders" element={<AdminOrdersTab />} />
          <Route path="courses" element={<AdminCoursesTab />} />
          <Route path="coupons" element={<AdminCouponsTab />} />
          <Route path="support" element={<AdminSupportTab />} />
          <Route path="outbox" element={<AdminOutboxPage />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;

import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import type { UserRole } from '../../domain';
import { EmptyState, LoadingState } from '../../components';
import { useAuth } from './AuthContext';

export interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: readonly UserRole[];
}

export function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { user, isLoading, suppressReturnTo } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingState label="Verificando tu sesión..." />;
  }

  if (!user) {
    const returnTo = `${location.pathname}${location.search}`;
    return (
      <Navigate
        to="/login"
        state={suppressReturnTo ? null : { from: returnTo }}
        replace
      />
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <EmptyState
          icon={<ShieldAlert className="h-6 w-6 text-[#B91C1C]" />}
          title="Acceso restringido"
          description="Tu cuenta actual no tiene permisos para acceder a esta sección de Factory Campus."
          action={
            <Link to="/" className="fc-btn-primary">
              Volver al catálogo
            </Link>
          }
        />
      </div>
    );
  }

  return <>{children}</>;
}

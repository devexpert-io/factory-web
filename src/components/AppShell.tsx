import { useState, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  BookOpen,
  GraduationCap,
  LifeBuoy,
  LogOut,
  Menu,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import { getUserRoleLabel, type UserRole } from '../domain';

export interface ShellUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  avatarInitials: string;
}

export interface AppShellProps {
  user: ShellUser | null;
  onLogout: () => void | Promise<void>;
  children: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  icon: typeof BookOpen;
  end?: boolean;
}

export function AppShell({ user, onLogout, children }: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { to: '/', label: 'Catálogo', icon: BookOpen, end: true },
    ...(user
      ? [
          { to: '/campus', label: 'Mi Campus', icon: GraduationCap },
          { to: '/orders', label: 'Pedidos', icon: Receipt },
          { to: '/support', label: 'Soporte', icon: LifeBuoy },
        ]
      : []),
    ...(user?.role === 'admin'
      ? [{ to: '/admin', label: 'Administración', icon: ShieldCheck }]
      : []),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[#2563EB] text-white font-bold text-sm shadow-xs">
                FC
              </span>
              <div className="leading-tight">
                <span className="block text-[15px] font-bold tracking-[-0.02em] text-[#0F172A]">
                  Factory Campus
                </span>
                <span className="block text-[11px] font-medium text-[#64748B]">
                  Academia de Ingeniería
                </span>
              </div>
            </Link>

            <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2 rounded-[8px] px-3 py-2 text-[14px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[#EFF6FF] text-[#2563EB]'
                          : 'text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <div className="hidden sm:flex items-center gap-3">
                <div className="flex items-center gap-2.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] py-1 pl-1.5 pr-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2563EB] text-xs font-semibold text-white">
                    {user.avatarInitials}
                  </span>
                  <div className="leading-tight">
                    <p className="text-[13px] font-semibold text-[#0F172A]">{user.fullName}</p>
                    <p className="text-[11px] text-[#64748B]">{getUserRoleLabel(user.role)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onLogout()}
                  className="fc-btn-secondary !px-2.5 !py-1.5 text-[13px]"
                  title="Cerrar sesión"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden lg:inline">Salir</span>
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link to="/login" className="fc-btn-secondary !py-1.5 text-[13px]">
                  Iniciar sesión
                </Link>
                <Link to="/register" className="fc-btn-primary !py-1.5 text-[13px]">
                  Crear cuenta
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Abrir menú de navegación"
              className="md:hidden rounded-[8px] border border-[#E2E8F0] p-2 text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `inline-flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[14px] font-medium ${
                        isActive
                          ? 'bg-[#EFF6FF] text-[#2563EB]'
                          : 'text-[#475569] hover:bg-[#F1F5F9]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>

            <div className="mt-3 border-t border-[#E2E8F0] pt-3">
              {user ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[13px] font-semibold text-[#0F172A]">{user.fullName}</p>
                    <p className="text-[12px] text-[#64748B]">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void onLogout();
                    }}
                    className="fc-btn-secondary !py-1.5 text-[13px]"
                  >
                    <LogOut className="h-4 w-4" />
                    Salir
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="fc-btn-secondary flex-1 text-center"
                  >
                    Iniciar sesión
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="fc-btn-primary flex-1 text-center"
                  >
                    Crear cuenta
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>

      <footer className="border-t border-[#E2E8F0] bg-white py-5 text-[13px] text-[#64748B]">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6">
          <p>
            <strong className="font-semibold text-[#475569]">Factory Campus</strong> · Entorno local
            sintético (Día 0) · Pagos simulados y datos 100 % ficticios.
          </p>
          <p className="font-mono-code text-[12px] text-[#64748B]">EUR · es-ES</p>
        </div>
      </footer>
    </div>
  );
}

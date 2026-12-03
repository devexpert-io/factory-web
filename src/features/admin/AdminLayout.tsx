import { NavLink, Outlet } from 'react-router-dom';
import {
  BookOpen,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  Receipt,
  Tag,
} from 'lucide-react';

const ADMIN_TABS = [
  { to: '/admin', label: 'Resumen', icon: LayoutDashboard, end: true },
  { to: '/admin/orders', label: 'Pedidos', icon: Receipt, end: false },
  { to: '/admin/courses', label: 'Cursos', icon: BookOpen, end: false },
  { to: '/admin/coupons', label: 'Cupones', icon: Tag, end: false },
  { to: '/admin/support', label: 'Soporte', icon: LifeBuoy, end: false },
  { to: '/admin/outbox', label: 'Outbox', icon: Mail, end: false },
] as const;

export function AdminLayout() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#E2E8F0] pb-4">
        <div>
          <span className="text-[12px] font-semibold uppercase tracking-wider text-[#2563EB]">
            Backoffice · Administración
          </span>
          <h1 className="mt-0.5 text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#0F172A]">
            Gestión de Factory Campus
          </h1>
        </div>

        <nav
          aria-label="Secciones de administración"
          className="flex flex-wrap items-center gap-1.5"
        >
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-[8px] border px-3.5 py-2 text-[13px] font-semibold transition-colors ${
                    isActive
                      ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                      : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <Outlet />
    </div>
  );
}

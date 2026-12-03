import type { UserRole } from '../../domain';

export const DEMO_PASSWORD = 'DemoCampus2027!';

export interface DemoAccount {
  id: string;
  label: string;
  fullName: string;
  email: string;
  role: UserRole;
  initials: string;
  description: string;
  accentColor: string;
}

export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    id: 'usr_student_ana',
    label: 'Ana · Alumna',
    fullName: 'Ana García López',
    email: 'ana.test@example.com',
    role: 'student',
    initials: 'AG',
    description: 'Cursos activos (78 % y 22 %), pedido en 3 cuotas y soporte.',
    accentColor: '#2563EB',
  },
  {
    id: 'usr_instructor_nino',
    label: 'Nino · Instructor',
    fullName: 'Nino Ruano Martín',
    email: 'nino.test@example.com',
    role: 'instructor',
    initials: 'NR',
    description: 'Profesor de Go/Testing/SRE y atención de tickets staff.',
    accentColor: '#0D9488',
  },
  {
    id: 'usr_admin_campus',
    label: 'Admin · Gestión',
    fullName: 'Elena Vidal Ruiz',
    email: 'admin@factory-campus.example',
    role: 'admin',
    initials: 'EV',
    description: 'Backoffice: cursos, cupones, reembolso total y outbox.',
    accentColor: '#4F46E5',
  },
  {
    id: 'usr_student_sofia',
    label: 'Sofía · Certificado 100%',
    fullName: 'Sofía Núñez Álvarez',
    email: 'sofia.nunez@example.com',
    role: 'student',
    initials: 'SN',
    description: 'SQL completado al 100 % con certificado UTF-8 listo.',
    accentColor: '#059669',
  },
] as const;

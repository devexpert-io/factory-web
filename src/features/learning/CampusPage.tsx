import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, BookOpen, GraduationCap, Receipt } from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type EnrollmentStatus,
  type EnrollmentSummary,
} from '../../api';
import { formatDateEs, getEnrollmentStatusMeta, isStaffRole } from '../../domain';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  ProgressBar,
  StatusBadge,
  StatusPresentationBadge,
} from '../../components';
import { useAuth } from '../auth/AuthContext';

const STATUS_FILTERS: ReadonlyArray<{ value: '' | EnrollmentStatus; label: string }> = [
  { value: '', label: 'Todas' },
  { value: 'active', label: 'Activas' },
  { value: 'completed', label: 'Completadas' },
  { value: 'revoked', label: 'Revocadas' },
];

export function CampusPage() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState<EnrollmentSummary[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | EnrollmentStatus>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEnrollments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listEnrollments({
        status: statusFilter || undefined,
      });
      setEnrollments(response.items);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadEnrollments();
  }, [loadEnrollments]);

  const showStudentName = isStaffRole(user?.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#0F172A]">
            Mi Campus
          </h1>
          <p className="mt-1 text-[14px] text-[#475569]">
            {showStudentName
              ? 'Seguimiento de tus matrículas y del progreso de tus alumnos.'
              : 'Retoma tus lecciones, marca tu avance y descarga tus certificados al alcanzar el 100 %.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar matrículas">
          {STATUS_FILTERS.map((opt) => (
            <button
              key={opt.value || 'all'}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === opt.value
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadEnrollments()} />}

      {loading ? (
        <LoadingState label="Cargando tus matrículas..." />
      ) : enrollments.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="h-6 w-6" />}
          title="Todavía no tienes matrículas en esta vista"
          description="Explora el catálogo de Factory Campus para inscribirte en tu primer curso técnico."
          action={
            <Link to="/" className="fc-btn-primary">
              Explorar catálogo
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {enrollments.map((enrollment) => {
            const statusMeta = getEnrollmentStatusMeta(enrollment.status);
            return (
              <article
                key={enrollment.id}
                className="fc-card flex flex-col overflow-hidden"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: enrollment.course_accent || '#2563EB' }}
                />
                <div className="flex flex-1 flex-col p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h2 className="text-[16px] font-semibold leading-[24px] text-[#0F172A]">
                        <Link
                          to={`/campus/${enrollment.id}`}
                          className="hover:text-[#2563EB]"
                        >
                          {enrollment.course_title}
                        </Link>
                      </h2>
                      <p className="mt-0.5 text-[13px] text-[#475569]">
                        {enrollment.edition_name}
                        {showStudentName && ` · ${enrollment.student_name}`}
                      </p>
                    </div>
                    <StatusPresentationBadge meta={statusMeta} />
                  </div>

                  <ProgressBar
                    percent={enrollment.progress_percent}
                    label={`${enrollment.completed_lessons} de ${enrollment.total_lessons} lecciones completadas`}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#64748B]">
                    <span>Matriculado el {formatDateEs(enrollment.enrolled_at)}</span>
                    {enrollment.certificate_available && (
                      <StatusBadge label="Certificado disponible" tone="success" />
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-4">
                    <Link
                      to={`/orders/${enrollment.order_id}`}
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#2563EB]"
                    >
                      <Receipt className="h-4 w-4" />
                      Ver pedido
                    </Link>

                    <div className="flex items-center gap-2">
                      {enrollment.certificate_available && (
                        <Link
                          to={`/campus/${enrollment.id}?certificate=1`}
                          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#0D9488] bg-[#F0FDFA] px-3 py-1.5 text-[13px] font-semibold text-[#0F766E] hover:bg-[#CCFBF1]"
                        >
                          <Award className="h-4 w-4" />
                          Certificado
                        </Link>
                      )}
                      <Link
                        to={`/campus/${enrollment.id}`}
                        className="fc-btn-primary !py-1.5 !px-3.5 text-[13px]"
                      >
                        <BookOpen className="h-4 w-4" />
                        {enrollment.status === 'revoked' ? 'Consultar detalle' : 'Abrir aula'}
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

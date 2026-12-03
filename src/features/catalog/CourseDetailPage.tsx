import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Lock,
  User,
  Users,
} from 'lucide-react';
import { api, getReadableErrorMessage, type CourseDetail, type LessonSummary } from '../../api';
import {
  formatDateEs,
  getCourseLevelMeta,
  getEditionRemainingSeats,
  getEditionStatusMeta,
  isEditionEnrollable,
  previewThreeInstallmentPlan,
} from '../../domain';
import {
  ErrorBanner,
  LoadingState,
  MarkdownView,
  Money,
  StatusBadge,
  StatusPresentationBadge,
} from '../../components';

export function CourseDetailPage() {
  const { courseId = '' } = useParams();
  const navigate = useNavigate();

  const [course, setCourse] = useState<CourseDetail | null>(null);
  const [selectedEditionId, setSelectedEditionId] = useState('');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [previewLesson, setPreviewLesson] = useState<LessonSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCourse = useCallback(async () => {
    if (!courseId) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const detail = await api.getCourseDetail(courseId);
      setCourse(detail);

      const firstOpenEdition = detail.editions.find((ed) =>
        isEditionEnrollable({
          status: ed.status,
          capacity: ed.capacity,
          enrolledCount: ed.enrolled_count,
        }),
      );
      setSelectedEditionId(firstOpenEdition?.id ?? detail.editions[0]?.id ?? '');

      const initialExpanded: Record<string, boolean> = {};
      detail.modules.forEach((mod, idx) => {
        initialExpanded[mod.id] = idx === 0;
      });
      setExpandedModules(initialExpanded);

      const firstPreview =
        detail.modules.flatMap((m) => m.lessons).find((l) => l.is_preview && l.content_markdown) ??
        null;
      setPreviewLesson(firstPreview);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadCourse();
  }, [loadCourse]);

  if (loading) {
    return <LoadingState label="Cargando detalles del curso..." />;
  }

  if (error || !course) {
    return (
      <div className="space-y-4">
        <Link to="/" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB]">
          <ArrowLeft className="h-4 w-4" />
          Volver al catálogo
        </Link>
        <ErrorBanner
          message={error ?? 'No se ha encontrado el curso solicitado.'}
          onRetry={() => void loadCourse()}
        />
      </div>
    );
  }

  const levelMeta = getCourseLevelMeta(course.level);
  const installmentPreview = previewThreeInstallmentPlan(course.price_cents);
  const selectedEdition = course.editions.find((ed) => ed.id === selectedEditionId) ?? null;
  const canEnrollSelected = selectedEdition
    ? isEditionEnrollable({
        status: selectedEdition.status,
        capacity: selectedEdition.capacity,
        enrolledCount: selectedEdition.enrolled_count,
      })
    : false;

  function handleEnroll() {
    if (!course || !selectedEdition || !canEnrollSelected) {
      return;
    }
    navigate(`/checkout/${course.id}?editionId=${encodeURIComponent(selectedEdition.id)}`);
  }

  function toggleModule(moduleId: string) {
    setExpandedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  }

  return (
    <div className="space-y-6">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#2563EB]"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al catálogo
      </Link>

      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <div className="space-y-6 lg:col-span-8">
          <section className="fc-card overflow-hidden">
            <div
              className="h-2 w-full"
              style={{ backgroundColor: course.cover_accent || '#2563EB' }}
            />
            <div className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-xs font-semibold text-[#475569]">
                  {course.category}
                </span>
                <StatusPresentationBadge meta={levelMeta} />
                {!course.published && <StatusBadge label="Borrador" tone="neutral" />}
              </div>

              <h1 className="mt-3 text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#0F172A]">
                {course.title}
              </h1>
              <p className="mt-2 text-[15px] leading-[24px] text-[#475569]">{course.subtitle}</p>

              <div className="mt-4 flex flex-wrap gap-5 border-y border-[#E2E8F0] py-3 text-[13px] text-[#475569]">
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-4 w-4 text-[#64748B]" />
                  Profesor: <strong className="text-[#0F172A]">{course.instructor_name}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#64748B]" />
                  {course.duration_hours} horas prácticas
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-[#64748B]" />
                  {course.lessons_count} lecciones en {course.modules.length} módulos
                </span>
              </div>

              <div className="mt-4 text-[14px] leading-[22px] text-[#334155] whitespace-pre-line">
                {course.description}
              </div>
            </div>
          </section>

          <section className="fc-card p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h2 className="text-[18px] font-semibold leading-[26px] tracking-[-0.01em] text-[#0F172A]">
                Temario del curso
              </h2>
              <span className="text-[13px] text-[#64748B]">
                {course.modules.length} módulos · {course.lessons_count} lecciones
              </span>
            </div>

            <div className="space-y-3">
              {course.modules.map((mod) => {
                const isOpen = Boolean(expandedModules[mod.id]);
                return (
                  <div
                    key={mod.id}
                    className="overflow-hidden rounded-[10px] border border-[#E2E8F0]"
                  >
                    <button
                      type="button"
                      onClick={() => toggleModule(mod.id)}
                      className="flex w-full items-center justify-between gap-3 bg-[#F8FAFC] px-4 py-3 text-left hover:bg-[#F1F5F9] cursor-pointer"
                    >
                      <div>
                        <p className="text-[14px] font-semibold text-[#0F172A]">
                          Módulo {mod.order_index} · {mod.title}
                        </p>
                        <p className="mt-0.5 text-[12px] text-[#64748B]">{mod.description}</p>
                      </div>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-[#64748B]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-[#64748B]" />
                      )}
                    </button>

                    {isOpen && (
                      <ul className="divide-y divide-[#E2E8F0] bg-white">
                        {mod.lessons.map((lesson) => {
                          const canPreview = Boolean(lesson.content_markdown);
                          const isSelectedPreview = previewLesson?.id === lesson.id;
                          return (
                            <li
                              key={lesson.id}
                              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {canPreview ? (
                                  <Eye className="h-4 w-4 shrink-0 text-[#2563EB]" />
                                ) : (
                                  <Lock className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                                )}
                                <span className="text-[14px] text-[#0F172A]">
                                  {mod.order_index}.{lesson.order_index} {lesson.title}
                                </span>
                                {lesson.is_preview && (
                                  <StatusBadge label="Vista previa" tone="info" />
                                )}
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="font-mono-code text-[12px] text-[#64748B]">
                                  {lesson.duration_minutes} min
                                </span>
                                {canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewLesson(lesson)}
                                    className={`rounded-[8px] px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                      isSelectedPreview
                                        ? 'bg-[#2563EB] text-white'
                                        : 'bg-[#EFF6FF] text-[#2563EB] hover:bg-[#DBEAFE]'
                                    }`}
                                  >
                                    {isSelectedPreview ? 'Leyendo' : 'Leer lección'}
                                  </button>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {previewLesson?.content_markdown && (
            <section className="fc-card p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3">
                <div>
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-[#2563EB]">
                    Lección de muestra gratuita
                  </span>
                  <h3 className="mt-0.5 text-[16px] font-semibold text-[#0F172A]">
                    {previewLesson.title}
                  </h3>
                </div>
                <span className="font-mono-code text-[12px] text-[#64748B]">
                  {previewLesson.duration_minutes} min de lectura
                </span>
              </div>
              <MarkdownView content={previewLesson.content_markdown} />
            </section>
          )}
        </div>

        <aside className="fc-card p-6 lg:col-span-4 lg:sticky lg:top-22 space-y-5">
          <div>
            <span className="text-[12px] font-semibold uppercase tracking-wider text-[#64748B]">
              Matrícula completa
            </span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-[28px] font-bold tracking-[-0.02em] text-[#0F172A]">
                <Money cents={course.price_cents} />
              </span>
              <span className="text-[12px] text-[#64748B]">IVA 21 % incluido</span>
            </div>
            <p className="mt-1 text-[13px] text-[#475569]">
              O fracciona en 3 cuotas de{' '}
              <strong className="text-[#0F172A]">
                <Money cents={installmentPreview.regularInstallmentCents} mono />
              </strong>{' '}
              (total <Money cents={installmentPreview.totalCents} mono />, +5 %)
            </p>
          </div>

          <div className="space-y-2.5">
            <label className="block text-[13px] font-semibold text-[#0F172A]">
              Elige una edición
            </label>
            {course.editions.length === 0 ? (
              <p className="rounded-[8px] bg-[#F1F5F9] p-3 text-[13px] text-[#475569]">
                Actualmente no hay ediciones abiertas para este curso.
              </p>
            ) : (
              <div className="space-y-2">
                {course.editions.map((edition) => {
                  const enrollable = isEditionEnrollable({
                    status: edition.status,
                    capacity: edition.capacity,
                    enrolledCount: edition.enrolled_count,
                  });
                  const seats = getEditionRemainingSeats({
                    capacity: edition.capacity,
                    enrolledCount: edition.enrolled_count,
                  });
                  const isSelected = selectedEditionId === edition.id;
                  const statusMeta = getEditionStatusMeta(edition.status);

                  return (
                    <label
                      key={edition.id}
                      className={`block rounded-[10px] border p-3 transition-colors ${
                        isSelected
                          ? 'border-[#2563EB] bg-[#EFF6FF]/60'
                          : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
                      } ${enrollable ? 'cursor-pointer' : 'opacity-65 cursor-not-allowed'}`}
                    >
                      <div className="flex items-start gap-2.5">
                        <input
                          type="radio"
                          name="course-edition"
                          value={edition.id}
                          checked={isSelected}
                          disabled={!enrollable}
                          onChange={() => setSelectedEditionId(edition.id)}
                          className="mt-1 accent-[#2563EB]"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[#0F172A]">
                              {edition.name}
                            </span>
                            <StatusPresentationBadge meta={statusMeta} />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#64748B]">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {formatDateEs(edition.start_date)} – {formatDateEs(edition.end_date)}
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Users className="h-3 w-3" />
                              {seats} plazas libres
                            </span>
                          </div>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={!canEnrollSelected}
            onClick={handleEnroll}
            className="fc-btn-primary w-full py-2.5"
          >
            Matricularme
          </button>

          <ul className="space-y-1.5 border-t border-[#E2E8F0] pt-4 text-[12px] text-[#475569]">
            <li>• Acceso inmediato a todas las lecciones Markdown</li>
            <li>• Certificado descargable UTF-8 al completar el 100 %</li>
            <li>• Factura simplificada con IVA 21 % desglosado</li>
            <li>• Soporte directo con el equipo docente</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}

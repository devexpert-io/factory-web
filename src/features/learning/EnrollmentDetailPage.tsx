import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Circle,
  Clock,
  Download,
  FileText,
  Lock,
} from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type CertificateFormat,
  type EnrollmentDetail,
  type EnrollmentLessonItem,
} from '../../api';
import { getEnrollmentStatusMeta, remainingLessonsCount } from '../../domain';
import {
  ErrorBanner,
  LoadingState,
  MarkdownView,
  Modal,
  ProgressBar,
  StatusPresentationBadge,
  useToast,
} from '../../components';

export function EnrollmentDetailPage() {
  const { enrollmentId = '' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [enrollment, setEnrollment] = useState<EnrollmentDetail | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingLessonId, setUpdatingLessonId] = useState<string | null>(null);

  // Certificate modal state
  const [certificateModalOpen, setCertificateModalOpen] = useState(false);
  const [certificateFormat, setCertificateFormat] = useState<CertificateFormat>('html');
  const [certificateContent, setCertificateContent] = useState<string>('');
  const [certificateFilename, setCertificateFilename] = useState<string>('');
  const [loadingCertificate, setLoadingCertificate] = useState(false);
  const [certificateError, setCertificateError] = useState<string | null>(null);

  const loadEnrollment = useCallback(async () => {
    if (!enrollmentId) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const detail = await api.getEnrollmentDetail(enrollmentId);
      setEnrollment(detail);

      const allLessons = detail.modules.flatMap((mod) => mod.lessons);
      const firstIncomplete = allLessons.find((lesson) => !lesson.completed);
      setSelectedLessonId((prev) => {
        if (prev && allLessons.some((l) => l.id === prev)) {
          return prev;
        }
        return firstIncomplete?.id ?? allLessons[0]?.id ?? '';
      });
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [enrollmentId]);

  useEffect(() => {
    void loadEnrollment();
  }, [loadEnrollment]);

  const fetchCertificate = useCallback(
    async (format: CertificateFormat) => {
      if (!enrollmentId) {
        return;
      }
      setLoadingCertificate(true);
      setCertificateError(null);
      try {
        const result = await api.downloadCertificate(enrollmentId, format);
        setCertificateContent(result.content);
        setCertificateFilename(
          result.filename ??
            `certificado-${enrollmentId}.${format === 'text' ? 'txt' : 'html'}`,
        );
      } catch (err) {
        setCertificateError(getReadableErrorMessage(err));
      } finally {
        setLoadingCertificate(false);
      }
    },
    [enrollmentId],
  );

  // Auto-open certificate modal if ?certificate=1 and certificate is available
  useEffect(() => {
    if (enrollment?.certificate_available && searchParams.get('certificate') === '1') {
      setCertificateModalOpen(true);
      void fetchCertificate('html');
      setSearchParams({}, { replace: true });
    }
  }, [enrollment, searchParams, setSearchParams, fetchCertificate]);

  const flatLessons = useMemo<Array<{ moduleTitle: string; moduleOrder: number; lesson: EnrollmentLessonItem }>>(() => {
    if (!enrollment) {
      return [];
    }
    return enrollment.modules.flatMap((mod) =>
      mod.lessons.map((lesson) => ({
        moduleTitle: mod.title,
        moduleOrder: mod.order_index,
        lesson,
      })),
    );
  }, [enrollment]);

  const activeIndex = flatLessons.findIndex((item) => item.lesson.id === selectedLessonId);
  const activeEntry = activeIndex >= 0 ? flatLessons[activeIndex] : flatLessons[0];

  async function handleToggleLesson(lesson: EnrollmentLessonItem) {
    if (!enrollment || enrollment.status === 'revoked') {
      return;
    }

    const nextCompleted = !lesson.completed;
    setUpdatingLessonId(lesson.id);
    try {
      const updated = await api.updateLessonProgress(enrollment.id, lesson.id, {
        completed: nextCompleted,
      });

      setEnrollment((prev) => {
        if (!prev) {
          return prev;
        }
        return {
          ...prev,
          status: updated.enrollment_status,
          progress_percent: updated.progress_percent,
          completed_lessons: updated.completed_lessons,
          total_lessons: updated.total_lessons,
          certificate_available: updated.certificate_available,
          modules: prev.modules.map((mod) => ({
            ...mod,
            lessons: mod.lessons.map((item) =>
              item.id === lesson.id
                ? {
                    ...item,
                    completed: updated.completed,
                    completed_at: updated.completed_at ?? null,
                  }
                : item,
            ),
          })),
        };
      });

      if (updated.certificate_available && !enrollment.certificate_available) {
        showToast('¡Enhorabuena! Has completado el 100 % y desbloqueado tu certificado.', 'success');
      } else {
        showToast(
          nextCompleted
            ? 'Lección marcada como completada.'
            : 'Lección marcada como pendiente.',
          'info',
        );
      }
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    } finally {
      setUpdatingLessonId(null);
    }
  }

  function handleOpenCertificate(format: CertificateFormat = 'html') {
    setCertificateFormat(format);
    setCertificateModalOpen(true);
    void fetchCertificate(format);
  }

  function handleSwitchCertificateFormat(format: CertificateFormat) {
    setCertificateFormat(format);
    void fetchCertificate(format);
  }

  function handleDownloadFile() {
    if (!certificateContent) {
      return;
    }
    const mime =
      certificateFormat === 'text'
        ? 'text/plain;charset=utf-8'
        : 'text/html;charset=utf-8';
    const blob = new Blob([certificateContent], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download =
      certificateFilename ||
      `certificado-${enrollmentId}.${certificateFormat === 'text' ? 'txt' : 'html'}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return <LoadingState label="Cargando aula virtual..." />;
  }

  if (error || !enrollment) {
    return (
      <div className="space-y-4">
        <Link to="/campus" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#2563EB]">
          <ArrowLeft className="h-4 w-4" />
          Volver a Mi Campus
        </Link>
        <ErrorBanner
          message={error ?? 'No se ha encontrado la matrícula solicitada.'}
          onRetry={() => void loadEnrollment()}
        />
      </div>
    );
  }

  const statusMeta = getEnrollmentStatusMeta(enrollment.status);
  const remaining = remainingLessonsCount(enrollment.completed_lessons, enrollment.total_lessons);
  const prevLesson = activeIndex > 0 ? flatLessons[activeIndex - 1]?.lesson : null;
  const nextLesson =
    activeIndex >= 0 && activeIndex < flatLessons.length - 1
      ? flatLessons[activeIndex + 1]?.lesson
      : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/campus"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#475569] hover:text-[#2563EB]"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a Mi Campus
        </Link>
        <Link
          to={`/orders/${enrollment.order_id}`}
          className="text-[13px] font-medium text-[#2563EB] hover:text-[#1D4ED8]"
        >
          Ver pedido y factura
        </Link>
      </div>

      {/* Cabecera de matrícula + barra de progreso */}
      <section className="fc-card overflow-hidden">
        <div
          className="h-1.5 w-full"
          style={{ backgroundColor: enrollment.course_accent || '#2563EB' }}
        />
        <div className="p-5 sm:p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[22px] font-bold leading-[30px] tracking-[-0.02em] text-[#0F172A]">
                {enrollment.course_title}
              </h1>
              <StatusPresentationBadge meta={statusMeta} />
            </div>
            <p className="text-[13px] text-[#475569]">
              {enrollment.edition_name} · Alumna: <strong>{enrollment.student_name}</strong>
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:min-w-[340px]">
            <div className="flex-1">
              <ProgressBar
                percent={enrollment.progress_percent}
                label={`${enrollment.completed_lessons}/${enrollment.total_lessons} lecciones`}
              />
            </div>

            {enrollment.certificate_available ? (
              <button
                type="button"
                onClick={() => handleOpenCertificate('html')}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[8px] bg-[#0D9488] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
              >
                <Award className="h-4 w-4" />
                Descargar certificado
              </button>
            ) : (
              <span className="shrink-0 rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[12px] text-[#64748B]">
                {enrollment.status === 'revoked'
                  ? 'Certificado no disponible'
                  : `Faltan ${remaining} ${remaining === 1 ? 'lección' : 'lecciones'} para el certificado`}
              </span>
            )}
          </div>
        </div>
      </section>

      {enrollment.status === 'revoked' && (
        <div className="flex items-start gap-2.5 rounded-[10px] border border-[#FECACA] bg-[#FEE2E2] px-4 py-3 text-[13px] text-[#B91C1C]">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Esta matrícula ha sido <strong>revocada</strong> tras el reembolso total del pedido. El
            progreso y la emisión de certificado se encuentran bloqueados.
          </p>
        </div>
      )}

      {/* Lector de lecciones + barra lateral */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <aside className="fc-card p-4 lg:col-span-4 space-y-4">
          <h2 className="text-[14px] font-semibold uppercase tracking-wider text-[#64748B]">
            Contenidos del curso
          </h2>

          <div className="space-y-4">
            {enrollment.modules.map((mod) => (
              <div key={mod.id} className="space-y-1.5">
                <p className="text-[13px] font-semibold text-[#0F172A]">
                  Módulo {mod.order_index}. {mod.title}
                </p>
                <ul className="space-y-1">
                  {mod.lessons.map((lesson) => {
                    const isSelected = activeEntry?.lesson.id === lesson.id;
                    return (
                      <li key={lesson.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedLessonId(lesson.id)}
                          className={`flex w-full items-start gap-2.5 rounded-[8px] px-2.5 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#EFF6FF] font-semibold text-[#1D4ED8]'
                              : 'text-[#334155] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          {lesson.completed ? (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D9488]" />
                          ) : (
                            <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#CBD5E1]" />
                          )}
                          <span className="flex-1 leading-[18px]">{lesson.title}</span>
                          <span className="font-mono-code text-[11px] text-[#64748B] shrink-0">
                            {lesson.duration_minutes}m
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </aside>

        <section className="fc-card p-6 lg:col-span-8 space-y-6">
          {activeEntry ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E2E8F0] pb-4">
                <div>
                  <span className="text-[12px] font-semibold uppercase tracking-wider text-[#2563EB]">
                    Módulo {activeEntry.moduleOrder} · {activeEntry.moduleTitle}
                  </span>
                  <h2 className="mt-1 text-[20px] font-bold leading-[28px] tracking-[-0.01em] text-[#0F172A]">
                    {activeEntry.lesson.title}
                  </h2>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-[12px] text-[#64748B]">
                    <Clock className="h-3.5 w-3.5" />
                    Duración estimada: {activeEntry.lesson.duration_minutes} minutos
                  </p>
                </div>

                <label
                  className={`inline-flex items-center gap-2 rounded-[8px] border px-3.5 py-2 text-[13px] font-semibold transition-colors ${
                    activeEntry.lesson.completed
                      ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                      : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                  } ${
                    enrollment.status === 'revoked' || updatingLessonId === activeEntry.lesson.id
                      ? 'opacity-60 cursor-not-allowed'
                      : 'cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={activeEntry.lesson.completed}
                    disabled={
                      enrollment.status === 'revoked' ||
                      updatingLessonId === activeEntry.lesson.id
                    }
                    onChange={() => void handleToggleLesson(activeEntry.lesson)}
                    className="h-4 w-4 accent-[#0D9488]"
                  />
                  <span>
                    {updatingLessonId === activeEntry.lesson.id
                      ? 'Guardando...'
                      : activeEntry.lesson.completed
                        ? 'Lección completada'
                        : 'Marcar como completada'}
                  </span>
                </label>
              </div>

              <MarkdownView content={activeEntry.lesson.content_markdown} />

              <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                {prevLesson ? (
                  <button
                    type="button"
                    onClick={() => setSelectedLessonId(prevLesson.id)}
                    className="fc-btn-secondary text-[13px]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Anterior
                  </button>
                ) : (
                  <span />
                )}

                {nextLesson ? (
                  <button
                    type="button"
                    onClick={() => setSelectedLessonId(nextLesson.id)}
                    className="fc-btn-primary text-[13px]"
                  >
                    Siguiente lección
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : enrollment.certificate_available ? (
                  <button
                    type="button"
                    onClick={() => handleOpenCertificate('html')}
                    className="inline-flex items-center gap-2 rounded-[8px] bg-[#0D9488] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0F766E] cursor-pointer"
                  >
                    <Award className="h-4 w-4" />
                    Ver certificado
                  </button>
                ) : (
                  <span className="text-[12px] text-[#64748B]">Última lección del temario</span>
                )}
              </div>
            </>
          ) : (
            <p className="text-[14px] text-[#475569]">
              Este curso aún no tiene lecciones publicadas.
            </p>
          )}
        </section>
      </div>

      {/* Modal de Certificado UTF-8 */}
      <Modal
        open={certificateModalOpen}
        onClose={() => setCertificateModalOpen(false)}
        title="Certificado de finalización"
        description={`Emitido para ${enrollment.student_name} · ${enrollment.course_title}`}
        maxWidthClass="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCertificateModalOpen(false)}
              className="fc-btn-secondary"
            >
              Cerrar
            </button>
            <button
              type="button"
              disabled={!certificateContent || loadingCertificate}
              onClick={handleDownloadFile}
              className="fc-btn-primary"
            >
              <Download className="h-4 w-4" />
              Descargar {certificateFormat === 'text' ? '.txt' : '.html'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSwitchCertificateFormat('html')}
              className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                certificateFormat === 'html'
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                  : 'border-[#E2E8F0] bg-white text-[#475569]'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              Formato HTML imprimible
            </button>
            <button
              type="button"
              onClick={() => handleSwitchCertificateFormat('text')}
              className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                certificateFormat === 'text'
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                  : 'border-[#E2E8F0] bg-white text-[#475569]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Texto plano UTF-8 (.txt)
            </button>
          </div>

          {certificateError && <ErrorBanner message={certificateError} />}

          {loadingCertificate ? (
            <LoadingState label="Generando certificado UTF-8..." />
          ) : certificateFormat === 'html' ? (
            <iframe
              title="Vista previa del certificado HTML"
              sandbox=""
              srcDoc={certificateContent}
              className="h-[380px] w-full rounded-[10px] border border-[#E2E8F0] bg-white"
            />
          ) : (
            <pre className="overflow-x-auto rounded-[10px] border border-[#E2E8F0] bg-[#0F172A] p-4 text-[13px] leading-[20px] text-[#F8FAFC] whitespace-pre-wrap">
              {certificateContent}
            </pre>
          )}
        </div>
      </Modal>
    </div>
  );
}

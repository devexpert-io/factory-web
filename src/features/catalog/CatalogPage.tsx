import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Calendar, Clock, Search, User } from 'lucide-react';
import { api, getReadableErrorMessage, type CourseLevel, type CourseSummary } from '../../api';
import {
  formatDateEs,
  getCourseLevelMeta,
  previewThreeInstallmentPlan,
} from '../../domain';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  Money,
  StatusPresentationBadge,
} from '../../components';

const CATEGORIES = ['Backend', 'Frontend', 'Mobile', 'Calidad', 'DevOps', 'Datos'] as const;

const LEVEL_OPTIONS: ReadonlyArray<{ value: '' | CourseLevel; label: string }> = [
  { value: '', label: 'Todos los niveles' },
  { value: 'beginner', label: 'Inicial' },
  { value: 'intermediate', label: 'Intermedio' },
  { value: 'advanced', label: 'Avanzado' },
];

export function CatalogPage() {
  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<'' | CourseLevel>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listCourses({
        q: appliedSearch || undefined,
        category: selectedCategory || undefined,
        level: selectedLevel || undefined,
      });
      setCourses(response.items);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [appliedSearch, selectedCategory, selectedLevel]);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAppliedSearch(searchInput.trim());
    }, 200);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  function clearFilters() {
    setSearchInput('');
    setAppliedSearch('');
    setSelectedCategory('');
    setSelectedLevel('');
  }

  const hasActiveFilters = Boolean(appliedSearch || selectedCategory || selectedLevel);

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#0F172A]">
            Catálogo de formación técnica
          </h1>
          <p className="mt-1 text-[14px] leading-[22px] text-[#475569]">
            Cursos prácticos de arquitectura, calidad, frontend, mobile y observabilidad impartidos
            por ingenieros en activo.
          </p>
        </div>
        <div className="text-[13px] font-medium text-[#64748B] tabular-nums">
          {!loading && `${courses.length} ${courses.length === 1 ? 'curso disponible' : 'cursos disponibles'}`}
        </div>
      </section>

      <section className="fc-card p-4 sm:p-5 space-y-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar cursos por título, tecnología o tema..."
              aria-label="Buscar cursos"
              className="fc-input !pl-9"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filtrar por nivel"
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value as '' | CourseLevel)}
              className="fc-input"
            >
              {LEVEL_OPTIONS.map((opt) => (
                <option key={opt.value || 'all'} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3 flex items-center justify-end">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="fc-btn-secondary w-full md:w-auto text-[13px]"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por categoría">
          <button
            type="button"
            onClick={() => setSelectedCategory('')}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              selectedCategory === ''
                ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9]'
            }`}
          >
            Todas
          </button>
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() =>
                setSelectedCategory((prev) => (prev === category ? '' : category))
              }
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                selectedCategory === category
                  ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
                  : 'border-[#E2E8F0] bg-white text-[#475569] hover:bg-[#F1F5F9]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={() => void loadCourses()} />}

      {loading ? (
        <LoadingState label="Cargando catálogo de cursos..." />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-6 w-6" />}
          title="No hemos encontrado cursos con esos filtros"
          description="Prueba con otro término de búsqueda o restablece la categoría y el nivel seleccionados."
          action={
            hasActiveFilters ? (
              <button type="button" onClick={clearFilters} className="fc-btn-secondary">
                Ver todos los cursos
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const levelMeta = getCourseLevelMeta(course.level);
            const installmentPreview = previewThreeInstallmentPlan(course.price_cents);

            return (
              <article
                key={course.id}
                className="fc-card flex flex-col overflow-hidden transition-shadow hover:shadow-md"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: course.cover_accent || '#2563EB' }}
                />

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#F1F5F9] px-2.5 py-0.5 text-[12px] font-medium text-[#475569]">
                      {course.category}
                    </span>
                    <StatusPresentationBadge meta={levelMeta} />
                  </div>

                  <h2 className="mt-3 text-[16px] font-semibold leading-[24px] text-[#0F172A]">
                    <Link
                      to={`/courses/${course.slug}`}
                      className="hover:text-[#2563EB] transition-colors"
                    >
                      {course.title}
                    </Link>
                  </h2>

                  <p className="mt-1.5 flex-1 text-[13px] leading-[20px] text-[#475569]">
                    {course.subtitle}
                  </p>

                  <div className="mt-4 space-y-1.5 border-t border-[#E2E8F0] pt-3.5 text-[13px] text-[#475569]">
                    <div className="flex items-center gap-2">
                      <User className="h-3.5 w-3.5 text-[#64748B]" />
                      <span>{course.instructor_name}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-[#64748B]" />
                        {course.duration_hours} h
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-[#64748B]" />
                        {course.lessons_count} lecciones
                      </span>
                    </div>
                    {course.next_edition && (
                      <div className="flex items-center gap-2 text-[12px] text-[#64748B]">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>
                          {course.next_edition.name} · inicio{' '}
                          {formatDateEs(course.next_edition.start_date)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                    <div>
                      <div className="text-[20px] font-bold leading-none text-[#0F172A]">
                        <Money cents={course.price_cents} />
                      </div>
                      <p className="mt-1 text-[12px] text-[#64748B]">
                        o 3 cuotas de{' '}
                        <Money cents={installmentPreview.regularInstallmentCents} mono />
                      </p>
                    </div>

                    <Link
                      to={`/courses/${course.slug}`}
                      className="fc-btn-primary !px-3.5 !py-2 text-[13px]"
                    >
                      Ver curso
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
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

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarPlus, Edit3, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import {
  api,
  getReadableErrorMessage,
  type CourseLevel,
  type CourseSummary,
  type EditionStatus,
} from '../../api';
import {
  centsToEurosInput,
  getCourseLevelMeta,
  parseEurosInputToCents,
} from '../../domain';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  Modal,
  Money,
  StatusBadge,
  StatusPresentationBadge,
  useToast,
} from '../../components';

interface CourseFormState {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  level: CourseLevel;
  category: string;
  instructor_id: string;
  priceEuros: string;
  duration_hours: string;
  cover_accent: string;
  published: boolean;
}

const INITIAL_COURSE_FORM: CourseFormState = {
  slug: '',
  title: '',
  subtitle: '',
  description: '',
  level: 'intermediate',
  category: 'Backend',
  instructor_id: 'usr_instructor_nino',
  priceEuros: '499,00',
  duration_hours: '30',
  cover_accent: '#2563EB',
  published: true,
};

const INSTRUCTOR_OPTIONS = [
  { id: 'usr_instructor_nino', name: 'Nino Ruano Martín' },
  { id: 'usr_instructor_carlos', name: 'Carlos Vega Prieto' },
] as const;

export function AdminCoursesTab() {
  const { showToast } = useToast();

  const [courses, setCourses] = useState<CourseSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Course modal (create/edit)
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseSummary | null>(null);
  const [form, setForm] = useState<CourseFormState>(INITIAL_COURSE_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [savingCourse, setSavingCourse] = useState(false);

  // Edition modal
  const [editionTargetCourse, setEditionTargetCourse] = useState<CourseSummary | null>(null);
  const [editionCode, setEditionCode] = useState('');
  const [editionName, setEditionName] = useState('');
  const [editionStart, setEditionStart] = useState('2027-09-15');
  const [editionEnd, setEditionEnd] = useState('2027-11-15');
  const [editionCapacity, setEditionCapacity] = useState('35');
  const [editionStatus, setEditionStatus] = useState<EditionStatus>('upcoming');
  const [savingEdition, setSavingEdition] = useState(false);
  const [editionError, setEditionError] = useState<string | null>(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await api.listCourses({ include_unpublished: true });
      setCourses(response.items);
    } catch (err) {
      setError(getReadableErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  function openCreateModal() {
    setEditingCourse(null);
    setForm(INITIAL_COURSE_FORM);
    setFormError(null);
    setCourseModalOpen(true);
  }

  function openEditModal(course: CourseSummary) {
    setEditingCourse(course);
    setForm({
      slug: course.slug,
      title: course.title,
      subtitle: course.subtitle,
      description: course.description,
      level: course.level,
      category: course.category,
      instructor_id: course.instructor_id,
      priceEuros: centsToEurosInput(course.price_cents),
      duration_hours: String(course.duration_hours),
      cover_accent: course.cover_accent,
      published: course.published,
    });
    setFormError(null);
    setCourseModalOpen(true);
  }

  async function handleSaveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const priceCents = parseEurosInputToCents(form.priceEuros);
    const durationHours = Number.parseInt(form.duration_hours, 10);

    if (priceCents === null) {
      setFormError('Introduce un precio válido en euros (por ejemplo 499,00).');
      return;
    }
    if (!Number.isSafeInteger(durationHours) || durationHours < 1) {
      setFormError('La duración debe ser un número entero mayor o igual a 1 hora.');
      return;
    }

    setSavingCourse(true);
    try {
      if (editingCourse) {
        const updated = await api.updateCourse(editingCourse.id, {
          title: form.title.trim(),
          subtitle: form.subtitle.trim(),
          description: form.description.trim(),
          level: form.level,
          category: form.category.trim(),
          instructor_id: form.instructor_id,
          price_cents: priceCents,
          duration_hours: durationHours,
          cover_accent: form.cover_accent,
          published: form.published,
        });
        setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        showToast(`Curso «${updated.title}» actualizado.`, 'success');
      } else {
        const created = await api.createCourse({
          slug: form.slug.trim().toLowerCase(),
          title: form.title.trim(),
          subtitle: form.subtitle.trim(),
          description: form.description.trim(),
          level: form.level,
          category: form.category.trim(),
          instructor_id: form.instructor_id,
          price_cents: priceCents,
          duration_hours: durationHours,
          cover_accent: form.cover_accent,
          published: form.published,
        });
        setCourses((prev) => [created, ...prev]);
        showToast(`Curso «${created.title}» creado.`, 'success');
      }
      setCourseModalOpen(false);
    } catch (err) {
      setFormError(getReadableErrorMessage(err));
    } finally {
      setSavingCourse(false);
    }
  }

  async function handleTogglePublished(course: CourseSummary) {
    try {
      const updated = await api.updateCourse(course.id, {
        title: course.title,
        subtitle: course.subtitle,
        description: course.description,
        level: course.level,
        category: course.category,
        instructor_id: course.instructor_id,
        price_cents: course.price_cents,
        duration_hours: course.duration_hours,
        cover_accent: course.cover_accent,
        published: !course.published,
      });
      setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      showToast(
        updated.published ? 'Curso publicado en el catálogo.' : 'Curso pasado a borrador.',
        'info',
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    }
  }

  async function handleDeleteCourse(course: CourseSummary) {
    try {
      await api.deleteCourse(course.id);
      setCourses((prev) => prev.filter((c) => c.id !== course.id));
      showToast(`Curso «${course.title}» eliminado.`, 'success');
    } catch (err) {
      showToast(getReadableErrorMessage(err), 'error');
    }
  }

  async function handleCreateEdition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editionTargetCourse) {
      return;
    }
    setEditionError(null);
    const capacity = Number.parseInt(editionCapacity, 10);
    if (!Number.isSafeInteger(capacity) || capacity < 1) {
      setEditionError('La capacidad debe ser un entero positivo.');
      return;
    }

    setSavingEdition(true);
    try {
      const created = await api.createCourseEdition(editionTargetCourse.id, {
        code: editionCode.trim().toUpperCase(),
        name: editionName.trim(),
        start_date: editionStart,
        end_date: editionEnd,
        capacity,
        status: editionStatus,
      });
      showToast(`Edición ${created.code} añadida a «${editionTargetCourse.title}».`, 'success');
      setEditionTargetCourse(null);
      setEditionCode('');
      setEditionName('');
      void loadCourses();
    } catch (err) {
      setEditionError(getReadableErrorMessage(err));
    } finally {
      setSavingEdition(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] text-[#475569]">
          Gestiona el catálogo, visibilidad y ediciones activas de la academia.
        </p>
        <button type="button" onClick={openCreateModal} className="fc-btn-primary">
          <Plus className="h-4 w-4" />
          Nuevo curso
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => void loadCourses()} />}

      {loading ? (
        <LoadingState label="Cargando catálogo de administración..." />
      ) : courses.length === 0 ? (
        <EmptyState
          title="No hay cursos creados"
          description="Crea el primer curso técnico para que aparezca en el catálogo."
          action={
            <button type="button" onClick={openCreateModal} className="fc-btn-primary">
              Crear curso
            </button>
          }
        />
      ) : (
        <div className="fc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F1F5F9] text-[12px] font-semibold uppercase tracking-wider text-[#475569]">
                  <th className="px-4 py-3">Curso</th>
                  <th className="px-4 py-3">Categoría / Nivel</th>
                  <th className="px-4 py-3">Profesor</th>
                  <th className="px-4 py-3 text-right">Precio</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {courses.map((course) => (
                  <tr key={course.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: course.cover_accent }}
                        />
                        <span className="font-semibold text-[#0F172A]">{course.title}</span>
                      </div>
                      <p className="mt-0.5 font-mono-code text-[11px] text-[#64748B]">
                        {course.slug} · {course.duration_hours} h
                      </p>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[#F1F5F9] px-2 py-0.5 text-xs font-medium text-[#475569]">
                          {course.category}
                        </span>
                        <StatusPresentationBadge meta={getCourseLevelMeta(course.level)} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top text-[#334155]">
                      {course.instructor_name}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top font-semibold text-[#0F172A]">
                      <Money cents={course.price_cents} mono />
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {course.published ? (
                        <StatusBadge label="Publicado" tone="success" />
                      ) : (
                        <StatusBadge label="Borrador" tone="neutral" />
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right align-top">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(course)}
                          className="fc-btn-secondary !px-2.5 !py-1.5 text-[12px]"
                          title="Editar curso"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditionTargetCourse(course);
                            setEditionError(null);
                          }}
                          className="fc-btn-secondary !px-2.5 !py-1.5 text-[12px]"
                          title="Añadir edición"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          Edición
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleTogglePublished(course)}
                          className="fc-btn-secondary !px-2 !py-1.5 text-[12px]"
                          title={course.published ? 'Ocultar curso' : 'Publicar curso'}
                        >
                          {course.published ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCourse(course)}
                          className="fc-btn-secondary !px-2 !py-1.5 text-[12px] text-[#B91C1C]"
                          title="Eliminar curso (solo sin pedidos/matrículas)"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Crear / Editar Curso */}
      <Modal
        open={courseModalOpen}
        onClose={() => setCourseModalOpen(false)}
        title={editingCourse ? `Editar curso · ${editingCourse.title}` : 'Crear nuevo curso'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSaveCourse(e)} className="space-y-4">
          {formError && <ErrorBanner message={formError} />}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Título</label>
              <input
                type="text"
                required
                minLength={3}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Arquitectura Hexagonal Práctica"
                className="fc-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                Slug URL
              </label>
              <input
                type="text"
                required
                disabled={Boolean(editingCourse)}
                pattern="^[a-z0-9-]+$"
                value={form.slug}
                onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                placeholder="arquitectura-hexagonal-practica"
                className="fc-input font-mono-code"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Subtítulo</label>
            <input
              type="text"
              required
              value={form.subtitle}
              onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
              placeholder="Puertos, adaptadores y dominio puro sin sobreingeniería"
              className="fc-input"
            />
          </div>

          <div>
            <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
              Descripción
            </label>
            <textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="fc-input"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                Categoría
              </label>
              <input
                type="text"
                required
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="fc-input"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Nivel</label>
              <select
                value={form.level}
                onChange={(e) => setForm((f) => ({ ...f, level: e.target.value as CourseLevel }))}
                className="fc-input"
              >
                <option value="beginner">Inicial</option>
                <option value="intermediate">Intermedio</option>
                <option value="advanced">Avanzado</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                Profesor
              </label>
              <select
                value={form.instructor_id}
                onChange={(e) => setForm((f) => ({ ...f, instructor_id: e.target.value }))}
                className="fc-input"
              >
                {INSTRUCTOR_OPTIONS.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                Precio (EUR)
              </label>
              <input
                type="text"
                required
                value={form.priceEuros}
                onChange={(e) => setForm((f) => ({ ...f, priceEuros: e.target.value }))}
                placeholder="499,00"
                className="fc-input font-mono-code"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                Duración (horas)
              </label>
              <input
                type="number"
                required
                min={1}
                value={form.duration_hours}
                onChange={(e) => setForm((f) => ({ ...f, duration_hours: e.target.value }))}
                className="fc-input font-mono-code"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
                Color acento
              </label>
              <input
                type="color"
                value={form.cover_accent}
                onChange={(e) => setForm((f) => ({ ...f, cover_accent: e.target.value }))}
                className="h-[38px] w-full rounded-[8px] border border-[#CBD5E1] bg-white p-1 cursor-pointer"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-[13px] font-medium text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm((f) => ({ ...f, published: e.target.checked }))}
              className="h-4 w-4 accent-[#2563EB]"
            />
            Curso visible en el catálogo público
          </label>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCourseModalOpen(false)}
              className="fc-btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={savingCourse} className="fc-btn-primary">
              {savingCourse ? 'Guardando...' : editingCourse ? 'Guardar cambios' : 'Crear curso'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Crear Edición */}
      <Modal
        open={Boolean(editionTargetCourse)}
        onClose={() => setEditionTargetCourse(null)}
        title={
          editionTargetCourse
            ? `Nueva edición · ${editionTargetCourse.title}`
            : 'Nueva edición'
        }
      >
        <form onSubmit={(e) => void handleCreateEdition(e)} className="space-y-4">
          {editionError && <ErrorBanner message={editionError} />}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Código</label>
              <input
                type="text"
                required
                minLength={3}
                value={editionCode}
                onChange={(e) => setEditionCode(e.target.value)}
                placeholder="GO-2027-03"
                className="fc-input font-mono-code uppercase"
              />
            </div>

            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Estado</label>
              <select
                value={editionStatus}
                onChange={(e) => setEditionStatus(e.target.value as EditionStatus)}
                className="fc-input"
              >
                <option value="upcoming">Próxima</option>
                <option value="active">Activa</option>
                <option value="completed">Completada</option>
                <option value="archived">Archivada</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">
              Nombre de la edición
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={editionName}
              onChange={(e) => setEditionName(e.target.value)}
              placeholder="Edición Otoño 2027"
              className="fc-input"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Inicio</label>
              <input
                type="date"
                required
                value={editionStart}
                onChange={(e) => setEditionStart(e.target.value)}
                className="fc-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Fin</label>
              <input
                type="date"
                required
                value={editionEnd}
                onChange={(e) => setEditionEnd(e.target.value)}
                className="fc-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-[13px] font-medium text-[#0F172A]">Plazas</label>
              <input
                type="number"
                required
                min={1}
                value={editionCapacity}
                onChange={(e) => setEditionCapacity(e.target.value)}
                className="fc-input font-mono-code"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setEditionTargetCourse(null)}
              className="fc-btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={savingEdition} className="fc-btn-primary">
              {savingEdition ? 'Creando...' : 'Crear edición'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

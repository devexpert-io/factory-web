import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, type CourseSummary } from '../../api';
import { CatalogPage } from './CatalogPage';

const MOCK_COURSES: CourseSummary[] = [
  {
    id: 'crs_go_backend',
    slug: 'arquitectura-apis-go',
    title: 'Arquitectura de APIs en Go en Producción',
    subtitle: 'Servicios HTTP mantenibles y dominio puro',
    description: 'Curso práctico de backend.',
    level: 'intermediate',
    category: 'Backend',
    instructor_id: 'usr_instructor_nino',
    instructor_name: 'Nino Ruano Martín',
    price_cents: 49900,
    currency: 'EUR',
    duration_hours: 32,
    cover_accent: '#2563EB',
    published: true,
    lessons_count: 9,
    next_edition: null,
  },
  {
    id: 'crs_testing_ci',
    slug: 'testing-calidad-determinista',
    title: 'Testing Determinista y Calidad en CI/CD',
    subtitle: 'Suites rápidas, mutación y contratos',
    description: 'Calidad sin flakiness.',
    level: 'advanced',
    category: 'Calidad',
    instructor_id: 'usr_instructor_nino',
    instructor_name: 'Nino Ruano Martín',
    price_cents: 59900,
    currency: 'EUR',
    duration_hours: 40,
    cover_accent: '#D97706',
    published: true,
    lessons_count: 9,
    next_edition: null,
  },
];

describe('features/catalog/CatalogPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders courses with es-ES euro pricing, 3-installment preview, and links', async () => {
    vi.spyOn(api, 'listCourses').mockResolvedValue({
      items: MOCK_COURSES,
      total: 2,
    });

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    expect(
      await screen.findByText('Arquitectura de APIs en Go en Producción'),
    ).toBeInTheDocument();
    expect(screen.getByText('499,00 €')).toBeInTheDocument();
    expect(screen.getByText('174,65 €')).toBeInTheDocument();
    expect(screen.getByText('599,00 €')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Ver curso/i })).toHaveLength(2);
  });

  it('passes category and level filters to api.listCourses', async () => {
    const user = userEvent.setup();
    const listSpy = vi.spyOn(api, 'listCourses').mockResolvedValue({
      items: [MOCK_COURSES[1]!],
      total: 1,
    });

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findByText('Testing Determinista y Calidad en CI/CD');

    await user.click(screen.getByRole('button', { name: 'Calidad' }));
    await user.selectOptions(screen.getByLabelText(/Filtrar por nivel/i), 'advanced');

    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        q: undefined,
        category: 'Calidad',
        level: 'advanced',
      });
    });
  });

  it('renders empty state when no courses match and resets filters on click', async () => {
    const user = userEvent.setup();
    const listSpy = vi
      .spyOn(api, 'listCourses')
      .mockResolvedValueOnce({ items: MOCK_COURSES, total: 2 })
      .mockResolvedValueOnce({ items: [], total: 0 })
      .mockResolvedValueOnce({ items: MOCK_COURSES, total: 2 });

    render(
      <MemoryRouter>
        <CatalogPage />
      </MemoryRouter>,
    );

    await screen.findByText('Arquitectura de APIs en Go en Producción');
    await user.click(screen.getByRole('button', { name: 'DevOps' }));

    expect(
      await screen.findByText(/No hemos encontrado cursos con esos filtros/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ver todos los cursos/i }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenLastCalledWith({
        q: undefined,
        category: undefined,
        level: undefined,
      });
    });
  });
});

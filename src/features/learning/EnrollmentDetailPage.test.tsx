import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, type EnrollmentDetail } from '../../api';
import { ToastProvider } from '../../components';
import { EnrollmentDetailPage } from './EnrollmentDetailPage';

const MOCK_ENROLLMENT: EnrollmentDetail = {
  id: 'enr_001',
  user_id: 'usr_student_ana',
  student_name: 'Ana García López',
  course_id: 'crs_go_backend',
  course_slug: 'arquitectura-apis-go',
  course_title: 'Arquitectura de APIs en Go en Producción',
  course_accent: '#2563EB',
  edition_id: 'ed_go_2027_q1',
  edition_name: 'Edición Primavera 2027',
  order_id: 'ord_001',
  status: 'active',
  progress_percent: 50,
  completed_lessons: 1,
  total_lessons: 2,
  certificate_available: false,
  enrolled_at: '2027-02-10T10:00:00Z',
  modules: [
    {
      id: 'mod_go_1',
      title: 'Fundamentos HTTP',
      description: 'Routing y dominio puro',
      order_index: 1,
      lessons: [
        {
          id: 'les_go_1_1',
          module_id: 'mod_go_1',
          title: 'Lección 1 · Completada',
          content_markdown: '# Bienvenida\n\nContenido inicial.',
          duration_minutes: 20,
          order_index: 1,
          completed: true,
        },
        {
          id: 'les_go_1_2',
          module_id: 'mod_go_1',
          title: 'Lección 2 · Dominio puro',
          content_markdown: '# Dominio puro\n\nUsa `int64` para céntimos.',
          duration_minutes: 25,
          order_index: 2,
          completed: false,
        },
      ],
    },
  ],
};

function renderEnrollmentPage(initialPath = '/campus/enr_001') {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <ToastProvider>
        <Routes>
          <Route path="/campus/:enrollmentId" element={<EnrollmentDetailPage />} />
        </Routes>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('features/learning/EnrollmentDetailPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('toggles lesson progress to 100% and unlocks the certificate download button', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'getEnrollmentDetail').mockResolvedValue(MOCK_ENROLLMENT);
    const updateSpy = vi.spyOn(api, 'updateLessonProgress').mockResolvedValue({
      enrollment_id: 'enr_001',
      lesson_id: 'les_go_1_2',
      completed: true,
      completed_at: '2027-02-22T19:00:00Z',
      progress_percent: 100,
      completed_lessons: 2,
      total_lessons: 2,
      enrollment_status: 'completed',
      certificate_available: true,
    });

    renderEnrollmentPage();
    expect(await screen.findByText('50%')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Lección 2 · Dominio puro' })).toBeInTheDocument();

    const checkbox = screen.getByRole('checkbox');
    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith('enr_001', 'les_go_1_2', { completed: true });
    });

    expect(await screen.findByText('100%')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Descargar certificado/i })).toBeInTheDocument();
  });

  it('fetches and displays UTF-8 certificate preserving accented Spanish names', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'getEnrollmentDetail').mockResolvedValue({
      ...MOCK_ENROLLMENT,
      id: 'enr_004',
      student_name: 'Sofía Núñez Álvarez',
      status: 'completed',
      progress_percent: 100,
      completed_lessons: 2,
      certificate_available: true,
    });

    const certSpy = vi
      .spyOn(api, 'downloadCertificate')
      .mockResolvedValueOnce({
        content: '<!DOCTYPE html><html><body><h1>Sofía Núñez Álvarez</h1></body></html>',
        contentType: 'text/html; charset=utf-8',
        filename: 'certificado-enr_004.html',
      })
      .mockResolvedValueOnce({
        content: 'FACTORY CAMPUS · CERTIFICADO\nAlumna: Sofía Núñez Álvarez\nCódigo: FC-CERT-enr_004',
        contentType: 'text/plain; charset=utf-8',
        filename: 'certificado-enr_004.txt',
      });

    renderEnrollmentPage('/campus/enr_004');

    const certBtn = await screen.findByRole('button', { name: /Descargar certificado/i });
    await user.click(certBtn);

    expect(certSpy).toHaveBeenCalledWith('enr_004', 'html');
    expect(await screen.findByTitle(/Vista previa del certificado HTML/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Texto plano UTF-8/i }));
    await waitFor(() => {
      expect(certSpy).toHaveBeenCalledWith('enr_004', 'text');
    });
    expect(await screen.findByText(/FC-CERT-enr_004/)).toBeInTheDocument();
  });

  it('locks progress toggling when enrollment is revoked', async () => {
    vi.spyOn(api, 'getEnrollmentDetail').mockResolvedValue({
      ...MOCK_ENROLLMENT,
      status: 'revoked',
      certificate_available: false,
    });

    renderEnrollmentPage();
    expect(
      await screen.findByText(/tras el reembolso total del pedido/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).toBeDisabled();
  });
});

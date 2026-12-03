import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, apiClient } from '../../api';
import { ToastProvider } from '../../components';
import { AuthProvider, useAuth } from './AuthContext';
import { DEMO_PASSWORD } from './demoAccounts';
import { LoginPage } from './LoginPage';
import { ProtectedRoute } from './ProtectedRoute';

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/campus" element={<div>Campus Home</div>} />
            <Route path="/admin" element={<div>Admin Home</div>} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe('features/auth/LoginPage', () => {
  beforeEach(() => {
    apiClient.clearTokens();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    apiClient.clearTokens();
  });

  it('renders all 4 1-click demo login cards with local DemoCampus2027! hint', () => {
    renderLogin();

    expect(screen.getByRole('button', { name: /Ana · Alumna/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nino · Profesor/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Elena · Admin/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sofía · Certificado 100%/i })).toBeInTheDocument();
    expect(screen.getByText(DEMO_PASSWORD)).toBeInTheDocument();
  });

  it('logs in Ana with 1 click using DemoCampus2027! and redirects to /campus', async () => {
    const user = userEvent.setup();
    const loginSpy = vi.spyOn(api, 'loginUser').mockResolvedValue({
      access_token: 'jwt_ana',
      refresh_token: 'rt_ana_1234567890123456',
      token_type: 'Bearer',
      expires_in: 3600,
      user: {
        id: 'usr_student_ana',
        email: 'ana.test@example.com',
        full_name: 'Ana García López',
        role: 'student',
        avatar_initials: 'AG',
        created_at: '2027-01-10T09:00:00Z',
      },
    });

    renderLogin();
    await user.click(screen.getByRole('button', { name: /Ana · Alumna/i }));

    expect(loginSpy).toHaveBeenCalledWith({
      email: 'ana.test@example.com',
      password: DEMO_PASSWORD,
    });
    expect(await screen.findByText('Campus Home')).toBeInTheDocument();
  });

  it('redirects Admin demo login directly to /admin', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'loginUser').mockResolvedValue({
      access_token: 'jwt_admin',
      refresh_token: 'rt_admin_1234567890123456',
      token_type: 'Bearer',
      expires_in: 3600,
      user: {
        id: 'usr_admin_campus',
        email: 'admin@factory-campus.example',
        full_name: 'Elena Vidal Ruiz',
        role: 'admin',
        avatar_initials: 'EV',
        created_at: '2027-01-10T09:00:00Z',
      },
    });

    renderLogin();
    await user.click(screen.getByRole('button', { name: /Elena · Admin/i }));

    expect(await screen.findByText('Admin Home')).toBeInTheDocument();
  });

  it('shows structured Spanish error banner when login fails with 401', async () => {
    const user = userEvent.setup();
    vi.spyOn(api, 'loginUser').mockRejectedValue(
      new ApiError({
        status: 401,
        code: 'unauthorized',
        message: 'Credenciales inválidas o sesión expirada.',
      }),
    );

    renderLogin();
    await user.type(screen.getByLabelText(/Correo electrónico/i), 'ana.test@example.com');
    await user.type(screen.getByLabelText(/Contraseña/i), 'Incorrecta123');
    await user.click(screen.getByRole('button', { name: /Entrar al campus/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Credenciales inválidas o sesión expirada.',
      );
    });
  });

  it('clears returnTo state on explicit logout from a user-scoped protected route', async () => {
    const user = userEvent.setup();
    apiClient.setTokens({
      accessToken: 'jwt_ana',
      refreshToken: 'rt_ana_1234567890123456',
    });
    vi.spyOn(api, 'getCurrentUser').mockResolvedValue({
      id: 'usr_student_ana',
      email: 'ana.test@example.com',
      full_name: 'Ana García López',
      role: 'student',
      avatar_initials: 'AG',
      created_at: '2027-01-10T09:00:00Z',
    });
    vi.spyOn(api, 'logoutUser').mockResolvedValue(undefined);
    vi.spyOn(api, 'loginUser').mockResolvedValue({
      access_token: 'jwt_sofia',
      refresh_token: 'rt_sofia_1234567890123456',
      token_type: 'Bearer',
      expires_in: 3600,
      user: {
        id: 'usr_student_sofia',
        email: 'sofia.nunez@example.com',
        full_name: 'Sofía Núñez Álvarez',
        role: 'student',
        avatar_initials: 'SN',
        created_at: '2027-01-10T09:00:00Z',
      },
    });

    function TicketPageWithLogout() {
      const { logout } = useAuth();
      return (
        <div>
          <span>Ana Private Ticket</span>
          <button type="button" onClick={() => void logout()}>
            Salir
          </button>
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={['/support/tkt_ana_private']}>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/campus" element={<div>Campus Home</div>} />
              <Route
                path="/support/:ticketId"
                element={
                  <ProtectedRoute>
                    <TicketPageWithLogout />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Ana Private Ticket')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salir' }));

    const sofiaBtn = await screen.findByRole('button', { name: /Sofía · Certificado 100%/i });
    await user.click(sofiaBtn);

    expect(await screen.findByText('Campus Home')).toBeInTheDocument();
    expect(screen.queryByText('Ana Private Ticket')).not.toBeInTheDocument();
  });
});

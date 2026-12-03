import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, Lock, Mail } from 'lucide-react';
import { getReadableErrorMessage, isApiError } from '../../api';
import { ErrorBanner, useToast } from '../../components';
import { useAuth } from './AuthContext';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, type DemoAccount } from './demoAccounts';

export function LoginPage() {
  const { login, clearSuppressReturnTo } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    clearSuppressReturnTo();
  }, [clearSuppressReturnTo]);

  const returnTo = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activeDemoId, setActiveDemoId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);

  async function performLogin(targetEmail: string, targetPassword: string, demoId?: string) {
    setErrorMessage(null);
    setErrorCode(undefined);
    setSubmitting(true);
    setActiveDemoId(demoId ?? null);

    try {
      const authenticatedUser = await login(targetEmail, targetPassword);
      showToast(`Sesión iniciada como ${authenticatedUser.full_name}`, 'success');
      if (returnTo) {
        navigate(returnTo, { replace: true });
      } else if (authenticatedUser.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/campus', { replace: true });
      }
    } catch (err) {
      setErrorMessage(getReadableErrorMessage(err));
      setErrorCode(isApiError(err) ? err.code : undefined);
    } finally {
      setSubmitting(false);
      setActiveDemoId(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setErrorMessage('Introduce tu correo electrónico y contraseña.');
      return;
    }
    void performLogin(email, password);
  }

  function handleDemoLogin(account: DemoAccount) {
    setEmail(account.email);
    setPassword(DEMO_PASSWORD);
    void performLogin(account.email, DEMO_PASSWORD, account.id);
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-12 lg:items-start py-4">
      <section className="fc-card p-6 sm:p-7 lg:col-span-6">
        <div className="mb-6">
          <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#0F172A]">
            Inicia sesión en Factory Campus
          </h1>
          <p className="mt-1.5 text-[14px] leading-[22px] text-[#475569]">
            Accede a tus cursos, seguimiento de progreso, facturas y soporte técnico.
          </p>
        </div>

        {errorMessage && (
          <ErrorBanner message={errorMessage} code={errorCode} className="mb-5" />
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="login-email"
              className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
            >
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ana.test@example.com"
                className="fc-input !pl-9"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="fc-input !pl-9"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="fc-btn-primary w-full py-2.5"
          >
            {submitting && !activeDemoId ? 'Accediendo...' : 'Entrar al campus'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-5 text-center text-[13px] text-[#475569]">
          ¿Aún no tienes cuenta?{' '}
          <Link to="/register" className="font-semibold text-[#2563EB] hover:text-[#1D4ED8]">
            Crear cuenta gratuita
          </Link>
        </p>
      </section>

      <section className="fc-card p-6 sm:p-7 lg:col-span-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-semibold leading-[26px] tracking-[-0.01em] text-[#0F172A]">
              Acceso rápido demo (entorno local)
            </h2>
            <p className="mt-1 text-[13px] leading-[18px] text-[#475569]">
              Cuentas 100 % sintéticas sembradas en SQLite. Un clic inicia sesión automáticamente.
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#BFDBFE] bg-[#DBEAFE] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
            <KeyRound className="h-3 w-3" />
            Demo
          </span>
        </div>

        <div className="mt-4 grid gap-3">
          {DEMO_ACCOUNTS.map((account) => {
            const isBusy = submitting && activeDemoId === account.id;
            return (
              <button
                key={account.id}
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin(account)}
                className="group flex w-full items-center gap-3.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-left transition-all hover:border-[#2563EB] hover:bg-[#EFF6FF]/60 disabled:opacity-60 cursor-pointer"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: account.accentColor }}
                >
                  {account.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="shrink-0 whitespace-nowrap text-[14px] font-semibold text-[#0F172A] group-hover:text-[#1D4ED8]">
                      {account.label}
                    </span>
                    <span
                      title={account.email}
                      className="min-w-0 truncate font-mono-code text-[11px] text-[#64748B]"
                    >
                      {account.email}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[12px] leading-[16px] text-[#475569]">
                    {isBusy ? 'Iniciando sesión...' : account.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-[8px] border border-[#E2E8F0] bg-[#F1F5F9] px-3.5 py-2.5 text-[12px] text-[#475569]">
          Contraseña compartida de entorno local:{' '}
          <code className="font-mono-code font-semibold text-[#0F172A]">{DEMO_PASSWORD}</code>
        </div>
      </section>
    </div>
  );
}

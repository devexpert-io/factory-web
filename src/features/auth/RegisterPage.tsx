import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, User as UserIcon, UserPlus } from 'lucide-react';
import { getReadableErrorMessage, isApiError } from '../../api';
import { ErrorBanner, useToast } from '../../components';
import { useAuth } from './AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | undefined>(undefined);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setErrorCode(undefined);

    if (fullName.trim().length < 2) {
      setErrorMessage('Introduce tu nombre completo (mínimo 2 caracteres).');
      return;
    }
    if (!email.trim().includes('@')) {
      setErrorMessage('Introduce una dirección de correo electrónico válida.');
      return;
    }
    if (password.length < 8) {
      setErrorMessage('La contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await register(fullName, email, password);
      showToast(`¡Bienvenida al campus, ${created.full_name}!`, 'success');
      navigate('/campus', { replace: true });
    } catch (err) {
      setErrorMessage(getReadableErrorMessage(err));
      setErrorCode(isApiError(err) ? err.code : undefined);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-6">
      <div className="fc-card p-6 sm:p-7">
        <div className="mb-6">
          <h1 className="text-[24px] font-bold leading-[32px] tracking-[-0.02em] text-[#0F172A]">
            Crear cuenta de alumna
          </h1>
          <p className="mt-1.5 text-[14px] leading-[22px] text-[#475569]">
            Regístrate para matricularte en los cursos de Factory Campus y seguir tu progreso.
          </p>
        </div>

        {errorMessage && (
          <ErrorBanner message={errorMessage} code={errorCode} className="mb-5" />
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="register-fullname"
              className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
            >
              Nombre completo
            </label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                id="register-fullname"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Lucía Morales Torres"
                className="fc-input !pl-9"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
            >
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="lucia.dev@example.com"
                className="fc-input !pl-9"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="mb-1.5 block text-[13px] font-medium text-[#0F172A]"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
              <input
                id="register-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
                className="fc-input !pl-9"
              />
            </div>
          </div>

          <button type="submit" disabled={submitting} className="fc-btn-primary w-full py-2.5">
            <UserPlus className="h-4 w-4" />
            {submitting ? 'Creando cuenta...' : 'Crear cuenta y entrar'}
          </button>
        </form>

        <p className="mt-5 text-center text-[13px] text-[#475569]">
          ¿Ya tienes cuenta o quieres usar un acceso demo?{' '}
          <Link to="/login" className="font-semibold text-[#2563EB] hover:text-[#1D4ED8]">
            Iniciar sesión
          </Link>
        </p>
      </div>
    </div>
  );
}

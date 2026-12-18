import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Clock,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  RefreshCw,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { login, verifyOtp, resendOtp, isAuthenticated, tipoUsuario, loading } = useAuth();

  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null); // { type: 'warning' | 'error', message: string }

  // Estado del paso OTP
  const [otpChallenge, setOtpChallenge] = useState(null);
  const [otpCode, setOtpCode] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resending, setResending] = useState(false);

  // Temporizador regresivo del OTP
  useEffect(() => {
    if (!otpChallenge || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpChallenge, secondsLeft]);

  if (!loading && isAuthenticated) {
    return <Navigate to={tipoUsuario === 'empleado' ? '/panel-interno' : '/dashboard'} replace />;
  }

  const formatTimer = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!usuario.trim() || !password) {
      setError({ type: 'error', message: 'Por favor ingresa tu usuario y contraseña.' });
      return;
    }

    setSubmitting(true);
    try {
      const data = await login(usuario.trim(), password);
      setOtpChallenge(data);
      setOtpCode('');
      setSecondsLeft(data.expires_in_seconds || 60);
    } catch (err) {
      const status = err.response?.status;
      const detail =
        err.response?.data?.detail || 'No se pudo conectar con el servidor. Intenta nuevamente.';
      setError({ type: status === 403 ? 'warning' : 'error', message: detail });
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtpSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (secondsLeft <= 0) {
      setError({
        type: 'warning',
        message: 'El código OTP ha expirado. Haz clic en "Reenviar código" para obtener uno nuevo.',
      });
      return;
    }

    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError({ type: 'error', message: 'Ingresa el código numérico de 6 dígitos.' });
      return;
    }

    setSubmitting(true);
    try {
      const data = await verifyOtp(otpChallenge.challenge_id, otpCode.trim());
      navigate(data.tipo_usuario === 'empleado' ? '/panel-interno' : '/dashboard', {
        replace: true,
      });
    } catch (err) {
      const detail =
        err.response?.data?.detail || 'No se pudo verificar el código OTP. Intenta nuevamente.';
      setError({ type: 'error', message: detail });
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpChallenge?.challenge_id) return;
    setError(null);
    setResending(true);
    try {
      const data = await resendOtp(otpChallenge.challenge_id);
      setOtpChallenge(data);
      setOtpCode('');
      setSecondsLeft(data.expires_in_seconds || 60);
    } catch (err) {
      const detail =
        err.response?.data?.detail || 'No se pudo reenviar el código. Inicia sesión nuevamente.';
      setError({ type: 'error', message: detail });
    } finally {
      setResending(false);
    }
  };

  const handleBackToLogin = () => {
    setOtpChallenge(null);
    setOtpCode('');
    setSecondsLeft(0);
    setError(null);
  };

  return (
    <div className="min-h-screen flex flex-col justify-center bg-gradient-to-br from-slate-100 via-blue-50/40 to-slate-100 px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        {/* Header institucional */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-800 text-white shadow-md">
            <Building2 className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Sistema de Compras Públicas
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Acceso para Clientes y Personal Interno
          </p>
        </div>

        {/* Tarjeta */}
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          {!otpChallenge ? (
            <>
              <h2 className="text-lg font-semibold text-slate-900">Iniciar sesión</h2>
              <p className="mt-1 text-sm text-slate-500">
                Ingresa tus credenciales. Te enviaremos un código de verificación a tu correo.
              </p>

              {error && (
                <div
                  role="alert"
                  className={`mt-5 flex items-start gap-3 rounded-xl border p-4 text-sm ${
                    error.type === 'warning'
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  {error.type === 'warning' ? (
                    <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                  )}
                  <div>
                    <p className="font-semibold">
                      {error.type === 'warning'
                        ? 'Cuenta pendiente de aprobación'
                        : 'Error de acceso'}
                    </p>
                    <p className="mt-0.5">{error.message}</p>
                  </div>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-5">
                <div>
                  <label htmlFor="usuario" className="block text-sm font-medium text-slate-700">
                    Usuario
                  </label>
                  <div className="relative mt-1.5">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="usuario"
                      name="usuario"
                      type="text"
                      autoComplete="username"
                      value={usuario}
                      onChange={(e) => setUsuario(e.target.value)}
                      placeholder="Ingresa tu nombre de usuario"
                      className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                    Contraseña
                  </label>
                  <div className="relative mt-1.5">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LogIn className="h-4 w-4" />
                  {submitting ? 'Enviando código...' : 'Iniciar sesión'}
                </button>
              </form>

              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  ¿Aún no tienes cuenta?
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <Link
                to="/registro"
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-blue-800 bg-blue-50/50 px-4 py-2.5 text-sm font-semibold text-blue-800 transition hover:bg-blue-100/70"
              >
                <UserPlus className="h-4 w-4" />
                Registrarse como cliente
              </Link>
            </>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">Verificación OTP</h2>
                  <p className="text-xs text-slate-500">Código de 6 dígitos enviado por correo</p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                <Mail className="h-4 w-4 shrink-0 text-blue-700" />
                <span>
                  Enviamos el código a{' '}
                  <strong className="text-slate-900">{otpChallenge.email_masked}</strong>
                </span>
              </div>

              {/* Aviso visible únicamente cuando SMTP no está configurado (modo desarrollo) */}
              {otpChallenge.dev_otp_code && (
                <div className="mt-3 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
                  <p className="font-semibold">Modo desarrollo (SMTP no configurado)</p>
                  <p className="mt-0.5">
                    Tu código OTP temporal es:{' '}
                    <span className="font-mono text-sm font-bold tracking-widest">
                      {otpChallenge.dev_otp_code}
                    </span>
                  </p>
                </div>
              )}

              {/* Temporizador */}
              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm">
                <span className="flex items-center gap-2 text-slate-600">
                  <Clock className="h-4 w-4" />
                  Tiempo restante
                </span>
                <span
                  className={`font-mono font-bold ${
                    secondsLeft === 0
                      ? 'text-red-600'
                      : secondsLeft <= 10
                        ? 'text-amber-600'
                        : 'text-blue-800'
                  }`}
                >
                  {secondsLeft > 0 ? formatTimer(secondsLeft) : 'Expirado'}
                </span>
              </div>

              {error && (
                <div
                  role="alert"
                  className={`mt-4 flex items-start gap-3 rounded-xl border p-3.5 text-sm ${
                    error.type === 'warning'
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-red-200 bg-red-50 text-red-800'
                  }`}
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  <p>{error.message}</p>
                </div>
              )}

              <form onSubmit={handleVerifyOtpSubmit} className="mt-5 space-y-5">
                <div>
                  <label htmlFor="otpCode" className="block text-sm font-medium text-slate-700">
                    Código de verificación (6 dígitos)
                  </label>
                  <input
                    id="otpCode"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    autoFocus
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center font-mono text-2xl font-bold tracking-[0.5em] text-slate-900 placeholder:text-slate-300 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || secondsLeft === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {submitting ? 'Verificando...' : 'Verificar e ingresar'}
                </button>
              </form>

              <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 text-xs">
                <button
                  type="button"
                  onClick={handleBackToLogin}
                  className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Cambiar usuario
                </button>

                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resending}
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-800 hover:text-blue-900 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                  {resending ? 'Reenviando...' : 'Reenviar código'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

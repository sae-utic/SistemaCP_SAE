import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock } from 'lucide-react';

export default function EsperaAprobacion() {
  const location = useLocation();
  const nombre = location.state?.nombre;
  const usuario = location.state?.usuario;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-100 via-blue-50/40 to-slate-100 px-4 py-12">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-9 w-9" />
        </div>

        <h1 className="text-2xl font-bold text-slate-900">¡Registro recibido exitosamente!</h1>

        {nombre && (
          <p className="mt-2 text-base font-medium text-slate-700">
            Gracias por registrarte, <span className="text-blue-800">{nombre}</span>.
          </p>
        )}

        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-left">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm text-amber-900">
              <p className="font-semibold">Estado actual: En espera de aprobación</p>
              <p className="mt-1">
                Tu solicitud ha sido enviada correctamente. Un administrador revisará tus datos y
                aprobará tu cuenta para que puedas iniciar sesión en el sistema.
              </p>
              {usuario && (
                <p className="mt-2 text-xs text-amber-800">
                  Usuario registrado: <span className="font-semibold">{usuario}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-8">
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-800 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al inicio de sesión
          </Link>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Building2,
  ClipboardList,
  Download,
  ExternalLink,
  FilePlus2,
  FileText,
  LogOut,
  Mail,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
import { solicitudesApi } from '../api/client';
import SolicitudCertificadoForm from '../components/SolicitudCertificadoForm';
import { useAuth } from '../context/AuthContext';

export default function DashboardCliente() {
  const { cliente, logout } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('solicitud'); // 'solicitud' | 'mis_solicitudes' | 'perfil'
  const [solicitudes, setSolicitudes] = useState([]);
  const [loadingSolicitudes, setLoadingSolicitudes] = useState(false);

  const fetchSolicitudes = useCallback(async () => {
    setLoadingSolicitudes(true);
    try {
      const { data } = await solicitudesApi.listarMias();
      setSolicitudes(data);
    } catch {
      setSolicitudes([]);
    } finally {
      setLoadingSolicitudes(false);
    }
  }, []);

  useEffect(() => {
    fetchSolicitudes();
  }, [fetchSolicitudes]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const handleDescargarPdf = async (sol) => {
    try {
      const { data } = await solicitudesApi.descargarArchivo(sol.id);
      const url = window.URL.createObjectURL(new Blob([data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', sol.archivo_nombre);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const ubicacionTexto =
    cliente?.tipo_origen === 'NACIONAL'
      ? [cliente?.ciudad_nombre, cliente?.provincia_nombre, cliente?.pais_nombre]
          .filter(Boolean)
          .join(', ')
      : [cliente?.ciudad_internacional, cliente?.pais_nombre].filter(Boolean).join(', ');

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Navbar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-800 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Sistema de Compras Públicas</p>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{cliente?.apellidos_nombres}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Aprobado
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            Cerrar sesión
          </button>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Tabs del cliente */}
        <div className="mb-8 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('solicitud')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === 'solicitud'
                ? 'bg-blue-800 text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <FilePlus2 className="h-4 w-4" />
            Nueva Solicitud
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('mis_solicitudes')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === 'mis_solicitudes'
                ? 'bg-blue-800 text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ClipboardList className="h-4 w-4" />
            Mis Solicitudes
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === 'mis_solicitudes'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              {solicitudes.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('perfil')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
              activeTab === 'perfil'
                ? 'bg-blue-800 text-white shadow-sm'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            <User className="h-4 w-4" />
            Mi Perfil
          </button>
        </div>

        {/* TAB 1: Formulario de Solicitud de Certificado de Conformidad */}
        {activeTab === 'solicitud' && (
          <SolicitudCertificadoForm
            onCreated={() => {
              fetchSolicitudes();
            }}
          />
        )}

        {/* TAB 2: Listado de Mis Solicitudes */}
        {activeTab === 'mis_solicitudes' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Mis Solicitudes de Certificado de Conformidad
                </h2>
                <p className="text-sm text-slate-500">
                  Historial de trámites ingresados para verificación.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('solicitud')}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-900"
              >
                <FilePlus2 className="h-4 w-4" />
                Ingresar nueva solicitud
              </button>
            </div>

            {loadingSolicitudes ? (
              <p className="py-10 text-center text-sm text-slate-500">Cargando solicitudes...</p>
            ) : solicitudes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
                <ClipboardList className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                <p className="text-sm font-medium text-slate-600">
                  Aún no has ingresado ninguna solicitud de certificado.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                      <th className="pb-3 pr-4">Código</th>
                      <th className="pb-3 pr-4">Producto / Servicio</th>
                      <th className="pb-3 pr-4">Trámite</th>
                      <th className="pb-3 pr-4">Países de Origen</th>
                      <th className="pb-3 pr-4">Certificado / Link</th>
                      <th className="pb-3 pr-4">Estado / Revisión</th>
                      <th className="pb-3 text-right">Fecha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {solicitudes.map((sol) => (
                      <tr key={sol.id} className="hover:bg-slate-50/70">
                        <td className="py-4 pr-4 font-semibold text-slate-700">
                          {sol.codigo || `#${sol.id}`}
                        </td>
                        <td className="max-w-xs py-4 pr-4">
                          <p className="line-clamp-2 font-medium text-slate-900">
                            {sol.producto_servicio}
                          </p>
                        </td>
                        <td className="py-4 pr-4">
                          <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                            {sol.tipo_tramite}
                          </span>
                        </td>
                        <td className="py-4 pr-4">
                          <div className="flex flex-wrap gap-1">
                            {(sol.paises_origen || []).map((pais) => (
                              <span
                                key={pais}
                                className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                              >
                                {pais}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-4 pr-4">
                          <div className="flex flex-col gap-1">
                            <button
                              type="button"
                              onClick={() => handleDescargarPdf(sol)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 hover:underline"
                            >
                              <Download className="h-3.5 w-3.5" />
                              {sol.archivo_nombre} (
                              {(sol.archivo_tamano_bytes / (1024 * 1024)).toFixed(2)} MB)
                            </button>
                            <a
                              href={sol.link_busqueda}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-blue-700"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Ver enlace de búsqueda
                            </a>
                          </div>
                        </td>
                        <td className="py-4 pr-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                              sol.estado === 'APROBADO'
                                ? 'bg-emerald-100 text-emerald-800'
                                : sol.estado === 'NO_APROBADO'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {sol.estado === 'NO_APROBADO' ? 'NO APROBADO' : sol.estado}
                          </span>
                          {sol.motivo_negacion && (
                            <p className="mt-1 max-w-[200px] text-xs text-red-700">
                              Motivo: {sol.motivo_negacion}
                            </p>
                          )}
                          {!sol.motivo_negacion && sol.observacion && (
                            <p className="mt-1 max-w-[200px] text-xs text-slate-500">
                              Obs: {sol.observacion}
                            </p>
                          )}
                        </td>
                        <td className="py-4 text-right text-xs text-slate-500">
                          {new Date(sol.created_at).toLocaleDateString('es-EC')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Mi Perfil */}
        {activeTab === 'perfil' && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2 text-slate-900">
                <User className="h-5 w-5 text-blue-700" />
                <h2 className="text-base font-semibold">Datos del Cliente</h2>
              </div>

              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Identificación</dt>
                  <dd className="font-medium text-slate-900">{cliente?.identificacion}</dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">Fecha de nacimiento</dt>
                  <dd className="font-medium text-slate-900">{cliente?.fecha_nacimiento}</dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="flex items-center gap-1.5 text-slate-500">
                    <MapPin className="h-4 w-4" /> Ubicación
                  </dt>
                  <dd className="text-right font-medium text-slate-900">{ubicacionTexto || '—'}</dd>
                </div>
                <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="flex items-center gap-1.5 text-slate-500">
                    <Phone className="h-4 w-4" /> Teléfono
                  </dt>
                  <dd className="font-medium text-slate-900">{cliente?.telefono}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="flex items-center gap-1.5 text-slate-500">
                    <Mail className="h-4 w-4" /> Email
                  </dt>
                  <dd className="font-medium text-slate-900">{cliente?.email}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center gap-2 text-slate-900">
                <FileText className="h-5 w-5 text-blue-700" />
                <h2 className="text-base font-semibold">Datos de Facturación</h2>
              </div>

              {cliente?.datos_facturacion ? (
                <dl className="space-y-3 text-sm">
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-500">CI / RUC</dt>
                    <dd className="font-medium text-slate-900">
                      {cliente.datos_facturacion.ci_ruc}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-500">Nombre / Razón social</dt>
                    <dd className="text-right font-medium text-slate-900">
                      {cliente.datos_facturacion.nombre_razon_social}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-500">Rep. Legal</dt>
                    <dd className="font-medium text-slate-900">
                      {cliente.datos_facturacion.cedula_representante_legal || 'No aplica'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-500">Dirección</dt>
                    <dd className="text-right font-medium text-slate-900">
                      {cliente.datos_facturacion.direccion || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Email</dt>
                    <dd className="font-medium text-slate-900">
                      {cliente.datos_facturacion.email || '—'}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="text-sm text-slate-500">No hay datos de facturación registrados.</p>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

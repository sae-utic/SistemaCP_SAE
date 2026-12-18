import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Filter,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { solicitudesApi } from '../api/client';

const INITIAL_REVIEW_FORM = {
  tipo_certificado: '',
  subtipo_certificado: '',
  organismo_acreditacion: '',
  vigencia_acreditacion: '',
  emisor_certificado: '',
  documentacion_revisada: '',
  alcance_acreditacion: '',
  observacion: '',
  motivo_negacion: '',
};

const TIPOS_CERTIFICADO_SUGERIDOS = [
  'REPORTE DE LABORATORIOS DE ENSAYO',
  'CERTIFICADO DE SISTEMAS DE GESTIÓN',
  'CERTIFICADO DE PRODUCTO',
  'CERTIFICADO DE INSPECCIÓN',
];

function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  return d.toLocaleString('es-EC', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusBadge({ estado }) {
  if (estado === 'APROBADO') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
        <CheckCircle2 className="h-3.5 w-3.5" />
        APROBADO
      </span>
    );
  }
  if (estado === 'NO_APROBADO') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-800">
        <XCircle className="h-3.5 w-3.5" />
        NO APROBADO
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
      <Clock className="h-3.5 w-3.5" />
      {estado || 'INGRESADA'}
    </span>
  );
}

export default function PanelTecnicoRevisor({ onFeedback }) {
  // Listado y filtros (página 1 del PDF)
  const [solicitudes, setSolicitudes] = useState([]);
  const [loadingList, setLoadingList] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [filtroCodigo, setFiltroCodigo] = useState('');
  const [filtroRuc, setFiltroRuc] = useState('');

  // Detalle y revisión (páginas 2 y 9 del PDF)
  const [selected, setSelected] = useState(null);
  const [reviewForm, setReviewForm] = useState(INITIAL_REVIEW_FORM);
  const [savingDecision, setSavingDecision] = useState(false);
  const [localError, setLocalError] = useState('');

  const fetchSolicitudes = useCallback(async (overrides = null) => {
    const params = {};
    const est = overrides ? overrides.estado : filtroEstado;
    const cod = overrides ? overrides.codigo : filtroCodigo;
    const ruc = overrides ? overrides.ruc : filtroRuc;

    if (est && est !== 'TODOS') params.estado = est;
    if (cod && cod.trim()) params.codigo = cod.trim();
    if (ruc && ruc.trim()) params.ruc = ruc.trim();

    setLoadingList(true);
    try {
      const { data } = await solicitudesApi.listarRevision(params);
      setSolicitudes(data);
    } catch (err) {
      if (onFeedback) {
        onFeedback(
          'error',
          err.response?.data?.detail || 'No se pudieron cargar las solicitudes asignadas.'
        );
      }
    } finally {
      setLoadingList(false);
    }
  }, [filtroEstado, filtroCodigo, filtroRuc, onFeedback]);

  useEffect(() => {
    fetchSolicitudes();
  }, [fetchSolicitudes]);

  const handleOpenDetail = async (sol) => {
    setLocalError('');
    try {
      const { data } = await solicitudesApi.obtenerDetalle(sol.id);
      setSelected(data);
      setReviewForm({
        tipo_certificado: data.tipo_certificado || '',
        subtipo_certificado: data.subtipo_certificado || '',
        organismo_acreditacion: data.organismo_acreditacion || '',
        vigencia_acreditacion: data.vigencia_acreditacion || '',
        emisor_certificado: data.emisor_certificado || '',
        documentacion_revisada: data.documentacion_revisada || '',
        alcance_acreditacion: data.alcance_acreditacion || '',
        observacion: data.observacion || '',
        motivo_negacion: data.motivo_negacion || '',
      });
    } catch (err) {
      if (onFeedback) {
        onFeedback('error', err.response?.data?.detail || 'Error al abrir el detalle.');
      }
    }
  };

  const handleClearFilters = () => {
    setFiltroEstado('TODOS');
    setFiltroCodigo('');
    setFiltroRuc('');
    fetchSolicitudes({ estado: 'TODOS', codigo: '', ruc: '' });
  };

  const handleDownloadPdf = async (sol) => {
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
      setLocalError('No se pudo descargar el archivo PDF adjunto.');
    }
  };

  const handleDecision = async (decision) => {
    if (!selected) return;
    setLocalError('');

    if (decision === 'NO_APROBADO' && !reviewForm.motivo_negacion.trim()) {
      setLocalError('Debe ingresar el "Motivo negación" para no aprobar la solicitud.');
      return;
    }

    setSavingDecision(true);
    try {
      const { data } = await solicitudesApi.revisar(selected.id, {
        estado: decision,
        ...reviewForm,
      });
      setSelected(data);
      if (onFeedback) {
        onFeedback(
          'success',
          decision === 'APROBADO'
            ? `Solicitud ${data.codigo} aprobada correctamente.`
            : `Solicitud ${data.codigo} marcada como NO APROBADA.`
        );
      }
      fetchSolicitudes();
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail)
        ? detail[0]?.msg || 'Revisa los campos de revisión.'
        : detail || 'No se pudo guardar la revisión.';
      setLocalError(msg);
    } finally {
      setSavingDecision(false);
    }
  };

  const readonlyInput =
    'w-full rounded-[3px] border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-800';
  const editableInput =
    'w-full rounded-[3px] border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-[#3c629c] focus:outline-none focus:ring-1 focus:ring-[#3c629c]';

  // ==================== VISTA 2: DETALLE Y REVISIÓN (Páginas 2 y 9 del PDF) ====================
  if (selected) {
    return (
      <div className="space-y-4">
        {/* Barra superior de navegación */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setLocalError('');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Solicitudes asignadas
            </button>
            <span className="text-xs text-slate-400">/</span>
            <span className="text-sm font-bold text-slate-800">
              Documento: <span className="text-[#1f4e79]">{selected.codigo}</span>
            </span>
          </div>
          <StatusBadge estado={selected.estado} />
        </div>

        {localError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <p>{localError}</p>
          </div>
        )}

        {/* Layout principal: Detalle/Formulario a la izquierda + Panel oscuro de Estado/Acciones a la derecha */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-4">
          {/* Columna principal (3/4) */}
          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
            {/* Bloque 1: Datos ingresados por el cliente */}
            <div>
              <h3 className="mb-3 border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Información de la solicitud
              </h3>
              <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Solicitud:
                  </label>
                  <input type="text" readOnly value={selected.codigo || ''} className={readonlyInput} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Fecha de creación:
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={formatDateTime(selected.created_at)}
                    className={readonlyInput}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Empresa:
                  </label>
                  <input type="text" readOnly value={selected.empresa || '—'} className={readonlyInput} />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    RUC / C.I.:
                  </label>
                  <input type="text" readOnly value={selected.ruc || '—'} className={readonlyInput} />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Cliente:
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={selected.cliente_nombre || '—'}
                    className={readonlyInput}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Cédula representante:
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={selected.cedula_representante || 'No aplica'}
                    className={readonlyInput}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Tipo de trámite:
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={selected.tipo_tramite || ''}
                    className={readonlyInput}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Link:
                  </label>
                  <div className="flex items-center gap-2 rounded-[3px] border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                    <a
                      href={selected.link_busqueda}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 flex-1 items-center gap-1 truncate font-medium text-blue-700 hover:underline"
                    >
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{selected.link_busqueda}</span>
                    </a>
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Producto:
                  </label>
                  <textarea
                    readOnly
                    rows={2}
                    value={selected.producto_servicio || ''}
                    className={readonlyInput}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    País de origen del Producto:
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={(selected.paises_origen || []).join(', ')}
                    className={readonlyInput}
                  />
                </div>
              </div>
            </div>

            {/* Bloque 2: Campos de verificación del Técnico Revisor (páginas 2 y 9) */}
            <div>
              <h3 className="mb-3 border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Datos de verificación técnica
              </h3>

              <datalist id="tipos-certificado-list">
                {TIPOS_CERTIFICADO_SUGERIDOS.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>

              <div className="space-y-3">
                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-slate-700">
                    Tipo de certificado:
                  </label>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      list="tipos-certificado-list"
                      value={reviewForm.tipo_certificado}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, tipo_certificado: e.target.value })
                      }
                      placeholder="Ej. REPORTE DE LABORATORIOS DE ENSAYO"
                      className={editableInput}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-slate-700">
                    Sub-Tipo de certificado:
                  </label>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={reviewForm.subtipo_certificado}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, subtipo_certificado: e.target.value })
                      }
                      placeholder="Ej. ISO 9001 - SISTEMAS DE GESTIÓN DE LA CALIDAD (opcional)"
                      className={editableInput}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-slate-700">
                    Organismo de acred.:
                  </label>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={reviewForm.organismo_acreditacion}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, organismo_acreditacion: e.target.value })
                      }
                      placeholder="Ej. CNAS (CHINA NATIONAL ACCREDITATION SERVICE) CHINA"
                      className={editableInput}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-slate-700">
                    Vigencia de acreditación:
                  </label>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={reviewForm.vigencia_acreditacion}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, vigencia_acreditacion: e.target.value })
                      }
                      placeholder="Ej. 2031-06-25 o ACREDITACIÓN VIGENTE"
                      className={editableInput}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-slate-700">
                    Emisor certificado:
                  </label>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={reviewForm.emisor_certificado}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, emisor_certificado: e.target.value })
                      }
                      placeholder="Nombre del laboratorio u organismo emisor"
                      className={editableInput}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-3">
                  <label className="text-xs font-semibold text-slate-700">
                    Documentación revisada:
                  </label>
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      value={reviewForm.documentacion_revisada}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, documentacion_revisada: e.target.value })
                      }
                      placeholder="Número de reporte / certificado revisado"
                      className={editableInput}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-3">
                  <label className="pt-1.5 text-xs font-semibold text-slate-700">
                    Alcance de acreditación:
                  </label>
                  <div className="sm:col-span-2">
                    <textarea
                      rows={3}
                      value={reviewForm.alcance_acreditacion}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, alcance_acreditacion: e.target.value })
                      }
                      placeholder="Norma y alcance verificado en el organismo de acreditación"
                      className={editableInput}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-3">
                  <label className="pt-1.5 text-xs font-semibold text-slate-700">
                    Observación:
                  </label>
                  <div className="sm:col-span-2">
                    <textarea
                      rows={2}
                      value={reviewForm.observacion}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, observacion: e.target.value })
                      }
                      placeholder="Observaciones técnicas de la revisión"
                      className={editableInput}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-2 sm:grid-cols-3">
                  <label className="pt-1.5 text-xs font-semibold text-slate-700">
                    Motivo negación:
                    <span className="block text-[10px] font-normal text-slate-400">
                      (Obligatorio si no aprueba)
                    </span>
                  </label>
                  <div className="sm:col-span-2">
                    <textarea
                      rows={2}
                      value={reviewForm.motivo_negacion}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, motivo_negacion: e.target.value })
                      }
                      placeholder="Detalle el motivo en caso de no aprobar la solicitud"
                      className={editableInput}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Bloque 3: Archivos adjuntos (idéntico a página 2 del PDF) */}
            <div>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Archivos
              </h3>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-[#4a5159] px-4 py-3 text-white">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold">{selected.archivo_nombre}</p>
                  <p className="text-[11px] text-slate-300">
                    Subido el {formatDateTime(selected.created_at)} •{' '}
                    {(selected.archivo_tamano_bytes / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(selected)}
                  title="Descargar archivo PDF"
                  className="inline-flex items-center gap-1.5 rounded bg-[#0284c7] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#0369a1]"
                >
                  <Download className="h-4 w-4" />
                  Descargar PDF
                </button>
              </div>
            </div>
          </div>

          {/* Panel lateral derecho oscuro (Estado y Acciones — páginas 2 y 9 del PDF) */}
          <aside className="h-fit space-y-4 rounded-xl bg-[#4f5459] p-5 text-white shadow-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Estado del trámite
              </p>
              <div className="mt-2">
                <StatusBadge estado={selected.estado} />
              </div>
              {selected.revisor_nombre && (
                <div className="mt-3 space-y-1 border-t border-slate-600 pt-3 text-xs text-slate-200">
                  <p>
                    <span className="text-slate-400">Revisado por:</span> {selected.revisor_nombre}
                  </p>
                  <p>
                    <span className="text-slate-400">Fecha:</span>{' '}
                    {formatDateTime(selected.fecha_revision)}
                  </p>
                </div>
              )}
            </div>

            <div className="border-t border-slate-600 pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-200">
                Acciones
              </p>
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={savingDecision}
                  onClick={() => handleDecision('APROBADO')}
                  className="flex w-full items-center justify-center gap-2 rounded bg-emerald-600 px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {savingDecision ? 'Guardando...' : 'Aprobar solicitud'}
                </button>

                <button
                  type="button"
                  disabled={savingDecision}
                  onClick={() => handleDecision('NO_APROBADO')}
                  className="flex w-full items-center justify-center gap-2 rounded bg-red-600 px-3 py-2.5 text-xs font-bold uppercase tracking-wide text-white shadow-sm transition hover:bg-red-700 disabled:opacity-60"
                >
                  <XCircle className="h-4 w-4" />
                  {savingDecision ? 'Guardando...' : 'No aprobar solicitud'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  // ==================== VISTA 1: LISTADO DE SOLICITUDES ASIGNADAS (Página 1 del PDF) ====================
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      {/* Encabezado y barra de filtros estilo SAE */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-light text-slate-700">Solicitudes asignadas</h2>
          <p className="text-xs text-slate-500">
            Selecciona una solicitud con la lupa para revisar el certificado y aprobar o no aprobar.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Estado
            </label>
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0284c7] focus:outline-none"
            >
              <option value="TODOS">NINGUNO (Todos)</option>
              <option value="INGRESADA">INGRESADA</option>
              <option value="APROBADO">APROBADO</option>
              <option value="NO_APROBADO">NO APROBADO</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Código
            </label>
            <input
              type="text"
              value={filtroCodigo}
              onChange={(e) => setFiltroCodigo(e.target.value)}
              placeholder="SOL-000001"
              className="w-32 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0284c7] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              RUC / C.I.
            </label>
            <input
              type="text"
              value={filtroRuc}
              onChange={(e) => setFiltroRuc(e.target.value)}
              placeholder="RUC o Cédula"
              className="w-36 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#0284c7] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => fetchSolicitudes()}
            title="Filtrar"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1f4e79] text-white transition hover:bg-[#163a5c]"
          >
            <Filter className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleClearFilters}
            title="Limpiar filtros"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white transition hover:bg-red-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tabla estilo SAE */}
      {loadingList ? (
        <p className="py-12 text-center text-sm text-slate-500">Cargando solicitudes...</p>
      ) : solicitudes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
          <Clock className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-medium text-slate-600">
            No se encontraron solicitudes para revisar.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <th className="px-3 py-2.5 font-semibold">Código</th>
                  <th className="px-3 py-2.5 font-semibold">Empresa</th>
                  <th className="px-3 py-2.5 font-semibold">Producto / Servicio</th>
                  <th className="px-3 py-2.5 font-semibold">Creado</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Revisar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {solicitudes.map((sol) => (
                  <tr key={sol.id} className="transition hover:bg-slate-50">
                    <td className="px-3 py-3 font-semibold text-slate-800">{sol.codigo}</td>
                    <td className="px-3 py-3">
                      <p className="font-medium text-slate-900">{sol.empresa || '—'}</p>
                      <p className="text-[11px] text-slate-500">{sol.ruc}</p>
                    </td>
                    <td className="max-w-xs px-3 py-3">
                      <p className="truncate text-slate-700">{sol.producto_servicio}</p>
                    </td>
                    <td className="px-3 py-3 text-slate-600">{formatDateTime(sol.created_at)}</td>
                    <td className="px-3 py-3">
                      <StatusBadge estado={sol.estado} />
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(sol)}
                        title="Revisar solicitud"
                        className="inline-flex items-center justify-center rounded bg-[#0284c7] px-3 py-1.5 text-white transition hover:bg-[#0369a1]"
                      >
                        <Search className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-center">
            <span className="rounded bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              Cantidad de registros: {solicitudes.length}
            </span>
          </div>
        </>
      )}
    </section>
  );
}

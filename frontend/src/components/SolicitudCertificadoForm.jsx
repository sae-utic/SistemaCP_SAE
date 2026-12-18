import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, RotateCcw, X } from 'lucide-react';
import { catalogosApi, configuracionApi, solicitudesApi } from '../api/client';

const OTRO_PAIS_VALUE = '__OTRO__';

function HelpIcon({ text }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-flex shrink-0 items-center">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-label="Ayuda"
        className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1f3a52] text-xs font-bold text-white transition hover:bg-[#162a3d]"
      >
        ?
      </button>
      {open && (
        <div className="absolute right-0 top-8 z-30 w-64 rounded-lg border border-slate-200 bg-slate-900 p-3 text-xs leading-relaxed text-white shadow-lg">
          {text}
        </div>
      )}
    </div>
  );
}

export default function SolicitudCertificadoForm({ onCreated }) {
  const fileInputRef = useRef(null);

  const [paisesCatalogo, setPaisesCatalogo] = useState([]);
  const [maxArchivoMb, setMaxArchivoMb] = useState(5);

  const [productoServicio, setProductoServicio] = useState('');
  const [tipoTramite, setTipoTramite] = useState('');
  const [paisSeleccionado, setPaisSeleccionado] = useState('');
  const [paisPersonalizado, setPaisPersonalizado] = useState('');
  const [paisesOrigen, setPaisesOrigen] = useState([]);
  const [archivo, setArchivo] = useState(null);
  const [linkBusqueda, setLinkBusqueda] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([catalogosApi.getPaises(), configuracionApi.getArchivos()])
      .then(([paisesRes, cfgRes]) => {
        if (!active) return;
        setPaisesCatalogo(paisesRes.data || []);
        if (cfgRes.data?.max_archivo_mb) {
          setMaxArchivoMb(cfgRes.data.max_archivo_mb);
        }
      })
      .catch(() => {
        // Mantiene valores por defecto si falla la carga inicial
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAgregarPais = () => {
    setErrorMsg('');
    let nombrePais = '';

    if (paisSeleccionado === OTRO_PAIS_VALUE) {
      nombrePais = paisPersonalizado.trim();
      if (!nombrePais) {
        setErrorMsg('Escribe el nombre del país que deseas agregar.');
        return;
      }
    } else if (paisSeleccionado) {
      nombrePais = paisSeleccionado;
    } else {
      setErrorMsg('Selecciona un país antes de hacer clic en AGREGAR.');
      return;
    }

    const yaExiste = paisesOrigen.some((p) => p.toLowerCase() === nombrePais.toLowerCase());
    if (yaExiste) {
      setErrorMsg(`El país "${nombrePais}" ya fue agregado a la lista.`);
      return;
    }

    setPaisesOrigen((prev) => [...prev, nombrePais]);
    setPaisSeleccionado('');
    setPaisPersonalizado('');
  };

  const handleEliminarPais = (nombre) => {
    setPaisesOrigen((prev) => prev.filter((p) => p !== nombre));
  };

  const handleArchivoChange = (e) => {
    setErrorMsg('');
    const selected = e.target.files?.[0];
    if (!selected) {
      setArchivo(null);
      return;
    }

    if (!selected.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('El archivo del certificado debe estar en formato PDF.');
      e.target.value = '';
      setArchivo(null);
      return;
    }

    const maxBytes = maxArchivoMb * 1024 * 1024;
    if (selected.size > maxBytes) {
      setErrorMsg(
        `El archivo seleccionado (${(selected.size / (1024 * 1024)).toFixed(2)} MB) supera el límite permitido de ${maxArchivoMb} MB.`
      );
      e.target.value = '';
      setArchivo(null);
      return;
    }

    setArchivo(selected);
  };

  const handleCancelar = () => {
    setProductoServicio('');
    setTipoTramite('');
    setPaisSeleccionado('');
    setPaisPersonalizado('');
    setPaisesOrigen([]);
    setArchivo(null);
    setLinkBusqueda('');
    setErrorMsg('');
    setSuccessMsg('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!productoServicio.trim()) {
      setErrorMsg('Ingresa la descripción en el campo PRODUCTO/SERVICIO.');
      return;
    }
    if (productoServicio.trim().length > 600) {
      setErrorMsg('El campo PRODUCTO/SERVICIO no puede superar los 600 caracteres.');
      return;
    }
    if (!tipoTramite) {
      setErrorMsg('Selecciona un TIPO DE TRÁMITE.');
      return;
    }
    if (paisesOrigen.length === 0) {
      setErrorMsg('Agrega al menos un país en PAÍS DE ORIGEN DEL PRODUCTO.');
      return;
    }
    if (!archivo) {
      setErrorMsg('Adjunta el ARCHIVO CERTIFICADO en formato PDF.');
      return;
    }
    if (!linkBusqueda.trim()) {
      setErrorMsg('Ingresa el LINK PARA BÚSQUEDA DE CERTIFICADO.');
      return;
    }

    const formData = new FormData();
    formData.append('producto_servicio', productoServicio.trim());
    formData.append('tipo_tramite', tipoTramite);
    formData.append('paises_origen', JSON.stringify(paisesOrigen));
    formData.append('link_busqueda', linkBusqueda.trim());
    formData.append('archivo', archivo);

    setSubmitting(true);
    try {
      const { data } = await solicitudesApi.crear(formData);
      handleCancelar();
      setSuccessMsg(
        `Solicitud #${data.id} enviada exitosamente para verificación (${data.tipo_tramite}).`
      );
      if (onCreated) onCreated(data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setErrorMsg(
        typeof detail === 'string'
          ? detail
          : 'No se pudo enviar la solicitud. Verifica los campos e intenta nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      {/* Título estilo SAE */}
      <h2 className="mb-3 text-center text-2xl font-light tracking-wide text-[#5d6b7a] sm:text-3xl">
        Solicitud de certificado de conformidad
      </h2>

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>{errorMsg}</p>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p>{successMsg}</p>
        </div>
      )}

      {/* Marco gris exterior idéntico a la imagen */}
      <form onSubmit={handleSubmit} className="bg-[#e3e5e8] p-3.5 shadow-sm">
        {/* Tarjeta blanca interior */}
        <div className="space-y-5 bg-white p-6">
          {/* 1. PRODUCTO/SERVICIO */}
          <div>
            <div className="mb-1 flex items-center justify-between pr-9">
              <label
                htmlFor="producto_servicio"
                className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]"
              >
                PRODUCTO/SERVICIO
              </label>
              <span className="text-[11px] text-slate-400">{productoServicio.length}/600</span>
            </div>
            <div className="flex items-center gap-3">
              <input
                id="producto_servicio"
                type="text"
                maxLength={600}
                value={productoServicio}
                onChange={(e) => setProductoServicio(e.target.value)}
                placeholder="Producto/Servicio"
                className="w-full rounded-[3px] border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#3c629c] focus:outline-none"
              />
              <HelpIcon text="Describir el producto detallado en el Certificado de conformidad. Si corresponde a un Certificado de sistemas de gestión debe describir el alcance (scope) hasta un máximo de 600 caracteres." />
            </div>
          </div>

          {/* 2. TIPO DE TRÁMITE */}
          <div>
            <label
              htmlFor="tipo_tramite"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]"
            >
              TIPO DE TRÁMITE
            </label>
            <div className="sm:w-1/2 sm:pr-2">
              <select
                id="tipo_tramite"
                value={tipoTramite}
                onChange={(e) => setTipoTramite(e.target.value)}
                className="w-full rounded-[3px] border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#3c629c] focus:outline-none"
              >
                <option value="">Seleccione una opción</option>
                <option value="MEER">MEER (Ministerio de Ambiente y Energía)</option>
              </select>
            </div>
          </div>

          {/* 3. PAÍS DE ORIGEN DEL PRODUCTO + PAÍSES DE ORIGEN */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pais_origen_select"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]"
              >
                PAÍS DE ORIGEN DEL PRODUCTO
              </label>
              <div className="flex items-center gap-2">
                <select
                  id="pais_origen_select"
                  value={paisSeleccionado}
                  onChange={(e) => setPaisSeleccionado(e.target.value)}
                  className="min-w-0 flex-1 rounded-[3px] border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-700 focus:border-[#3c629c] focus:outline-none"
                >
                  <option value="">Seleccione un país</option>
                  {paisesCatalogo.map((p) => (
                    <option key={p.id} value={p.nombre}>
                      {p.nombre}
                    </option>
                  ))}
                  <option value={OTRO_PAIS_VALUE}>Otro país (escribir)...</option>
                </select>

                <button
                  type="button"
                  onClick={handleAgregarPais}
                  className="shrink-0 rounded-[3px] bg-[#3c629c] px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white transition hover:bg-[#315285]"
                >
                  AGREGAR
                </button>

                <HelpIcon text="Seleccione un país del listado y presione AGREGAR. Si el país no figura en la lista, seleccione 'Otro país (escribir)...' para ingresarlo manualmente." />
              </div>

              {paisSeleccionado === OTRO_PAIS_VALUE && (
                <div className="mt-2">
                  <input
                    type="text"
                    value={paisPersonalizado}
                    onChange={(e) => setPaisPersonalizado(e.target.value)}
                    placeholder="Escriba el nombre del país y presione AGREGAR"
                    className="w-full rounded-[3px] border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#3c629c] focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div>
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]">
                PAÍSES DE ORIGEN
              </p>
              <div className="min-h-[38px] rounded-[3px] border border-dashed border-slate-200 bg-slate-50/60 p-2">
                {paisesOrigen.length === 0 ? (
                  <p className="text-xs text-slate-400">Sin países agregados</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {paisesOrigen.map((pais) => (
                      <span
                        key={pais}
                        className="inline-flex items-center gap-1 rounded bg-[#e8eef7] px-2.5 py-1 text-xs font-medium text-[#1f3a52]"
                      >
                        {pais}
                        <button
                          type="button"
                          onClick={() => handleEliminarPais(pais)}
                          aria-label={`Quitar ${pais}`}
                          className="text-slate-500 hover:text-red-600"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 4. ARCHIVO CERTIFICADO */}
          <div>
            <div className="mb-1 flex items-center justify-between pr-9">
              <label
                htmlFor="archivo_certificado"
                className="text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]"
              >
                ARCHIVO CERTIFICADO
              </label>
              <span className="text-[11px] text-slate-500">
                Formato PDF • Máx. {maxArchivoMb} MB
              </span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex w-full items-center gap-3 rounded-[3px] border border-slate-300 bg-white px-2.5 py-1.5">
                <input
                  ref={fileInputRef}
                  id="archivo_certificado"
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handleArchivoChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="shrink-0 rounded-[2px] border border-slate-400 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800 transition hover:bg-slate-200"
                >
                  Examinar...
                </button>
                <span className="truncate text-sm text-slate-600">
                  {archivo
                    ? `${archivo.name} (${(archivo.size / (1024 * 1024)).toFixed(2)} MB)`
                    : 'No se ha seleccionado ningún archivo.'}
                </span>
              </div>
              <HelpIcon
                text={`Adjunte el archivo del Certificado de Conformidad en formato PDF. Tamaño máximo permitido: ${maxArchivoMb} MB.`}
              />
            </div>
          </div>

          {/* 5. LINK PARA BÚSQUEDA DE CERTIFICADO */}
          <div>
            <label
              htmlFor="link_busqueda"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#6b7280]"
            >
              LINK PARA BÚSQUEDA DE CERTIFICADO
            </label>
            <div className="flex items-center gap-3">
              <input
                id="link_busqueda"
                type="url"
                value={linkBusqueda}
                onChange={(e) => setLinkBusqueda(e.target.value)}
                placeholder="Link para búsqueda de certificado"
                className="w-full rounded-[3px] border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#3c629c] focus:outline-none"
              />
              <HelpIcon text="Ingrese el enlace (URL) donde se puede consultar o verificar en línea el certificado de conformidad." />
            </div>
          </div>
        </div>

        {/* Barra inferior con botones ENVIAR y CANCELAR idéntica a la imagen */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="submit"
            disabled={submitting}
            className="relative flex w-full items-center justify-center rounded-[3px] bg-[#3c629c] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#315285] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{submitting ? 'ENVIANDO...' : 'ENVIAR'}</span>
            <Plus className="absolute right-3.5 h-4 w-4 stroke-[3]" />
          </button>

          <button
            type="button"
            onClick={handleCancelar}
            disabled={submitting}
            className="relative flex w-full items-center justify-center rounded-[3px] bg-[#679ed2] px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-white transition hover:bg-[#558cc2] disabled:opacity-60"
          >
            <span>CANCELAR</span>
            <RotateCcw className="absolute right-3.5 h-4 w-4 stroke-[2.5]" />
          </button>
        </div>
      </form>
    </div>
  );
}

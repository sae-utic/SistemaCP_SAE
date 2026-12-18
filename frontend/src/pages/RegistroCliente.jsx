import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe,
  MapPin,
} from 'lucide-react';
import { catalogosApi, clientesApi } from '../api/client';
import StepperRegistro from '../components/StepperRegistro';

const INITIAL_REGISTRO = {
  tipo_origen: 'NACIONAL',
  identificacion: '',
  apellidos_nombres: '',
  fecha_nacimiento: '',
  pais_id: '',
  provincia_id: '',
  ciudad_id: '',
  ciudad_internacional: '',
  telefono: '',
  direccion: '',
  email: '',
  usuario: '',
  password: '',
  confirmar_password: '',
};

const INITIAL_FACTURACION = {
  ci_ruc: '',
  nombre_razon_social: '',
  cedula_representante_legal: '',
  direccion: '',
  telefono: '',
  email: '',
};

export default function RegistroCliente() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [registro, setRegistro] = useState(INITIAL_REGISTRO);
  const [facturacion, setFacturacion] = useState(INITIAL_FACTURACION);

  const [paises, setPaises] = useState([]);
  const [provincias, setProvincias] = useState([]);
  const [ciudades, setCiudades] = useState([]);

  const [loadingCatalogos, setLoadingCatalogos] = useState(true);
  const [validatingStep1, setValidatingStep1] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Cargar países al montar
  useEffect(() => {
    let active = true;
    const fetchPaises = async () => {
      try {
        const { data } = await catalogosApi.getPaises();
        if (!active) return;
        setPaises(data);
        const ecuador = data.find((p) => p.es_nacional) || data[0];
        if (ecuador) {
          setRegistro((prev) => ({ ...prev, pais_id: String(ecuador.id) }));
        }
      } catch {
        if (active) {
          setErrorMsg('No se pudieron cargar los catálogos geográficos. Verifica la conexión.');
        }
      } finally {
        if (active) setLoadingCatalogos(false);
      }
    };
    fetchPaises();
    return () => {
      active = false;
    };
  }, []);

  // Cargar provincias cuando cambia el país en modo NACIONAL
  useEffect(() => {
    if (registro.tipo_origen !== 'NACIONAL' || !registro.pais_id) {
      setProvincias([]);
      setCiudades([]);
      return;
    }

    let active = true;
    catalogosApi
      .getProvincias(Number(registro.pais_id))
      .then(({ data }) => {
        if (active) setProvincias(data);
      })
      .catch(() => {
        if (active) setProvincias([]);
      });

    return () => {
      active = false;
    };
  }, [registro.tipo_origen, registro.pais_id]);

  // Cargar ciudades cuando cambia la provincia en modo NACIONAL
  useEffect(() => {
    if (registro.tipo_origen !== 'NACIONAL' || !registro.provincia_id) {
      setCiudades([]);
      return;
    }

    let active = true;
    catalogosApi
      .getCiudades(Number(registro.provincia_id))
      .then(({ data }) => {
        if (active) setCiudades(data);
      })
      .catch(() => {
        if (active) setCiudades([]);
      });

    return () => {
      active = false;
    };
  }, [registro.tipo_origen, registro.provincia_id]);

  const handleTipoOrigenChange = (nuevoTipo) => {
    setErrorMsg('');
    const ecuador = paises.find((p) => p.es_nacional);
    const primerExtranjero = paises.find((p) => !p.es_nacional);

    if (nuevoTipo === 'NACIONAL') {
      setRegistro((prev) => ({
        ...prev,
        tipo_origen: 'NACIONAL',
        pais_id: ecuador ? String(ecuador.id) : prev.pais_id,
        provincia_id: '',
        ciudad_id: '',
        ciudad_internacional: '',
      }));
    } else {
      setRegistro((prev) => ({
        ...prev,
        tipo_origen: 'INTERNACIONAL',
        pais_id: primerExtranjero ? String(primerExtranjero.id) : '',
        provincia_id: '',
        ciudad_id: '',
        ciudad_internacional: '',
      }));
    }
  };

  const handleRegistroChange = (e) => {
    const { name, value } = e.target;
    setErrorMsg('');
    setRegistro((prev) => {
      const updated = { ...prev, [name]: value };
      if (name === 'pais_id') {
        updated.provincia_id = '';
        updated.ciudad_id = '';
      }
      if (name === 'provincia_id') {
        updated.ciudad_id = '';
      }
      return updated;
    });
  };

  const handleFacturacionChange = (e) => {
    const { name, value } = e.target;
    setErrorMsg('');
    setFacturacion((prev) => ({ ...prev, [name]: value }));
  };

  const validateStep1 = () => {
    if (!registro.identificacion.trim() || registro.identificacion.trim().length < 5) {
      return 'Ingresa un número de cédula, DNI o pasaporte válido (mínimo 5 caracteres).';
    }
    if (!registro.apellidos_nombres.trim()) {
      return 'Ingresa tus apellidos y nombres.';
    }
    if (!registro.fecha_nacimiento) {
      return 'Selecciona tu fecha de nacimiento.';
    }
    if (!registro.pais_id) {
      return 'Selecciona un país.';
    }
    if (registro.tipo_origen === 'NACIONAL') {
      if (!registro.provincia_id) return 'Selecciona una provincia.';
      if (!registro.ciudad_id) return 'Selecciona una ciudad / cantón.';
    } else if (!registro.ciudad_internacional.trim()) {
      return 'Ingresa la ciudad internacional.';
    }
    if (!registro.telefono.trim() || registro.telefono.trim().length < 6) {
      return 'Ingresa un teléfono de contacto válido.';
    }
    if (!registro.direccion.trim()) {
      return 'Ingresa tu dirección.';
    }
    if (!registro.email.trim() || !registro.email.includes('@')) {
      return 'Ingresa un correo electrónico válido.';
    }
    if (!registro.usuario.trim() || registro.usuario.trim().length < 4) {
      return 'El usuario debe tener al menos 4 caracteres.';
    }
    if (!registro.password || registro.password.length < 6) {
      return 'La contraseña debe tener al menos 6 caracteres.';
    }
    if (registro.password !== registro.confirmar_password) {
      return 'Las contraseñas no coinciden.';
    }
    return '';
  };

  const handleNextStep = async () => {
    const validationError = validateStep1();
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setErrorMsg('');
    setValidatingStep1(true);
    try {
      const { data } = await clientesApi.validarDisponibilidad(
        registro.usuario.trim(),
        registro.identificacion.trim()
      );
      if (!data.usuario_disponible || !data.identificacion_disponible) {
        setErrorMsg(
          data.detail || 'El usuario o número de identificación ya se encuentra registrado.'
        );
        return;
      }
      setStep(2);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setErrorMsg('No se pudo validar la disponibilidad del usuario. Verifica tu conexión.');
    } finally {
      setValidatingStep1(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!facturacion.ci_ruc.trim() || facturacion.ci_ruc.trim().length < 5) {
      setErrorMsg('El campo CI / RUC es obligatorio (mínimo 5 caracteres).');
      return;
    }
    if (!facturacion.nombre_razon_social.trim()) {
      setErrorMsg('El campo Nombre / Razón social es obligatorio.');
      return;
    }

    const payload = {
      datos_registro: {
        tipo_origen: registro.tipo_origen,
        identificacion: registro.identificacion.trim(),
        apellidos_nombres: registro.apellidos_nombres.trim(),
        fecha_nacimiento: registro.fecha_nacimiento,
        pais_id: Number(registro.pais_id),
        provincia_id:
          registro.tipo_origen === 'NACIONAL' ? Number(registro.provincia_id) : null,
        ciudad_id: registro.tipo_origen === 'NACIONAL' ? Number(registro.ciudad_id) : null,
        ciudad_internacional:
          registro.tipo_origen === 'INTERNACIONAL'
            ? registro.ciudad_internacional.trim()
            : null,
        telefono: registro.telefono.trim(),
        direccion: registro.direccion.trim(),
        email: registro.email.trim(),
        usuario: registro.usuario.trim(),
        password: registro.password,
        confirmar_password: registro.confirmar_password,
      },
      datos_facturacion: {
        ci_ruc: facturacion.ci_ruc.trim(),
        nombre_razon_social: facturacion.nombre_razon_social.trim(),
        cedula_representante_legal: facturacion.cedula_representante_legal.trim() || null,
        direccion: facturacion.direccion.trim() || null,
        telefono: facturacion.telefono.trim() || null,
        email: facturacion.email.trim() || null,
      },
    };

    setSubmitting(true);
    try {
      const { data } = await clientesApi.registro(payload);
      navigate('/espera-aprobacion', {
        replace: true,
        state: {
          nombre: data.cliente?.apellidos_nombres,
          usuario: data.cliente?.usuario,
        },
      });
    } catch (err) {
      const detail = err.response?.data?.detail;
      if (Array.isArray(detail)) {
        const firstMsg = detail[0]?.msg || 'Revisa los campos ingresados.';
        setErrorMsg(firstMsg);
      } else if (typeof detail === 'string') {
        setErrorMsg(detail);
      } else {
        setErrorMsg('Ocurrió un error al procesar el registro. Intenta nuevamente.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const paisesDisponibles =
    registro.tipo_origen === 'NACIONAL'
      ? paises.filter((p) => p.es_nacional)
      : paises.filter((p) => !p.es_nacional);

  const inputClass =
    'mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 disabled:bg-slate-100 disabled:text-slate-500';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-blue-50/30 to-slate-100 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        {/* Encabezado */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-800 text-white shadow-sm">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Registro de Cliente</h1>
              <p className="text-sm text-slate-600">
                Sistema de Compras Públicas — Solicitud de cuenta externa
              </p>
            </div>
          </div>
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-800 hover:text-blue-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al inicio de sesión
          </Link>
        </div>

        {/* Stepper */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <StepperRegistro currentStep={step} />
        </div>

        {/* Formulario principal */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          {errorMsg && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
              <p>{errorMsg}</p>
            </div>
          )}

          <form onSubmit={handleSubmit}>
            {step === 1 && (
              <div className="space-y-6">
                {/* Selector Nacional / Internacional */}
                <div>
                  <label className="block text-sm font-semibold text-slate-800">
                    Tipo de cliente
                  </label>
                  <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => handleTipoOrigenChange('NACIONAL')}
                      className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition ${
                        registro.tipo_origen === 'NACIONAL'
                          ? 'border-blue-700 bg-blue-50/70 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <MapPin className="h-5 w-5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">Nacional</p>
                        <p className="text-xs text-slate-500">Residente en Ecuador</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTipoOrigenChange('INTERNACIONAL')}
                      className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition ${
                        registro.tipo_origen === 'INTERNACIONAL'
                          ? 'border-blue-700 bg-blue-50/70 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Globe className="h-5 w-5 shrink-0" />
                      <div>
                        <p className="text-sm font-semibold">Internacional</p>
                        <p className="text-xs text-slate-500">Residente en el exterior</p>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Datos personales */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="identificacion"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Número de cédula / DNI / Pasaporte *
                    </label>
                    <input
                      id="identificacion"
                      name="identificacion"
                      type="text"
                      value={registro.identificacion}
                      onChange={handleRegistroChange}
                      placeholder="Ej. 1712345678"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fecha_nacimiento"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Fecha de nacimiento (AAAA-MM-DD) *
                    </label>
                    <input
                      id="fecha_nacimiento"
                      name="fecha_nacimiento"
                      type="date"
                      value={registro.fecha_nacimiento}
                      onChange={handleRegistroChange}
                      className={inputClass}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="apellidos_nombres"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Apellidos y nombres *
                    </label>
                    <input
                      id="apellidos_nombres"
                      name="apellidos_nombres"
                      type="text"
                      value={registro.apellidos_nombres}
                      onChange={handleRegistroChange}
                      placeholder="Ej. Pérez Gómez Juan Carlos"
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Ubicación condicional */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <h3 className="mb-4 text-sm font-semibold text-slate-800">
                    Ubicación geográfica
                  </h3>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {registro.tipo_origen === 'NACIONAL' ? (
                      <>
                        <div>
                          <label
                            htmlFor="provincia_id"
                            className="block text-sm font-medium text-slate-700"
                          >
                            Provincia *
                          </label>
                          <select
                            id="provincia_id"
                            name="provincia_id"
                            value={registro.provincia_id}
                            onChange={handleRegistroChange}
                            disabled={loadingCatalogos || !registro.pais_id || provincias.length === 0}
                            className={inputClass}
                          >
                            <option value="">Selecciona una provincia</option>
                            {provincias.map((prov) => (
                              <option key={prov.id} value={prov.id}>
                                {prov.nombre}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="ciudad_id"
                            className="block text-sm font-medium text-slate-700"
                          >
                            Ciudad / Cantón *
                          </label>
                          <select
                            id="ciudad_id"
                            name="ciudad_id"
                            value={registro.ciudad_id}
                            onChange={handleRegistroChange}
                            disabled={!registro.provincia_id || ciudades.length === 0}
                            className={inputClass}
                          >
                            <option value="">Selecciona una ciudad</option>
                            {ciudades.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.nombre}
                              </option>
                            ))}
                          </select>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <label
                            htmlFor="pais_id"
                            className="block text-sm font-medium text-slate-700"
                          >
                            País *
                          </label>
                          <select
                            id="pais_id"
                            name="pais_id"
                            value={registro.pais_id}
                            onChange={handleRegistroChange}
                            disabled={loadingCatalogos}
                            className={inputClass}
                          >
                            <option value="">Selecciona un país</option>
                            {paisesDisponibles.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.nombre}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="ciudad_internacional"
                            className="block text-sm font-medium text-slate-700"
                          >
                            Ciudad Internacional *
                          </label>
                          <input
                            id="ciudad_internacional"
                            name="ciudad_internacional"
                            type="text"
                            value={registro.ciudad_internacional}
                            onChange={handleRegistroChange}
                            placeholder="Ej. Bogotá, Lima, Madrid..."
                            className={inputClass}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Contacto */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="telefono" className="block text-sm font-medium text-slate-700">
                      Teléfono *
                    </label>
                    <input
                      id="telefono"
                      name="telefono"
                      type="tel"
                      value={registro.telefono}
                      onChange={handleRegistroChange}
                      placeholder="Ej. 0991234567"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                      Email *
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      value={registro.email}
                      onChange={handleRegistroChange}
                      placeholder="correo@ejemplo.com"
                      className={inputClass}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="direccion" className="block text-sm font-medium text-slate-700">
                      Dirección *
                    </label>
                    <input
                      id="direccion"
                      name="direccion"
                      type="text"
                      value={registro.direccion}
                      onChange={handleRegistroChange}
                      placeholder="Calle principal, número y calle secundaria"
                      className={inputClass}
                    />
                  </div>
                </div>

                {/* Credenciales */}
                <div className="border-t border-slate-200 pt-5">
                  <h3 className="mb-4 text-sm font-semibold text-slate-800">
                    Credenciales de acceso
                  </h3>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                    <div>
                      <label htmlFor="usuario" className="block text-sm font-medium text-slate-700">
                        Usuario *
                      </label>
                      <input
                        id="usuario"
                        name="usuario"
                        type="text"
                        value={registro.usuario}
                        onChange={handleRegistroChange}
                        placeholder="Ej. jperez"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="password"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Contraseña *
                      </label>
                      <input
                        id="password"
                        name="password"
                        type="password"
                        value={registro.password}
                        onChange={handleRegistroChange}
                        placeholder="Mínimo 6 caracteres"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="confirmar_password"
                        className="block text-sm font-medium text-slate-700"
                      >
                        Confirmar contraseña *
                      </label>
                      <input
                        id="confirmar_password"
                        name="confirmar_password"
                        type="password"
                        value={registro.confirmar_password}
                        onChange={handleRegistroChange}
                        placeholder="Repite la contraseña"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end border-t border-slate-200 pt-5">
                  <button
                    type="button"
                    onClick={handleNextStep}
                    disabled={validatingStep1}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {validatingStep1 ? 'Validando...' : 'Siguiente'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ci_ruc" className="block text-sm font-medium text-slate-700">
                      CI / RUC *
                    </label>
                    <input
                      id="ci_ruc"
                      name="ci_ruc"
                      type="text"
                      value={facturacion.ci_ruc}
                      onChange={handleFacturacionChange}
                      placeholder="Ej. 1712345678001"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="cedula_representante_legal"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Cédula de representante legal{' '}
                      <span className="text-xs font-normal text-slate-400">(opcional)</span>
                    </label>
                    <input
                      id="cedula_representante_legal"
                      name="cedula_representante_legal"
                      type="text"
                      value={facturacion.cedula_representante_legal}
                      onChange={handleFacturacionChange}
                      placeholder="Solo si aplica a persona jurídica"
                      className={inputClass}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="nombre_razon_social"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Nombre / Razón social *
                    </label>
                    <input
                      id="nombre_razon_social"
                      name="nombre_razon_social"
                      type="text"
                      value={facturacion.nombre_razon_social}
                      onChange={handleFacturacionChange}
                      placeholder="Nombre completo o razón social de la empresa"
                      className={inputClass}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="fac_direccion"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Dirección de facturación{' '}
                      <span className="text-xs font-normal text-slate-400">(opcional)</span>
                    </label>
                    <input
                      id="fac_direccion"
                      name="direccion"
                      type="text"
                      value={facturacion.direccion}
                      onChange={handleFacturacionChange}
                      placeholder="Dirección para la factura"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fac_telefono"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Teléfono de facturación{' '}
                      <span className="text-xs font-normal text-slate-400">(opcional)</span>
                    </label>
                    <input
                      id="fac_telefono"
                      name="telefono"
                      type="tel"
                      value={facturacion.telefono}
                      onChange={handleFacturacionChange}
                      placeholder="Teléfono de contacto"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="fac_email"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Email de facturación{' '}
                      <span className="text-xs font-normal text-slate-400">(opcional)</span>
                    </label>
                    <input
                      id="fac_email"
                      name="email"
                      type="email"
                      value={facturacion.email}
                      onChange={handleFacturacionChange}
                      placeholder="facturacion@empresa.com"
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setStep(1);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Anterior
                  </button>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {submitting ? 'Registrando...' : 'Finalizar registro'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

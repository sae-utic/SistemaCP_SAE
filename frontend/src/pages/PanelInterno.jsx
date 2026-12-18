import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  KeyRound,
  Layers,
  LogOut,
  Pencil,
  Plus,
  Save,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { areasApi, clientesApi, configuracionApi, empleadosApi, rolesApi } from '../api/client';
import PanelTecnicoRevisor from '../components/PanelTecnicoRevisor';
import { useAuth } from '../context/AuthContext';

const INITIAL_EMP_FORM = {
  identificacion: '',
  apellidos_nombres: '',
  email: '',
  usuario: '',
  password: '',
  area_id: '',
  role_id: '',
  is_active: true,
};

const INITIAL_ROLE_FORM = {
  role_name: '',
  is_active: true,
};

const INITIAL_AREA_FORM = {
  nombre_area: '',
  iniciales: '',
  is_active: true,
};

export default function PanelInterno() {
  const { empleado, logout } = useAuth();
  const navigate = useNavigate();

  const roleLower = (empleado?.role_name || '').trim().toLowerCase();
  const esAprobador = roleLower === 'aprobador';
  const esAdministrador = roleLower === 'administrador';
  const esTecnicoRevisor = roleLower === 'técnico revisor' || roleLower === 'tecnico revisor';

  const [activeTab, setActiveTab] = useState(
    esAdministrador ? 'empleados' : esAprobador ? 'clientes' : 'inicio'
  );

  // Datos
  const [areas, setAreas] = useState([]);
  const [roles, setRoles] = useState([]);
  const [empleados, setEmpleados] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [filtroEstadoCliente, setFiltroEstadoCliente] = useState('NO_APROBADO');

  // Loading states
  const [loadingClientes, setLoadingClientes] = useState(false);
  const [loadingAdmin, setLoadingAdmin] = useState(false);

  // Modal Empleados
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmpleado, setEditingEmpleado] = useState(null);
  const [empForm, setEmpForm] = useState(INITIAL_EMP_FORM);
  const [savingEmp, setSavingEmp] = useState(false);

  // Modal Roles
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [roleForm, setRoleForm] = useState(INITIAL_ROLE_FORM);
  const [savingRole, setSavingRole] = useState(false);

  // Modal Áreas
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea] = useState(null);
  const [areaForm, setAreaForm] = useState(INITIAL_AREA_FORM);
  const [savingArea, setSavingArea] = useState(false);

  // Configuración OTP y Archivos
  const [otpDuracion, setOtpDuracion] = useState(60);
  const [savingOtpConfig, setSavingOtpConfig] = useState(false);
  const [maxArchivoMb, setMaxArchivoMb] = useState(5);
  const [savingArchivoConfig, setSavingArchivoConfig] = useState(false);

  // Feedback global
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  };

  const extractError = (err, fallback) => {
    const detail = err.response?.data?.detail;
    if (Array.isArray(detail)) return detail[0]?.msg || fallback;
    return detail || fallback;
  };

  const fetchAdminData = useCallback(async () => {
    if (!esAdministrador) return;
    setLoadingAdmin(true);
    try {
      const [empRes, rolesRes, areasRes, otpRes, archivoRes] = await Promise.all([
        empleadosApi.listar(),
        rolesApi.listar(),
        areasApi.listar(),
        configuracionApi.getOtp(),
        configuracionApi.getArchivos(),
      ]);
      setEmpleados(empRes.data);
      setRoles(rolesRes.data);
      setAreas(areasRes.data);
      setOtpDuracion(otpRes.data.otp_duracion_segundos);
      setMaxArchivoMb(archivoRes.data.max_archivo_mb);
    } catch (err) {
      showFeedback('error', extractError(err, 'No se pudieron cargar los datos administrativos.'));
    } finally {
      setLoadingAdmin(false);
    }
  }, [esAdministrador]);

  const fetchClientes = useCallback(async () => {
    if (!esAprobador) return;
    setLoadingClientes(true);
    try {
      const { data } = await clientesApi.listar(
        filtroEstadoCliente === 'TODOS' ? null : filtroEstadoCliente
      );
      setClientes(data);
    } catch (err) {
      showFeedback('error', extractError(err, 'Error al cargar los clientes.'));
    } finally {
      setLoadingClientes(false);
    }
  }, [esAprobador, filtroEstadoCliente]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  useEffect(() => {
    fetchClientes();
  }, [fetchClientes]);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  // ================= APROBACIÓN DE CLIENTES (Solo Aprobador) =================
  const handleCambiarEstadoCliente = async (clienteItem, nuevoEstado) => {
    try {
      await clientesApi.cambiarEstado(clienteItem.id, nuevoEstado);
      showFeedback(
        'success',
        nuevoEstado === 'APROBADO'
          ? `Cliente "${clienteItem.apellidos_nombres}" aprobado correctamente.`
          : `Registro de "${clienteItem.apellidos_nombres}" desaprobado.`
      );
      fetchClientes();
    } catch (err) {
      showFeedback('error', extractError(err, 'No se pudo actualizar el estado del cliente.'));
    }
  };

  // ================= CRUD EMPLEADOS (Solo Administrador) =================
  const openCreateEmpModal = () => {
    setEditingEmpleado(null);
    setEmpForm({
      ...INITIAL_EMP_FORM,
      role_id: roles[0] ? String(roles[0].id) : '',
    });
    setEmpModalOpen(true);
  };

  const openEditEmpModal = (emp) => {
    setEditingEmpleado(emp);
    setEmpForm({
      identificacion: emp.identificacion,
      apellidos_nombres: emp.apellidos_nombres,
      email: emp.email,
      usuario: emp.usuario,
      password: '',
      area_id: emp.area_id ? String(emp.area_id) : '',
      role_id: String(emp.role_id),
      is_active: emp.is_active,
    });
    setEmpModalOpen(true);
  };

  const handleSaveEmpleado = async (e) => {
    e.preventDefault();
    if (!empForm.role_id) {
      showFeedback('error', 'Debes seleccionar un rol para el empleado.');
      return;
    }
    if (!editingEmpleado && (!empForm.password || empForm.password.length < 6)) {
      showFeedback('error', 'La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    const payload = {
      identificacion: empForm.identificacion.trim(),
      apellidos_nombres: empForm.apellidos_nombres.trim(),
      email: empForm.email.trim(),
      usuario: empForm.usuario.trim(),
      area_id: empForm.area_id ? Number(empForm.area_id) : null,
      role_id: Number(empForm.role_id),
      is_active: empForm.is_active,
    };
    if (empForm.password.trim()) {
      payload.password = empForm.password;
    }

    setSavingEmp(true);
    try {
      if (editingEmpleado) {
        await empleadosApi.actualizar(editingEmpleado.id, payload);
        showFeedback('success', 'Empleado actualizado correctamente.');
      } else {
        await empleadosApi.crear(payload);
        showFeedback('success', 'Empleado creado correctamente.');
      }
      setEmpModalOpen(false);
      fetchAdminData();
    } catch (err) {
      showFeedback('error', extractError(err, 'Error al guardar el empleado.'));
    } finally {
      setSavingEmp(false);
    }
  };

  const handleQuickRoleChange = async (emp, newRoleId) => {
    try {
      await empleadosApi.asignarRol(emp.id, Number(newRoleId));
      showFeedback('success', `Rol actualizado para ${emp.apellidos_nombres}.`);
      fetchAdminData();
    } catch (err) {
      showFeedback('error', extractError(err, 'No se pudo cambiar el rol.'));
    }
  };

  const handleToggleEstadoEmpleado = async (emp) => {
    try {
      await empleadosApi.cambiarEstado(emp.id, !emp.is_active);
      showFeedback(
        'success',
        `Empleado ${!emp.is_active ? 'activado' : 'desactivado'} correctamente.`
      );
      fetchAdminData();
    } catch (err) {
      showFeedback('error', extractError(err, 'No se pudo cambiar el estado.'));
    }
  };

  const handleDeleteEmpleado = async (emp) => {
    if (!window.confirm(`¿Eliminar al empleado "${emp.apellidos_nombres}" (@${emp.usuario})?`)) {
      return;
    }
    try {
      await empleadosApi.eliminar(emp.id);
      showFeedback('success', 'Empleado eliminado correctamente.');
      fetchAdminData();
    } catch (err) {
      showFeedback('error', extractError(err, 'No se pudo eliminar el empleado.'));
    }
  };

  // ================= CRUD ROLES (Solo Administrador) =================
  const openCreateRoleModal = () => {
    setEditingRole(null);
    setRoleForm(INITIAL_ROLE_FORM);
    setRoleModalOpen(true);
  };

  const openEditRoleModal = (role) => {
    setEditingRole(role);
    setRoleForm({ role_name: role.role_name, is_active: role.is_active });
    setRoleModalOpen(true);
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    setSavingRole(true);
    try {
      if (editingRole) {
        await rolesApi.actualizar(editingRole.id, { role_name: roleForm.role_name.trim() });
        showFeedback('success', 'Rol actualizado correctamente.');
      } else {
        await rolesApi.crear({
          role_name: roleForm.role_name.trim(),
          is_active: roleForm.is_active,
        });
        showFeedback('success', 'Rol creado correctamente.');
      }
      setRoleModalOpen(false);
      fetchAdminData();
    } catch (err) {
      showFeedback('error', extractError(err, 'Error al guardar el rol.'));
    } finally {
      setSavingRole(false);
    }
  };

  const handleToggleEstadoRole = async (role) => {
    try {
      await rolesApi.cambiarEstado(role.id, !role.is_active);
      showFeedback('success', `Rol ${!role.is_active ? 'activado' : 'desactivado'}.`);
      fetchAdminData();
    } catch (err) {
      showFeedback('error', extractError(err, 'No se pudo cambiar el estado del rol.'));
    }
  };

  // ================= CRUD ÁREAS (Solo Administrador) =================
  const openCreateAreaModal = () => {
    setEditingArea(null);
    setAreaForm(INITIAL_AREA_FORM);
    setAreaModalOpen(true);
  };

  const openEditAreaModal = (area) => {
    setEditingArea(area);
    setAreaForm({
      nombre_area: area.nombre_area,
      iniciales: area.iniciales,
      is_active: area.is_active,
    });
    setAreaModalOpen(true);
  };

  const handleSaveArea = async (e) => {
    e.preventDefault();
    setSavingArea(true);
    try {
      if (editingArea) {
        await areasApi.actualizar(editingArea.id, {
          nombre_area: areaForm.nombre_area.trim(),
          iniciales: areaForm.iniciales.trim().toUpperCase(),
        });
        showFeedback('success', 'Área actualizada correctamente.');
      } else {
        await areasApi.crear({
          nombre_area: areaForm.nombre_area.trim(),
          iniciales: areaForm.iniciales.trim().toUpperCase(),
          is_active: areaForm.is_active,
        });
        showFeedback('success', 'Área creada correctamente.');
      }
      setAreaModalOpen(false);
      fetchAdminData();
    } catch (err) {
      showFeedback('error', extractError(err, 'Error al guardar el área.'));
    } finally {
      setSavingArea(false);
    }
  };

  const handleToggleEstadoArea = async (area) => {
    try {
      await areasApi.cambiarEstado(area.id, !area.is_active);
      showFeedback('success', `Área ${!area.is_active ? 'activada' : 'desactivada'}.`);
      fetchAdminData();
    } catch (err) {
      showFeedback('error', extractError(err, 'No se pudo cambiar el estado del área.'));
    }
  };

  // ================= CONFIGURACIÓN OTP (Solo Administrador) =================
  const handleSaveOtpConfig = async (e) => {
    e.preventDefault();
    const segundos = Number(otpDuracion);
    if (!Number.isInteger(segundos) || segundos < 15 || segundos > 600) {
      showFeedback('error', 'La duración del código OTP debe estar entre 15 y 600 segundos.');
      return;
    }

    setSavingOtpConfig(true);
    try {
      const { data } = await configuracionApi.updateOtp(segundos);
      setOtpDuracion(data.otp_duracion_segundos);
      showFeedback(
        'success',
        `Duración del código OTP actualizada a ${data.otp_duracion_segundos} segundos.`
      );
    } catch (err) {
      showFeedback('error', extractError(err, 'No se pudo actualizar la configuración OTP.'));
    } finally {
      setSavingOtpConfig(false);
    }
  };

  const handleSaveArchivoConfig = async (e) => {
    e.preventDefault();
    const mb = Number(maxArchivoMb);
    if (!Number.isInteger(mb) || mb < 1 || mb > 50) {
      showFeedback('error', 'El tamaño máximo del archivo debe estar entre 1 y 50 MB.');
      return;
    }

    setSavingArchivoConfig(true);
    try {
      const { data } = await configuracionApi.updateArchivos(mb);
      setMaxArchivoMb(data.max_archivo_mb);
      showFeedback(
        'success',
        `Tamaño máximo de archivo anexo actualizado a ${data.max_archivo_mb} MB.`
      );
    } catch (err) {
      showFeedback('error', extractError(err, 'No se pudo actualizar el límite de archivos.'));
    } finally {
      setSavingArchivoConfig(false);
    }
  };

  const inputClass =
    'mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20';

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-800 text-white">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">Sistema de Compras Públicas</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{empleado?.apellidos_nombres}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 font-semibold text-blue-800">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {empleado?.role_name}
                </span>
                {empleado?.area_iniciales && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                    {empleado.area_iniciales}
                  </span>
                )}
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

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Feedback */}
        {feedback && (
          <div
            role="alert"
            className={`mb-6 flex items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {feedback.type === 'success' ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0 text-red-600" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navegación por tabs para Administrador */}
        {esAdministrador && (
          <div className="mb-6 flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('empleados')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === 'empleados'
                  ? 'bg-blue-800 text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Users className="h-4 w-4" />
              Empleados
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('roles')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === 'roles'
                  ? 'bg-blue-800 text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Shield className="h-4 w-4" />
              Roles
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('areas')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === 'areas'
                  ? 'bg-blue-800 text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Layers className="h-4 w-4" />
              Áreas
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('otp')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                activeTab === 'otp'
                  ? 'bg-blue-800 text-white shadow-sm'
                  : 'bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              <KeyRound className="h-4 w-4" />
              Configuración
            </button>
          </div>
        )}

        {/* ==================== VISTA APROBADOR: CLIENTES ==================== */}
        {esAprobador && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
                  <UserCheck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Aprobación de Clientes</h2>
                  <p className="text-sm text-slate-500">
                    Aprueba o desaprueba el registro de clientes externos para su ingreso al sistema.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {[
                  { key: 'NO_APROBADO', label: 'Pendientes' },
                  { key: 'APROBADO', label: 'Aprobados' },
                  { key: 'TODOS', label: 'Todos' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFiltroEstadoCliente(f.key)}
                    className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                      filtroEstadoCliente === f.key
                        ? 'bg-blue-100 text-blue-900'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingClientes ? (
              <p className="py-10 text-center text-sm text-slate-500">Cargando clientes...</p>
            ) : clientes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
                <Clock className="mx-auto mb-2 h-8 w-8 text-slate-400" />
                <p className="text-sm font-medium text-slate-600">
                  No hay clientes en esta categoría.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                      <th className="pb-3 pr-4">Cliente</th>
                      <th className="pb-3 pr-4">Identificación / Usuario</th>
                      <th className="pb-3 pr-4">Origen / Ubicación</th>
                      <th className="pb-3 pr-4">Facturación</th>
                      <th className="pb-3 pr-4">Estado</th>
                      <th className="pb-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {clientes.map((c) => {
                      const ubicacion =
                        c.tipo_origen === 'NACIONAL'
                          ? [c.ciudad_nombre, c.provincia_nombre].filter(Boolean).join(', ')
                          : [c.ciudad_internacional, c.pais_nombre].filter(Boolean).join(', ');

                      return (
                        <tr key={c.id} className="hover:bg-slate-50/70">
                          <td className="py-4 pr-4">
                            <p className="font-semibold text-slate-900">{c.apellidos_nombres}</p>
                            <p className="text-xs text-slate-500">{c.email}</p>
                          </td>
                          <td className="py-4 pr-4">
                            <p className="font-medium text-slate-800">{c.identificacion}</p>
                            <p className="text-xs text-slate-500">@{c.usuario}</p>
                          </td>
                          <td className="py-4 pr-4">
                            <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {c.tipo_origen}
                            </span>
                            <p className="mt-1 text-xs text-slate-500">{ubicacion || '—'}</p>
                          </td>
                          <td className="py-4 pr-4">
                            <p className="text-xs font-medium text-slate-800">
                              {c.datos_facturacion?.ci_ruc || '—'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {c.datos_facturacion?.nombre_razon_social || ''}
                            </p>
                          </td>
                          <td className="py-4 pr-4">
                            {c.estado === 'APROBADO' ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Aprobado
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                                <Clock className="h-3.5 w-3.5" />
                                Pendiente
                              </span>
                            )}
                          </td>
                          <td className="py-4 text-right">
                            {c.estado === 'NO_APROBADO' ? (
                              <button
                                type="button"
                                onClick={() => handleCambiarEstadoCliente(c, 'APROBADO')}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Aprobar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCambiarEstadoCliente(c, 'NO_APROBADO')}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Desaprobar
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ==================== VISTA ADMINISTRADOR: EMPLEADOS ==================== */}
        {esAdministrador && activeTab === 'empleados' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Gestión de Empleados</h2>
                <p className="text-sm text-slate-500">
                  Crea, edita, activa/desactiva empleados y asigna sus roles y áreas.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateEmpModal}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900"
              >
                <Plus className="h-4 w-4" />
                Nuevo empleado
              </button>
            </div>

            {loadingAdmin ? (
              <p className="py-10 text-center text-sm text-slate-500">Cargando empleados...</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                      <th className="pb-3 pr-4">Empleado</th>
                      <th className="pb-3 pr-4">Usuario / ID</th>
                      <th className="pb-3 pr-4">Área</th>
                      <th className="pb-3 pr-4">Rol asignado</th>
                      <th className="pb-3 pr-4">Estado</th>
                      <th className="pb-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {empleados.map((emp) => (
                      <tr key={emp.id} className="hover:bg-slate-50/70">
                        <td className="py-4 pr-4">
                          <p className="font-semibold text-slate-900">{emp.apellidos_nombres}</p>
                          <p className="text-xs text-slate-500">{emp.email}</p>
                        </td>
                        <td className="py-4 pr-4">
                          <p className="font-medium text-slate-800">@{emp.usuario}</p>
                          <p className="text-xs text-slate-500">{emp.identificacion}</p>
                        </td>
                        <td className="py-4 pr-4">
                          {emp.area_nombre ? (
                            <span className="inline-block rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                              {emp.area_iniciales} — {emp.area_nombre}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Sin área</span>
                          )}
                        </td>
                        <td className="py-4 pr-4">
                          <select
                            aria-label={`Rol de ${emp.apellidos_nombres}`}
                            value={emp.role_id}
                            onChange={(e) => handleQuickRoleChange(emp, e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                          >
                            {roles.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.role_name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-4 pr-4">
                          <button
                            type="button"
                            onClick={() => handleToggleEstadoEmpleado(emp)}
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                              emp.is_active
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                            }`}
                          >
                            {emp.is_active ? 'Activo' : 'Inactivo'}
                          </button>
                        </td>
                        <td className="py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditEmpModal(emp)}
                              title="Editar empleado"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-blue-800"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteEmpleado(emp)}
                              disabled={emp.id === empleado?.id}
                              title="Eliminar empleado"
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ==================== VISTA ADMINISTRADOR: ROLES ==================== */}
        {esAdministrador && activeTab === 'roles' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Gestión de Roles</h2>
                <p className="text-sm text-slate-500">
                  Crea, edita y activa o desactiva los roles del personal interno.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateRoleModal}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900"
              >
                <Plus className="h-4 w-4" />
                Nuevo rol
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4">Nombre del Rol</th>
                    <th className="pb-3 pr-4">Estado</th>
                    <th className="pb-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roles.map((role) => (
                    <tr key={role.id} className="hover:bg-slate-50/70">
                      <td className="py-4 pr-4 font-semibold text-slate-900">{role.role_name}</td>
                      <td className="py-4 pr-4">
                        <button
                          type="button"
                          onClick={() => handleToggleEstadoRole(role)}
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                            role.is_active
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                          }`}
                        >
                          {role.is_active ? 'Activo' : 'Inactivo'}
                        </button>
                      </td>
                      <td className="py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEditRoleModal(role)}
                          title="Editar rol"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-blue-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ==================== VISTA ADMINISTRADOR: ÁREAS ==================== */}
        {esAdministrador && activeTab === 'areas' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Gestión de Áreas</h2>
                <p className="text-sm text-slate-500">
                  Administra las áreas institucionales y sus siglas.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateAreaModal}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900"
              >
                <Plus className="h-4 w-4" />
                Nueva área
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                    <th className="pb-3 pr-4">Iniciales</th>
                    <th className="pb-3 pr-4">Nombre del Área</th>
                    <th className="pb-3 pr-4">Estado</th>
                    <th className="pb-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {areas.map((area) => (
                    <tr key={area.id} className="hover:bg-slate-50/70">
                      <td className="py-4 pr-4">
                        <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                          {area.iniciales}
                        </span>
                      </td>
                      <td className="py-4 pr-4 font-semibold text-slate-900">{area.nombre_area}</td>
                      <td className="py-4 pr-4">
                        <button
                          type="button"
                          onClick={() => handleToggleEstadoArea(area)}
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                            area.is_active
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                          }`}
                        >
                          {area.is_active ? 'Activa' : 'Inactiva'}
                        </button>
                      </td>
                      <td className="py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEditAreaModal(area)}
                          title="Editar área"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-blue-800"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* ==================== VISTA ADMINISTRADOR: CONFIGURACIÓN (OTP Y ARCHIVOS) ==================== */}
        {esAdministrador && activeTab === 'otp' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Configuración de Código OTP</h2>
                  <p className="text-sm text-slate-500">
                    Define cuántos segundos permanece válido el código de 6 dígitos al iniciar sesión.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveOtpConfig} className="space-y-6">
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Tiempos rápidos
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { sec: 30, label: '30 segundos' },
                      { sec: 60, label: '60 segundos (1 min)' },
                      { sec: 90, label: '90 segundos' },
                      { sec: 120, label: '120 segundos (2 min)' },
                    ].map((preset) => (
                      <button
                        key={preset.sec}
                        type="button"
                        onClick={() => setOtpDuracion(preset.sec)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                          Number(otpDuracion) === preset.sec
                            ? 'border-blue-700 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="otpDuracion"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Duración personalizada (segundos)
                  </label>
                  <input
                    id="otpDuracion"
                    type="number"
                    min={15}
                    max={600}
                    required
                    value={otpDuracion}
                    onChange={(e) => setOtpDuracion(e.target.value)}
                    className="mt-1.5 block w-48 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    Rango permitido: 15 a 600 segundos.
                  </p>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <button
                    type="submit"
                    disabled={savingOtpConfig}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {savingOtpConfig ? 'Guardando...' : 'Guardar duración OTP'}
                  </button>
                </div>
              </form>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Tamaño Máximo de Anexo (PDF)</h2>
                  <p className="text-sm text-slate-500">
                    Define el límite en MB que el formulario del cliente valida al adjuntar el certificado.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveArchivoConfig} className="space-y-6">
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Tamaños rápidos
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {[2, 5, 10, 20].map((mb) => (
                      <button
                        key={mb}
                        type="button"
                        onClick={() => setMaxArchivoMb(mb)}
                        className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                          Number(maxArchivoMb) === mb
                            ? 'border-blue-700 bg-blue-50 text-blue-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {mb} MB
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="maxArchivoMb"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Tamaño máximo permitido (MB)
                  </label>
                  <input
                    id="maxArchivoMb"
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={maxArchivoMb}
                    onChange={(e) => setMaxArchivoMb(e.target.value)}
                    className="mt-1.5 block w-48 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  <p className="mt-1.5 text-xs text-slate-500">
                    Rango permitido: 1 a 50 MB. Se valida tanto en el navegador del cliente como en el servidor.
                  </p>
                </div>

                <div className="border-t border-slate-200 pt-4">
                  <button
                    type="submit"
                    disabled={savingArchivoConfig}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {savingArchivoConfig ? 'Guardando...' : 'Guardar tamaño máximo'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {/* ==================== VISTA TÉCNICO REVISOR: REVISIÓN DE SOLICITUDES ==================== */}
        {esTecnicoRevisor && <PanelTecnicoRevisor onFeedback={showFeedback} />}

        {/* ==================== OTROS ROLES INTERNOS ==================== */}
        {!esAprobador && !esAdministrador && !esTecnicoRevisor && (
          <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
            <ShieldCheck className="mx-auto mb-3 h-10 w-10 text-blue-700" />
            <h2 className="text-xl font-bold text-slate-900">
              Bienvenido, {empleado?.apellidos_nombres}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Has iniciado sesión con el rol <span className="font-semibold">{empleado?.role_name}</span>
              {empleado?.area_nombre ? ` en el área de ${empleado.area_nombre}` : ''}.
            </p>
          </section>
        )}
      </main>

      {/* ==================== MODAL EMPLEADO ==================== */}
      {empModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingEmpleado ? 'Editar empleado' : 'Nuevo empleado'}
              </h3>
              <button
                type="button"
                onClick={() => setEmpModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEmpleado} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Identificación *
                  </label>
                  <input
                    name="identificacion"
                    type="text"
                    required
                    value={empForm.identificacion}
                    onChange={(e) => setEmpForm({ ...empForm, identificacion: e.target.value })}
                    placeholder="Ej. 1712345678"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Usuario *</label>
                  <input
                    name="usuario"
                    type="text"
                    required
                    value={empForm.usuario}
                    onChange={(e) => setEmpForm({ ...empForm, usuario: e.target.value })}
                    placeholder="Ej. mgomez"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Apellidos y nombres *
                </label>
                <input
                  name="apellidos_nombres"
                  type="text"
                  required
                  value={empForm.apellidos_nombres}
                  onChange={(e) => setEmpForm({ ...empForm, apellidos_nombres: e.target.value })}
                  placeholder="Ej. Gómez Torres María Elena"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Email *</label>
                  <input
                    name="email"
                    type="email"
                    required
                    value={empForm.email}
                    onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                    placeholder="usuario@compraspublicas.gob.ec"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Contraseña {editingEmpleado ? '(opcional)' : '*'}
                  </label>
                  <input
                    name="password"
                    type="password"
                    required={!editingEmpleado}
                    value={empForm.password}
                    onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                    placeholder="Mínimo 6 caracteres"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Rol *</label>
                  <select
                    name="role_id"
                    required
                    value={empForm.role_id}
                    onChange={(e) => setEmpForm({ ...empForm, role_id: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Selecciona un rol</option>
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.role_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Área (opcional)
                  </label>
                  <select
                    name="area_id"
                    value={empForm.area_id}
                    onChange={(e) => setEmpForm({ ...empForm, area_id: e.target.value })}
                    className={inputClass}
                  >
                    <option value="">Sin área asignada</option>
                    {areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.iniciales} — {a.nombre_area}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={empForm.is_active}
                  onChange={(e) => setEmpForm({ ...empForm, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                />
                Cuenta activa
              </label>

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEmpModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingEmp}
                  className="rounded-xl bg-blue-800 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-900 disabled:opacity-60"
                >
                  {savingEmp ? 'Guardando...' : editingEmpleado ? 'Guardar cambios' : 'Crear empleado'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL ROL ==================== */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingRole ? 'Editar rol' : 'Nuevo rol'}
              </h3>
              <button
                type="button"
                onClick={() => setRoleModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRole} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Nombre del rol *
                </label>
                <input
                  type="text"
                  required
                  value={roleForm.role_name}
                  onChange={(e) => setRoleForm({ ...roleForm, role_name: e.target.value })}
                  placeholder="Ej. Evaluador técnico"
                  className={inputClass}
                />
              </div>

              {!editingRole && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={roleForm.is_active}
                    onChange={(e) => setRoleForm({ ...roleForm, is_active: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  Rol activo
                </label>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setRoleModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingRole}
                  className="rounded-xl bg-blue-800 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-900 disabled:opacity-60"
                >
                  {savingRole ? 'Guardando...' : editingRole ? 'Guardar cambios' : 'Crear rol'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL ÁREA ==================== */}
      {areaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingArea ? 'Editar área' : 'Nueva área'}
              </h3>
              <button
                type="button"
                onClick={() => setAreaModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveArea} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Nombre del área *
                </label>
                <input
                  type="text"
                  required
                  value={areaForm.nombre_area}
                  onChange={(e) => setAreaForm({ ...areaForm, nombre_area: e.target.value })}
                  placeholder="Ej. Dirección Jurídica"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Iniciales *</label>
                <input
                  type="text"
                  required
                  value={areaForm.iniciales}
                  onChange={(e) => setAreaForm({ ...areaForm, iniciales: e.target.value })}
                  placeholder="Ej. DAJ"
                  className={inputClass}
                />
              </div>

              {!editingArea && (
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={areaForm.is_active}
                    onChange={(e) => setAreaForm({ ...areaForm, is_active: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  Área activa
                </label>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setAreaModalOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingArea}
                  className="rounded-xl bg-blue-800 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-blue-900 disabled:opacity-60"
                >
                  {savingArea ? 'Guardando...' : editingArea ? 'Guardar cambios' : 'Crear área'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const authApi = {
  login: (usuario, password) => api.post('/auth/login', { usuario, password }),
  verifyOtp: (challenge_id, code) => api.post('/auth/verify-otp', { challenge_id, code }),
  resendOtp: (challenge_id) => api.post('/auth/resend-otp', { challenge_id }),
  me: () => api.get('/auth/me'),
};

export const configuracionApi = {
  getOtp: () => api.get('/configuracion/otp'),
  updateOtp: (otp_duracion_segundos) =>
    api.put('/configuracion/otp', { otp_duracion_segundos }),
  getArchivos: () => api.get('/configuracion/archivos'),
  updateArchivos: (max_archivo_mb) =>
    api.put('/configuracion/archivos', { max_archivo_mb }),
};

export const solicitudesApi = {
  crear: (formData) =>
    api.post('/solicitudes', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  listarMias: () => api.get('/solicitudes/mias'),
  listarRevision: (params = {}) => api.get('/solicitudes/revision', { params }),
  obtenerDetalle: (solicitudId) => api.get(`/solicitudes/${solicitudId}`),
  revisar: (solicitudId, payload) => api.put(`/solicitudes/${solicitudId}/revisar`, payload),
  descargarArchivo: (solicitudId) =>
    api.get(`/solicitudes/${solicitudId}/archivo`, { responseType: 'blob' }),
};

export const clientesApi = {
  registro: (payload) => api.post('/clientes/registro', payload),
  validarDisponibilidad: (usuario, identificacion) =>
    api.get('/clientes/validar-disponibilidad', {
      params: { usuario, identificacion },
    }),
  listar: (estado) =>
    api.get('/clientes', {
      params: estado ? { estado } : {},
    }),
  cambiarEstado: (clienteId, estado) =>
    api.patch(`/clientes/${clienteId}/estado`, { estado }),
};

export const empleadosApi = {
  listar: () => api.get('/empleados'),
  crear: (payload) => api.post('/empleados', payload),
  actualizar: (empleadoId, payload) => api.put(`/empleados/${empleadoId}`, payload),
  asignarRol: (empleadoId, role_id) => api.patch(`/empleados/${empleadoId}/rol`, { role_id }),
  cambiarEstado: (empleadoId, is_active) =>
    api.patch(`/empleados/${empleadoId}/estado`, { is_active }),
  eliminar: (empleadoId) => api.delete(`/empleados/${empleadoId}`),
};

export const areasApi = {
  listar: (soloActivos = false) =>
    api.get('/areas', { params: { solo_activos: soloActivos } }),
  crear: (payload) => api.post('/areas', payload),
  actualizar: (areaId, payload) => api.put(`/areas/${areaId}`, payload),
  cambiarEstado: (areaId, is_active) => api.patch(`/areas/${areaId}/estado`, { is_active }),
};

export const rolesApi = {
  listar: (soloActivos = false) =>
    api.get('/roles', { params: { solo_activos: soloActivos } }),
  crear: (payload) => api.post('/roles', payload),
  actualizar: (roleId, payload) => api.put(`/roles/${roleId}`, payload),
  cambiarEstado: (roleId, is_active) => api.patch(`/roles/${roleId}/estado`, { is_active }),
};

export const catalogosApi = {
  getPaises: () => api.get('/catalogos/paises'),
  getProvincias: (paisId) => api.get('/catalogos/provincias', { params: { pais_id: paisId } }),
  getCiudades: (provinciaId) =>
    api.get('/catalogos/ciudades', { params: { provincia_id: provinciaId } }),
};

export default api;

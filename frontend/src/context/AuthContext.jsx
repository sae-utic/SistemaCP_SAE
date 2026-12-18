import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authApi } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [tipoUsuario, setTipoUsuario] = useState(null); // 'cliente' | 'empleado' | null
  const [cliente, setCliente] = useState(null);
  const [empleado, setEmpleado] = useState(null);
  const [loading, setLoading] = useState(true);

  const verifySession = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) {
      setTipoUsuario(null);
      setCliente(null);
      setEmpleado(null);
      setLoading(false);
      return;
    }

    try {
      const { data } = await authApi.me();
      setTipoUsuario(data.tipo_usuario);
      setCliente(data.cliente || null);
      setEmpleado(data.empleado || null);
    } catch {
      localStorage.removeItem('access_token');
      setTipoUsuario(null);
      setCliente(null);
      setEmpleado(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  const login = async (usuario, password) => {
    const { data } = await authApi.login(usuario, password);
    return data;
  };

  const verifyOtp = async (challengeId, code) => {
    const { data } = await authApi.verifyOtp(challengeId, code);
    localStorage.setItem('access_token', data.access_token);
    setTipoUsuario(data.tipo_usuario);
    setCliente(data.cliente || null);
    setEmpleado(data.empleado || null);
    return data;
  };

  const resendOtp = async (challengeId) => {
    const { data } = await authApi.resendOtp(challengeId);
    return data;
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    setTipoUsuario(null);
    setCliente(null);
    setEmpleado(null);
  };

  return (
    <AuthContext.Provider
      value={{
        tipoUsuario,
        cliente,
        empleado,
        loading,
        isAuthenticated: Boolean(cliente || empleado),
        login,
        verifyOtp,
        resendOtp,
        logout,
        verifySession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de AuthProvider');
  }
  return ctx;
}

import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children, allowedTypes }) {
  const { isAuthenticated, tipoUsuario, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-700 border-t-transparent" />
          <p className="text-sm font-medium text-slate-600">Verificando sesión...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedTypes && !allowedTypes.includes(tipoUsuario)) {
    const redirectPath = tipoUsuario === 'empleado' ? '/panel-interno' : '/dashboard';
    return <Navigate to={redirectPath} replace />;
  }

  return children;
}

import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardCliente from './pages/DashboardCliente';
import EsperaAprobacion from './pages/EsperaAprobacion';
import Login from './pages/Login';
import PanelInterno from './pages/PanelInterno';
import RegistroCliente from './pages/RegistroCliente';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/registro" element={<RegistroCliente />} />
      <Route path="/espera-aprobacion" element={<EsperaAprobacion />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute allowedTypes={['cliente']}>
            <DashboardCliente />
          </ProtectedRoute>
        }
      />
      <Route
        path="/panel-interno"
        element={
          <ProtectedRoute allowedTypes={['empleado']}>
            <PanelInterno />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

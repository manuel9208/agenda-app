import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CarritoProvider } from './context/CarritoContext';
import Login from './components/auth/Login';
import RegistroCliente from './components/auth/RegistroCliente';
import RutaProtegida from './components/shared/RutaProtegida';
import AdminLayout from './components/admin/AdminLayout';
import InicioAdmin from './components/admin/InicioAdmin';
import Sucursales from './components/admin/Sucursales';
import Personal from './components/admin/Personal';
import Asistencia from './components/admin/Asistencia';
import Catalogo from './components/admin/Catalogo';
import AgendaAdmin from './components/admin/AgendaAdmin';
import Credenciales from './components/admin/Credenciales';
import Proximamente from './components/shared/Proximamente';
import HomePublico from './components/cliente/HomePublico';
import PerfilCliente from './components/cliente/PerfilCliente';
import MisCitasCliente from './components/cliente/MisCitasCliente';
import Carrito from './components/cliente/Carrito';
import MisPedidosCliente from './components/cliente/MisPedidosCliente';
import SeleccionarPanel from './components/empleado/SeleccionarPanel';
import AgendaEmpleado from './components/empleado/AgendaEmpleado';
import { obtenerRutaInicio } from './utils/rutasPorRol';

function PantallaLogin() {
  const { usuario } = useAuth();
  if (usuario) return <Navigate to={obtenerRutaInicio(usuario)} replace />;
  return <Login />;
}

function PantallaRegistro() {
  const { usuario } = useAuth();
  if (usuario) return <Navigate to={obtenerRutaInicio(usuario)} replace />;
  return <RegistroCliente />;
}

const ROLES_ADMIN_PANEL = ['adminglobal', 'admin', 'gerente'];
const ROLES_SELECCIONAR_PANEL = ['admin', 'gerente'];
const ROLES_AGENDA_EMPLEADO = ['admin', 'gerente', 'jefe', 'barbero'];
const ROLES_CLIENTE = ['cliente'];
const ROLES_ADMIN_GLOBAL_SOLO = ['adminglobal'];

function App() {
  return (
    <AuthProvider>
      <CarritoProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePublico />} />

            <Route path="/login" element={<PantallaLogin />} />
            <Route path="/registro" element={<PantallaRegistro />} />

            <Route
              path="/seleccionar-panel"
              element={
                <RutaProtegida rolesPermitidos={ROLES_SELECCIONAR_PANEL}>
                  <SeleccionarPanel />
                </RutaProtegida>
              }
            />

            <Route
              path="/empleado/agenda"
              element={
                <RutaProtegida rolesPermitidos={ROLES_AGENDA_EMPLEADO}>
                  <AgendaEmpleado />
                </RutaProtegida>
              }
            />

            <Route
              path="/cliente/perfil"
              element={
                <RutaProtegida rolesPermitidos={ROLES_CLIENTE}>
                  <PerfilCliente />
                </RutaProtegida>
              }
            />

            <Route
              path="/cliente/citas"
              element={
                <RutaProtegida rolesPermitidos={ROLES_CLIENTE}>
                  <MisCitasCliente />
                </RutaProtegida>
              }
            />

            <Route
              path="/cliente/pedidos"
              element={
                <RutaProtegida rolesPermitidos={ROLES_CLIENTE}>
                  <MisPedidosCliente />
                </RutaProtegida>
              }
            />

            <Route
              path="/carrito"
              element={
                <RutaProtegida rolesPermitidos={ROLES_CLIENTE}>
                  <Carrito />
                </RutaProtegida>
              }
            />

            <Route
              path="/admin"
              element={
                <RutaProtegida rolesPermitidos={ROLES_ADMIN_PANEL}>
                  <AdminLayout />
                </RutaProtegida>
              }
            >
              <Route index element={<InicioAdmin />} />

              <Route
                path="sucursales"
                element={
                  <RutaProtegida rolesPermitidos={ROLES_ADMIN_PANEL} moduloRequerido="sucursales">
                    <Sucursales />
                  </RutaProtegida>
                }
              />

              <Route
                path="personal"
                element={
                  <RutaProtegida rolesPermitidos={ROLES_ADMIN_PANEL} moduloRequerido="personal">
                    <Personal />
                  </RutaProtegida>
                }
              />

              <Route
                path="catalogo"
                element={
                  <RutaProtegida rolesPermitidos={ROLES_ADMIN_PANEL} moduloRequerido="catalogo">
                    <Catalogo />
                  </RutaProtegida>
                }
              />

              <Route
                path="agenda"
                element={
                  <RutaProtegida rolesPermitidos={ROLES_ADMIN_PANEL} moduloRequerido="agenda">
                    <AgendaAdmin />
                  </RutaProtegida>
                }
              />

              <Route
                path="asistencia"
                element={
                  <RutaProtegida rolesPermitidos={ROLES_ADMIN_PANEL} moduloRequerido="asistencia">
                    <Asistencia />
                  </RutaProtegida>
                }
              />

              <Route
                path="configuracion"
                element={
                  <RutaProtegida rolesPermitidos={ROLES_ADMIN_PANEL} moduloRequerido="configuracion">
                    <Proximamente titulo="Configuración" />
                  </RutaProtegida>
                }
              />

              {/* Credenciales: EXCLUSIVO de adminglobal, sin pasar por el
                  sistema de permisos normal (ni "admin" con _total la ve). */}
              <Route
                path="credenciales"
                element={
                  <RutaProtegida rolesPermitidos={ROLES_ADMIN_GLOBAL_SOLO}>
                    <Credenciales />
                  </RutaProtegida>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CarritoProvider>
    </AuthProvider>
  );
}

export default App;
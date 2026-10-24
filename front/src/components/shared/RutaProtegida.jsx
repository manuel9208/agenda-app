import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

// rolesPermitidos: array opcional, ej ['adminglobal','admin','gerente']
// moduloRequerido: clave opcional de un módulo (ver config/modulosSistema.js),
//                  ej 'personal' — si el usuario no tiene ese permiso, se
//                  le rebota aunque su rol sí esté en rolesPermitidos.
export default function RutaProtegida({ rolesPermitidos, moduloRequerido, children }) {
  const { usuario, tienePermiso } = useAuth();

  // Si no hay sesión iniciada, se manda al Home público (catálogo),
  // NUNCA al formulario de login. El login es solo una opción más
  // (ícono de perfil), nunca un destino forzoso.
  if (!usuario) return <Navigate to="/" replace />;

  if (rolesPermitidos && !rolesPermitidos.includes(usuario.rol)) {
    return <Navigate to="/" replace />;
  }

  if (moduloRequerido && !tienePermiso(moduloRequerido)) {
    return <Navigate to="/admin" replace />;
  }

  return children;
}
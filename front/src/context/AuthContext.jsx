import { createContext, useContext, useState } from 'react';
import api from '../services/api';
import { reconectarSocket } from '../hooks/useSocket';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(() => {
    const guardado = localStorage.getItem('agenda_usuario');
    return guardado ? JSON.parse(guardado) : null;
  });
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');

  function persistirSesion(token, usuarioCompleto) {
    localStorage.setItem('agenda_token', token);
    localStorage.setItem('agenda_usuario', JSON.stringify(usuarioCompleto));
    setUsuario(usuarioCompleto);
    reconectarSocket();
  }

  const login = async (identificador, password) => {
    setCargando(true);
    setError('');
    try {
      const { data } = await api.post('/auth/login', { identificador, password });
      const usuarioCompleto = { ...data.usuario, tipo: data.tipo };
      persistirSesion(data.token, usuarioCompleto);
      return { ok: true, usuario: usuarioCompleto };
    } catch (err) {
      const mensaje = err.response?.data?.error || 'Error al iniciar sesión';
      setError(mensaje);
      return { ok: false, mensaje };
    } finally {
      setCargando(false);
    }
  };

  const loginCliente = async (telefono, password) => {
    setCargando(true);
    setError('');
    try {
      const { data } = await api.post('/clientes/login', { telefono, password });
      const usuarioCompleto = { ...data.cliente, tipo: 'cliente', rol: 'cliente' };
      persistirSesion(data.token, usuarioCompleto);
      return { ok: true, usuario: usuarioCompleto };
    } catch (err) {
      const mensaje = err.response?.data?.error || 'Error al iniciar sesión';
      setError(mensaje);
      return { ok: false, mensaje };
    } finally {
      setCargando(false);
    }
  };

  const loginUnificado = async (telefono, password) => {
    setCargando(true);
    setError('');
    try {
      try {
        const { data } = await api.post('/clientes/login', { telefono, password });
        const usuarioCompleto = { ...data.cliente, tipo: 'cliente', rol: 'cliente' };
        persistirSesion(data.token, usuarioCompleto);
        return { ok: true, usuario: usuarioCompleto };
      } catch (errComoCliente) {
        const { data } = await api.post('/auth/login', { identificador: telefono, password });
        const usuarioCompleto = { ...data.usuario, tipo: data.tipo };
        persistirSesion(data.token, usuarioCompleto);
        return { ok: true, usuario: usuarioCompleto };
      }
    } catch (errFinal) {
      const mensaje = 'Teléfono o contraseña incorrectos.';
      setError(mensaje);
      return { ok: false, mensaje };
    } finally {
      setCargando(false);
    }
  };

  const registrarCliente = async ({ nombre, telefono, correo, password, fecha_nacimiento }) => {
    setCargando(true);
    setError('');
    try {
      const { data } = await api.post('/clientes/registro', {
        nombre, telefono, correo, password, fecha_nacimiento,
      });
      const usuarioCompleto = { ...data.cliente, tipo: 'cliente', rol: 'cliente' };
      persistirSesion(data.token, usuarioCompleto);
      return { ok: true, usuario: usuarioCompleto };
    } catch (err) {
      const mensaje = err.response?.data?.error || 'Error al registrar la cuenta';
      setError(mensaje);
      return { ok: false, mensaje };
    } finally {
      setCargando(false);
    }
  };

  // Actualiza datos del usuario en memoria + localStorage sin re-loguear.
  // Útil cuando el cliente edita su nombre/correo desde su Perfil.
  const actualizarUsuarioEnContexto = (datosNuevos) => {
    setUsuario((prev) => {
      const actualizado = { ...prev, ...datosNuevos };
      localStorage.setItem('agenda_usuario', JSON.stringify(actualizado));
      return actualizado;
    });
  };

  const logout = () => {
    localStorage.removeItem('agenda_token');
    localStorage.removeItem('agenda_usuario');
    setUsuario(null);
    reconectarSocket();
  };

  const tienePermiso = (clave) => {
    if (!usuario) return false;
    if (usuario.rol === 'adminglobal') return true;
    if (usuario.permisos?._total === true) return true;
    return usuario.permisos?.[clave] === true;
  };

  return (
    <AuthContext.Provider
      value={{
        usuario,
        login,
        loginCliente,
        loginUnificado,
        registrarCliente,
        actualizarUsuarioEnContexto,
        logout,
        cargando,
        error,
        tienePermiso,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
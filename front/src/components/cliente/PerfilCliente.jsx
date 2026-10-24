import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { obtenerPerfilCliente, actualizarPerfilCliente, cambiarPasswordCliente } from '../../services/clientesService';
import BottomNavCliente from './BottomNavCliente';
import AlertaModal from '../shared/AlertaModal';

export default function PerfilCliente() {
  const { usuario, actualizarUsuarioEnContexto, logout } = useAuth();
  const navigate = useNavigate();

  const [cargandoPerfil, setCargandoPerfil] = useState(true);
  const [perfil, setPerfil] = useState(null);

  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [guardandoDatos, setGuardandoDatos] = useState(false);

  const [passwordActual, setPasswordActual] = useState('');
  const [passwordNueva, setPasswordNueva] = useState('');
  const [passwordConfirmar, setPasswordConfirmar] = useState('');
  const [guardandoPassword, setGuardandoPassword] = useState(false);

  const [alerta, setAlerta] = useState({ visible: false, tipo: 'info', mensaje: '' });

  useEffect(() => {
    async function cargar() {
      try {
        const data = await obtenerPerfilCliente();
        setPerfil(data);
        setNombre(data.nombre || '');
        setCorreo(data.correo || '');
      } catch (error) {
        console.error('Error al cargar perfil:', error);
        setAlerta({ visible: true, tipo: 'error', mensaje: 'No pudimos cargar tu perfil. Intenta de nuevo.' });
      } finally {
        setCargandoPerfil(false);
      }
    }
    cargar();
  }, []);

  async function handleGuardarDatos(e) {
    e.preventDefault();
    if (!nombre.trim()) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'El nombre no puede quedar vacío.' });
      return;
    }
    setGuardandoDatos(true);
    try {
      const actualizado = await actualizarPerfilCliente({ nombre: nombre.trim(), correo: correo.trim() || null });
      setPerfil(actualizado);
      actualizarUsuarioEnContexto({ nombre: actualizado.nombre, correo: actualizado.correo });
      setAlerta({ visible: true, tipo: 'exito', mensaje: 'Tus datos se actualizaron correctamente.' });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo actualizar tu perfil.' });
    } finally {
      setGuardandoDatos(false);
    }
  }

  async function handleCambiarPassword(e) {
    e.preventDefault();
    if (!passwordActual || !passwordNueva || !passwordConfirmar) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'Completa los 3 campos de contraseña.' });
      return;
    }
    if (passwordNueva.length < 6) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'La nueva contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    if (passwordNueva !== passwordConfirmar) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'La nueva contraseña y su confirmación no coinciden.' });
      return;
    }
    setGuardandoPassword(true);
    try {
      await cambiarPasswordCliente(passwordActual, passwordNueva);
      setPasswordActual('');
      setPasswordNueva('');
      setPasswordConfirmar('');
      setAlerta({ visible: true, tipo: 'exito', mensaje: 'Tu contraseña se actualizó correctamente.' });
    } catch (error) {
      setAlerta({ visible: true, tipo: 'error', mensaje: error.response?.data?.error || 'No se pudo cambiar tu contraseña.' });
    } finally {
      setGuardandoPassword(false);
    }
  }

  return (
    <div className="min-h-screen bg-fondo pb-24">
      {/* Header */}
      <header className="px-5 pt-6 pb-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-gray-400">Hola,</p>
          <h1 className="text-xl font-bold text-gray-900">{usuario?.nombre || '...'}</h1>
        </div>
        <button
          onClick={logout}
          className="text-sm font-semibold text-red-500 active:scale-95 transition-transform"
        >
          Cerrar sesión
        </button>
      </header>

      {cargandoPerfil ? (
        <div className="px-5 space-y-4">
          <div className="h-28 bg-gray-100 rounded-2xl animate-pulse" />
          <div className="h-56 bg-gray-100 rounded-2xl animate-pulse" />
        </div>
      ) : (
        <main className="px-5 space-y-6">

          {/* Tarjeta de puntos */}
          <div className="rounded-2xl bg-primario p-5 shadow-md flex items-center justify-between">
            <div>
              <p className="text-white/60 text-xs font-medium">Tus puntos</p>
              <p className="text-white text-3xl font-bold mt-1">{perfil?.puntos ?? 0}</p>
            </div>
            <span className="text-4xl">⭐</span>
          </div>

          {/* Accesos rápidos */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => navigate('/cliente/citas')}
              className="p-4 rounded-2xl bg-white border border-gray-100 shadow-sm text-left active:scale-[0.97] transition-transform"
            >
              <p className="text-2xl mb-1">📅</p>
              <p className="text-sm font-semibold text-gray-900">Mis Citas</p>
            </button>
            <button
              onClick={() => navigate('/cliente/pedidos')}
              className="p-4 rounded-2xl bg-white border border-gray-100 shadow-sm text-left active:scale-[0.97] transition-transform"
            >
              <p className="text-2xl mb-1">🧾</p>
              <p className="text-sm font-semibold text-gray-900">Mis Pedidos</p>
            </button>
          </div>

          {/* Datos de la cuenta */}
          <form onSubmit={handleGuardarDatos} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-gray-900 text-sm">Datos de la cuenta</h2>

            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Nombre</label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Teléfono</label>
              <input
                type="text"
                value={perfil?.telefono || ''}
                disabled
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-100 text-gray-400 text-sm cursor-not-allowed"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Correo</label>
              <input
                type="email"
                value={correo}
                onChange={(e) => setCorreo(e.target.value)}
                placeholder="tucorreo@ejemplo.com"
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={guardandoDatos}
              className="w-full py-3 rounded-xl bg-primario text-white font-semibold text-sm active:scale-[0.97] transition-transform disabled:opacity-60"
            >
              {guardandoDatos ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </form>

          {/* Cambio de contraseña */}
          <form onSubmit={handleCambiarPassword} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-gray-900 text-sm">Cambiar contraseña</h2>

            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Contraseña actual</label>
              <input
                type="password"
                value={passwordActual}
                onChange={(e) => setPasswordActual(e.target.value)}
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Nueva contraseña</label>
              <input
                type="password"
                value={passwordNueva}
                onChange={(e) => setPasswordNueva(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Confirmar nueva contraseña</label>
              <input
                type="password"
                value={passwordConfirmar}
                onChange={(e) => setPasswordConfirmar(e.target.value)}
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={guardandoPassword}
              className="w-full py-3 rounded-xl bg-gray-900 text-white font-semibold text-sm active:scale-[0.97] transition-transform disabled:opacity-60"
            >
              {guardandoPassword ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </form>

        </main>
      )}

      <BottomNavCliente />

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta((prev) => ({ ...prev, visible: false }))}
      />
    </div>
  );
}
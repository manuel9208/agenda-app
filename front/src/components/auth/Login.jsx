import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AlertaModal from '../shared/AlertaModal';

export default function Login() {
  const { loginUnificado, cargando } = useAuth();
  const [telefono, setTelefono] = useState('');
  const [password, setPassword] = useState('');
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [alerta, setAlerta] = useState({ visible: false, mensaje: '', tipo: 'error' });

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!telefono.trim() || !password.trim()) {
      setAlerta({ visible: true, tipo: 'info', mensaje: 'Ingresa tu teléfono y tu contraseña.' });
      return;
    }

    const resultado = await loginUnificado(telefono.trim(), password);

    if (!resultado.ok) {
      setAlerta({ visible: true, tipo: 'error', mensaje: resultado.mensaje });
    }
    // Si fue exitoso, el AuthContext ya guardó la sesión.
    // La redirección la maneja App.jsx al detectar que "usuario" ya existe.
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-fondo px-5 font-marca">
      <div className="w-full max-w-sm">

        {/* Botón de regreso al Home */}
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 mb-6 active:scale-95 transition-transform"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
            <path fillRule="evenodd" d="M11.03 3.97a.75.75 0 010 1.06l-6.22 6.22H21a.75.75 0 010 1.5H4.81l6.22 6.22a.75.75 0 11-1.06 1.06l-7.5-7.5a.75.75 0 010-1.06l7.5-7.5a.75.75 0 011.06 0z" clipRule="evenodd" />
          </svg>
          Inicio
        </Link>

        {/* Logo / Encabezado */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 rounded-2xl bg-primario flex items-center justify-center shadow-lg mb-4">
            <span className="text-secundario text-3xl font-bold">A</span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Bienvenido a Agenda</h1>
          <p className="text-sm text-gray-500 mt-1">Inicia sesión para continuar</p>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Teléfono</label>
            <input
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="Ej. 5512345678"
              className="mt-1 w-full px-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-base"
              autoComplete="username"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Contraseña</label>
            <div className="relative mt-1">
              <input
                type={mostrarPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-secundario focus:ring-2 focus:ring-secundario/30 outline-none transition-all text-base pr-12"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setMostrarPassword(!mostrarPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-medium"
              >
                {mostrarPassword ? 'Ocultar' : 'Ver'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={cargando}
            className="w-full py-3.5 rounded-2xl bg-primario text-white font-semibold text-base shadow-md active:scale-95 transition-transform disabled:opacity-60"
          >
            {cargando ? 'Ingresando...' : 'Iniciar sesión'}
          </button>
        </form>

        <p className="text-center text-sm text-gray-500 mt-5">
          ¿Aún no tienes cuenta?{' '}
          <Link to="/registro" className="text-primario font-semibold">Regístrate</Link>
        </p>

        {/* Login con huella (placeholder, se activa a futuro) */}
        <div className="mt-6 flex items-center gap-3">
          <div className="flex-1 h-px bg-gray-200" />
          <span className="text-xs text-gray-400">o</span>
          <div className="flex-1 h-px bg-gray-200" />
        </div>

        <button
          type="button"
          disabled
          className="mt-6 w-full py-3.5 rounded-2xl border border-gray-200 text-gray-400 font-medium flex items-center justify-center gap-2 cursor-not-allowed"
        >
          <span>👆</span> Ingresar con huella (próximamente)
        </button>

      </div>

      <AlertaModal
        visible={alerta.visible}
        tipo={alerta.tipo}
        mensaje={alerta.mensaje}
        onClose={() => setAlerta({ ...alerta, visible: false })}
      />
    </div>
  );
}
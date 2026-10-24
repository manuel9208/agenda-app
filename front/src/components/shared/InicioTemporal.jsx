import { useAuth } from '../../context/AuthContext';

export default function InicioTemporal() {
  const { usuario, logout } = useAuth();

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-fondo px-5 text-center font-marca">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">🎉 ¡Sesión iniciada!</h1>
      <p className="text-gray-600">Hola, <strong>{usuario?.nombre}</strong></p>
      <p className="text-sm text-gray-400 mt-1">Rol: {usuario?.rol} | Tipo: {usuario?.tipo}</p>

      <button
        onClick={logout}
        className="mt-8 px-6 py-3 rounded-2xl bg-primario text-white font-semibold active:scale-95 transition-transform"
      >
        Cerrar sesión
      </button>
    </div>
  );
}
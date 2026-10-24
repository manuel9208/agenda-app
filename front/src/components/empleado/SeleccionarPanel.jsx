import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function SeleccionarPanel() {
  const { usuario, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-fondo px-5 font-marca">
      <div className="w-full max-w-sm">

        <div className="flex flex-col items-center mb-10">
          <div className="w-16 h-16 rounded-2xl bg-primario flex items-center justify-center shadow-lg mb-4">
            <span className="text-secundario text-2xl font-bold">A</span>
          </div>
          <h1 className="text-xl font-bold text-gray-900">Hola, {usuario?.nombre}</h1>
          <p className="text-sm text-gray-500 mt-1">¿A dónde quieres ir?</p>
        </div>

        <div className="space-y-4">
          <button
            onClick={() => navigate('/admin')}
            className="w-full p-5 rounded-2xl bg-primario text-white text-left shadow-md active:scale-[0.97] transition-transform"
          >
            <p className="font-semibold text-base">Panel Administrativo</p>
            <p className="text-sm text-white/70 mt-0.5">Sucursales, personal, catálogo y más</p>
          </button>

          <button
            onClick={() => navigate('/empleado/agenda')}
            className="w-full p-5 rounded-2xl bg-white border border-gray-200 text-left shadow-sm active:scale-[0.97] transition-transform"
          >
            <p className="font-semibold text-base text-gray-900">Mi Agenda</p>
            <p className="text-sm text-gray-500 mt-0.5">Ver y gestionar tus propias citas</p>
          </button>
        </div>

        <button
          onClick={logout}
          className="w-full mt-8 text-center text-sm text-gray-400 font-medium"
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
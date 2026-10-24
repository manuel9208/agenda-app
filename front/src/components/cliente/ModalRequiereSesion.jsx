import { useNavigate } from 'react-router-dom';

export default function ModalRequiereSesion({ visible, mensaje, onCerrar }) {
  const navigate = useNavigate();

  if (!visible) return null;

  function irALogin() {
    onCerrar();
    navigate('/login');
  }

  function irARegistro() {
    onCerrar();
    navigate('/registro');
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 animate-fadeIn">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-scaleIn">
        <div className="flex flex-col items-center text-center mb-5">
          <div className="w-14 h-14 rounded-2xl bg-primario/10 flex items-center justify-center mb-3">
            <span className="text-2xl">🔒</span>
          </div>
          <h3 className="text-lg font-bold text-gray-900">Necesitas una cuenta</h3>
          <p className="text-sm text-gray-500 mt-1 leading-relaxed">{mensaje}</p>
        </div>

        <div className="flex flex-col gap-3">
          <button
            onClick={irALogin}
            className="w-full py-3 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform"
          >
            Ya tengo cuenta · Iniciar sesión
          </button>
          <button
            onClick={irARegistro}
            className="w-full py-3 rounded-xl border border-gray-200 text-gray-700 font-semibold active:scale-95 transition-transform"
          >
            Soy nuevo · Crear cuenta
          </button>
        </div>

        <button
          onClick={onCerrar}
          className="w-full mt-4 text-center text-xs text-gray-400 font-medium"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
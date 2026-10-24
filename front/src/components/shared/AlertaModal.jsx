export default function AlertaModal({ visible, tipo = 'error', mensaje, onClose }) {
  if (!visible) return null;

  const colores = {
    error: 'bg-red-50 border-red-300 text-red-700',
    exito: 'bg-green-50 border-green-300 text-green-700',
    info: 'bg-blue-50 border-blue-300 text-blue-700',
  };

  const iconos = {
    error: '⚠️',
    exito: '✅',
    info: 'ℹ️',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 animate-fadeIn">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-scaleIn">
        <div className={`flex items-start gap-3 p-4 rounded-xl border ${colores[tipo]}`}>
          <span className="text-xl">{iconos[tipo]}</span>
          <p className="text-sm font-medium leading-relaxed">{mensaje}</p>
        </div>
        <button
          onClick={onClose}
          className="mt-5 w-full py-3 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform"
        >
          Entendido
        </button>
      </div>
    </div>
  );
}
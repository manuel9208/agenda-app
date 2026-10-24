export default function ConfirmModal({ visible, titulo = '¿Estás seguro?', mensaje, onConfirmar, onCancelar, cargando }) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 animate-fadeIn">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-scaleIn">
        <h3 className="text-lg font-bold text-gray-900 mb-2">{titulo}</h3>
        <p className="text-sm text-gray-500 leading-relaxed mb-6">{mensaje}</p>
        <div className="flex gap-3">
          <button
            onClick={onCancelar}
            className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-semibold active:scale-95 transition-transform"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirmar}
            disabled={cargando}
            className="flex-1 py-3 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform disabled:opacity-60"
          >
            {cargando ? 'Procesando...' : 'Confirmar'}
          </button>
        </div>
      </div>
    </div>
  );
}
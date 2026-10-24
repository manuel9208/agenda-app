function formatearHora(fechaIso) {
  return new Date(fechaIso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

export default function TarjetaBloqueo({ bloqueo, onEliminar }) {
  return (
    <div className="bg-gray-50 rounded-2xl border border-gray-200 border-dashed p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-gray-700">
            {formatearHora(bloqueo.fecha_hora_inicio)} - {formatearHora(bloqueo.fecha_hora_fin)}
          </p>
          <p className="text-sm text-gray-500 mt-0.5">🔒 Tiempo ocupado</p>
          {bloqueo.motivo && <p className="text-xs text-gray-400 mt-0.5">{bloqueo.motivo}</p>}
        </div>
        <button
          onClick={() => onEliminar(bloqueo)}
          className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 text-red-500 active:scale-95 transition-transform"
        >
          Quitar
        </button>
      </div>
    </div>
  );
}
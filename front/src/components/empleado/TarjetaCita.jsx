const ESTILOS_ESTADO = {
  pendiente: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  confirmada: 'bg-blue-50 text-blue-700 border-blue-200',
  completada: 'bg-green-50 text-green-700 border-green-200',
  cancelada: 'bg-gray-100 text-gray-400 border-gray-200',
};

const ETIQUETAS_ESTADO = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  completada: 'Completada',
  cancelada: 'Cancelada',
};

function formatearHora(fechaIso) {
  return new Date(fechaIso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

export default function TarjetaCita({ cita, onConfirmar, onCompletar, onCancelar, onMover, mostrarAtendiente = false }) {
  const cancelada = cita.estado === 'cancelada';
  const completada = cita.estado === 'completada';

  return (
    <div className={`bg-white rounded-2xl border p-4 shadow-sm ${cancelada ? 'opacity-60' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-gray-900">
            {formatearHora(cita.fecha_hora_inicio)} - {formatearHora(cita.fecha_hora_fin)}
          </p>
          <p className="text-sm text-gray-700 mt-0.5">{cita.cliente_nombre}</p>
          <p className="text-xs text-gray-400">{cita.cliente_telefono}</p>
          {mostrarAtendiente && cita.barbero_nombre && (
            <p className="text-xs text-primario font-semibold mt-0.5">Atiende: {cita.barbero_nombre}</p>
          )}
        </div>
        <span className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border whitespace-nowrap ${ESTILOS_ESTADO[cita.estado]}`}>
          {ETIQUETAS_ESTADO[cita.estado]}
        </span>
      </div>

      <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
        <p className="text-sm font-medium text-gray-600">✂️ {cita.servicio_nombre}</p>

        {!cancelada && !completada && (
          <div className="flex flex-wrap justify-end gap-2">
            {cita.estado === 'pendiente' && (
              <button
                onClick={() => onConfirmar(cita)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-primario text-white active:scale-95 transition-transform"
              >
                Confirmar
              </button>
            )}
            {cita.estado === 'confirmada' && (
              <button
                onClick={() => onCompletar(cita)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-green-600 text-white active:scale-95 transition-transform"
              >
                Completar
              </button>
            )}
            {onMover && (
              <button
                onClick={() => onMover(cita)}
                className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-gray-200 text-gray-700 active:scale-95 transition-transform"
              >
                Mover
              </button>
            )}
            <button
              onClick={() => onCancelar(cita)}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-red-200 text-red-500 active:scale-95 transition-transform"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
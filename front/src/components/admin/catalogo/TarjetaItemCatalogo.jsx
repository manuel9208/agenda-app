const ICONOS_DEFAULT = { servicio: '✂️', producto: '🧴' };

export default function TarjetaItemCatalogo({ item, tipo, onEditar, onEliminar }) {
  return (
    <div className={`bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden ${!item.activo ? 'opacity-50' : ''}`}>
      <div className="w-full aspect-square bg-gray-100 flex items-center justify-center overflow-hidden">
        {item.imagen_url ? (
          <img src={item.imagen_url} alt={item.nombre} className="w-full h-full object-cover" />
        ) : (
          <span className="text-4xl">{ICONOS_DEFAULT[tipo]}</span>
        )}
      </div>

      <div className="p-3">
        <p className="text-sm font-semibold text-gray-900 truncate">{item.nombre}</p>
        <div className="flex items-center justify-between mt-1">
          <span className="text-sm font-bold text-primario">${Number(item.precio).toFixed(2)}</span>
          <span className="text-[11px] text-gray-400">
            {item.sucursal_id ? 'Sucursal única' : 'Todas'}
          </span>
        </div>
        {tipo === 'servicio' ? (
          <p className="text-[11px] text-gray-400 mt-0.5">{item.duracion_minutos} min</p>
        ) : (
          <p className="text-[11px] text-gray-400 mt-0.5">Stock: {item.stock}</p>
        )}

        <div className="flex gap-2 mt-3">
          <button
            onClick={() => onEditar(item)}
            className="flex-1 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 active:scale-95 transition-transform"
          >
            Editar
          </button>
          <button
            onClick={() => onEliminar(item)}
            className="flex-1 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-500 active:scale-95 transition-transform"
          >
            {item.activo ? 'Desactivar' : 'Activar'}
          </button>
        </div>
      </div>
    </div>
  );
}
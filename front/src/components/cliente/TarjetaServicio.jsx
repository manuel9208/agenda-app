export default function TarjetaServicio({ servicio, onAgendar }) {
  return (
    <div className="flex flex-col bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden transition-transform active:scale-[0.98] hover:shadow-md">
      <div className="w-full aspect-[4/3] bg-gray-100 overflow-hidden">
        {servicio.imagen_url ? (
          <img
            src={servicio.imagen_url}
            alt={servicio.nombre}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 text-4xl">
            ✂️
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-4 gap-1">
        <h3 className="font-semibold text-[15px] text-gray-900 leading-tight">
          {servicio.nombre}
        </h3>

        {servicio.descripcion && (
          <p className="text-[13px] text-gray-500 line-clamp-2">{servicio.descripcion}</p>
        )}

        <div className="flex items-center justify-between mt-2">
          <span className="text-[13px] text-gray-400">{servicio.duracion_minutos} min</span>
          <span className="font-bold text-[16px] text-primario">
            ${Number(servicio.precio).toFixed(2)}
          </span>
        </div>

        <button
          onClick={() => onAgendar(servicio)}
          className="mt-3 w-full py-2.5 rounded-xl bg-primario text-white text-sm font-semibold active:scale-[0.97] transition-transform"
        >
          Agendar
        </button>
      </div>
    </div>
  );
}
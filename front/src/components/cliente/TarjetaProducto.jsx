export default function TarjetaProducto({ producto, onAgregar }) {
  const sinStock = producto.stock <= 0;

  return (
    <div className="flex flex-col bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden transition-transform active:scale-[0.98] hover:shadow-md">
      <div className="w-full aspect-[4/3] bg-gray-100 overflow-hidden relative">
        {producto.imagen_url ? (
          <img
            src={producto.imagen_url}
            alt={producto.nombre}
            className="w-full h-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-300 text-4xl">
            🧴
          </div>
        )}
        {sinStock && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <span className="text-white text-xs font-semibold px-3 py-1 rounded-full bg-black/60">
              Agotado
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-col flex-1 p-4 gap-1">
        <h3 className="font-semibold text-[15px] text-gray-900 leading-tight">
          {producto.nombre}
        </h3>

        {producto.descripcion && (
          <p className="text-[13px] text-gray-500 line-clamp-2">{producto.descripcion}</p>
        )}

        <div className="flex items-center justify-between mt-2">
          <span className="text-[13px] text-gray-400">
            {sinStock ? 'Sin existencia' : `${producto.stock} disponibles`}
          </span>
          <span className="font-bold text-[16px] text-primario">
            ${Number(producto.precio).toFixed(2)}
          </span>
        </div>

        <button
          disabled={sinStock}
          onClick={() => onAgregar(producto)}
          className={`mt-3 w-full py-2.5 rounded-xl text-sm font-semibold transition-transform ${
            sinStock
              ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
              : 'bg-primario text-white active:scale-[0.97]'
          }`}
        >
          {sinStock ? 'No disponible' : 'Agregar al carrito'}
        </button>
      </div>
    </div>
  );
}
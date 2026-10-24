import { useEffect, useRef, useState } from 'react';

export default function FiltroMultiSelect({ label, opciones, seleccionados, onCambiar, todosLabel = 'Todos' }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function manejarClickFuera(e) {
      if (ref.current && !ref.current.contains(e.target)) setAbierto(false);
    }
    document.addEventListener('mousedown', manejarClickFuera);
    return () => document.removeEventListener('mousedown', manejarClickFuera);
  }, []);

  function toggleTodos() {
    onCambiar([]);
  }

  function toggleOpcion(clave) {
    if (seleccionados.includes(clave)) {
      onCambiar(seleccionados.filter((c) => c !== clave));
    } else {
      onCambiar([...seleccionados, clave]);
    }
  }

  const textoBoton =
    seleccionados.length === 0
      ? todosLabel
      : seleccionados.length === 1
      ? opciones.find((o) => o.clave === seleccionados[0])?.label || seleccionados[0]
      : `${seleccionados.length} seleccionados`;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        className="h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm text-gray-700 flex items-center gap-2 min-w-[160px] justify-between"
      >
        <span className="truncate">{label}: {textoBoton}</span>
        <span className="text-gray-400 text-xs">▾</span>
      </button>

      {abierto && (
        <div className="absolute z-40 mt-1 w-56 bg-white border border-gray-200 rounded-xl shadow-lg py-2 max-h-64 overflow-y-auto">
          <label className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-gray-700 cursor-pointer hover:bg-gray-50">
            <input
              type="checkbox"
              checked={seleccionados.length === 0}
              onChange={toggleTodos}
              className="accent-primario"
            />
            {todosLabel}
          </label>
          <div className="border-t border-gray-100 my-1" />
          {opciones.map((op) => (
            <label
              key={op.clave}
              className="flex items-center gap-2 px-3 py-2 text-sm text-gray-700 cursor-pointer hover:bg-gray-50"
            >
              <input
                type="checkbox"
                checked={seleccionados.includes(op.clave)}
                onChange={() => toggleOpcion(op.clave)}
                className="accent-primario"
              />
              {op.label}
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
import { useEffect, useState } from 'react';
import { subirImagen } from '../../../services/uploadsService';
import { obtenerSucursalesPublico } from '../../../services/sucursalesPublicoService';

const ICONOS_DEFAULT = { servicio: '✂️', producto: '🧴' };

export default function ModalItemCatalogo({ visible, tipo, item, onCerrar, onGuardar, cargando }) {
  const [sucursales, setSucursales] = useState([]);
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');
  const [sucursalId, setSucursalId] = useState('');
  const [stock, setStock] = useState('');
  const [horas, setHoras] = useState(0);
  const [minutos, setMinutos] = useState(30);
  const [imagenUrl, setImagenUrl] = useState('');
  const [subiendoImagen, setSubiendoImagen] = useState(false);

  const esServicio = tipo === 'servicio';

  useEffect(() => {
    if (!visible) return;
    obtenerSucursalesPublico().then(setSucursales).catch(() => {});

    if (item) {
      setNombre(item.nombre || '');
      setDescripcion(item.descripcion || '');
      setPrecio(item.precio ?? '');
      setSucursalId(item.sucursal_id ?? '');
      setImagenUrl(item.imagen_url || '');
      if (esServicio) {
        const totalMin = item.duracion_minutos || 30;
        setHoras(Math.floor(totalMin / 60));
        setMinutos(totalMin % 60);
      } else {
        setStock(item.stock ?? '');
      }
    } else {
      setNombre('');
      setDescripcion('');
      setPrecio('');
      setSucursalId('');
      setStock('');
      setHoras(0);
      setMinutos(30);
      setImagenUrl('');
    }
  }, [visible, item, esServicio]);

  if (!visible) return null;

  async function handleArchivoSeleccionado(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubiendoImagen(true);
    try {
      const url = await subirImagen(file);
      setImagenUrl(url);
    } catch (error) {
      console.error('Error al subir imagen:', error);
    } finally {
      setSubiendoImagen(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!nombre.trim() || precio === '') return;

    const payload = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      precio: Number(precio),
      sucursal_id: sucursalId === '' ? null : Number(sucursalId),
      imagen_url: imagenUrl || null,
    };

    if (esServicio) {
      payload.duracion_minutos = Number(horas) * 60 + Number(minutos);
    } else {
      payload.stock = Number(stock) || 0;
    }

    onGuardar(payload);
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm px-4 animate-fadeIn">
      <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl p-6 animate-scaleIn max-h-[90vh] overflow-y-auto">
        <h3 className="text-lg font-bold text-gray-900 mb-5">
          {item ? 'Editar' : 'Nuevo'} {esServicio ? 'servicio' : 'producto'}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">

          {/* Imagen */}
          <div className="flex flex-col items-center">
            <div className="w-24 h-24 rounded-2xl bg-gray-100 flex items-center justify-center overflow-hidden mb-2">
              {imagenUrl ? (
                <img src={imagenUrl} alt="Vista previa" className="w-full h-full object-cover" />
              ) : (
                <span className="text-4xl">{ICONOS_DEFAULT[tipo]}</span>
              )}
            </div>
            <label className="text-xs font-semibold text-primario cursor-pointer">
              {subiendoImagen ? 'Subiendo...' : imagenUrl ? 'Cambiar imagen' : 'Subir imagen'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={subiendoImagen}
                onChange={handleArchivoSeleccionado}
              />
            </label>
            <p className="text-[11px] text-gray-400 mt-1">Si no subes imagen, se usará un ícono por defecto.</p>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Nombre</label>
            <input
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Descripción (opcional)</label>
            <textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={2}
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30 resize-none"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Precio</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              required
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
            />
          </div>

          {esServicio ? (
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Duración</label>
              <div className="flex gap-2 mt-1">
                <div className="flex-1">
                  <input
                    type="number"
                    min="0"
                    value={horas}
                    onChange={(e) => setHoras(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
                  />
                  <p className="text-[11px] text-gray-400 text-center mt-1">Horas</p>
                </div>
                <div className="flex-1">
                  <input
                    type="number"
                    min="0"
                    max="59"
                    step="5"
                    value={minutos}
                    onChange={(e) => setMinutos(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
                  />
                  <p className="text-[11px] text-gray-400 text-center mt-1">Minutos</p>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <label className="text-xs font-semibold text-gray-600 ml-1">Stock</label>
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                required
                className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-gray-600 ml-1">Disponibilidad</label>
            <select
              value={sucursalId}
              onChange={(e) => setSucursalId(e.target.value)}
              className="mt-1 w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-secundario/30"
            >
              <option value="">Todas las sucursales</option>
              {sucursales.map((s) => (
                <option key={s.id} value={s.id}>Solo {s.nombre}</option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onCerrar}
              className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-semibold active:scale-95 transition-transform"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={cargando || subiendoImagen}
              className="flex-1 py-3 rounded-xl bg-primario text-white font-semibold active:scale-95 transition-transform disabled:opacity-60"
            >
              {cargando ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
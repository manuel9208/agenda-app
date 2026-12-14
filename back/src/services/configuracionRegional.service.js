const repo = require('../repositories/configuracionRegional.repository');
const {
  ZONA_HORARIA_DEFAULT,
  ANTICIPACION_CLIENTE_MINUTOS,
  INTERVALO_SLOTS_MINUTOS,
  esZonaHorariaValida,
  resolverZonaHoraria,
} = require('../calculos/anticipacionCita');

const ZONAS_SUGERIDAS = [
  { valor: 'America/Mazatlan', etiqueta: 'Pacífico (Sinaloa, Nayarit, BCS)' },
  { valor: 'America/Mexico_City', etiqueta: 'Centro (CDMX, Jalisco, NL...)' },
  { valor: 'America/Tijuana', etiqueta: 'Noroeste (Baja California)' },
  { valor: 'America/Hermosillo', etiqueta: 'Sonora' },
  { valor: 'America/Chihuahua', etiqueta: 'Chihuahua' },
  { valor: 'America/Ciudad_Juarez', etiqueta: 'Ciudad Juárez' },
  { valor: 'America/Monterrey', etiqueta: 'Monterrey' },
  { valor: 'America/Merida', etiqueta: 'Mérida' },
  { valor: 'America/Cancun', etiqueta: 'Sureste (Quintana Roo)' },
  { valor: 'America/Matamoros', etiqueta: 'Matamoros' },
];

function crearError(mensaje, status) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function hhmm(valor, porDefecto) {
  return valor ? String(valor).slice(0, 5) : porDefecto;
}

async function obtenerZonaHoraria(empresaId, sucursalId) {
  const zonas = await repo.obtenerZonasEmpresaYSucursal(empresaId, sucursalId);
  if (!zonas) throw crearError('Empresa no encontrada.', 404);
  if (sucursalId && !zonas.sucursal_id) throw crearError('La sucursal indicada no existe en esta empresa.', 404);
  return resolverZonaHoraria(zonas.zona_sucursal, zonas.zona_empresa);
}

// Todo lo que la agenda necesita para validar/mostrar horarios.
async function obtenerContextoAgenda(empresaId, sucursalId) {
  const zonas = await repo.obtenerZonasEmpresaYSucursal(empresaId, sucursalId);
  if (!zonas) throw crearError('Empresa no encontrada.', 404);
  if (sucursalId && !zonas.sucursal_id) throw crearError('La sucursal indicada no existe en esta empresa.', 404);

  const horario = await repo.obtenerHorario(empresaId, sucursalId);

  return {
    zona_horaria: resolverZonaHoraria(zonas.zona_sucursal, zonas.zona_empresa),
    zona_horaria_origen: esZonaHorariaValida(zonas.zona_sucursal) ? 'sucursal' : 'empresa',
    horario_apertura: hhmm(horario?.horario_apertura, '09:00'),
    horario_cierre: hhmm(horario?.horario_cierre, '20:00'),
    anticipacion_minutos_cliente: ANTICIPACION_CLIENTE_MINUTOS,
    intervalo_minutos: INTERVALO_SLOTS_MINUTOS,
  };
}

async function obtenerConfiguracionRegional(empresaId) {
  const [empresa, sucursales] = await Promise.all([
    repo.obtenerZonaEmpresa(empresaId),
    repo.listarSucursales(empresaId),
  ]);
  if (!empresa) throw crearError('Empresa no encontrada.', 404);

  const zonaEmpresa = resolverZonaHoraria(empresa.zona_horaria);
  return {
    empresa: { zona_horaria: zonaEmpresa },
    sucursales: sucursales.map((s) => ({
      id: s.id,
      nombre: s.nombre,
      activo: s.activo,
      zona_horaria: s.zona_horaria || null,
      zona_efectiva: resolverZonaHoraria(s.zona_horaria, zonaEmpresa),
    })),
    zonas_sugeridas: ZONAS_SUGERIDAS,
    zona_default: ZONA_HORARIA_DEFAULT,
  };
}

async function guardarZonaEmpresa(empresaId, zona) {
  if (!esZonaHorariaValida(zona)) throw crearError('La zona horaria no es válida.', 400);
  return repo.actualizarZonaEmpresa(empresaId, zona);
}

// zona vacía/null = la sucursal vuelve a heredar la zona de la empresa.
async function guardarZonaSucursal(empresaId, sucursalId, zona) {
  const valor = zona === null || zona === undefined || zona === '' ? null : String(zona);
  if (valor !== null && !esZonaHorariaValida(valor)) throw crearError('La zona horaria no es válida.', 400);
  const actualizada = await repo.actualizarZonaSucursal(empresaId, sucursalId, valor);
  if (!actualizada) throw crearError('Sucursal no encontrada.', 404);
  return actualizada;
}

module.exports = {
  ZONAS_SUGERIDAS,
  obtenerZonaHoraria,
  obtenerContextoAgenda,
  obtenerConfiguracionRegional,
  guardarZonaEmpresa,
  guardarZonaSucursal,
};
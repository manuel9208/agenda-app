const servicio = require('../services/configuracionRegional.service');

function responderError(res, error, contexto) {
  console.error(`Error en ${contexto}:`, error.message);
  res.status(error.status || 500).json({ error: error.status ? error.message : 'Error del servidor.' });
}

function idValido(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// PÚBLICO: el modal del cliente lo usa para armar horarios disponibles.
async function obtenerPublico(req, res) {
  try {
    const empresaId = req.empresa_id || req.usuario?.empresa_id;
    const sucursalId = idValido(req.params.sucursal_id);
    if (!empresaId) return res.status(400).json({ error: 'No se pudo identificar la empresa.' });
    if (!sucursalId) return res.status(400).json({ error: 'Sucursal inválida.' });

    const configuracion = await servicio.obtenerContextoAgenda(empresaId, sucursalId);
    res.json({ configuracion });
  } catch (error) {
    responderError(res, error, 'configuración regional pública');
  }
}

async function obtener(req, res) {
  try {
    const datos = await servicio.obtenerConfiguracionRegional(req.usuario.empresa_id);
    if (req.usuario.rol === 'gerente') {
      datos.sucursales = datos.sucursales.filter((s) => Number(s.id) === Number(req.usuario.sucursal_id));
    }
    res.json(datos);
  } catch (error) {
    responderError(res, error, 'obtener configuración regional');
  }
}

async function guardarEmpresa(req, res) {
  try {
    const { zona_horaria } = req.body || {};
    const empresa = await servicio.guardarZonaEmpresa(req.usuario.empresa_id, zona_horaria);
    res.json({ mensaje: 'Zona horaria de la empresa actualizada.', empresa });
  } catch (error) {
    responderError(res, error, 'guardar zona de empresa');
  }
}

async function guardarSucursal(req, res) {
  try {
    const sucursalId = idValido(req.params.sucursal_id);
    if (!sucursalId) return res.status(400).json({ error: 'Sucursal inválida.' });
    if (req.usuario.rol === 'gerente' && Number(req.usuario.sucursal_id) !== sucursalId) {
      return res.status(403).json({ error: 'Solo puedes modificar tu propia sucursal.' });
    }
    const { zona_horaria } = req.body || {};
    const sucursal = await servicio.guardarZonaSucursal(req.usuario.empresa_id, sucursalId, zona_horaria);
    res.json({ mensaje: 'Zona horaria de la sucursal actualizada.', sucursal });
  } catch (error) {
    responderError(res, error, 'guardar zona de sucursal');
  }
}

module.exports = { obtenerPublico, obtener, guardarEmpresa, guardarSucursal };
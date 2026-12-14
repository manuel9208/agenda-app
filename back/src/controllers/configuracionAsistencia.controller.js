const service = require('../services/configuracionAsistencia.service');
const { getIO } = require('../sockets/index');

function manejarErroresNegocio(error, res) {
  if (error.message === 'MODO_VALIDACION_INVALIDO') {
    res.status(400).json({ error: 'El modo de validación de ubicación no es válido' });
    return true;
  }
  if (error.message === 'SUCURSAL_INVALIDA') {
    res.status(403).json({ error: 'Esa sucursal no pertenece a tu empresa.' });
    return true;
  }
  return false;
}

async function obtener(req, res) {
  try {
    const { sucursal_id } = req.params;
    const config = await service.obtenerPorSucursal(sucursal_id, req.usuario.empresa_id);
    res.json(config);
  } catch (error) {
    if (manejarErroresNegocio(error, res)) return;
    console.error('❌ Error al obtener configuración de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function actualizar(req, res) {
  try {
    const { sucursal_id } = req.params;
    const actualizada = await service.actualizar(sucursal_id, req.usuario.empresa_id, req.body);

    getIO().to(`sucursal_${sucursal_id}`).emit('configuracion_asistencia_actualizada', actualizada);

    res.json(actualizada);
  } catch (error) {
    if (manejarErroresNegocio(error, res)) return;
    console.error('❌ Error al actualizar configuración de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { obtener, actualizar };
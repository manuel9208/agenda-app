const service = require('../services/configuracionAsistencia.service');
const { getIO } = require('../sockets/index');

async function obtener(req, res) {
  try {
    const { sucursal_id } = req.params;
    const config = await service.obtenerPorSucursal(sucursal_id);
    res.json(config);
  } catch (error) {
    console.error('❌ Error al obtener configuración de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function actualizar(req, res) {
  try {
    const { sucursal_id } = req.params;
    const actualizada = await service.actualizar(sucursal_id, req.body);

    getIO().to(`sucursal_${sucursal_id}`).emit('configuracion_asistencia_actualizada', actualizada);

    res.json(actualizada);
  } catch (error) {
    if (error.message === 'MODO_VALIDACION_INVALIDO') {
      return res.status(400).json({ error: 'El modo de validación de ubicación no es válido' });
    }
    console.error('❌ Error al actualizar configuración de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { obtener, actualizar };
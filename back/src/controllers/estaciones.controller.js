const service = require('../services/estaciones.service');
const { getIO } = require('../sockets/index');

async function listar(req, res) {
  try {
    const { sucursal_id } = req.query;
    const estaciones = await service.listar(sucursal_id, req.usuario.empresa_id);
    res.json(estaciones);
  } catch (error) {
    console.error('❌ Error al listar estaciones:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function crear(req, res) {
  try {
    const { sucursal_id, nombre, tipo_lector } = req.body;

    if (!sucursal_id || !nombre?.trim() || !tipo_lector) {
      return res.status(400).json({ error: 'Sucursal, nombre y tipo de lector son obligatorios' });
    }

    const nueva = await service.crear({
      sucursal_id, nombre: nombre.trim(), tipo_lector, empresa_id: req.usuario.empresa_id,
    });

    getIO().to(`sucursal_${sucursal_id}`).emit('estacion_actualizada', { tipo: 'creada', estacion: nueva });

    // El token_agente solo se muestra completo en la respuesta de creación
    // (y en "regenerar"), para que lo copies una sola vez al configurar
    // el Agente de Checado en la PC de la estación.
    res.status(201).json(nueva);
  } catch (error) {
    if (error.message === 'TIPO_LECTOR_INVALIDO') {
      return res.status(400).json({ error: 'El tipo de lector debe ser "5300" o "zk4500"' });
    }
    if (error.message === 'SUCURSAL_INVALIDA') {
      return res.status(403).json({ error: 'Esa sucursal no pertenece a tu empresa.' });
    }
    console.error('❌ Error al crear estación:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function regenerarToken(req, res) {
  try {
    const { id } = req.params;
    const actualizada = await service.regenerarToken(id, req.usuario.empresa_id);
    if (!actualizada) return res.status(404).json({ error: 'Estación no encontrada' });
    res.json(actualizada);
  } catch (error) {
    console.error('❌ Error al regenerar token de estación:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function cambiarEstado(req, res) {
  try {
    const { id } = req.params;
    const { activo } = req.body;
    const actualizada = await service.cambiarEstado(id, req.usuario.empresa_id, activo);
    if (!actualizada) return res.status(404).json({ error: 'Estación no encontrada' });

    getIO().emit('estacion_actualizada', { tipo: 'estado', estacion: actualizada });

    res.json(actualizada);
  } catch (error) {
    console.error('❌ Error al cambiar estado de estación:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { listar, crear, regenerarToken, cambiarEstado };
const citasService = require('../services/citas.service');
const { getIO } = require('../sockets/index');

async function crearBloqueo(req, res) {
  try {
    const { sucursal_id, fecha_hora_inicio, fecha_hora_fin, motivo } = req.body;
    if (!sucursal_id || !fecha_hora_inicio || !fecha_hora_fin) {
      return res.status(400).json({ error: 'Sucursal y el rango de horario son obligatorios.' });
    }

    const bloqueo = await citasService.crearBloqueo({
      sucursal_id,
      usuario_id: req.usuario.id,
      fecha_hora_inicio,
      fecha_hora_fin,
      motivo,
      empresa_id: req.usuario.empresa_id,
    });

    getIO().emit('bloqueo:nuevo', bloqueo);

    res.status(201).json({ bloqueo });
  } catch (error) {
    console.error('Error al crear bloqueo:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al crear el bloqueo.' });
  }
}

async function listarMisBloqueos(req, res) {
  try {
    const { desde, hasta } = req.query;
    const bloqueos = await citasService.listarBloqueosPorUsuario(req.usuario.id, req.usuario.empresa_id, desde, hasta);
    res.json({ bloqueos });
  } catch (error) {
    console.error('Error al listar bloqueos:', error.message);
    res.status(500).json({ error: 'Error del servidor al listar tus bloqueos.' });
  }
}

async function eliminarBloqueo(req, res) {
  try {
    const bloqueo = await citasService.eliminarBloqueo(req.params.id, req.usuario.id, req.usuario.empresa_id);
    getIO().emit('bloqueo:eliminado', bloqueo);
    res.json({ mensaje: 'Bloqueo eliminado correctamente.', bloqueo });
  } catch (error) {
    console.error('Error al eliminar bloqueo:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al eliminar el bloqueo.' });
  }
}

module.exports = { crearBloqueo, listarMisBloqueos, eliminarBloqueo };
const sucursalesService = require('../services/sucursales.service');
const { getIO } = require('../sockets/index');

async function listar(req, res) {
  try {
    const sucursales = await sucursalesService.listar(req.usuario.empresa_id);
    res.json(sucursales);
  } catch (error) {
    console.error('❌ Error al listar sucursales:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

// Para el Home público del cliente (sin sesión, usa X-Empresa-Slug)
async function listarPublico(req, res) {
  try {
    const sucursales = await sucursalesService.listarPublico(req.empresa_id);
    res.json(sucursales);
  } catch (error) {
    console.error('❌ Error al listar sucursales (público):', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function crear(req, res) {
  try {
    const { nombre, direccion, telefono } = req.body;
    if (!nombre?.trim()) {
      return res.status(400).json({ error: 'El nombre de la sucursal es obligatorio' });
    }

    const nuevaSucursal = await sucursalesService.crear({
      nombre, direccion, telefono, empresa_id: req.usuario.empresa_id,
    });

    getIO().emit('sucursal_actualizada', { tipo: 'creada', sucursal: nuevaSucursal });

    res.status(201).json(nuevaSucursal);
  } catch (error) {
    console.error('❌ Error al crear sucursal:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function actualizar(req, res) {
  try {
    const { id } = req.params;
    const { nombre, direccion, telefono, latitud, longitud } = req.body;

    if (!nombre?.trim()) {
      return res.status(400).json({ error: 'El nombre de la sucursal es obligatorio' });
    }

    const actualizada = await sucursalesService.actualizar(
      id, req.usuario.empresa_id, { nombre, direccion, telefono, latitud, longitud }
    );
    if (!actualizada) return res.status(404).json({ error: 'Sucursal no encontrada' });

    getIO().emit('sucursal_actualizada', { tipo: 'editada', sucursal: actualizada });

    res.json(actualizada);
  } catch (error) {
    console.error('❌ Error al actualizar sucursal:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function cambiarEstado(req, res) {
  try {
    const { id } = req.params;
    const { activo } = req.body;

    const actualizada = await sucursalesService.cambiarEstado(id, req.usuario.empresa_id, activo);
    if (!actualizada) return res.status(404).json({ error: 'Sucursal no encontrada' });

    getIO().emit('sucursal_actualizada', { tipo: 'estado', sucursal: actualizada });

    res.json(actualizada);
  } catch (error) {
    console.error('❌ Error al cambiar estado de sucursal:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { listar, listarPublico, crear, actualizar, cambiarEstado };
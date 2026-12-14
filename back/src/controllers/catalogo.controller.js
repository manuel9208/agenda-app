const catalogoService = require('../services/catalogo.service');
const { getIO } = require('../sockets/index');

// ============================================================
// SERVICIOS
// ============================================================

async function listarServiciosPublico(req, res) {
  try {
    const sucursal_id = req.query.sucursal_id || null;
    const servicios = await catalogoService.listarServiciosPublico(sucursal_id, req.empresa_id);
    res.json({ servicios });
  } catch (error) {
    console.error('Error al listar servicios (público):', error.message);
    res.status(500).json({ error: 'Error del servidor al listar servicios.' });
  }
}

async function listarServiciosAdmin(req, res) {
  try {
    const sucursal_id = req.query.sucursal_id || null;
    const servicios = await catalogoService.listarServiciosAdmin(sucursal_id, req.usuario.empresa_id);
    res.json({ servicios });
  } catch (error) {
    console.error('Error al listar servicios (admin):', error.message);
    res.status(500).json({ error: 'Error del servidor al listar servicios.' });
  }
}

async function crearServicio(req, res) {
  try {
    const servicio = await catalogoService.crearServicio({ ...req.body, empresa_id: req.usuario.empresa_id });
    getIO().emit('catalogo:actualizado', { tipo: 'servicio', accion: 'crear', item: servicio });
    res.status(201).json({ servicio });
  } catch (error) {
    console.error('Error al crear servicio:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al crear servicio.' });
  }
}

async function actualizarServicio(req, res) {
  try {
    const servicio = await catalogoService.actualizarServicio(req.params.id, req.usuario.empresa_id, req.body);
    getIO().emit('catalogo:actualizado', { tipo: 'servicio', accion: 'actualizar', item: servicio });
    res.json({ servicio });
  } catch (error) {
    console.error('Error al actualizar servicio:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al actualizar servicio.' });
  }
}

async function eliminarServicio(req, res) {
  try {
    const servicio = await catalogoService.eliminarServicio(req.params.id, req.usuario.empresa_id);
    getIO().emit('catalogo:actualizado', { tipo: 'servicio', accion: 'eliminar', item: servicio });
    res.json({ mensaje: 'Servicio desactivado correctamente.', servicio });
  } catch (error) {
    console.error('Error al eliminar servicio:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al eliminar servicio.' });
  }
}

// ============================================================
// PRODUCTOS
// ============================================================

async function listarProductosPublico(req, res) {
  try {
    const sucursal_id = req.query.sucursal_id || null;
    const productos = await catalogoService.listarProductosPublico(sucursal_id, req.empresa_id);
    res.json({ productos });
  } catch (error) {
    console.error('Error al listar productos (público):', error.message);
    res.status(500).json({ error: 'Error del servidor al listar productos.' });
  }
}

async function listarProductosAdmin(req, res) {
  try {
    const sucursal_id = req.query.sucursal_id || null;
    const productos = await catalogoService.listarProductosAdmin(sucursal_id, req.usuario.empresa_id);
    res.json({ productos });
  } catch (error) {
    console.error('Error al listar productos (admin):', error.message);
    res.status(500).json({ error: 'Error del servidor al listar productos.' });
  }
}

async function crearProducto(req, res) {
  try {
    const producto = await catalogoService.crearProducto({ ...req.body, empresa_id: req.usuario.empresa_id });
    getIO().emit('catalogo:actualizado', { tipo: 'producto', accion: 'crear', item: producto });
    res.status(201).json({ producto });
  } catch (error) {
    console.error('Error al crear producto:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al crear producto.' });
  }
}

async function actualizarProducto(req, res) {
  try {
    const producto = await catalogoService.actualizarProducto(req.params.id, req.usuario.empresa_id, req.body);
    getIO().emit('catalogo:actualizado', { tipo: 'producto', accion: 'actualizar', item: producto });
    res.json({ producto });
  } catch (error) {
    console.error('Error al actualizar producto:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al actualizar producto.' });
  }
}

async function eliminarProducto(req, res) {
  try {
    const producto = await catalogoService.eliminarProducto(req.params.id, req.usuario.empresa_id);
    getIO().emit('catalogo:actualizado', { tipo: 'producto', accion: 'eliminar', item: producto });
    res.json({ mensaje: 'Producto desactivado correctamente.', producto });
  } catch (error) {
    console.error('Error al eliminar producto:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al eliminar producto.' });
  }
}

module.exports = {
  listarServiciosPublico,
  listarServiciosAdmin,
  crearServicio,
  actualizarServicio,
  eliminarServicio,
  listarProductosPublico,
  listarProductosAdmin,
  crearProducto,
  actualizarProducto,
  eliminarProducto,
};
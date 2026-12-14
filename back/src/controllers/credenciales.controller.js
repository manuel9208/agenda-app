const credencialesService = require('../services/credenciales.service');

async function listar(req, res) {
  try {
    const { proveedor } = req.params;
    const credenciales = await credencialesService.listarEnmascaradas(req.usuario.empresa_id, proveedor);
    res.json({ credenciales });
  } catch (error) {
    console.error('Error al listar credenciales:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al listar credenciales.' });
  }
}

async function guardar(req, res) {
  try {
    const { proveedor } = req.params;
    const credenciales = await credencialesService.guardar(req.usuario.empresa_id, proveedor, req.body);
    credencialesService.invalidarCache(req.usuario.empresa_id, proveedor);
    res.json({ mensaje: 'Credenciales guardadas correctamente.', credenciales });
  } catch (error) {
    console.error('Error al guardar credenciales:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al guardar credenciales.' });
  }
}

async function eliminar(req, res) {
  try {
    const { proveedor, clave } = req.params;
    await credencialesService.eliminarClave(req.usuario.empresa_id, proveedor, clave);
    credencialesService.invalidarCache(req.usuario.empresa_id, proveedor);
    res.json({ mensaje: 'Credencial eliminada correctamente.' });
  } catch (error) {
    console.error('Error al eliminar credencial:', error.message);
    res.status(error.status || 500).json({ error: error.message || 'Error al eliminar credencial.' });
  }
}

module.exports = { listar, guardar, eliminar };
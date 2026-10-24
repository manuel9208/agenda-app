const rolesService = require('../services/roles.service');

async function listar(req, res) {
  try {
    const roles = await rolesService.listarAsignables();
    res.json(roles);
  } catch (error) {
    console.error('❌ Error al listar roles:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { listar };
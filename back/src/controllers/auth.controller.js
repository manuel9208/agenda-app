const { validarCredenciales } = require('../services/auth.service');
const generarToken = require('../utils/generarToken');

async function login(req, res) {
  try {
    const { identificador, password } = req.body;

    if (!identificador || !password) {
      return res.status(400).json({ error: 'Teléfono/usuario y contraseña son obligatorios' });
    }

    // req.empresa_id ya fue resuelto por el middleware global resolveTenant
    // (vía header X-Empresa-Slug, ya que en login todavía no hay sesión).
    if (!req.empresa_id) {
      return res.status(400).json({ error: 'No se pudo identificar la empresa de la solicitud.' });
    }

    const resultado = await validarCredenciales({
      identificador,
      password,
      empresa_id: req.empresa_id,
    });

    if (!resultado.ok) {
      return res.status(401).json({ error: resultado.mensaje });
    }

    const token = generarToken({
      id: resultado.usuario.id,
      tipo: resultado.tipo,
      rol: resultado.usuario.rol,
      nivel_jerarquico: resultado.usuario.nivel_jerarquico,
      sucursal_id: resultado.usuario.sucursal_id,
      telefono: resultado.usuario.telefono,
      empresa_id: resultado.usuario.empresa_id,
      permisos: resultado.usuario.permisos
    });

    return res.json({
      token,
      usuario: resultado.usuario,
      tipo: resultado.tipo
    });

  } catch (error) {
    console.error('❌ Error en login:', error);
    return res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { login };
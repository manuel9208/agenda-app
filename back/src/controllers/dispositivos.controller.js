const service = require('../services/dispositivos.service');

// El propio empleado vincula SU dispositivo la primera vez que intenta
// checar por PIN o WebAuthn móvil (no requiere admin para vincular,
// solo para DESvincular después).
async function vincular(req, res) {
  try {
    const { tipo_vinculo, identificador_dispositivo } = req.body;
    const usuario_id = req.usuario.id;

    if (!['pin', 'webauthn_movil'].includes(tipo_vinculo) || !identificador_dispositivo) {
      return res.status(400).json({ error: 'Datos de vinculación inválidos' });
    }

    const vinculo = await service.vincular({
      usuario_id,
      tipo_vinculo,
      identificador_dispositivo,
      vinculado_por: usuario_id,
      empresa_id: req.usuario.empresa_id,
    });

    res.status(201).json(vinculo);
  } catch (error) {
    if (error.message === 'DISPOSITIVO_YA_VINCULADO_A_OTRO') {
      return res.status(409).json({ error: 'Este dispositivo ya está vinculado a otro empleado. Pide a un administrador o gerente que lo desvincule primero.' });
    }
    if (error.message === 'USUARIO_INVALIDO') {
      return res.status(403).json({ error: 'No se pudo validar el usuario para esta empresa.' });
    }
    console.error('❌ Error al vincular dispositivo:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function misDispositivos(req, res) {
  try {
    const dispositivos = await service.listarPorUsuario(req.usuario.id, req.usuario.empresa_id);
    res.json(dispositivos);
  } catch (error) {
    console.error('❌ Error al listar dispositivos:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function listarPorEmpleado(req, res) {
  try {
    const { usuario_id } = req.params;
    const dispositivos = await service.listarPorUsuario(usuario_id, req.usuario.empresa_id);
    res.json(dispositivos);
  } catch (error) {
    console.error('❌ Error al listar dispositivos del empleado:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

// Solo admin/gerente (ya validado por middleware de rol en la ruta)
async function desvincular(req, res) {
  try {
    const { id } = req.params;
    const resultado = await service.desvincular(id, req.usuario.empresa_id, req.usuario.id);
    if (!resultado) return res.status(404).json({ error: 'Dispositivo no encontrado' });
    res.json({ ok: true, mensaje: 'Dispositivo desvinculado correctamente' });
  } catch (error) {
    console.error('❌ Error al desvincular dispositivo:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { vincular, misDispositivos, listarPorEmpleado, desvincular };
const service = require('../services/asistencia.service');
const { getIO } = require('../sockets/index');

const MENSAJES_ERROR = {
  METODO_NO_HABILITADO: 'Este método de checado no está habilitado en esta sucursal',
  TIPO_CHECADO_INVALIDO: 'El tipo de checado no es válido',
  ESTACION_REQUERIDA: 'Debes indicar la estación donde estás checando',
  ESTACION_INVALIDA: 'La estación indicada no existe o está inactiva',
  DISPOSITIVO_REQUERIDO: 'No se detectó el identificador de tu dispositivo',
  DISPOSITIVO_NO_VINCULADO: 'Este dispositivo no está vinculado a tu cuenta. Debes vincularlo primero.',
  PIN_INCORRECTO: 'El PIN ingresado es incorrecto',
  SUCURSAL_INVALIDA: 'La sucursal indicada no pertenece a tu empresa',
};

async function registrarChecado(req, res) {
  try {
    const usuario_id = req.usuario.id;
    const sucursal_id = req.usuario.sucursal_id || req.body.sucursal_id;

    if (!sucursal_id) {
      return res.status(400).json({ error: 'No se pudo determinar la sucursal para este checado' });
    }

    // La IP real del cliente (ver server.js -> app.set('trust proxy', 1))
    const ip = req.ip || req.connection.remoteAddress;

    const checado = await service.registrarChecado({
      ...req.body,
      usuario_id,
      sucursal_id,
      ip,
      empresa_id: req.usuario.empresa_id,
    });

    getIO().to(`sucursal_${sucursal_id}`).emit('asistencia_registrada', checado);

    res.status(201).json(checado);
  } catch (error) {
    if (error.message === 'UBICACION_NO_VALIDA') {
      return res.status(403).json({ error: error.detalle || 'No se pudo validar tu ubicación' });
    }
    const mensaje = MENSAJES_ERROR[error.message];
    if (mensaje) {
      return res.status(400).json({ error: mensaje });
    }
    console.error('❌ Error al registrar checado:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function pendientesRevision(req, res) {
  try {
    const { sucursal_id } = req.params;
    const pendientes = await service.listarPendientesRevision(sucursal_id, req.usuario.empresa_id);
    res.json(pendientes);
  } catch (error) {
    console.error('❌ Error al listar pendientes de revisión:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function corregir(req, res) {
  try {
    const { id } = req.params;
    const { fecha_hora_salida, nota } = req.body;

    if (!fecha_hora_salida) {
      return res.status(400).json({ error: 'Debes indicar la fecha y hora real de salida' });
    }

    const resultado = await service.corregirSalidaOlvidada(id, req.usuario.empresa_id, { fecha_hora_salida, nota }, req.usuario.id);
    if (!resultado) return res.status(404).json({ error: 'Registro de asistencia no encontrado' });

    res.json(resultado);
  } catch (error) {
    console.error('❌ Error al corregir asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

async function misAsistencias(req, res) {
  try {
    const { desde, hasta } = req.query;
    const registros = await service.listarPorUsuario(req.usuario.id, req.usuario.empresa_id, { desde, hasta });
    res.json(registros);
  } catch (error) {
    console.error('❌ Error al listar mis asistencias:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
}

module.exports = { registrarChecado, pendientesRevision, corregir, misAsistencias };
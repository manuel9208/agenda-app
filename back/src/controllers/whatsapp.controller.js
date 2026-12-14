const repo = require('../repositories/whatsapp.repository');
const whatsapp = require('../services/whatsapp.service');
const notificaciones = require('../services/notificacionesCitas.service');

function crearError(mensaje, status) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function responderError(res, error, contexto) {
  console.error(`Error en ${contexto}:`, error.message);
  res.status(error.status || 500).json({ error: error.status ? error.message : 'Error del servidor.' });
}

// Determina sobre qué número/config se opera: empresa (null) o una sucursal.
// Gerente: solo su propia sucursal. Siempre se valida que la sucursal sea de la empresa.
async function resolverAlcance(req, valor) {
  const empresaId = req.usuario.empresa_id;
  const vacio = valor === undefined || valor === null || valor === '' || valor === 'empresa';
  const sucursalId = vacio ? null : Number(valor);

  if (sucursalId !== null && (!Number.isInteger(sucursalId) || sucursalId <= 0)) {
    throw crearError('Sucursal inválida.', 400);
  }
  if (req.usuario.rol === 'gerente' && (sucursalId === null || sucursalId !== Number(req.usuario.sucursal_id))) {
    throw crearError('Como gerente solo puedes administrar tu propia sucursal.', 403);
  }
  if (sucursalId !== null && !(await repo.sucursalPerteneceAEmpresa(empresaId, sucursalId))) {
    throw crearError('La sucursal no pertenece a esta empresa.', 404);
  }
  return { empresaId, sucursalId };
}

async function listarSesiones(req, res) {
  try {
    let sesiones = await whatsapp.listarSesiones(req.usuario.empresa_id);
    if (req.usuario.rol === 'gerente') {
      sesiones = sesiones.filter((s) => Number(s.sucursal_id) === Number(req.usuario.sucursal_id));
    }
    res.json({ sesiones });
  } catch (error) {
    responderError(res, error, 'listar sesiones WhatsApp');
  }
}

async function obtenerEstado(req, res) {
  try {
    const { empresaId, sucursalId } = await resolverAlcance(req, req.query.sucursal_id);
    const sesion = await whatsapp.obtenerEstadoSesion(empresaId, sucursalId);
    res.json({ sesion });
  } catch (error) {
    responderError(res, error, 'estado WhatsApp');
  }
}

async function vincular(req, res) {
  try {
    const body = req.body || {};
    const { empresaId, sucursalId } = await resolverAlcance(req, body.sucursal_id);
    const modo = body.modo === 'codigo' ? 'codigo' : 'qr';
    const config = await notificaciones.obtenerConfigEfectiva(empresaId, sucursalId);
    const sesion = await whatsapp.iniciarVinculacion({ empresaId, sucursalId, modo, telefono: body.telefono, lada: config.lada });
    res.json({ sesion });
  } catch (error) {
    responderError(res, error, 'vincular WhatsApp');
  }
}

async function desconectar(req, res) {
  try {
    const { empresaId, sucursalId } = await resolverAlcance(req, (req.body || {}).sucursal_id);
    const sesion = await whatsapp.desconectar(empresaId, sucursalId);
    res.json({ mensaje: 'WhatsApp desconectado.', sesion });
  } catch (error) {
    responderError(res, error, 'desconectar WhatsApp');
  }
}

async function enviarPrueba(req, res) {
  try {
    const body = req.body || {};
    const { empresaId, sucursalId } = await resolverAlcance(req, body.sucursal_id);
    if (!body.telefono) return res.status(400).json({ error: 'Indica un teléfono para la prueba.' });
    const config = await notificaciones.obtenerConfigEfectiva(empresaId, sucursalId);
    const resultado = await whatsapp.enviarPrueba({ empresaId, sucursalId, telefono: body.telefono, lada: config.lada });
    if (!resultado.ok) return res.status(400).json({ error: resultado.error || 'No se pudo enviar el mensaje de prueba.' });
    res.json({ mensaje: 'Mensaje de prueba enviado.' });
  } catch (error) {
    responderError(res, error, 'prueba WhatsApp');
  }
}

async function obtenerConfig(req, res) {
  try {
    const { empresaId, sucursalId } = await resolverAlcance(req, req.query.sucursal_id);
    const { empresa, sucursal } = await repo.obtenerConfigs(empresaId, sucursalId);
    const efectiva = await notificaciones.obtenerConfigEfectiva(empresaId, sucursalId);
    res.json({
      sucursal_id: sucursalId,
      empresa,
      sucursal,
      efectiva,
      defaults: notificaciones.CONFIG_DEFAULT,
      variables: notificaciones.VARIABLES_PLANTILLA,
      eventos: notificaciones.EVENTOS_CITA,
    });
  } catch (error) {
    responderError(res, error, 'obtener config WhatsApp');
  }
}

async function guardarConfig(req, res) {
  try {
    const body = req.body || {};
    const { empresaId, sucursalId } = await resolverAlcance(req, body.sucursal_id);
    const datos = notificaciones.sanitizarConfig(body);
    const config = await repo.guardarConfig(empresaId, sucursalId, datos);
    const efectiva = await notificaciones.obtenerConfigEfectiva(empresaId, sucursalId);
    res.json({ mensaje: 'Configuración guardada.', config, efectiva });
  } catch (error) {
    responderError(res, error, 'guardar config WhatsApp');
  }
}

async function restablecerConfigSucursal(req, res) {
  try {
    const { empresaId, sucursalId } = await resolverAlcance(req, req.params.sucursal_id);
    if (!sucursalId) return res.status(400).json({ error: 'Indica la sucursal.' });
    await repo.eliminarConfigSucursal(empresaId, sucursalId);
    const efectiva = await notificaciones.obtenerConfigEfectiva(empresaId, sucursalId);
    res.json({ mensaje: 'La sucursal vuelve a usar la configuración de la empresa.', efectiva });
  } catch (error) {
    responderError(res, error, 'restablecer config sucursal');
  }
}

async function listarEnvios(req, res) {
  try {
    const empresaId = req.usuario.empresa_id;
    const limite = Math.min(Math.max(parseInt(req.query.limite, 10) || 20, 1), 100);
    const pagina = Math.max(parseInt(req.query.pagina, 10) || 1, 1);
    let sucursalId = req.query.sucursal_id ? Number(req.query.sucursal_id) : null;
    if (req.usuario.rol === 'gerente') sucursalId = Number(req.usuario.sucursal_id) || -1;

    const { envios, total } = await repo.listarEnvios(empresaId, { sucursalId, limite, offset: (pagina - 1) * limite });
    res.json({ envios, total, pagina, limite });
  } catch (error) {
    responderError(res, error, 'listar envíos WhatsApp');
  }
}

module.exports = {
  listarSesiones,
  obtenerEstado,
  vincular,
  desconectar,
  enviarPrueba,
  obtenerConfig,
  guardarConfig,
  restablecerConfigSucursal,
  listarEnvios,
};
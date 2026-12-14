const repo = require('../repositories/whatsapp.repository');
const whatsapp = require('../services/whatsapp.service');
const notificaciones = require('../services/notificacionesCitas.service');
const { resolverZonaHoraria } = require('../calculos/anticipacionCita');

const INTERVALO_MS = 60 * 1000;
let timer = null;
let ejecutando = false;

async function revisarEmpresa(empresaId) {
  if (!whatsapp.empresaTieneConexion(empresaId)) return;

  const sucursales = await repo.listarSucursalesEmpresa(empresaId, { soloActivas: true });
  for (const sucursal of sucursales) {
    if (!whatsapp.hayConexion(empresaId, sucursal.id)) continue;

    const config = await notificaciones.obtenerConfigEfectiva(empresaId, sucursal.id);
    if (!config.activo || !config.eventos.recordatorio) continue;

    const zona = resolverZonaHoraria(sucursal.zona_horaria, sucursal.zona_empresa);
    const ids = await repo.reclamarCitasParaRecordatorio(empresaId, sucursal.id, zona, config.recordatorio_minutos, 50);

    for (const citaId of ids) {
      await notificaciones.notificarEventoCita({ evento: 'recordatorio', empresaId, citaId });
    }
  }
}

// Recorre empresa por empresa; un error en una no detiene a las demás.
async function revisarRecordatorios() {
  if (ejecutando) return;
  ejecutando = true;
  try {
    const empresas = await repo.listarEmpresasActivas();
    for (const { id } of empresas) {
      try {
        await revisarEmpresa(id);
      } catch (error) {
        console.error(`[Recordatorios] Error en empresa ${id}:`, error.message);
      }
    }
  } catch (error) {
    console.error('[Recordatorios] Error general:', error.message);
  } finally {
    ejecutando = false;
  }
}

function iniciarJobRecordatorios() {
  if (timer) return;
  timer = setInterval(() => { revisarRecordatorios(); }, INTERVALO_MS);
  setTimeout(() => { revisarRecordatorios(); }, 15000);
  console.log('⏰ Job de recordatorios de citas iniciado (cada 60 s).');
}

function detenerJobRecordatorios() {
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { iniciarJobRecordatorios, detenerJobRecordatorios, revisarRecordatorios };
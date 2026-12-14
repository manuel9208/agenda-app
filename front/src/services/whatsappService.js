import api from './api';

// sucursalId null/undefined = número y configuración de la EMPRESA.
function paramsAlcance(sucursalId) {
  return sucursalId ? { sucursal_id: sucursalId } : {};
}

export async function listarSesionesWhatsapp() {
  const { data } = await api.get('/whatsapp/sesiones');
  return data.sesiones;
}

export async function obtenerEstadoWhatsapp(sucursalId) {
  const { data } = await api.get('/whatsapp/sesiones/estado', { params: paramsAlcance(sucursalId) });
  return data.sesion;
}

// modo: 'qr' | 'codigo' (con 'codigo' se requiere telefono)
export async function vincularWhatsapp({ sucursalId, modo = 'qr', telefono }) {
  const { data } = await api.post('/whatsapp/sesiones/vincular', {
    sucursal_id: sucursalId || null,
    modo,
    telefono: telefono || undefined,
  });
  return data.sesion;
}

export async function desconectarWhatsapp(sucursalId) {
  const { data } = await api.post('/whatsapp/sesiones/desconectar', { sucursal_id: sucursalId || null });
  return data;
}

export async function enviarPruebaWhatsapp({ sucursalId, telefono }) {
  const { data } = await api.post('/whatsapp/sesiones/prueba', { sucursal_id: sucursalId || null, telefono });
  return data;
}

// Respuesta: { sucursal_id, empresa, sucursal, efectiva, defaults, variables, eventos }
export async function obtenerConfigWhatsapp(sucursalId) {
  const { data } = await api.get('/whatsapp/config', { params: paramsAlcance(sucursalId) });
  return data;
}

export async function guardarConfigWhatsapp(sucursalId, config) {
  const { data } = await api.put('/whatsapp/config', { ...config, sucursal_id: sucursalId || null });
  return data;
}

export async function restablecerConfigSucursalWhatsapp(sucursalId) {
  const { data } = await api.delete(`/whatsapp/config/sucursal/${sucursalId}`);
  return data;
}

// Respuesta: { envios, total, pagina, limite }
export async function listarEnviosWhatsapp({ sucursalId, pagina = 1, limite = 20 } = {}) {
  const { data } = await api.get('/whatsapp/envios', {
    params: { ...paramsAlcance(sucursalId), pagina, limite },
  });
  return data;
}
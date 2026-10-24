import api from './api';

// ------------------------------------------------------------
// ENDPOINTS PÚBLICOS (sin sesión) — usados en el Home del cliente
// ------------------------------------------------------------
export async function obtenerServiciosPublico(sucursal_id) {
  const { data } = await api.get('/catalogo/servicios/publico', {
    params: sucursal_id ? { sucursal_id } : {},
  });
  return data.servicios;
}

export async function obtenerProductosPublico(sucursal_id) {
  const { data } = await api.get('/catalogo/productos/publico', {
    params: sucursal_id ? { sucursal_id } : {},
  });
  return data.productos;
}

// ------------------------------------------------------------
// ENDPOINTS ADMINISTRATIVOS (requieren sesión + permiso "catalogo")
// Se usarán más adelante en el panel /admin/catalogo
// ------------------------------------------------------------
export async function listarServiciosAdmin(sucursal_id) {
  const { data } = await api.get('/catalogo/servicios', {
    params: sucursal_id ? { sucursal_id } : {},
  });
  return data.servicios;
}

export async function crearServicio(payload) {
  const { data } = await api.post('/catalogo/servicios', payload);
  return data.servicio;
}

export async function actualizarServicio(id, payload) {
  const { data } = await api.put(`/catalogo/servicios/${id}`, payload);
  return data.servicio;
}

export async function eliminarServicio(id) {
  const { data } = await api.delete(`/catalogo/servicios/${id}`);
  return data.servicio;
}

export async function listarProductosAdmin(sucursal_id) {
  const { data } = await api.get('/catalogo/productos', {
    params: sucursal_id ? { sucursal_id } : {},
  });
  return data.productos;
}

export async function crearProducto(payload) {
  const { data } = await api.post('/catalogo/productos', payload);
  return data.producto;
}

export async function actualizarProducto(id, payload) {
  const { data } = await api.put(`/catalogo/productos/${id}`, payload);
  return data.producto;
}

export async function eliminarProducto(id) {
  const { data } = await api.delete(`/catalogo/productos/${id}`);
  return data.producto;
}
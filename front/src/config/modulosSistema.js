// ============================================================
// FUENTE DE VERDAD DE MÓDULOS DEL SISTEMA
// ============================================================
// Para agregar una opción nueva al menú/administración de
// permisos, SOLO agrega un objeto aquí. No se requiere tocar
// backend ni base de datos (los permisos se guardan como JSON
// genérico, el backend no conoce estos nombres).
//
// clave  -> debe ser única, en minúsculas, sin espacios (es la
//           llave que se guarda en la columna "permisos" JSONB)
// label  -> texto visible en el menú y en el formulario
// icono  -> emoji o ícono visible
// ruta   -> ruta de React Router asociada a este módulo
// ============================================================

export const MODULOS_SISTEMA = [
  { clave: 'sucursales',    label: 'Sucursales',    icono: '🏢', ruta: '/admin/sucursales' },
  { clave: 'personal',      label: 'Personal',      icono: '👥', ruta: '/admin/personal' },
  { clave: 'catalogo',      label: 'Catálogo',      icono: '🛍️', ruta: '/admin/catalogo' },
  { clave: 'agenda',        label: 'Agenda',        icono: '📅', ruta: '/admin/agenda' },
  { clave: 'caja',          label: 'Caja / Cobros', icono: '💰', ruta: '/caja' },
  { clave: 'asistencia',    label: 'Asistencia',    icono: '🕒', ruta: '/admin/asistencia' },
  { clave: 'configuracion', label: 'Configuración', icono: '⚙️', ruta: '/admin/configuracion' },
];
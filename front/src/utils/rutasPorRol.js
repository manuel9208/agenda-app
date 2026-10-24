// Fuente única de verdad: a qué pantalla debe ir cada usuario según su rol,
// justo después de iniciar sesión o registrarse.
// adminglobal NUNCA tiene agenda propia -> siempre va directo al panel admin.
export function obtenerRutaInicio(usuario) {
  if (!usuario) return '/login';

  switch (usuario.rol) {
    case 'adminglobal':
      return '/admin';
    case 'admin':
    case 'gerente':
      return '/seleccionar-panel';
    case 'jefe':
    case 'barbero':
      return '/empleado/agenda';
    case 'cliente':
      return '/cliente/perfil';
    default:
      return '/login';
  }
}
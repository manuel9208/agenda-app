const pool = require('../config/db');
const bcrypt = require('bcryptjs');

// Busca por teléfono en EMPLEADOS primero, luego en CLIENTES
async function buscarPorTelefono(telefono) {
  const usuarioQuery = await pool.query(
    `SELECT u.id, u.nombre, u.telefono, u.password_hash, u.permisos,
            u.sucursal_id, u.activo, r.clave AS rol, r.nivel_jerarquico
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.telefono = $1`,
    [telefono]
  );

  if (usuarioQuery.rows.length > 0) {
    return { tipo: 'empleado', data: usuarioQuery.rows[0] };
  }

  const clienteQuery = await pool.query(
    `SELECT id, nombre, telefono, password_hash, activo
     FROM clientes WHERE telefono = $1`,
    [telefono]
  );

  if (clienteQuery.rows.length > 0) {
    return {
      tipo: 'cliente',
      data: { ...clienteQuery.rows[0], rol: 'cliente', sucursal_id: null, permisos: {}, nivel_jerarquico: 5 }
    };
  }

  return null;
}

// Alternativa: login por usuario_login (solo aplica a empleados)
async function buscarPorUsuarioLogin(usuario_login) {
  const result = await pool.query(
    `SELECT u.id, u.nombre, u.telefono, u.password_hash, u.permisos,
            u.sucursal_id, u.activo, r.clave AS rol, r.nivel_jerarquico
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.usuario_login = $1`,
    [usuario_login]
  );
  if (result.rows.length > 0) {
    return { tipo: 'empleado', data: result.rows[0] };
  }
  return null;
}

async function validarCredenciales({ identificador, password }) {
  let encontrado = await buscarPorTelefono(identificador);

  if (!encontrado) {
    encontrado = await buscarPorUsuarioLogin(identificador);
  }

  if (!encontrado) {
    return { ok: false, mensaje: 'Usuario no encontrado' };
  }

  const { tipo, data } = encontrado;

  if (!data.activo) {
    return { ok: false, mensaje: 'Esta cuenta está desactivada' };
  }

  if (!data.password_hash) {
    return { ok: false, mensaje: 'Esta cuenta no tiene contraseña configurada' };
  }

  const coincide = await bcrypt.compare(password, data.password_hash);
  if (!coincide) {
    return { ok: false, mensaje: 'Contraseña incorrecta' };
  }

  // El adminglobal tiene acceso total implícito, sin importar lo que
  // tenga guardado en la columna permisos (normalmente estará vacía).
  const permisosFinales = data.rol === 'adminglobal' ? { _total: true } : (data.permisos || {});

  return {
    ok: true,
    tipo,
    usuario: {
      id: data.id,
      nombre: data.nombre,
      telefono: data.telefono,
      rol: data.rol,
      nivel_jerarquico: data.nivel_jerarquico,
      sucursal_id: data.sucursal_id || null,
      permisos: permisosFinales
    }
  };
}

module.exports = { validarCredenciales };
const pool = require('../config/db');
const bcrypt = require('bcryptjs');

// Busca por teléfono en EMPLEADOS primero, luego en CLIENTES.
// SIEMPRE acotado a una empresa (telefono es único por empresa, no global).
async function buscarPorTelefono(telefono, empresa_id) {
  const usuarioQuery = await pool.query(
    `SELECT u.id, u.nombre, u.telefono, u.password_hash, u.permisos,
            u.sucursal_id, u.empresa_id, u.activo, r.clave AS rol, r.nivel_jerarquico
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.telefono = $1 AND u.empresa_id = $2`,
    [telefono, empresa_id]
  );

  if (usuarioQuery.rows.length > 0) {
    return { tipo: 'empleado', data: usuarioQuery.rows[0] };
  }

  const clienteQuery = await pool.query(
    `SELECT id, nombre, telefono, password_hash, activo, empresa_id
     FROM clientes WHERE telefono = $1 AND empresa_id = $2`,
    [telefono, empresa_id]
  );

  if (clienteQuery.rows.length > 0) {
    return {
      tipo: 'cliente',
      data: { ...clienteQuery.rows[0], rol: 'cliente', sucursal_id: null, permisos: {}, nivel_jerarquico: 5 }
    };
  }

  return null;
}

// Alternativa: login por usuario_login (solo aplica a empleados).
// También acotado a la empresa correspondiente.
async function buscarPorUsuarioLogin(usuario_login, empresa_id) {
  const result = await pool.query(
    `SELECT u.id, u.nombre, u.telefono, u.password_hash, u.permisos,
            u.sucursal_id, u.empresa_id, u.activo, r.clave AS rol, r.nivel_jerarquico
     FROM usuarios u
     JOIN roles r ON r.id = u.rol_id
     WHERE u.usuario_login = $1 AND u.empresa_id = $2`,
    [usuario_login, empresa_id]
  );
  if (result.rows.length > 0) {
    return { tipo: 'empleado', data: result.rows[0] };
  }
  return null;
}

async function validarCredenciales({ identificador, password, empresa_id }) {
  let encontrado = await buscarPorTelefono(identificador, empresa_id);

  if (!encontrado) {
    encontrado = await buscarPorUsuarioLogin(identificador, empresa_id);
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
      empresa_id: data.empresa_id,
      permisos: permisosFinales
    }
  };
}

module.exports = { validarCredenciales };
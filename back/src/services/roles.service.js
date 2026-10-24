const pool = require('../config/db');

// Nunca devuelve roles "protegidos" (adminglobal)
async function listarAsignables() {
  const { rows } = await pool.query(
    `SELECT id, clave, nombre, nivel_jerarquico
     FROM roles WHERE protegido = FALSE ORDER BY nivel_jerarquico ASC`
  );
  return rows;
}

module.exports = { listarAsignables };
const pool = require('../config/db');
const { cifrar, descifrar } = require('../utils/cifrado');

const PROVEEDORES_VALIDOS = ['cloudinary', 'push_vapid', 'whatsapp_meta'];

function validarProveedor(proveedor) {
  if (!PROVEEDORES_VALIDOS.includes(proveedor)) {
    const error = new Error('Proveedor no reconocido.');
    error.status = 400;
    throw error;
  }
}

// Enmascara un valor para mostrarlo en el panel sin exponerlo completo.
// Ej. "AKIA1234567890ABCD" -> "AKIA...ABCD"
function enmascarar(valor) {
  if (!valor || valor.length <= 8) return '••••••••';
  return `${valor.slice(0, 4)}••••${valor.slice(-4)}`;
}

// Lista las claves guardadas de un proveedor, SOLO con preview enmascarado
// (nunca el valor completo) — uso exclusivo del panel visual.
async function listarEnmascaradas(empresa_id, proveedor) {
  validarProveedor(proveedor);

  const { rows } = await pool.query(
    `SELECT clave, valor_cifrado, iv, auth_tag, actualizado_en
     FROM credenciales_empresa WHERE empresa_id = $1 AND proveedor = $2`,
    [empresa_id, proveedor]
  );

  return rows.map((row) => {
    let preview = '••••••••';
    try {
      const valorReal = descifrar({ valorCifrado: row.valor_cifrado, iv: row.iv, authTag: row.auth_tag });
      preview = enmascarar(valorReal);
    } catch (e) {
      preview = '⚠️ No se pudo descifrar';
    }
    return { clave: row.clave, preview, actualizado_en: row.actualizado_en };
  });
}

// Guarda/actualiza una o varias claves de un proveedor de una sola vez.
// datos = { cloud_name: 'xxx', api_key: 'yyy', api_secret: 'zzz' }
async function guardar(empresa_id, proveedor, datos) {
  validarProveedor(proveedor);

  const clavesValidas = Object.keys(datos).filter((k) => datos[k] !== undefined && datos[k] !== null && datos[k] !== '');
  if (clavesValidas.length === 0) {
    const error = new Error('No se recibió ningún valor para guardar.');
    error.status = 400;
    throw error;
  }

  for (const clave of clavesValidas) {
    const { valorCifrado, iv, authTag } = cifrar(datos[clave]);

    await pool.query(
      `INSERT INTO credenciales_empresa (empresa_id, proveedor, clave, valor_cifrado, iv, auth_tag)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (empresa_id, proveedor, clave)
       DO UPDATE SET valor_cifrado = $4, iv = $5, auth_tag = $6, actualizado_en = NOW()`,
      [empresa_id, proveedor, clave, valorCifrado, iv, authTag]
    );
  }

  return listarEnmascaradas(empresa_id, proveedor);
}

async function eliminarClave(empresa_id, proveedor, clave) {
  validarProveedor(proveedor);
  const { rows } = await pool.query(
    `DELETE FROM credenciales_empresa WHERE empresa_id = $1 AND proveedor = $2 AND clave = $3 RETURNING id`,
    [empresa_id, proveedor, clave]
  );
  if (rows.length === 0) {
    const error = new Error('Esa credencial no existe.');
    error.status = 404;
    throw error;
  }
  return true;
}

// ------------------------------------------------------------------
// USO INTERNO (no expuesto por API): devuelve TODAS las claves de un
// proveedor ya DESCIFRADAS, como un objeto plano { clave: valor }.
// La usarán cloudinary.js, el servicio de push y whatsappController.js
// para obtener sus credenciales reales sin tocar la BD a mano.
// Incluye caché simple en memoria (igual patrón que resolveTenant.js)
// para no descifrar en cada petición.
// ------------------------------------------------------------------
const cacheCredenciales = new Map();
const TTL_CACHE_MS = 5 * 60 * 1000;

async function obtenerCredencialesDescifradas(empresa_id, proveedor) {
  validarProveedor(proveedor);

  const cacheKey = `${empresa_id}:${proveedor}`;
  const cacheado = cacheCredenciales.get(cacheKey);
  if (cacheado && Date.now() - cacheado.cacheadoEn < TTL_CACHE_MS) {
    return cacheado.valores;
  }

  const { rows } = await pool.query(
    `SELECT clave, valor_cifrado, iv, auth_tag
     FROM credenciales_empresa WHERE empresa_id = $1 AND proveedor = $2`,
    [empresa_id, proveedor]
  );

  const valores = {};
  for (const row of rows) {
    valores[row.clave] = descifrar({ valorCifrado: row.valor_cifrado, iv: row.iv, authTag: row.auth_tag });
  }

  cacheCredenciales.set(cacheKey, { valores, cacheadoEn: Date.now() });
  return valores;
}

// Invalida la caché de un proveedor/empresa (usar después de guardar/eliminar,
// para que el próximo uso real lea el valor fresco, no uno viejo cacheado).
function invalidarCache(empresa_id, proveedor) {
  cacheCredenciales.delete(`${empresa_id}:${proveedor}`);
}

module.exports = {
  PROVEEDORES_VALIDOS,
  listarEnmascaradas,
  guardar,
  eliminarClave,
  obtenerCredencialesDescifradas,
  invalidarCache,
};
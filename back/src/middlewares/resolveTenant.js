const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// ------------------------------------------------------------------
// Caché simple en memoria (slug -> empresa), con TTL de 5 minutos.
// Evita golpear la tabla "empresas" en CADA request público (Home,
// catálogo público, login, registro). Mismo patrón que usaste en
// proveedorController.js de tu otro sistema (resolver con caché para
// no repetir consultas idénticas).
// ------------------------------------------------------------------
const cacheEmpresas = new Map();
const TTL_CACHE_MS = 5 * 60 * 1000;

async function obtenerEmpresaPorSlug(slug) {
  const cacheado = cacheEmpresas.get(slug);
  if (cacheado && Date.now() - cacheado.cacheadoEn < TTL_CACHE_MS) {
    return cacheado.empresa;
  }

  const { rows } = await pool.query(
    'SELECT id, slug, nombre, activo FROM empresas WHERE slug = $1',
    [slug]
  );
  const empresa = rows[0] || null;
  cacheEmpresas.set(slug, { empresa, cacheadoEn: Date.now() });
  return empresa;
}

// ------------------------------------------------------------------
// Middleware GLOBAL (se monta UNA sola vez en server.js, antes de
// todas las rutas). Resuelve req.empresa_id de dos formas:
//
// 1) Si viene un JWT (usuario o cliente ya logueado), se lee el
//    empresa_id directamente del payload (generarToken ya lo incluirá
//    desde el login, ver Paso 5). Aquí SOLO se extrae el dato del
//    tenant — la validación real de la sesión (token expirado,
//    inválido, firma incorrecta) la sigue haciendo verificarToken.js
//    de forma independiente en cada ruta protegida. Por eso, si el
//    token no es válido, NO se corta la petición aquí: se deja pasar
//    sin empresa_id resuelto por esta vía y se intenta por el header.
//
// 2) Si no hay token válido con empresa_id (rutas públicas: Home,
//    login, registro, catálogo público), se usa el header
//    "X-Empresa-Slug" que manda el frontend (apiFetch/axios).
//
// Si ninguna de las dos formas resuelve una empresa, se corta la
// petición con 400/404 — NINGÚN controlador debe poder correr sin
// saber a qué empresa pertenece.
// ------------------------------------------------------------------
async function resolveTenant(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader) {
      const token = authHeader.split(' ')[1];
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded && decoded.empresa_id) {
          req.empresa_id = decoded.empresa_id;
          return next();
        }
      } catch (errorToken) {
        // Token inválido/expirado: no se rechaza aquí. Si la ruta
        // requiere sesión, verificarToken.js la rechazará con 401.
        // Aquí seguimos intentando resolver el tenant por el header.
      }
    }

    const slug = req.headers['x-empresa-slug'];
    if (!slug) {
      return res.status(400).json({ error: 'Falta identificar la empresa (header X-Empresa-Slug).' });
    }

    const empresa = await obtenerEmpresaPorSlug(slug);
    if (!empresa || !empresa.activo) {
      return res.status(404).json({ error: 'Empresa no encontrada o inactiva.' });
    }

    req.empresa_id = empresa.id;
    next();
  } catch (error) {
    console.error('Error en resolveTenant:', error.message);
    res.status(500).json({ error: 'Error del servidor al identificar la empresa.' });
  }
}

module.exports = resolveTenant;
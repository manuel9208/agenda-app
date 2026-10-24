// Valida que el usuario autenticado tenga activo un permiso de módulo
// específico. El adminglobal siempre tiene acceso total (marcador _total).
// Uso: verificarPermiso('personal')
function verificarPermiso(clave) {
  return (req, res, next) => {
    const permisos = req.usuario?.permisos || {};

    if (permisos._total === true) return next();
    if (permisos[clave] === true) return next();

    return res.status(403).json({ error: 'No tienes permiso para acceder a este módulo' });
  };
}

module.exports = { verificarPermiso };
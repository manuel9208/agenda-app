function verificarRol(rolesPermitidos = []) {
  return (req, res, next) => {
    const rolUsuario = req.usuario?.rol;

    // El adminglobal siempre tiene acceso total, sin excepción
    if (rolUsuario === 'adminglobal') return next();

    if (!rolesPermitidos.includes(rolUsuario)) {
      return res.status(403).json({ error: 'No tienes permisos para esta acción' });
    }
    next();
  };
}

module.exports = { verificarRol };
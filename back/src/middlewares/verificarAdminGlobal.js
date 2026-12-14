// Candado MÁS estricto que verificarRol: exige literalmente rol==='adminglobal',
// sin aceptar el atajo permisos._total===true que sí es válido en el resto del
// sistema. Las credenciales de proveedores externos (Cloudinary, WhatsApp, etc.)
// son el dato más sensible de la empresa, por eso este candado no admite atajos.
function verificarAdminGlobal(req, res, next) {
  if (!req.usuario || req.usuario.rol !== 'adminglobal') {
    return res.status(403).json({ error: 'Solo el administrador global de la empresa puede acceder a esta sección.' });
  }
  next();
}

module.exports = verificarAdminGlobal;
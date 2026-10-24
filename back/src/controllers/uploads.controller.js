async function subirImagen(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No se recibió ninguna imagen.' });
    }
    // multer-storage-cloudinary deja la URL segura en req.file.path
    res.json({ url: req.file.path });
  } catch (error) {
    console.error('Error al subir imagen:', error.message);
    res.status(500).json({ error: 'Error del servidor al subir la imagen.' });
  }
}

module.exports = { subirImagen };
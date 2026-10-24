const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('../config/cloudinary');

const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'agenda/catalogo',
    allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
    transformation: [{ width: 800, height: 800, crop: 'limit' }],
  },
});

const uploadImagen = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // máximo 5MB
});

module.exports = uploadImagen;
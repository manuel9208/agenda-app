import api from './api';

// Sube una imagen a Cloudinary vía el backend y devuelve su URL pública.
export async function subirImagen(file) {
  const formData = new FormData();
  formData.append('imagen', file);

  const { data } = await api.post('/uploads/imagen', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.url;
}
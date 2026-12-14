const crypto = require('crypto');

const ALGORITMO = 'aes-256-gcm';

// La master key DEBE ser una cadena hexadecimal de 64 caracteres (32 bytes).
// Se genera UNA SOLA VEZ con: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
// y se guarda en el .env como CREDENCIALES_MASTER_KEY. Si esta key se pierde
// o cambia, TODAS las credenciales ya cifradas en BD quedan irrecuperables
// (por diseño: es la garantía de que nadie puede descifrar sin la master key).
function obtenerMasterKey() {
  const hex = process.env.CREDENCIALES_MASTER_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error(
      'CREDENCIALES_MASTER_KEY no está configurada correctamente en el .env ' +
      '(debe ser una cadena hexadecimal de 64 caracteres / 32 bytes).'
    );
  }
  return Buffer.from(hex, 'hex');
}

// Cifra un texto plano. Devuelve { valorCifrado, iv, authTag }, todo en hex,
// listo para guardar directamente en las columnas de credenciales_empresa.
function cifrar(textoPlano) {
  const key = obtenerMasterKey();
  const iv = crypto.randomBytes(12); // 12 bytes es el estándar recomendado para GCM

  const cipher = crypto.createCipheriv(ALGORITMO, key, iv);
  const cifrado = Buffer.concat([cipher.update(String(textoPlano), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    valorCifrado: cifrado.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
  };
}

// Descifra usando los 3 valores guardados en BD. Si la master key no
// coincide o los datos fueron alterados, lanza un error (GCM es
// "autenticado": detecta manipulación, no solo descifra a ciegas).
function descifrar({ valorCifrado, iv, authTag }) {
  const key = obtenerMasterKey();

  const decipher = crypto.createDecipheriv(ALGORITMO, key, Buffer.from(iv, 'hex'));
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));

  const descifrado = Buffer.concat([
    decipher.update(Buffer.from(valorCifrado, 'hex')),
    decipher.final(),
  ]);

  return descifrado.toString('utf8');
}

module.exports = { cifrar, descifrar };
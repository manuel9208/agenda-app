const bcrypt = require('bcryptjs');

// 👉 Cambia 'MiClaveSuperSecreta123' por la contraseña que TÚ quieras usar
const miPassword = 'admin123';

bcrypt.hash(miPassword, 10).then((hash) => {
  console.log('🔑 Tu contraseña en texto plano:', miPassword);
  console.log('🔒 Tu contraseña encriptada (hash):', hash);
});
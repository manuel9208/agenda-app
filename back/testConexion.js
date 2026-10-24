require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function probarConexion() {
  try {
    const resultado = await pool.query('SELECT NOW() AS fecha_actual');
    console.log('✅ Conexión exitosa a Neon');
    console.log('🕒 Fecha/hora del servidor:', resultado.rows[0].fecha_actual);
  } catch (error) {
    console.error('❌ Error al conectar con la base de datos:');
    console.error(error.message);
  } finally {
    await pool.end();
  }
}

probarConexion();
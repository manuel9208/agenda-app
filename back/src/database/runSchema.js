const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

async function runSchema() {
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');
    console.log('⏳ Ejecutando schema.sql contra la base de datos...');
    await pool.query(sql);
    console.log('✅ Base de datos sincronizada correctamente.');
  } catch (error) {
    console.error('❌ Error ejecutando schema.sql:', error.message);
  } finally {
    await pool.end();
  }
}

runSchema();
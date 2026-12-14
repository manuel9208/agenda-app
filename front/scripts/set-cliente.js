// Agenda/front/scripts/set-cliente.js
// Copia los assets de marca blanca (favicon, manifest, index.html) del cliente
// indicado hacia la raíz/public del proyecto, y escribe VITE_EMPRESA_SLUG en el
// .env local. Equivalente a set-cliente.js del proyecto POS, adaptado a Vite
// (ESM + index.html en la raíz, no dentro de public/).

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

const cliente = process.argv[2];

if (!cliente) {
  console.error('❌ Especifica un cliente. Ej: node scripts/set-cliente.js braggabarber');
  process.exit(1);
}

const sourceDir = path.join(rootDir, 'public', 'clientes', cliente);
const publicDir = path.join(rootDir, 'public');

if (!fs.existsSync(sourceDir)) {
  console.error(`❌ La carpeta del cliente no existe: ${sourceDir}`);
  process.exit(1);
}

// Archivos de marca que viven en public/ (favicon, manifest, íconos PWA)
const assetsToCopy = [
  'favicon.ico',
  'favicon.svg',
  'favicon-96x96.png',
  'apple-touch-icon.png',
  'web-app-manifest-192x192.png',
  'web-app-manifest-512x512.png',
  'site.webmanifest',
];

assetsToCopy.forEach((file) => {
  const srcFile = path.join(sourceDir, file);
  const destFile = path.join(publicDir, file);
  if (fs.existsSync(srcFile)) {
    fs.copyFileSync(srcFile, destFile);
    console.log(`✅ Marca blanca inyectada en public/: ${file} (${cliente})`);
  }
});

// En Vite, index.html vive en la RAÍZ del proyecto (no dentro de public/)
const srcIndexHtml = path.join(sourceDir, 'index.html');
const destIndexHtml = path.join(rootDir, 'index.html');
if (fs.existsSync(srcIndexHtml)) {
  fs.copyFileSync(srcIndexHtml, destIndexHtml);
  console.log(`✅ index.html inyectado (${cliente})`);
}

// Escribe/actualiza VITE_EMPRESA_SLUG en el .env local, preservando las demás
// variables ya existentes (ej. VITE_API_URL), sin duplicarlas.
const envPath = path.join(rootDir, '.env');
let lineasPrevias = [];
if (fs.existsSync(envPath)) {
  lineasPrevias = fs
    .readFileSync(envPath, 'utf-8')
    .split('\n')
    .filter((linea) => linea.trim() && !linea.startsWith('VITE_EMPRESA_SLUG='));
}
lineasPrevias.push(`VITE_EMPRESA_SLUG=${cliente}`);
fs.writeFileSync(envPath, lineasPrevias.join('\n') + '\n');
console.log(`✅ .env actualizado -> VITE_EMPRESA_SLUG=${cliente}`);

console.log(`\n🎉 Cliente activo: ${cliente}\n`);
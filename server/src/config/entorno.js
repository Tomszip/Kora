// Único lugar que lee process.env. El resto del código importa este objeto, así un nombre de
// variable mal escrito falla acá, al arrancar, y no en medio de un request.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const obligatorias = ['DB_HOST', 'DB_USUARIO', 'DB_NOMBRE', 'JWT_SECRETO'];
const faltantes = obligatorias.filter((nombre) => !process.env[nombre]);

if (faltantes.length > 0) {
  // Sin estas variables el sitio no está instalado: mejor cortar con un mensaje claro que arrancar
  // a medias (por ejemplo, firmando tokens con un secreto vacío).
  console.error(`Faltan variables en server/.env: ${faltantes.join(', ')}. Copiá .env.example o corré el instalador.`);
  process.exit(1);
}

module.exports = {
  puerto: Number(process.env.PUERTO) || 3000,
  origenCliente: process.env.ORIGEN_CLIENTE || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST,
    puerto: Number(process.env.DB_PUERTO) || 3306,
    usuario: process.env.DB_USUARIO,
    // La clave de root en XAMPP es vacía, por eso no puede ser obligatoria.
    clave: process.env.DB_CLAVE || '',
    nombre: process.env.DB_NOMBRE,
  },
  jwt: {
    secreto: process.env.JWT_SECRETO,
    duracion: process.env.JWT_DURACION || '1d',
  },
};

// Todo lo que tiene que ver con los archivos que suben los usuarios: dónde se guardan, qué tipos
// se aceptan y cómo se comprueba que un archivo es lo que dice ser.
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

// Fuera de src/ y fuera de cualquier carpeta pública: Express no sirve esta carpeta como estática.
// Los archivos solo salen por GET /api/contenidos/:id/archivo, que primero controla permisos.
const CARPETA_UPLOADS = path.join(__dirname, '..', '..', 'uploads');

const TAMANIO_MAXIMO = 10 * 1024 * 1024; // 10 MB: una foto de celular puede pesar varios MB.

const EXTENSIONES = {
  imagen: ['jpg', 'jpeg', 'png', 'gif', 'webp'],
  archivo: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'zip'],
};

// "Número mágico": los primeros bytes que identifican cada formato. El nombre y el tipo MIME los
// elige quien sube el archivo (alcanza con renombrar virus.exe a foto.jpg); los bytes no mienten.
// Es el equivalente al getimagesize() que usaba PW1, extendido también a los documentos.
const FIRMAS = {
  jpg: [[0xff, 0xd8, 0xff]],
  png: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  gif: [[0x47, 0x49, 0x46, 0x38]], // "GIF8"
  pdf: [[0x25, 0x50, 0x44, 0x46]], // "%PDF"
  // docx, xlsx y zip son todos archivos ZIP por dentro: empiezan con "PK".
  zip: [[0x50, 0x4b, 0x03, 0x04], [0x50, 0x4b, 0x05, 0x06]],
  // doc y xls (Office 97-2003) comparten el formato OLE.
  ole: [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]],
};
const FIRMA_POR_EXTENSION = {
  jpg: 'jpg', jpeg: 'jpg', png: 'png', gif: 'gif', pdf: 'pdf',
  zip: 'zip', docx: 'zip', xlsx: 'zip', doc: 'ole', xls: 'ole',
};

function extensionDe(nombreOriginal) {
  return path.extname(nombreOriginal || '').slice(1).toLowerCase();
}

function empiezaCon(buffer, bytes) {
  return buffer.length >= bytes.length && bytes.every((byte, i) => buffer[i] === byte);
}

function contenidoCoincideConExtension(buffer, extension) {
  // WebP: "RIFF" + 4 bytes de tamaño + "WEBP". No se puede expresar como un simple prefijo.
  if (extension === 'webp') {
    return buffer.length >= 12
      && buffer.toString('ascii', 0, 4) === 'RIFF'
      && buffer.toString('ascii', 8, 12) === 'WEBP';
  }
  const firmas = FIRMAS[FIRMA_POR_EXTENSION[extension]];
  return Boolean(firmas) && firmas.some((firma) => empiezaCon(buffer, firma));
}

// Guarda el archivo con un nombre aleatorio y devuelve ese nombre. Nunca se usa el nombre original
// para guardar: podría pisar otro archivo, o traer "../" para escribir fuera de la carpeta.
async function guardarArchivo(buffer, extension) {
  await fs.mkdir(CARPETA_UPLOADS, { recursive: true });
  const nombre = `contenido_${crypto.randomUUID()}.${extension}`;
  await fs.writeFile(path.join(CARPETA_UPLOADS, nombre), buffer);
  return nombre;
}

// Si el archivo ya no está (alguien lo borró a mano), no es un error: el objetivo era que no esté.
async function borrarArchivo(nombre) {
  if (!nombre) return;
  try {
    await fs.unlink(path.join(CARPETA_UPLOADS, path.basename(nombre)));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function rutaCompleta(nombre) {
  // basename descarta cualquier carpeta que pudiera venir en el nombre guardado en la base.
  return path.join(CARPETA_UPLOADS, path.basename(nombre));
}

module.exports = {
  CARPETA_UPLOADS,
  TAMANIO_MAXIMO,
  EXTENSIONES,
  extensionDe,
  contenidoCoincideConExtension,
  guardarArchivo,
  borrarArchivo,
  rutaCompleta,
};

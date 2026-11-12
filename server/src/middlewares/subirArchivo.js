// Multer es el middleware que entiende los formularios "multipart/form-data", el formato con el
// que el navegador manda archivos (express.json() solo entiende JSON). Deja los campos de texto
// en req.body y el archivo en req.file.
//
// Se usa memoryStorage: el archivo queda en memoria (req.file.buffer) y recién se escribe en disco
// cuando el controlador validó todo. Si se guardara directo en disco, cada alta rechazada (título
// vacío, imagen falsa...) dejaría un archivo huérfano en uploads/.
const multer = require('multer');
const { TAMANIO_MAXIMO } = require('../utils/archivos');

const subir = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: TAMANIO_MAXIMO,
    files: 1,
    // Ningún campo de texto del formulario necesita más que esto; corta cuerpos abusivos.
    fieldSize: 100 * 1024,
  },
});

// Un solo archivo, en el campo "archivo" del formulario.
module.exports = subir.single('archivo');

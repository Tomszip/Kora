const ErrorHttp = require('../utils/ErrorHttp');

// Para cualquier ruta /api que no exista. Va después de todas las rutas: si un pedido llegó hasta
// acá, es que ninguna lo atendió.
function rutaNoEncontrada(req, res, next) {
  next(new ErrorHttp(404, 'La ruta pedida no existe.'));
}

// Express reconoce un middleware de errores porque recibe cuatro parámetros. Todo error lanzado
// en una ruta termina acá (Express 5 también captura los de funciones async, sin try/catch).
// eslint-disable-next-line no-unused-vars
function manejarErrores(error, req, res, next) {
  if (error instanceof ErrorHttp) {
    return res.status(error.estado).json({ mensaje: error.message });
  }

  // express.json() lanza esto cuando el cuerpo no es un JSON válido.
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ mensaje: 'El cuerpo del pedido no es un JSON válido.' });
  }

  // Errores de multer al leer un formulario con archivo.
  if (error.name === 'MulterError') {
    const mensajes = {
      LIMIT_FILE_SIZE: 'El archivo supera el tamaño máximo permitido (10 MB).',
      LIMIT_FILE_COUNT: 'Solo se puede adjuntar un archivo.',
      LIMIT_UNEXPECTED_FILE: 'El archivo tiene que enviarse en el campo "archivo".',
    };
    return res.status(400).json({ mensaje: mensajes[error.code] || 'El formulario enviado no es válido.' });
  }

  // Las validaciones de los modelos (por ejemplo isEmail) son la segunda barrera: si algo pasó la
  // del middleware pero no la del modelo, es un dato inválido del cliente, no una falla nuestra.
  if (error.name === 'SequelizeValidationError') {
    return res.status(400).json({ mensaje: 'Algún dato no tiene un formato válido.' });
  }
  // Un índice único de la base rechazó un duplicado (por ejemplo, dos categorías con el mismo nombre).
  if (error.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({ mensaje: 'Ya existe un registro con esos datos.' });
  }

  // Cualquier otro error es una falla nuestra. El detalle va a la consola del servidor y al
  // cliente solo un mensaje genérico: un stack trace le muestra a un atacante rutas, versiones y
  // consultas (lo mismo que se evitó en PW1 con el try/catch de la conexión).
  console.error(error);
  return res.status(500).json({ mensaje: 'Ocurrió un error inesperado en el servidor.' });
}

module.exports = { rutaNoEncontrada, manejarErrores };

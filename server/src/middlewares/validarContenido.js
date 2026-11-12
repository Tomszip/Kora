// Valida el alta de un contenido. Corre después de subirArchivo (multer), así que los campos llegan
// en req.body como texto (en un formulario multipart todo es texto) y el archivo en req.file.
// Deja el resultado en req.datos; el archivo todavía no se guardó en disco.
const ErrorHttp = require('../utils/ErrorHttp');
const { texto } = require('../utils/validacion');
const { EXTENSIONES, extensionDe, contenidoCoincideConExtension } = require('../utils/archivos');
const { Categoria } = require('../models');

const TIPOS = ['texto', 'imagen', 'archivo'];

async function validarContenido(req, res, next) {
  const cuerpo = req.body ?? {};
  const titulo = texto(cuerpo.titulo);
  const descripcion = texto(cuerpo.texto);
  const tipo = texto(cuerpo.tipo);

  if (!titulo || !TIPOS.includes(tipo)) {
    throw new ErrorHttp(400, 'Faltan datos obligatorios o el tipo no es válido.');
  }
  if (titulo.length > 150) {
    throw new ErrorHttp(400, 'El título puede tener como máximo 150 caracteres.');
  }
  if (descripcion.length > 5000) {
    throw new ErrorHttp(400, 'El texto puede tener como máximo 5000 caracteres.');
  }
  if (tipo === 'texto' && !descripcion) {
    throw new ErrorHttp(400, 'El contenido de texto no puede estar vacío.');
  }

  // Un contenido de texto no lleva archivo: si viene uno, se ignora (no se guarda).
  let extension = null;
  if (tipo !== 'texto') {
    if (!req.file) {
      throw new ErrorHttp(400, 'Tenés que adjuntar un archivo.');
    }
    extension = extensionDe(req.file.originalname);
    if (!EXTENSIONES[tipo].includes(extension)) {
      throw new ErrorHttp(400, `Extensión no permitida. Para "${tipo}" se aceptan: ${EXTENSIONES[tipo].join(', ')}.`);
    }
    if (!contenidoCoincideConExtension(req.file.buffer, extension)) {
      throw new ErrorHttp(400, 'El contenido del archivo no corresponde a su extensión.');
    }
  }

  // Categoría opcional. Vacío o "0" significa "sin categoría". Un id que no existe se rechaza
  // (en PW1 se convertía en "sin categoría" en silencio).
  let categoriaId = null;
  const categoriaTexto = texto(cuerpo.categoriaId);
  if (categoriaTexto && categoriaTexto !== '0') {
    categoriaId = Number(categoriaTexto);
    if (!Number.isInteger(categoriaId) || categoriaId <= 0 || !(await Categoria.findByPk(categoriaId))) {
      throw new ErrorHttp(400, 'La categoría elegida no existe.');
    }
  }

  req.datos = { titulo, texto: descripcion || null, tipo, categoriaId, extension };
  next();
}

module.exports = validarContenido;

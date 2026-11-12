const ErrorHttp = require('../utils/ErrorHttp');

// Valida el parámetro :id de la URL (por ejemplo, /api/clientes/15) antes de llegar al
// controlador. Todo lo que viene en la URL es texto: "15", pero también "abc" o "-3". Si es un
// entero positivo lo deja convertido en req.id; si no, corta con 400.
function validarId(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorHttp(400, 'El id no es válido.');
  }
  req.id = id;
  next();
}

module.exports = validarId;

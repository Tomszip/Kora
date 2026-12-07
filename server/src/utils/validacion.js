// Ayudas para leer datos del cuerpo de un pedido. Nunca hay que confiar en el tipo de lo que
// llega: el frontend manda texto, pero cualquiera puede mandar un número, un objeto o nada con
// Postman. Estas funciones normalizan antes de validar, para que .trim() o .length nunca rompan.

// Texto recortado, o '' si no es un string.
function texto(valor) {
  return typeof valor === 'string' ? valor.trim() : '';
}

// Texto opcional: null si viene vacío (así la base guarda NULL y no un string vacío).
function textoOpcional(valor) {
  const limpio = texto(valor);
  return limpio === '' ? null : limpio;
}

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function esEmail(valor) {
  return REGEX_EMAIL.test(valor);
}

// Fecha de hoy en Argentina como AAAA-MM-DD. new Date() está en UTC: de 21 a 24 hs, en UTC ya es
// el día siguiente, y una fecha "de hoy" se rechazaría como futura.
function hoyEnArgentina() {
  return new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

module.exports = { texto, textoOpcional, esEmail, hoyEnArgentina };

// --- Datos de una cuenta -----------------------------------------------------------------------
// Las usan el registro público y el ABM del admin: así las reglas son las mismas en los dos
// lados y no se puede crear desde el panel un usuario que el registro rechazaría.
const ErrorHttp = require('./ErrorHttp');

// Los largos máximos son los de las columnas: mejor un mensaje claro que un error de la base.
function validarNombre(nombre) {
  if (!nombre) throw new ErrorHttp(400, 'El nombre es obligatorio.');
  if (nombre.length > 100) throw new ErrorHttp(400, 'El nombre puede tener como máximo 100 caracteres.');
}

function validarEmail(email) {
  if (!email || email.length > 150 || !esEmail(email)) throw new ErrorHttp(400, 'El email no es válido.');
}

// bcrypt solo usa los primeros 72 bytes: más largo daría una falsa sensación de seguridad.
function validarContrasena(contrasena) {
  if (typeof contrasena !== 'string' || contrasena.length < 6 || contrasena.length > 72) {
    throw new ErrorHttp(400, 'La contraseña debe tener entre 6 y 72 caracteres.');
  }
}

module.exports.validarNombre = validarNombre;
module.exports.validarEmail = validarEmail;
module.exports.validarContrasena = validarContrasena;

// Patrón para buscar "contiene" con LIKE. Los comodines de LIKE (% y _) que escriba el usuario se
// escapan para que se busquen como texto: buscar "50%" no tiene que traer todo lo que empiece con
// 50. El valor igual viaja como parámetro: Sequelize nunca lo pega en el SQL.
// En la regex, [\\%_] es "una barra invertida, un % o un _"; '\\$&' antepone una barra invertida a
// lo encontrado ($& es "lo que coincidió"). La barra también se escapa porque es el carácter de
// escape de LIKE.
function patronLike(termino) {
  return `%${termino.slice(0, 100).replace(/[\\%_]/g, '\\$&')}%`;
}

module.exports.patronLike = patronLike;

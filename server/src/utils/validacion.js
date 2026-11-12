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

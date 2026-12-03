// Hash de contraseñas con bcrypt, en un solo lugar (lo usan el registro, el ABM del admin y el
// instalador).
const bcrypt = require('bcryptjs');

// Costo de bcrypt: cada +1 duplica el tiempo de calcular el hash. 10 tarda unos milisegundos en
// un login normal, pero hace carísimo probar millones de contraseñas si alguien roba la base.
const COSTO_HASH = 10;

function hashear(contrasena) {
  return bcrypt.hash(contrasena, COSTO_HASH);
}

function coincide(contrasena, hash) {
  return bcrypt.compare(contrasena, hash);
}

module.exports = { hashear, coincide };

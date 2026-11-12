const jwt = require('jsonwebtoken');
const { jwt: configJwt } = require('../config/entorno');

// Un JWT tiene tres partes: encabezado, contenido (payload) y firma. El payload viaja legible
// (es base64, no está cifrado), así que solo lleva el id y el rol, nada sensible. La firma, hecha
// con el secreto del .env, es lo que impide modificarlo: si alguien cambia "usuario" por "admin",
// la firma deja de coincidir y el token se rechaza.
function firmarToken(usuario) {
  return jwt.sign({ rol: usuario.rol }, configJwt.secreto, {
    // "sub" (subject) es el campo estándar para identificar a quién pertenece el token.
    subject: String(usuario.id),
    expiresIn: configJwt.duracion,
    algorithm: 'HS256',
  });
}

// Devuelve el payload si el token es auténtico y no venció; si no, lanza un error de jsonwebtoken.
function verificarToken(token) {
  // Fijar el algoritmo evita el ataque clásico de mandar un token con "alg: none" (sin firma).
  return jwt.verify(token, configJwt.secreto, { algorithms: ['HS256'] });
}

module.exports = { firmarToken, verificarToken };

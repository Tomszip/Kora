// Límite de intentos (express-rate-limit). Sin esto, alguien podría probar miles de contraseñas
// por minuto contra el login ("fuerza bruta") hasta acertar una.
//
// Cómo funciona: cuenta los pedidos de cada IP en una ventana de tiempo. Al pasarse del máximo,
// responde 429 (Too Many Requests) sin llegar al controlador, hasta que termina la ventana.
// skipSuccessfulRequests: solo cuentan los intentos que fallan (respuesta 4xx). Un usuario que
// entra bien no gasta intentos; quien prueba claves al azar se queda sin ellos enseguida.
// El conteo vive en la memoria del servidor: alcanza para una sola instancia como esta, y se
// reinicia si se reinicia la API.
const { rateLimit } = require('express-rate-limit');

const QUINCE_MINUTOS = 15 * 60 * 1000;

function crearLimite(mensaje) {
  return rateLimit({
    windowMs: QUINCE_MINUTOS,
    limit: 10,
    skipSuccessfulRequests: true,
    // Encabezados estándar RateLimit-*: le dicen al cliente cuántos intentos le quedan.
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    // Mismo formato que el resto de los errores de la API, así el frontend muestra el mensaje.
    message: { mensaje },
  });
}

// Login: el blanco típico de la fuerza bruta.
const limiteLogin = crearLimite('Demasiados intentos fallidos. Esperá 15 minutos y volvé a probar.');

// Perfil: cambiar email o contraseña pide la contraseña actual, así que también se podría usar
// para adivinarla desde una sesión abierta.
const limitePerfil = crearLimite('Demasiados intentos con la contraseña actual. Esperá 15 minutos.');

module.exports = { limiteLogin, limitePerfil };

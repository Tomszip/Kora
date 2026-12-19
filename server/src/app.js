// Arma la aplicación Express: middlewares globales, rutas y manejo de errores. Está separado de
// index.js (que la pone a escuchar) para poder levantarla en pruebas sin abrir un puerto.
//
// El orden importa: Express pasa cada pedido por los middlewares en el orden en que se registran.
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { origenCliente } = require('./config/entorno');
const { esOrigenPermitido } = require('./utils/origenes');
const rutas = require('./routes');
const { rutaNoEncontrada, manejarErrores } = require('./middlewares/errores');

const app = express();

// helmet agrega encabezados de seguridad a todas las respuestas. Entre otros:
// - X-Content-Type-Options: nosniff → el navegador no "adivina" el tipo de un archivo (un .txt con
//   HTML adentro no se ejecuta como página).
// - X-Frame-Options / frame-ancestors → nadie puede meter la API dentro de un iframe ajeno.
// - Strict-Transport-Security, Referrer-Policy y una Content-Security-Policy estricta.
// crossOriginResourcePolicy 'same-site': el frontend (puerto 5173) y la API (3000) están en el mismo
// "sitio" (mismo host, distinto puerto), así que puede pedir archivos; otra página web no.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));

// El frontend (localhost:5173) y la API (localhost:3000) son orígenes distintos y el navegador
// bloquea las respuestas entre ellos salvo que la API lo permita. En PW1 se permitía a cualquiera
// ("*"); acá solo al frontend propio: el de ORIGEN_CLIENTE y, para probar desde un celular, ese
// mismo puerto abierto desde una IP de la red local (ver utils/origenes.js).
app.use(cors({ origin: (origen, listo) => listo(null, esOrigenPermitido(origen, origenCliente)) }));

// Convierte el cuerpo JSON del pedido en req.body. El límite corta cuerpos gigantes que solo
// servirían para saturar el servidor (los archivos van por otro camino).
app.use(express.json({ limit: '100kb' }));

// No anunciar "X-Powered-By: Express": no le sirve a nadie salvo a quien busca versiones vulnerables.
app.disable('x-powered-by');

app.use('/api', rutas);

app.use('/api', rutaNoEncontrada);
app.use(manejarErrores);

module.exports = app;

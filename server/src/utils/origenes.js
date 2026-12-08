// Decide qué páginas pueden consumir la API desde el navegador (CORS).
//
// Se permite:
//   - el origen configurado en ORIGEN_CLIENTE (por defecto http://localhost:5173);
//   - el MISMO puerto, pero abierto desde una IP privada de la red local (192.168.x.x, 10.x.x.x o
//     172.16–31.x.x). Es lo que pasa al abrir el sitio desde un celular conectado al mismo wifi:
//     la página llega como http://192.168.0.19:5173. Esas IP no existen en internet, así que no
//     abre la API al mundo, y no hace falta editar el .env cada vez que cambia la red.
//
// CORS no reemplaza la autenticación: aunque una página tenga permiso, sin token la API responde 401.
const IP_PRIVADA = /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;

function esOrigenPermitido(origen, origenCliente) {
  // Sin encabezado Origin (Postman, curl, la misma página) no hay nada que decidir.
  if (!origen) return true;
  if (origen === origenCliente) return true;
  try {
    const pedido = new URL(origen);
    const propio = new URL(origenCliente);
    return pedido.protocol === propio.protocol && pedido.port === propio.port && IP_PRIVADA.test(pedido.hostname);
  } catch {
    return false;
  }
}

module.exports = { esOrigenPermitido };

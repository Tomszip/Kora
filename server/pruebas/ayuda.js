// Herramientas compartidas por las pruebas. Las pruebas levantan la app real en un puerto libre y
// le hacen pedidos HTTP de verdad, contra la base del .env: así prueban lo mismo que va a usar el
// frontend. Cada prueba crea sus propios usuarios con emails únicos y los borra al terminar.
const crypto = require('crypto');
const app = require('../src/app');
const { sequelize, Usuario } = require('../src/models');

// Abre la app en el puerto 0 (el sistema elige uno libre) y devuelve una función para pedirle cosas.
function levantarApp() {
  const servidor = app.listen(0);
  const base = `http://localhost:${servidor.address().port}/api`;

  // Devuelve { estado, cuerpo }. "crudo" permite mandar un cuerpo que no es JSON válido.
  async function pedir(metodo, ruta, { token, cuerpo, crudo } = {}) {
    const respuesta = await fetch(base + ruta, {
      method: metodo,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: crudo ?? (cuerpo === undefined ? undefined : JSON.stringify(cuerpo)),
    });
    const texto = await respuesta.text();
    return { estado: respuesta.status, cuerpo: texto ? JSON.parse(texto) : null };
  }

  return { pedir, cerrar: () => new Promise((listo) => servidor.close(listo)) };
}

// Datos de una cuenta de prueba. La contraseña se genera al azar en cada corrida.
function datosUsuarioPrueba(prefijo = 'prueba') {
  return {
    nombre: `Usuario ${prefijo}`,
    email: `${prefijo}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}@kora.test`,
    contrasena: crypto.randomBytes(8).toString('hex'),
  };
}

// Borra las cuentas de prueba (todo lo que dependa de ellas se va en cascada) y cierra la base.
async function limpiar(emails) {
  await Usuario.destroy({ where: { email: emails } });
  await sequelize.close();
}

module.exports = { levantarApp, datosUsuarioPrueba, limpiar };

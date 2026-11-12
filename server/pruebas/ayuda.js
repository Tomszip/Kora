// Herramientas compartidas por las pruebas. Las pruebas levantan la app real en un puerto libre y
// le hacen pedidos HTTP de verdad, contra la base del .env: así prueban lo mismo que va a usar el
// frontend. Cada prueba crea sus propios usuarios con emails únicos y los borra al terminar.
const crypto = require('crypto');
const app = require('../src/app');
const { sequelize, Usuario, Contenido } = require('../src/models');
const { borrarArchivo } = require('../src/utils/archivos');

// Abre la app en el puerto 0 (el sistema elige uno libre) y devuelve una función para pedirle cosas.
function levantarApp() {
  const servidor = app.listen(0);
  const base = `http://localhost:${servidor.address().port}/api`;

  // Devuelve { estado, cuerpo, encabezados }.
  // - cuerpo puede ser un objeto (se manda como JSON) o un FormData (formulario con archivo).
  // - crudo permite mandar un texto que no es JSON válido.
  // - binario: true devuelve el cuerpo de la respuesta como Buffer (para descargas).
  async function pedir(metodo, ruta, { token, cuerpo, crudo, binario } = {}) {
    const esFormulario = cuerpo instanceof FormData;
    const respuesta = await fetch(base + ruta, {
      method: metodo,
      headers: {
        // Con FormData, fetch arma solo el Content-Type multipart (con su separador).
        ...(esFormulario ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: crudo ?? (esFormulario ? cuerpo : cuerpo === undefined ? undefined : JSON.stringify(cuerpo)),
    });
    const encabezados = respuesta.headers;
    if (binario && respuesta.ok) {
      return { estado: respuesta.status, cuerpo: Buffer.from(await respuesta.arrayBuffer()), encabezados };
    }
    const texto = await respuesta.text();
    return { estado: respuesta.status, cuerpo: texto ? JSON.parse(texto) : null, encabezados };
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

// Registra una cuenta de prueba y devuelve { token, usuario, ...datos }.
async function registrar(api, prefijo) {
  const datos = datosUsuarioPrueba(prefijo);
  const { cuerpo } = await api.pedir('POST', '/auth/registro', { cuerpo: datos });
  return { ...datos, token: cuerpo.token, usuario: cuerpo.usuario };
}

// Borra las cuentas de prueba y cierra la base. Lo que depende de ellas en la base se va en
// cascada, pero los archivos subidos están en disco: esos se borran a mano antes.
async function limpiar(emails) {
  const usuarios = await Usuario.findAll({ where: { email: emails }, attributes: ['id'] });
  const contenidos = await Contenido.findAll({ where: { usuarioId: usuarios.map((u) => u.id) } });
  for (const contenido of contenidos) {
    await borrarArchivo(contenido.rutaArchivo);
  }
  await Usuario.destroy({ where: { email: emails } });
  await sequelize.close();
}

module.exports = { levantarApp, datosUsuarioPrueba, registrar, limpiar };

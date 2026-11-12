// Pruebas de /api/auth y de los middlewares de permisos.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { levantarApp, datosUsuarioPrueba, limpiar } = require('./ayuda');
const { requerirAutenticacion, requerirAdmin } = require('../src/middlewares/autenticacion');
const { manejarErrores } = require('../src/middlewares/errores');
const { Usuario } = require('../src/models');

const cuenta = datosUsuarioPrueba('auth');
let api;
let token;

// Todavía no hay rutas de admin: para probar requerirAdmin se arma una mini app con una sola
// ruta protegida, usando los middlewares reales.
const appAdmin = express();
appAdmin.get('/solo-admin', requerirAutenticacion, requerirAdmin, (req, res) => res.json({ ok: true }));
appAdmin.use(manejarErrores);
let servidorAdmin;
async function pedirSoloAdmin(tokenUsado) {
  const puerto = servidorAdmin.address().port;
  const respuesta = await fetch(`http://localhost:${puerto}/solo-admin`, {
    headers: { Authorization: `Bearer ${tokenUsado}` },
  });
  return respuesta.status;
}

before(() => {
  api = levantarApp();
  servidorAdmin = appAdmin.listen(0);
});

after(async () => {
  await api.cerrar();
  servidorAdmin.close();
  await limpiar([cuenta.email]);
});

test('registro: crea un usuario común aunque el cuerpo pida rol admin', async () => {
  const { estado, cuerpo } = await api.pedir('POST', '/auth/registro', { cuerpo: { ...cuenta, rol: 'admin' } });
  assert.equal(estado, 201);
  assert.ok(cuerpo.token);
  assert.equal(cuerpo.usuario.rol, 'usuario');
  assert.equal('contrasena' in cuerpo.usuario, false, 'nunca se devuelve el hash');
});

test('registro: rechaza datos inválidos', async () => {
  const casos = [
    [{ ...cuenta }, 409], // email repetido
    [{ ...cuenta, email: 'no-es-email' }, 400],
    [{ ...cuenta, email: `otro${cuenta.email}`, contrasena: '123' }, 400],
    [{ nombre: 5, email: {}, contrasena: [] }, 400],
  ];
  for (const [datos, esperado] of casos) {
    const { estado } = await api.pedir('POST', '/auth/registro', { cuerpo: datos });
    assert.equal(estado, esperado, JSON.stringify(datos));
  }
});

test('JSON mal formado devuelve 400', async () => {
  const { estado } = await api.pedir('POST', '/auth/login', { crudo: '{malo' });
  assert.equal(estado, 400);
});

test('login: mismo 401 para clave mala y para email inexistente', async () => {
  const claveMala = await api.pedir('POST', '/auth/login', { cuerpo: { email: cuenta.email, contrasena: 'x' } });
  const emailInexistente = await api.pedir('POST', '/auth/login', {
    cuerpo: { email: `no${cuenta.email}`, contrasena: cuenta.contrasena },
  });
  assert.equal(claveMala.estado, 401);
  assert.equal(emailInexistente.estado, 401);
  assert.equal(claveMala.cuerpo.mensaje, emailInexistente.cuerpo.mensaje);
});

test('login correcto y /yo con el token', async () => {
  const login = await api.pedir('POST', '/auth/login', { cuerpo: { email: cuenta.email, contrasena: cuenta.contrasena } });
  assert.equal(login.estado, 200);
  token = login.cuerpo.token;

  assert.equal((await api.pedir('GET', '/auth/yo')).estado, 401);
  const yo = await api.pedir('GET', '/auth/yo', { token });
  assert.equal(yo.estado, 200);
  assert.equal(yo.cuerpo.usuario.email, cuenta.email);
});

test('un token con el contenido alterado se rechaza', async () => {
  const [encabezado, contenido, firma] = token.split('.');
  const datos = JSON.parse(Buffer.from(contenido, 'base64url'));
  datos.rol = 'admin';
  const falso = [encabezado, Buffer.from(JSON.stringify(datos)).toString('base64url'), firma].join('.');
  assert.equal((await api.pedir('GET', '/auth/yo', { token: falso })).estado, 401);
});

test('requerirAdmin: 403 al usuario común; el rol se lee de la base y no del token', async () => {
  assert.equal(await pedirSoloAdmin(token), 403);
  await Usuario.update({ rol: 'admin' }, { where: { email: cuenta.email } });
  assert.equal(await pedirSoloAdmin(token), 200);
});

test('un usuario desactivado queda afuera al instante', async () => {
  await Usuario.update({ estado: 'inactivo' }, { where: { email: cuenta.email } });
  assert.equal((await api.pedir('GET', '/auth/yo', { token })).estado, 401);
  const login = await api.pedir('POST', '/auth/login', { cuerpo: { email: cuenta.email, contrasena: cuenta.contrasena } });
  assert.equal(login.estado, 403);
});

test('una ruta inexistente devuelve 404', async () => {
  assert.equal((await api.pedir('GET', '/no-existe')).estado, 404);
});

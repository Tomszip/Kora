// Pruebas de /api/conversaciones: abrir hilos, mensajes, estados y aislamiento entre usuarios.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { levantarApp, registrar, limpiar } = require('./ayuda');
const { Conversacion } = require('../src/models');

let api;
let a;
let b;
let clienteAna;
let clienteBeto;
let clienteDeB;
let idConvAna;
let idConvBeto;

async function crearCliente(token, nombre) {
  const { cuerpo } = await api.pedir('POST', '/clientes', {
    token,
    cuerpo: { nombre, email: `${nombre.toLowerCase()}@empresa.com`, telefono: '11 5555-0000', empresa: 'Acme' },
  });
  return cuerpo.id;
}

before(async () => {
  api = levantarApp();
  a = await registrar(api, 'convA');
  b = await registrar(api, 'convB');
  clienteAna = await crearCliente(a.token, 'Ana');
  clienteBeto = await crearCliente(a.token, 'Beto');
  clienteDeB = await crearCliente(b.token, 'Carla');
});

after(async () => {
  await api.cerrar();
  await limpiar([a.email, b.email]);
});

test('sin token no se accede', async () => {
  assert.equal((await api.pedir('GET', '/conversaciones')).estado, 401);
});

test('abrir: clienteId inválido da 400 y un cliente ajeno da 404', async () => {
  for (const clienteId of [undefined, 0, -1, '5abc', 'x', true, [clienteAna], 1.5]) {
    const { estado } = await api.pedir('POST', '/conversaciones', { token: a.token, cuerpo: { clienteId } });
    assert.equal(estado, 400, `clienteId ${JSON.stringify(clienteId)}`);
  }
  const ajeno = await api.pedir('POST', '/conversaciones', { token: a.token, cuerpo: { clienteId: clienteDeB } });
  assert.equal(ajeno.estado, 404);
});

test('abrir: crea el hilo (201) y la segunda vez devuelve el mismo (200)', async () => {
  const primera = await api.pedir('POST', '/conversaciones', { token: a.token, cuerpo: { clienteId: clienteAna } });
  assert.equal(primera.estado, 201);
  assert.equal(primera.cuerpo.estado, 'nuevo');
  assert.equal(primera.cuerpo.ultimoMensaje, null);
  assert.equal(primera.cuerpo.cliente.nombre, 'Ana');
  idConvAna = primera.cuerpo.id;

  // Como texto también vale ("5" es lo que manda un <select>).
  const segunda = await api.pedir('POST', '/conversaciones', { token: a.token, cuerpo: { clienteId: String(clienteAna) } });
  assert.equal(segunda.estado, 200);
  assert.equal(segunda.cuerpo.id, idConvAna);
  assert.equal(await Conversacion.count({ where: { clienteId: clienteAna } }), 1);

  idConvBeto = (await api.pedir('POST', '/conversaciones', { token: a.token, cuerpo: { clienteId: clienteBeto } })).cuerpo.id;
});

test('mensajes: valida el texto, los guarda en orden y el listado muestra el último', async () => {
  const ruta = `/conversaciones/${idConvAna}/mensajes`;
  assert.equal((await api.pedir('POST', ruta, { token: a.token, cuerpo: { texto: '   ' } })).estado, 400);
  assert.equal((await api.pedir('POST', ruta, { token: a.token, cuerpo: { texto: 42 } })).estado, 400);
  assert.equal((await api.pedir('POST', ruta, { token: a.token, cuerpo: { texto: 'x'.repeat(2001) } })).estado, 400);

  // Las dos conversaciones pasan a ser "de ayer"; así la de Beto (id mayor) quedaría arriba si
  // el orden fuera por id, y se ve que lo que manda es la última actividad.
  const ayer = new Date(Date.now() - 24 * 60 * 60 * 1000);
  await Conversacion.update({ fechaCreacion: ayer }, { where: { id: [idConvAna, idConvBeto] } });

  const primero = await api.pedir('POST', ruta, { token: a.token, cuerpo: { texto: '  Hola Ana  ' } });
  assert.equal(primero.estado, 201);
  assert.equal(primero.cuerpo.texto, 'Hola Ana');
  assert.equal(primero.cuerpo.esPropio, true);
  await api.pedir('POST', ruta, { token: a.token, cuerpo: { texto: '¿Cómo va?' } });

  const mensajes = await api.pedir('GET', ruta, { token: a.token });
  assert.equal(mensajes.estado, 200);
  assert.deepEqual(mensajes.cuerpo.map((m) => m.texto), ['Hola Ana', '¿Cómo va?']);

  const lista = await api.pedir('GET', '/conversaciones', { token: a.token });
  assert.deepEqual(lista.cuerpo.map((c) => c.id), [idConvAna, idConvBeto]);
  assert.equal(lista.cuerpo[0].ultimoMensaje, '¿Cómo va?');
  assert.equal(lista.cuerpo[1].ultimoMensaje, null);
  assert.ok(new Date(lista.cuerpo[0].ultimaActividad) > new Date(lista.cuerpo[1].ultimaActividad));
});

test('estado: valida el valor y una conversación cerrada no acepta mensajes (409)', async () => {
  const ruta = `/conversaciones/${idConvAna}/estado`;
  assert.equal((await api.pedir('PATCH', ruta, { token: a.token, cuerpo: { estado: 'archivado' } })).estado, 400);

  const cerrada = await api.pedir('PATCH', ruta, { token: a.token, cuerpo: { estado: 'cerrado' } });
  assert.equal(cerrada.estado, 200);
  assert.equal(cerrada.cuerpo.estado, 'cerrado');

  const enviar = await api.pedir('POST', `/conversaciones/${idConvAna}/mensajes`, { token: a.token, cuerpo: { texto: 'Hola?' } });
  assert.equal(enviar.estado, 409);

  // Se puede reabrir.
  await api.pedir('PATCH', ruta, { token: a.token, cuerpo: { estado: 'en-curso' } });
  const otra = await api.pedir('POST', `/conversaciones/${idConvAna}/mensajes`, { token: a.token, cuerpo: { texto: 'Retomamos' } });
  assert.equal(otra.estado, 201);
});

test('aislamiento: otro usuario no ve ni toca la conversación (404) y su lista está vacía', async () => {
  const id = idConvAna;
  assert.equal((await api.pedir('GET', `/conversaciones/${id}`, { token: b.token })).estado, 404);
  assert.equal((await api.pedir('GET', `/conversaciones/${id}/mensajes`, { token: b.token })).estado, 404);
  assert.equal((await api.pedir('POST', `/conversaciones/${id}/mensajes`, { token: b.token, cuerpo: { texto: 'intruso' } })).estado, 404);
  assert.equal((await api.pedir('PATCH', `/conversaciones/${id}/estado`, { token: b.token, cuerpo: { estado: 'cerrado' } })).estado, 404);
  assert.deepEqual((await api.pedir('GET', '/conversaciones', { token: b.token })).cuerpo, []);

  // Y el dueño la sigue viendo intacta.
  const propia = await api.pedir('GET', `/conversaciones/${id}`, { token: a.token });
  assert.equal(propia.cuerpo.estado, 'en-curso');
  assert.equal(propia.cuerpo.ultimoMensaje, 'Retomamos');
});

test('id inválido en la URL da 400', async () => {
  assert.equal((await api.pedir('GET', '/conversaciones/abc', { token: a.token })).estado, 400);
  assert.equal((await api.pedir('GET', '/conversaciones/0/mensajes', { token: a.token })).estado, 400);
});

test('borrar el cliente borra su conversación y sus mensajes en cascada', async () => {
  assert.equal((await api.pedir('DELETE', `/clientes/${clienteAna}`, { token: a.token })).estado, 204);
  assert.equal((await api.pedir('GET', `/conversaciones/${idConvAna}`, { token: a.token })).estado, 404);
  assert.equal(await Conversacion.count({ where: { id: idConvAna } }), 0);
});

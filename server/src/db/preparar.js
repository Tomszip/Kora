// Deja la base lista para usar: la crea si no existe, crea las tablas a partir de los modelos y
// carga los datos mínimos (temas y configuración). La usa el script "npm run preparar-base" y la
// va a usar el instalador. Se puede correr varias veces sin romper nada.
const mysql = require('mysql2/promise');
const { db } = require('../config/entorno');
const { sequelize, Tema, Configuracion } = require('../models');

// Los tres temas que existen en el frontend (cada uno es un archivo CSS que redefine los tokens).
const TEMAS_INICIALES = [
  { nombre: 'Claro', archivoCss: 'tema-claro.css', activo: true },
  { nombre: 'Oscuro', archivoCss: 'tema-oscuro.css', activo: false },
  { nombre: 'Alto contraste', archivoCss: 'tema-alto-contraste.css', activo: false },
];

async function crearBaseSiNoExiste() {
  // Sequelize necesita que la base exista para conectarse, así que este paso se hace con mysql2
  // directo, conectando al servidor sin elegir base. El nombre va entre backticks y viene del
  // .env (no de un usuario del sitio), por eso no hay riesgo de inyección.
  const conexion = await mysql.createConnection({
    host: db.host,
    port: db.puerto,
    user: db.usuario,
    password: db.clave,
  });
  await conexion.query(
    `CREATE DATABASE IF NOT EXISTS \`${db.nombre}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conexion.end();
}

async function prepararBase() {
  await crearBaseSiNoExiste();

  // sync() crea las tablas que falten, en orden de dependencias (primero temas y usuarios, después
  // lo que los referencia). No modifica las que ya existen: así nunca borra datos. Si un modelo
  // cambia, la tabla hay que migrarla a mano (o borrarla en desarrollo y volver a correr esto).
  await sequelize.sync();

  // findOrCreate busca por "where" y solo inserta si no lo encuentra: correrlo dos veces no
  // duplica los temas.
  for (const tema of TEMAS_INICIALES) {
    await Tema.findOrCreate({ where: { nombre: tema.nombre }, defaults: tema });
  }

  const temaClaro = await Tema.findOne({ where: { nombre: 'Claro' } });
  await Configuracion.findOrCreate({
    where: { id: 1 },
    defaults: { id: 1, nombreSitio: 'Kora', temaActivoId: temaClaro.id, instalado: false },
  });
}

module.exports = { prepararBase };

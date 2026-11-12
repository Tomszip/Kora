// Una sola instancia de Sequelize para toda la app: mantiene un pool de conexiones abiertas que
// se reusan entre requests, en lugar de abrir y cerrar una conexión por pedido como hacía PHP.
const { Sequelize } = require('sequelize');
const { db } = require('../config/entorno');

const sequelize = new Sequelize(db.nombre, db.usuario, db.clave, {
  host: db.host,
  port: db.puerto,
  dialect: 'mysql',
  // Argentina no tiene horario de verano: un desfase fijo alcanza para que las fechas que guarda
  // Sequelize coincidan con las que se muestran (en PW1 hubo que corregir lo mismo en PHP).
  timezone: '-03:00',
  // Sin esto, cada consulta se imprime en consola. Se puede activar para depurar.
  logging: false,
  define: {
    // Las tablas ya tienen sus propias columnas de fecha (fecha_creacion, fecha_registro...):
    // no queremos que Sequelize agregue createdAt/updatedAt por su cuenta.
    timestamps: false,
    // Nombres de columna en snake_case, como en el esquema de PW1.
    underscored: true,
    // Usa el nombre del modelo tal cual como nombre de tabla. Sin esto Sequelize lo pluraliza en
    // inglés: "configuracion" pasaría a ser la tabla "configuracions".
    freezeTableName: true,
    charset: 'utf8mb4',
    collate: 'utf8mb4_unicode_ci',
  },
});

module.exports = sequelize;

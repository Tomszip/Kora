const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

// Cada mensaje de una conversación con un cliente. Se borran en cascada con su conversación
// (Conversacion.hasMany(Mensaje) con onDelete CASCADE, en models/index.js).
const Mensaje = sequelize.define('mensajes', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  conversacionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  texto: { type: DataTypes.TEXT, allowNull: false },
  // true si lo escribió el usuario del sistema, false si es lo que dijo el cliente.
  esPropio: { type: DataTypes.BOOLEAN, allowNull: false },
  fechaCreacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
});

module.exports = Mensaje;

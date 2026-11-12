const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

const Mensaje = sequelize.define('mensajes', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  conversacionId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  texto: { type: DataTypes.TEXT, allowNull: false },
  // true si lo escribió el usuario del sistema, false si es lo que dijo el cliente.
  esPropio: { type: DataTypes.BOOLEAN, allowNull: false },
  fechaCreacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
});

module.exports = Mensaje;

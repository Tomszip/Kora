const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

// Registro de la atención a un cliente. Es de un solo lado: los clientes no tienen cuenta en el
// sistema (ver "Problemas conocidos" en el README).
const Conversacion = sequelize.define('conversaciones', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  clienteId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  usuarioId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  estado: { type: DataTypes.ENUM('nuevo', 'en-curso', 'cerrado'), allowNull: false, defaultValue: 'nuevo' },
  fechaCreacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
});

module.exports = Conversacion;

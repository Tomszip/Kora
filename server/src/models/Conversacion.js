const { DataTypes } = require('sequelize');
const sequelize = require('../db/conexion');

// Registro de la atención a un cliente. Es de un solo lado: los clientes no tienen cuenta en el
// sistema (ver "Problemas conocidos" en el README).
const Conversacion = sequelize.define('conversaciones', {
  id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
  // Un solo hilo por cliente. En PW1 lo garantizaba solo el código (buscar antes de insertar);
  // el índice único hace que la base lo garantice también, aunque lleguen dos pedidos a la vez.
  clienteId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, unique: 'uq_conversaciones_cliente' },
  usuarioId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
  estado: { type: DataTypes.ENUM('nuevo', 'en-curso', 'cerrado'), allowNull: false, defaultValue: 'nuevo' },
  fechaCreacion: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
});

module.exports = Conversacion;

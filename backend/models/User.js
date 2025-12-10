import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const User = sequelize.define('User', {
  // Model attributes are defined here
  // 'id' is created automatically by Sequelize

  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true, // Ensure emails are unique [cite: 125]
    validate: {
      isEmail: true, // Add validation for email format
    }
  },
  password_hash: {
    type: DataTypes.STRING,
    allowNull: false, // This will store the hashed password [cite: 127]
  }
  // 'created_at' and 'updated_at' fields are added automatically
  // by Sequelize by default.
}, {
  // Other model options go here
  tableName: 'users', // Explicitly define the table name 
  timestamps: true, // This enables 'created_at' and 'updated_at'
});

export default User;
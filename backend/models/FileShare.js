import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const FileShare = sequelize.define('FileShare', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  permission: {
    type: DataTypes.ENUM('view', 'edit'),
    defaultValue: 'view',
    allowNull: false,
  },
  // Foreign Keys (file_id, shared_with_user_id) are added by associations
}, {
  tableName: 'file_shares',
  timestamps: true,
});

export default FileShare;
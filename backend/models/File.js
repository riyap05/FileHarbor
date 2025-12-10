import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const File = sequelize.define('File', {
  id: {
    type: DataTypes.UUID, // Using UUID as per URS [cite: 130]
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  mime_type: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  size: {
    type: DataTypes.BIGINT, // Use BIGINT for file sizes in bytes [cite: 135]
    allowNull: false,
  },
  is_deleted: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false,
  },
  // Associations will be added soon:
  // owner_id (FK -> users.id) [cite: 131]
  // current_version_id (FK -> file_versions.id) [cite: 133]

}, {
  tableName: 'files',
  timestamps: true, // 'created_at' and 'updated_at' [cite: 136, 137]
});

export default File;
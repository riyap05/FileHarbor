import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const FileVersion = sequelize.define('FileVersion', {
  id: {
    type: DataTypes.UUID, // Using UUID as per URS [cite: 140]
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  version_number: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  storage_key: {
    type: DataTypes.STRING, // This is the path in MinIO [cite: 143]
    allowNull: false,
  },
  size: {
    type: DataTypes.BIGINT,
    allowNull: false,
  },
  checksum: {
    type: DataTypes.STRING, // SHA-256 [cite: 145]
    allowNull: false,
  },
  // Associations will be added soon:
  // file_id (FK -> files.id) [cite: 141]

}, {
  tableName: 'file_versions',
  timestamps: true, // 'created_at' [cite: 146]
  updatedAt: false, // URS only specifies created_at
});

export default FileVersion;
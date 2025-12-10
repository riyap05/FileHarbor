import { DataTypes } from 'sequelize';
import sequelize from '../config/database.js';

const FileChunk = sequelize.define('FileChunk', {
  id: {
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  },
  chunk_index: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  storage_key: {
    type: DataTypes.STRING, // The path to this chunk in MinIO
    allowNull: false,
  },
  checksum: {
    type: DataTypes.STRING, // SHA-256 of the chunk
    allowNull: false,
  },
  // 'upload_id' / 'file_id' will be added as a foreign key

}, {
  tableName: 'file_chunks',
  timestamps: true, // 'uploaded_at'
  updatedAt: false,
});

export default FileChunk;
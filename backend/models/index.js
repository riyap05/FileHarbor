import sequelize from '../config/database.js';
import User from './User.js';
import File from './File.js';
import FileVersion from './FileVersion.js';
import FileChunk from './FileChunk.js';
import FileShare from './FileShare.js'; // <--- Import the new model

// --- Define Relationships ---

// 1. User <-> File
User.hasMany(File, { foreignKey: 'owner_id' });
File.belongsTo(User, { foreignKey: 'owner_id' });

// 2. File <-> FileVersion
File.hasMany(FileVersion, { foreignKey: 'file_id' });
FileVersion.belongsTo(File, { foreignKey: 'file_id' });
File.belongsTo(FileVersion, { as: 'CurrentVersion', foreignKey: 'current_version_id', constraints: false });

// 3. File <-> FileChunk
File.hasMany(FileChunk, { foreignKey: 'file_id' });
FileChunk.belongsTo(File, { foreignKey: 'file_id' });

// 4. File <-> FileShare (Sharing logic)
File.hasMany(FileShare, { foreignKey: 'file_id' });
FileShare.belongsTo(File, { foreignKey: 'file_id' });

// 5. User <-> FileShare
User.hasMany(FileShare, { foreignKey: 'shared_with_user_id' });
FileShare.belongsTo(User, { as: 'SharedWith', foreignKey: 'shared_with_user_id' });

// Export everything
export {
  sequelize,
  User,
  File,
  FileVersion,
  FileChunk,
  FileShare // <--- Export it
};
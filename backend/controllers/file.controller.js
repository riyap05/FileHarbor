import { User, File, FileVersion, sequelize, FileChunk, FileShare } from '../models/index.js';
import minioClient from '../config/minioClient.js';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import AsyncLock from 'async-lock';
import * as Minio from 'minio';

const lock = new AsyncLock();
const BUCKET_NAME = process.env.MINIO_BUCKET_NAME;

// POST /api/files/upload/initiate
export const initiateUpload = async (req, res) => {
  const userId = req.user.id; 
  const { name, size, mimeType } = req.body;

  if (!name || !size || !mimeType) return res.status(400).json({ message: 'Missing file metadata.' });

  try {
    let file = await File.findOne({ where: { owner_id: userId, name: name, is_deleted: false } });

    if (file) {
      console.log(`File exists. Reusing ID ${file.id} for new version.`);
      await FileChunk.destroy({ where: { file_id: file.id } });
    } else {
      file = await File.create({ name, size: parseInt(size, 10), mime_type: mimeType, owner_id: userId });
    }
    res.status(201).json({ uploadId: file.id, chunkSize: 10 * 1024 * 1024 });
  } catch (error) {
    res.status(500).json({ message: 'Server error while initiating upload.' });
  }
};

const handleDelete = async (fileId) => {
    // 1. Confirm with the user
    if (!window.confirm('Are you sure you want to delete this file?')) return;

    try {
      // 2. Call the API
      await client.delete(`/files/${fileId}`);

      // 3. Optimistic Update: Remove it from the screen immediately
      // This makes the UI feel instant, even before the server responds
      setFiles(prevFiles => prevFiles.filter(f => f.id !== fileId));
      
    } catch (error) {
      console.error('Delete failed:', error);
      alert('Failed to delete file.');
    }
  };

// PUT /api/files/upload/:uploadId/chunk
export const uploadChunk = async (req, res) => {
  try {
    const { uploadId } = req.params;
    const chunkIndex = req.headers['x-chunk-index'];
    const clientChecksum = req.headers['x-chunk-checksum'];
    const chunkBuffer = req.body;

    if (chunkIndex == null || !clientChecksum || !chunkBuffer || chunkBuffer.length === 0) {
      return res.status(400).json({ message: 'Missing chunk data.' });
    }

    const serverChecksum = crypto.createHash('sha256').update(chunkBuffer).digest('hex');
    if (serverChecksum !== clientChecksum) return res.status(400).json({ message: 'Checksum mismatch.' });

    const file = await File.findByPk(uploadId);
    if (!file || file.owner_id !== req.user.id) return res.status(403).json({ message: 'Forbidden.' });

    const storageKey = `${uploadId}/chunk-${chunkIndex}`;
    await minioClient.putObject(BUCKET_NAME, storageKey, chunkBuffer);

    await FileChunk.create({ file_id: uploadId, chunk_index: parseInt(chunkIndex, 10), storage_key: storageKey, checksum: serverChecksum });
    res.status(200).json({ message: 'Chunk uploaded' });
  } catch (error) {
    res.status(500).json({ message: 'Server error during chunk upload.' });
  }
};

// POST /api/files/upload/:uploadId/complete
export const completeUpload = async (req, res) => {
  const { uploadId } = req.params;
  const { finalChecksum } = req.body;
  if (!finalChecksum) return res.status(400).json({ message: 'Missing checksum.' });

  await lock.acquire(uploadId, async () => {
    try {
      const file = await File.findOne({ where: { id: uploadId, owner_id: req.user.id } });
      if (!file) return res.status(404).json({ message: 'File not found.' });

      const chunks = await FileChunk.findAll({ where: { file_id: uploadId }, order: [['chunk_index', 'ASC']] });
      if (chunks.length === 0) return res.status(400).json({ message: 'No chunks found.' });

      const newVersionStorageKey = `versions/${uuidv4()}`;
      const sourceOptionsList = chunks.map(c => new Minio.CopySourceOptions({ Bucket: BUCKET_NAME, Object: c.storage_key }));
      const destOption = new Minio.CopyDestinationOptions({ Bucket: BUCKET_NAME, Object: newVersionStorageKey });
      
      await minioClient.composeObject(destOption, sourceOptionsList);
      const newObjectStat = await minioClient.statObject(BUCKET_NAME, newVersionStorageKey);

      const transaction = await sequelize.transaction();
      try {
        const newVersionNumber = (await FileVersion.count({ where: { file_id: uploadId } })) + 1;
        const newVersion = await FileVersion.create({
          file_id: uploadId, version_number: newVersionNumber, storage_key: newVersionStorageKey, size: newObjectStat.size, checksum: finalChecksum
        }, { transaction });

        file.current_version_id = newVersion.id;
        file.size = newObjectStat.size;
        file.is_deleted = false;
        await file.save({ transaction });
        await FileChunk.destroy({ where: { file_id: uploadId } }, { transaction });
        await transaction.commit();

        req.io.emit('file:uploaded', { message: 'New file available', fileId: file.id, userId: req.user.id });
        res.status(200).json({ message: 'Upload complete', fileId: file.id });
      } catch (dbError) {
        await transaction.rollback();
        try { await minioClient.removeObject(BUCKET_NAME, newVersionStorageKey); } catch(e) {}
        res.status(500).json({ message: 'Database error.' });
      }
    } catch (error) {
      res.status(500).json({ message: 'Server error.' });
    }
  });
};

// GET /api/files (UPDATED FOR SHARING)
export const listFiles = async (req, res) => {
  try {
    const userId = req.user.id;

    // 1. Owned Files
    const ownedFiles = await File.findAll({
      where: { owner_id: userId, is_deleted: false },
      include: [{ model: User, attributes: ['name', 'email'] }]
    });

    // 2. Shared Files (New Logic)
    const sharedRecords = await FileShare.findAll({
      where: { shared_with_user_id: userId },
      include: [{
          model: File,
          where: { is_deleted: false },
          include: [{ model: User, attributes: ['name', 'email'] }]
      }]
    });

    const sharedFiles = sharedRecords.map(record => {
      const fileJson = record.File.toJSON();
      fileJson.shared = true;
      fileJson.permission = record.permission;
      fileJson.ownerName = record.File.User.name;
      return fileJson;
    });

    const allFiles = [...ownedFiles.map(f => f.toJSON()), ...sharedFiles];
    allFiles.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json(allFiles);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error listing files.' });
  }
};

// POST /api/files/:fileId/share (NEW)
export const shareFile = async (req, res) => {
  try {
    const { fileId } = req.params;
    const { email, permission } = req.body; 
    const ownerId = req.user.id;

    // 1. Verify ownership
    const file = await File.findOne({ where: { id: fileId, owner_id: ownerId } });
    if (!file) return res.status(404).json({ message: 'File not found or access denied.' });

    // 2. Find target user
    const targetUser = await User.findOne({ where: { email } });
    if (!targetUser) return res.status(404).json({ message: 'User with that email not found.' });

    if (targetUser.id === ownerId) return res.status(400).json({ message: 'Cannot share with yourself.' });

    // 3. Create Share
    const [share, created] = await FileShare.findOrCreate({
      where: { file_id: file.id, shared_with_user_id: targetUser.id },
      defaults: { permission: permission || 'view' }
    });

    if (!created) {
      share.permission = permission || 'view';
      await share.save();
    }

    // 4. Notify recipient
    req.io.emit('file:shared', { message: `File shared with you: ${file.name}`, recipientId: targetUser.id, fileId: file.id });

    res.json({ message: `Shared with ${targetUser.name}` });
  } catch (error) {
    res.status(500).json({ message: 'Server error during share.' });
  }
};

// ... (Download, Delete, Versioning functions remain, I'll keep them concise for space, but ensure they are here)

export const downloadFile = async (req, res) => { /* Same as before */ 
    try {
        const { fileId } = req.params;
        let file = await File.findOne({ where: { id: fileId } });
        if (!file) return res.status(404).json({ message: 'File not found.' });
        
        // Simple permission check (Owner OR Share)
        if (file.owner_id !== req.user.id) {
            const share = await FileShare.findOne({ where: { file_id: fileId, shared_with_user_id: req.user.id }});
            if (!share) return res.status(403).json({ message: 'Access denied.' });
        }
        const currentVersion = await FileVersion.findByPk(file.current_version_id);
        const dataStream = await minioClient.getObject(BUCKET_NAME, currentVersion.storage_key);
        res.setHeader('Content-Type', file.mime_type);
        res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
        dataStream.pipe(res);
    } catch(e) { res.status(500).json({message: 'Error downloading'}); }
};

// DELETE /api/files/:fileId
export const deleteFile = async (req, res) => {
  try {
    const { fileId } = req.params;
    const userId = req.user.id;

    // 1. Find the file and verify ownership
    const file = await File.findOne({ 
      where: { id: fileId, owner_id: userId } 
    });
    
    if (!file) {
      return res.status(404).json({ message: 'File not found or access denied.' });
    }

    // 2. Perform "Soft Delete"
    // We do NOT destroy the record. We just flag it as deleted.
    file.is_deleted = true;
    await file.save();

    // 3. Send Real-time Notification
    // This tells other tabs (and shared users) to remove it from their list instantly.
    if (req.io) {
      req.io.emit('file:deleted', {
        message: 'File deleted',
        fileId: file.id,
        userId: userId
      });
    }

    res.json({ message: 'File deleted successfully.' });

  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ message: 'Server error during deletion.' });
  }
};

export const getFileVersions = async (req, res) => { /* Same as before */
    try {
        const versions = await FileVersion.findAll({ where: { file_id: req.params.fileId }, order: [['version_number', 'DESC']] });
        res.json(versions);
    } catch(e) { res.status(500).json({message: 'Error'}); }
};

export const restoreVersion = async (req, res) => { /* Same as before */
    try {
        const file = await File.findOne({ where: { id: req.params.fileId, owner_id: req.user.id } });
        const v = await FileVersion.findOne({ where: { id: req.params.versionId } });
        if(file && v) { file.current_version_id = v.id; file.size = v.size; await file.save(); res.json({message: 'Restored'}); }
        else { res.status(404).json({message: 'Not found'}); }
    } catch(e) { res.status(500).json({message: 'Error'}); }
};

export const downloadFileVersion = async (req, res) => { /* Same as before */
    try {
         const file = await File.findOne({ where: { id: req.params.fileId } });
         const v = await FileVersion.findOne({ where: { id: req.params.versionId } });
         const dataStream = await minioClient.getObject(BUCKET_NAME, v.storage_key);
         res.setHeader('Content-Type', file.mime_type);
         res.setHeader('Content-Disposition', `attachment; filename="${file.name}-v${v.version_number}"`);
         dataStream.pipe(res);
    } catch(e) { res.status(500).json({message: 'Error'}); }
};


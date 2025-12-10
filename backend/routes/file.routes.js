import { Router } from 'express';
import express from 'express';
import { 
  initiateUpload, uploadChunk, completeUpload, 
  listFiles, downloadFile, deleteFile, 
  getFileVersions, restoreVersion, downloadFileVersion, 
  shareFile // <--- Critical Import
} from '../controllers/file.controller.js';
import { protect } from '../middleware/auth.middleware.js';

const router = Router();
const rawBodyParser = express.raw({ type: 'application/octet-stream', limit: '15mb' });

// Uploads
router.post('/upload/initiate', protect, initiateUpload);
router.put('/upload/:uploadId/chunk', protect, rawBodyParser, uploadChunk);
router.post('/upload/:uploadId/complete', protect, completeUpload);

// Management
router.get('/', protect, listFiles);
router.get('/:fileId/download', protect, downloadFile);
router.delete('/:fileId', protect, deleteFile);

// Versioning
router.get('/:fileId/versions', protect, getFileVersions);
router.post('/:fileId/versions/:versionId/restore', protect, restoreVersion);
router.get('/:fileId/versions/:versionId/download', protect, downloadFileVersion);

// Sharing
router.post('/:fileId/share', protect, shareFile);

export default router;
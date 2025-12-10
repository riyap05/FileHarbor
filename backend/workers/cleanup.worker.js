import { Worker } from 'bullmq';
import { redisConnection } from '../config/redisConnection.js';
import { File, FileVersion, FileChunk, sequelize } from '../models/index.js';
import minioClient from '../config/minioClient.js';
import { Op } from 'sequelize';

const BUCKET_NAME = process.env.MINIO_BUCKET_NAME;

const cleanupWorker = new Worker('CleanupQueue', async (job) => {
  console.log('🧹 [Cleanup Job] Starting daily cleanup...');

  try {
    // A. Calculate date 30 days ago
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // B. Find files soft-deleted BEFORE that date
    const oldDeletedFiles = await File.findAll({
      where: {
        is_deleted: true,
        updatedAt: { [Op.lt]: thirtyDaysAgo }
      }
    });

    console.log(`🧹 [Cleanup Job] Found ${oldDeletedFiles.length} files to delete.`);

    for (const file of oldDeletedFiles) {
      // C. Find all versions
      const versions = await FileVersion.findAll({ where: { file_id: file.id } });

      // D. Delete from MinIO
      for (const version of versions) {
        try {
          await minioClient.removeObject(BUCKET_NAME, version.storage_key);
        } catch (err) {
          console.error(`Failed to remove MinIO object ${version.storage_key}:`, err.message);
        }
      }

      // E. Delete DB Records
      await FileVersion.destroy({ where: { file_id: file.id } });
      await FileChunk.destroy({ where: { file_id: file.id } });
      await file.destroy(); // Hard delete
      console.log(`   - Permanently deleted file ID: ${file.id}`);
    }

    console.log('🧹 [Cleanup Job] Cleanup complete.');

  } catch (error) {
    console.error('❌ [Cleanup Job] Error:', error);
  }
}, { connection: redisConnection });

export default cleanupWorker;
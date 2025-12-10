import { Worker } from 'bullmq';
import { redisConnection } from '../config/redisConnection.js';
import { FileChunk, sequelize } from '../models/index.js';
import minioClient from '../config/minioClient.js';
import { QueryTypes } from 'sequelize';

const BUCKET_NAME = process.env.MINIO_BUCKET_NAME;

const dedupWorker = new Worker('DedupeQueue', async (job) => {
  console.log('🔍 [Dedupe Job] Starting deduplication scan...');

  try {
    // 1. Find checksums that appear more than once (potential duplicates)
    // We use raw SQL for performance here because grouping in Sequelize can be verbose
    const duplicates = await sequelize.query(`
      SELECT checksum, COUNT(*) as count 
      FROM file_chunks 
      GROUP BY checksum 
      HAVING COUNT(*) > 1
    `, { type: QueryTypes.SELECT });

    console.log(`🔍 [Dedupe Job] Found ${duplicates.length} groups of duplicate chunks.`);

    for (const group of duplicates) {
      const checksum = group.checksum;

      // 2. Get all chunks with this checksum, ordered by creation (oldest first)
      const chunks = await FileChunk.findAll({
        where: { checksum },
        order: [['createdAt', 'ASC']]
      });

      // The first one is the "Master" (we keep this physical object)
      const masterChunk = chunks[0];
      const masterKey = masterChunk.storage_key;

      // The rest are "Redundant" (we will point them to Master and delete their objects)
      const redundantChunks = chunks.slice(1);

      for (const chunk of redundantChunks) {
        // Skip if it's already pointing to the master key (already deduped)
        if (chunk.storage_key === masterKey) continue;

        const oldKey = chunk.storage_key;

        // A. Update DB to point to the Master Key
        chunk.storage_key = masterKey;
        await chunk.save();

        // B. Delete the physical object for this redundant chunk
        // (Only if the old key is different from master key, to be safe)
        if (oldKey !== masterKey) {
            try {
            await minioClient.removeObject(BUCKET_NAME, oldKey);
            console.log(`   - Deduped: Removed object ${oldKey}, now points to ${masterKey}`);
            } catch (err) {
            console.error(`   - Failed to remove MinIO object ${oldKey}:`, err.message);
            }
        }
      }
    }

    console.log('🔍 [Dedupe Job] Deduplication complete.');

  } catch (error) {
    console.error('❌ [Dedupe Job] Error:', error);
  }
}, { connection: redisConnection });

export default dedupWorker;
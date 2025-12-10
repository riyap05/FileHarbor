import * as Minio from 'minio'; // <--- CHANGED: Import entire namespace
import dotenv from 'dotenv';

dotenv.config();

// Use Minio.Client instead of just Client
const minioClient = new Minio.Client({
  endPoint: process.env.MINIO_ENDPOINT,
  port: parseInt(process.env.MINIO_PORT, 10),
  useSSL: false,
  accessKey: process.env.MINIO_ACCESS_KEY,
  secretKey: process.env.MINIO_SECRET_KEY,
});

export default minioClient;
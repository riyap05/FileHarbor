import React, { useState } from 'react';
import client from '../api/axiosClient';
import CryptoJS from 'crypto-js';

function FileUpload({ onUploadSuccess }) {
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setStatus('');
      setProgress(0);
    }
  };

  // Helper to read a chunk/file as an ArrayBuffer for hashing
  const readFileAsArrayBuffer = (blob) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
  };

  // Helper to calculate SHA-256 hash of an ArrayBuffer
  const calculateChecksum = (arrayBuffer) => {
    const wordArray = CryptoJS.lib.WordArray.create(arrayBuffer);
    return CryptoJS.SHA256(wordArray).toString();
  };

  const handleUpload = async () => {
    if (!file) return;
    setIsUploading(true);
    setStatus('Initializing upload...');

    try {
      // 1. Initiate Upload
      const initResponse = await client.post('/files/upload/initiate', {
        name: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
      });

      const { uploadId, chunkSize } = initResponse.data;
      
      // 2. Upload Chunks
      const totalChunks = Math.ceil(file.size / chunkSize);
      let chunkIndex = 0;

      // We also need the hash of the ENTIRE file for the 'complete' step.
      // For very large files, we'd do this incrementally, but for now we'll hash the whole file.
      setStatus('Calculating file hash...');
      const fullFileBuffer = await readFileAsArrayBuffer(file);
      const finalChecksum = calculateChecksum(fullFileBuffer);

      setStatus('Uploading chunks...');

      while (chunkIndex < totalChunks) {
        const start = chunkIndex * chunkSize;
        const end = Math.min(start + chunkSize, file.size);
        const chunkBlob = file.slice(start, end);

        // Calculate chunk hash
        const chunkBuffer = await readFileAsArrayBuffer(chunkBlob);
        const chunkHash = calculateChecksum(chunkBuffer);

        // Upload the chunk (sending raw binary data)
        await client.put(`/files/upload/${uploadId}/chunk`, chunkBlob, {
          headers: {
            'Content-Type': 'application/octet-stream',
            'x-chunk-index': chunkIndex,
            'x-chunk-checksum': chunkHash,
          },
        });

        // Update progress UI
        chunkIndex++;
        const percent = Math.round((chunkIndex / totalChunks) * 100);
        setProgress(percent);
      }

      // 3. Complete Upload
      setStatus('Finalizing...');
      await client.post(`/files/upload/${uploadId}/complete`, {
        finalChecksum: finalChecksum,
      });

      setStatus('Upload complete!');
      setIsUploading(false);
      setFile(null); // Reset file input
      
      // Notify parent component to refresh the file list
      if (onUploadSuccess) onUploadSuccess();

    } catch (error) {
      console.error(error);
      setStatus(`Error: ${error.response?.data?.message || error.message}`);
      setIsUploading(false);
    }
  };

  return (
    <div style={{ border: '1px dashed #ccc', padding: '20px', marginBottom: '20px' }}>
      <h3>Upload New File</h3>
      <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
        <input type="file" onChange={handleFileChange} disabled={isUploading} />
        <button onClick={handleUpload} disabled={!file || isUploading}>
          {isUploading ? 'Uploading...' : 'Upload'}
        </button>
      </div>

      {/* Progress Bar */}
      {isUploading && (
        <div style={{ width: '100%', height: '10px', background: '#eee', marginTop: '10px' }}>
          <div
            style={{
              width: `${progress}%`,
              height: '100%',
              background: '#4caf50',
              transition: 'width 0.2s',
            }}
          />
        </div>
      )}
      
      {/* Status Message */}
      {status && <p style={{ marginTop: '10px', fontSize: '14px' }}>{status}</p>}
    </div>
  );
}

export default FileUpload;
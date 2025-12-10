import React, { useEffect, useState } from 'react';
import client from '../api/axiosClient';
import VersionHistory from './VersionHistory';
import FileShareModal from './FileShareModal'; // Import Share Modal

function FileList({ refreshTrigger }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState(null); // History
  const [fileToShare, setFileToShare] = useState(null);   // Sharing

  const fetchFiles = async () => {
    try {
      const response = await client.get('/files');
      setFiles(response.data);
    } catch (error) { console.error(error); } finally { setLoading(false); }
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

  useEffect(() => { fetchFiles(); }, [refreshTrigger]);

  const handleDownload = async (file) => {
    try {
      const response = await client.get(`/files/${file.id}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url; link.setAttribute('download', file.name);
      document.body.appendChild(link); link.click(); link.parentNode.removeChild(link);
    } catch (error) { alert('Download failed'); }
  };

  if (loading) return <p>Loading...</p>;
  if (files.length === 0) return <p>No files found.</p>;

  return (
    <div style={{ marginTop: '20px' }}>
      <h3>My Files</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
        <thead>
          <tr style={{ borderBottom: '2px solid #ddd' }}>
            <th style={{ padding: '10px' }}>Name</th>
            <th style={{ padding: '10px' }}>Size</th>
            <th style={{ padding: '10px' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {files.map((file) => (
            <tr key={file.id} style={{ borderBottom: '1px solid #eee' }}>
              <td style={{ padding: '10px' }}>
                {file.name}
                {file.shared && <span style={{ marginLeft: '8px', fontSize: '11px', background: '#e3f2fd', color: '#1976d2', padding: '2px 4px' }}>Shared by {file.ownerName}</span>}
              </td>
              <td style={{ padding: '10px' }}>{file.size} B</td>
              <td style={{ padding: '10px', display: 'flex', gap: '10px' }}>
                <button onClick={() => handleDownload(file)}>Download</button>
                <button onClick={() => setSelectedFile(file)}>History</button>
                <button onClick={() => setFileToShare(file)} style={{ background: '#2196F3', color: 'white', border: 'none' }}>Share</button>
              </td>
              <td>
                <button 
                    onClick={() => handleDelete(file.id)}
                    style={{ 
                        padding: '5px 10px', 
                        cursor: 'pointer', 
                        background: '#ff4444', 
                        color: 'white', 
                        border: 'none', 
                        borderRadius: '4px' 
                    }}
                    >
                    Delete
                    </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {selectedFile && <VersionHistory fileId={selectedFile.id} currentVersionId={selectedFile.current_version_id} onClose={() => setSelectedFile(null)} onRestoreSuccess={() => { setSelectedFile(null); fetchFiles(); }} />}
      {fileToShare && <FileShareModal file={fileToShare} onClose={() => setFileToShare(null)} />}
    </div>
  );
}
export default FileList;
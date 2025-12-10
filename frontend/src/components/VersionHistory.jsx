import React, { useEffect, useState } from 'react';
import client from '../api/axiosClient';

function VersionHistory({ fileId, currentVersionId, onClose, onRestoreSuccess }) {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchVersions = async () => {
      try {
        const response = await client.get(`/files/${fileId}/versions`);
        setVersions(response.data);
      } catch (error) {
        console.error('Error fetching versions:', error);
      } finally {
        setLoading(false);
      }
    };

    if (fileId) fetchVersions();
  }, [fileId]);

  const handleRestore = async (version) => {
    if (!window.confirm(`Are you sure you want to restore Version ${version.version_number}?`)) return;

    try {
      await client.post(`/files/${fileId}/versions/${version.id}/restore`);
      alert(`Successfully restored to Version ${version.version_number}`);
      onRestoreSuccess(); 
    } catch (error) {
      console.error('Restore failed:', error);
      alert('Failed to restore version.');
    }
  };

  const handleDownload = async (version) => {
    try {
      const response = await client.get(`/files/${fileId}/versions/${version.id}/download`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `file-v${version.version_number}`); 
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (error) {
      console.error('Download failed:', error);
      alert('Failed to download version.');
    }
  };

  const formatSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
    }}>
      <div style={{ background: 'white', padding: '20px', borderRadius: '8px', width: '600px', maxHeight: '80vh', overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
          <h3>Version History</h3>
          <button onClick={onClose} style={{ cursor: 'pointer' }}>Close</button>
        </div>

        {loading ? <p>Loading history...</p> : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f5f5f5', textAlign: 'left' }}>
                <th style={{ padding: '8px' }}>Ver.</th>
                <th style={{ padding: '8px' }}>Date</th>
                <th style={{ padding: '8px' }}>Size</th>
                <th style={{ padding: '8px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {versions.map((v) => {
                // Determine if THIS row is the active version
                const isCurrent = v.id === currentVersionId;

                return (
                  <tr key={v.id} style={{ borderBottom: '1px solid #eee', background: isCurrent ? '#e8f5e9' : 'transparent' }}>
                    <td style={{ padding: '8px' }}>V{v.version_number}</td>
                    <td style={{ padding: '8px' }}>{new Date(v.createdAt).toLocaleString()}</td>
                    <td style={{ padding: '8px' }}>{formatSize(v.size)}</td>
                    <td style={{ padding: '8px', display: 'flex', gap: '10px' }}>
                      <button 
                        onClick={() => handleDownload(v)}
                        style={{ cursor: 'pointer', border: '1px solid #ccc', background: '#fff', borderRadius: '3px' }}
                      >
                        Download
                      </button>

                      {!isCurrent ? (
                        <button onClick={() => handleRestore(v)} style={{ cursor: 'pointer', color: 'blue', textDecoration: 'underline', border: 'none', background: 'none' }}>
                          Restore
                        </button>
                      ) : (
                        <span style={{ color: 'green', fontWeight: 'bold', fontSize: '12px', alignSelf: 'center' }}>Current</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default VersionHistory;
import React, { useState } from 'react';
import client from '../api/axiosClient';

function FileShareModal({ file, onClose }) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('');

  const handleShare = async (e) => {
    e.preventDefault();
    setStatus('Sharing...');
    try {
      await client.post(`/files/${file.id}/share`, { email, permission: 'view' });
      setStatus(`Success! Shared with ${email}`);
      setEmail('');
    } catch (error) {
      setStatus(`Error: ${error.response?.data?.message || 'Failed'}`);
    }
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
    }}>
      <div style={{ background: 'white', padding: '20px', borderRadius: '8px', width: '400px' }}>
        <h3>Share "{file.name}"</h3>
        <form onSubmit={handleShare} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <input 
            type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="User Email" required style={{ padding: '8px' }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
            <button type="button" onClick={onClose}>Close</button>
            <button type="submit" style={{ background: '#2196F3', color: 'white', border: 'none', padding: '8px' }}>Share</button>
          </div>
        </form>
        {status && <p style={{ marginTop: '10px' }}>{status}</p>}
      </div>
    </div>
  );
}
export default FileShareModal;
import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Register from './components/Register';
import FileUpload from './components/FileUpload';
import FileList from './components/FileList';
import { socket } from './api/socket';

function App() {
  const [user, setUser] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isRegistering, setIsRegistering] = useState(false);

  // 1. Auth Effect: Runs ONLY once on mount to check LocalStorage
  useEffect(() => {
    const token = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (token && savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  // 2. Socket Effect: Runs only when user.id changes
  useEffect(() => {
    // Only connect if we have a user and aren't already connected
    if (user && !socket.connected) {
      socket.connect();
    }

    function onFileUploaded(data) {
      console.log('Socket event: File Uploaded', data);
      setRefreshKey(prev => prev + 1);
    }
    
    function onFileShared(data) {
      // Only alert if the share is meant for ME
      if (user && data.recipientId === user.id) {
        alert(data.message);
        setRefreshKey(prev => prev + 1);
      }
    }

    socket.on('file:uploaded', onFileUploaded);
    socket.on('file:shared', onFileShared);

    // Cleanup: Remove listeners but keep connection alive until logout
    return () => {
      socket.off('file:uploaded', onFileUploaded);
      socket.off('file:shared', onFileShared);
    };
  }, [user?.id]); // <--- Key Fix: Depend on ID (string), not User (object)

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    socket.disconnect(); // Explicitly disconnect only on logout
    setUser(null);
    setIsRegistering(false);
  };

  const handleUploadSuccess = () => {
    alert('File uploaded successfully!'); 
    setRefreshKey(prev => prev + 1); 
  };

  return (
    <div>
      <div style={{ padding: '10px 20px', background: '#eee', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>FileHarbor</h1>
        {user && (
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', color: 'green' }}>
              ● Live Sync
            </span>
            <button onClick={handleLogout}>Logout ({user.name})</button>
          </div>
        )}
      </div>

      <div style={{ padding: '20px' }}>
        {!user ? (
          isRegistering ? (
            <Register 
              onLoginSuccess={(userData) => setUser(userData)} 
              onSwitchToLogin={() => setIsRegistering(false)}
            />
          ) : (
            <div style={{ textAlign: 'center' }}>
                <Login onLoginSuccess={(userData) => setUser(userData)} />
                <p style={{ marginTop: '10px' }}>
                    Don't have an account?{' '}
                    <button 
                        onClick={() => setIsRegistering(true)}
                        style={{ background: 'none', border: 'none', color: 'blue', textDecoration: 'underline', cursor: 'pointer' }}
                    >
                        Register here
                    </button>
                </p>
            </div>
          )
        ) : (
          <div>
            <div style={{ marginBottom: '20px' }}>
               <h2>Dashboard</h2>
               <p>Welcome back, {user.name}!</p>
            </div>

            <FileUpload onUploadSuccess={handleUploadSuccess} />
            <hr style={{ margin: '30px 0' }} />
            <FileList refreshTrigger={refreshKey} />
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
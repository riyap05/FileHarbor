import { io } from 'socket.io-client';

// Connect to the backend server
// We use 'autoConnect: false' so we can control exactly when to connect
export const socket = io('http://localhost:8000', {
  autoConnect: false
});
import axios from 'axios';

// Create an axios instance with your backend URL
const client = axios.create({
  baseURL: 'http://localhost:8000/api',
});

// Automatically add the JWT token to every request if we have one
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default client;
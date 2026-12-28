import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initAnalytics} from './firebase';

const originalError = console.error;
console.error = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('Text components are not supported')) {
    return;
  }
  originalError(...args);
};

// Non-blocking optional Analytics initialization (runs only when measurementId is set and supported)
void initAnalytics();

createRoot(document.getElementById('root')!).render(
  <App />
);

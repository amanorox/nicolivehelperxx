import React from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/input.css';
import './main.css';
import { App } from './App';

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<App />);
}

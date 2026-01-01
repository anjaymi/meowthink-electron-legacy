
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Modular CSS Architecture
import './styles/theme.css';      // CSS Variables & Base Theme definitions
import './styles/sidebar.css';    // Layout: Sidebar structure
import './styles/stage.css';      // Layout: Stage & Node positioning
import './styles/ui.css';         // Layout: Modals & UI Elements
import './styles/drag.css';

// Individual Theme Modules
import './styles/themes/lab.css';       // Default Lab/Cassette Theme
import './styles/themes/zzz.css';       // Zenless Zone Zero Theme
import './styles/themes/arknights.css'; // Arknights / Endfield Theme
import './styles/themes/1999.css';      // Reverse: 1999 Theme
import './styles/themes/octopath.css';  // Octopath Traveler Theme
import './styles/themes/deathstranding.css'; // Death Stranding Theme
import './styles/themes/splatoon.css';       // Splatoon Theme
import './styles/themes/presets.css';   // iOS, Nintendo, Noir, Terminal, etc.

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

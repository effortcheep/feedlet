import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { loadPreferences } from './lib/storage';

// Apply saved/system theme synchronously before first paint to avoid theme flash
const initialPrefs = loadPreferences();
document.documentElement.classList.toggle('dark', initialPrefs.theme === 'dark');

createRoot(document.getElementById('root')!).render(<App />);

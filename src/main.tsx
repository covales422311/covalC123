import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { DEFAULT_STORE_SETTINGS } from './data/defaultSettings';
import { applyBrandingTheme } from './utils/theme';
import './index.css';

applyBrandingTheme(DEFAULT_STORE_SETTINGS.branding);

createRoot(document.getElementById('root')!).render(<App />);

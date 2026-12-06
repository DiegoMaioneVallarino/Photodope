import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import '@graphics/flowfeel/tokens.css';
import '@graphics/flowfeel/base.css';
import '@graphics/flowfeel/glass.css';
import './styles/workspace.css';
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);

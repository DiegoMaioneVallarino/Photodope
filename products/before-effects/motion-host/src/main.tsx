import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import '@graphics/flowfeel/tokens.css';
import '@graphics/flowfeel/base.css';
import '@graphics/flowfeel/glass.css';
import MotionView from './MotionView';
createRoot(document.getElementById('root')!).render(<StrictMode><MotionView/></StrictMode>);

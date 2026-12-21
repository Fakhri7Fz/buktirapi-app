// Titik masuk React: pasang aplikasi dan gaya bersama ke root HTML.
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// kit Modernist do escritório (tokens --ev-* e classes evk-*), o mesmo que o painel de origem carrega em todas as rotas
import './escritorio/ui/escritorio.css';
import './base.css';
import App from './App';

createRoot(document.getElementById('raiz')!).render(<StrictMode><App /></StrictMode>);

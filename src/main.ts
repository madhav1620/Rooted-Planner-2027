import { mount } from 'svelte';
import './app.css';

// `npm run dev` in a plain browser has no Rust side, so it gets a stand-in with sample data.
if (import.meta.env.DEV && !('__TAURI_INTERNALS__' in window)) await import('./dev-mock');
const { default: App } = await import('./App.svelte');
mount(App, { target: document.getElementById('app')! });

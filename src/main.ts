import { mount } from 'svelte'
import './app.css'
import App from './App.svelte'
import { inject } from '@vercel/analytics'

const app = mount(App, {
  target: document.getElementById('app')!,
})

export default app

// Initialize Vercel Analytics
inject({ mode: import.meta.env.DEV ? 'development' : 'production' });

// Stores the app for use offline (TICKET-044). After `load`, so the first view is not slowed;
// without support, or if it fails, the app works online as before.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {})
  })
}

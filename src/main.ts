import { mount } from 'svelte'
import './app.css'
import './markdown.css'
import App from './App.svelte'

// The app opens offline too. Not in development, where it would serve old code.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { scope: '/app/' }).catch((e) => console.warn(e))
}

export default mount(App, { target: document.getElementById('app')! })

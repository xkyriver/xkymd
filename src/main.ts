import { mount } from 'svelte'
import './app.css'
import './markdown.css'
import App from './App.svelte'
import { noteProblem } from './lib/report'
import { applyTheme, loadTheme } from './lib/settings'
import { updates } from './lib/update.svelte'

applyTheme(loadTheme())
addEventListener('error', (e) => noteProblem(e.error))
addEventListener('unhandledrejection', (e) => noteProblem(e.reason))

// The app opens offline too. Not in development, where it would serve old code.
if (import.meta.env.PROD) {
  navigator.serviceWorker?.register('/sw.js', { scope: '/app/' }).catch((e) => console.warn(e))
  updates.watch()
}

export default mount(App, { target: document.getElementById('app')! })

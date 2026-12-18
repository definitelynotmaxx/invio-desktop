import { resolve } from 'path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()]
  },
  preload: {
    plugins: [externalizeDepsPlugin()]
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src'),
        '@': resolve('src/renderer/src'),
        '@plugins': resolve('plugins')
      }
    },
    server: {
      fs: {
        // Allow Vite to serve plugin sources from the repository-root plugins/ folder
        allow: [resolve('.')]
      }
    },
    plugins: [react()]
  }
})

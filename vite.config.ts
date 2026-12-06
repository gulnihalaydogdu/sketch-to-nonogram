import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Relative asset paths, so the build works from GitHub Pages' /sketch-to-nonogram/ subpath.
  base: './',
  plugins: [react()],
})

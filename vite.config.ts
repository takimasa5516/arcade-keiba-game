import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Vite設定: React + Tailwind CSS v4 (GitHub Pages対応の相対パスベース)
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})

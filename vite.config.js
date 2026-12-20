import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' 使用相對路徑，GitHub Pages 的專案頁（/repo名稱/）與自訂網域都能正常載入資源。
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: { dedupe: ['three'] },
  build: { chunkSizeWarningLimit: 2500 },
})

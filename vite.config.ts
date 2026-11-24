import { defineConfig } from 'vite';

export default defineConfig({
  // 相对路径便于部署到任意子路径或本地封装（Tauri/Capacitor）
  base: './',
  build: {
    target: 'es2022',
  },
});

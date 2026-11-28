import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        index: 'index.html',
        player: 'engine-player.html',
        scene: 'scene-demo.html',
        resources: 'resource-viewer.html',
      },
    },
  },
})

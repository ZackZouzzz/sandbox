import { defineConfig } from 'vite'
export default defineConfig({
  publicDir:false,
  build:{target:'node10',outDir:'deploy/engine',lib:{entry:'src/core/server-game.js',formats:['cjs'],fileName:()=>'game.cjs'},minify:false}
})

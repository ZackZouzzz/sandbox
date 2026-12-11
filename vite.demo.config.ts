import {defineConfig} from 'vite'
export default defineConfig({base:'./',publicDir:false,build:{emptyOutDir:false,target:'es2022',rollupOptions:{
  input:'battlefield.html',output:{entryFileNames:'assets/index-[hash].js',assetFileNames:'assets/index-[hash][extname]'}
}}})

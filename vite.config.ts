import { defineConfig } from 'vite'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
export default defineConfig({
  plugins:[{
    name:'x5-trial-api',
    configureServer(server){
      server.middlewares.use('/api/trial',(req,res)=>require('./deploy/trial.cjs').trial(req,res))
    }
  }],
  server: { watch: { ignored: ['**/android/.build/**','**/android/release/**','**/deploy/trial-accounts*/**'] } },
  base: './',
  build: { emptyOutDir: false, target: 'es2022', rollupOptions: { output: { inlineDynamicImports: true } } }
})

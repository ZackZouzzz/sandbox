import {defineConfig} from '@playwright/test'
const url='http://127.0.0.1:8183'
export default defineConfig({
  testDir:'./e2e',testMatch:'**/*.pw.ts',timeout:60000,
  webServer:{command:'pnpm dev --host 127.0.0.1 --port 8183 --strictPort',url,reuseExistingServer:false},
  use:{baseURL:url,launchOptions:{executablePath:process.env.CHROMIUM_PATH||undefined}},
  projects:[
    {name:'desktop',use:{viewport:{width:1360,height:900}}},
    {name:'mobile',use:{viewport:{width:390,height:844},hasTouch:true}}
  ]
})

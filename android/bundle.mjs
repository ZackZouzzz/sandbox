import {build} from 'vite';
import ts from 'typescript';
import {writeFile} from 'node:fs/promises';

// The Android renderer consumes only game data. No DOM, navigation or browser bundle enters the APK.
const result = await build({configFile:false,publicDir:false,logLevel:'warn',build:{
  write:false,target:'es2018',minify:false,lib:{entry:'android/native-game.js',name:'NativeGame',formats:['iife']}
}});
const artifact=result[0].output.find(file=>file.type==='chunk');
const {outputText}=ts.transpileModule(artifact.code,{compilerOptions:{
  target:ts.ScriptTarget.ES5,downlevelIteration:true,removeComments:true
}});
await writeFile(process.argv[2],outputText,'utf8');


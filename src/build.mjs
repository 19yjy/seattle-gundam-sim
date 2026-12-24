// PROTOTYPE - NOT FOR PRODUCTION
// Question: 可以离线直接运行这条街吗？
// Date: 2026-12-24
import {build} from 'esbuild';import {readFileSync as read,writeFileSync} from 'node:fs';
const app=await build({entryPoints:['game.mjs'],bundle:true,minify:true,format:'iife',write:false,legalComments:'inline'});
const html=read('shell.html','utf8').replace('/*INLINE*/',()=>`/*${read('node_modules/three/LICENSE','utf8')}*/\n${app.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')}`);
writeFileSync('prototype.html',html);console.log('offline bytes:',Buffer.byteLength(html));

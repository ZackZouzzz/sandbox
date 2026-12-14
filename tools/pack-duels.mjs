// node tools/pack-duels.mjs — one offline arena with two different landing tabs.
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
const read=name=>readFileSync(join(root,'public/duels',name),'utf8')
const files={}
function asset(path){
  const mime={webp:'image/webp',jpg:'image/jpeg',mp3:'audio/mpeg'}[path.split('.').pop()]
  files['../assets/'+path]='data:'+mime+';base64,'+readFileSync(join(root,'public/assets',path)).toString('base64')
}
const battle=read('battle.js')
const {roster}=Function(battle+';return War')()
for(const [,key] of roster){
  asset('heroes/'+key+'.jpg')
  for(const k of ['figure','cast','spell'])asset('effects/'+k+'-'+key+'.webp')
}
for(const k of ['chengdu-field','quarry-field','forest-field','battle-cloud'])asset('effects/'+k+'.webp')
for(const side of ['ally','enemy'])for(const type of ['horse','bow','spear','engineer']){
  for(const action of ['poses','fall',...(type==='horse'?['gallop']:[])])asset('effects/'+side+'-'+type+'-'+action+'.webp')
}
for(const key of ['cast-fire','cast-charge','cast-blade','skill-unit','critical','strike','victory'])asset('audio/'+key+'.mp3')
const css=(read('duels.css')+read('grid.css')).replace(/url\('([^']+)'\)/g,(_,src)=>'url('+files[src]+')')
const stage=read('stage.js')
  .replace("img.src=base+'effects/'+file+'.webp'","img.src=offline[base+'effects/'+file+'.webp']")
  .replace("new Audio(base+'audio/'+key+'.mp3')","new Audio(offline[base+'audio/'+key+'.mp3'])")
const ui=read('ui.js').replace("u=>'../assets/heroes/'+u.key+'.jpg'","u=>offline['../assets/heroes/'+u.key+'.jpg']")
const grid=read('grid-ui.js').replace("sprites[u.id]='../assets/effects/'+path+'.webp'", "sprites[u.id]=offline['../assets/effects/'+path+'.webp']")
const html=read('index.html').replace('<link rel="stylesheet" href="grid.css">','').replace('<link rel="stylesheet" href="duels.css">',()=>'<style>'+css+'</style>')
  .replace(/<script src="battle.js">[\s\S]*?<\/body>/,()=>'<script>const offline='+JSON.stringify(files)+';\n'+[battle,stage,read('grid.js'),grid,ui].join(';\n')+'</script></body>')
mkdirSync(join(root,'demos'),{recursive:true})
writeFileSync(join(root,'demos','duels.html'),html)
writeFileSync(join(root,'demos','grid.html'),html.replace('const readMode=()=>location.hash===', "const readMode=()=>!location.hash?2:location.hash==="))
console.log('demos/duels.html',Buffer.byteLength(html),'bytes')

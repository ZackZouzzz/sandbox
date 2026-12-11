'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const webRoot = process.argv[2] || process.env.SANGUO_WEB_ROOT || path.join(__dirname, 'public-current');
const files = new Map([
  ['shudao/ENGINE-LICENSE.txt','text/plain; charset=utf-8'],
  ['battlefield.html', 'text/html; charset=utf-8'],
  ['index.html', 'text/html; charset=utf-8'],
  ['style.css', 'text/css; charset=utf-8'],
  ['battle.css', 'text/css; charset=utf-8'],
  ['battle.js', 'text/javascript; charset=utf-8'],
  ['game.js', 'text/javascript; charset=utf-8'],
  ['battle-ui.js', 'text/javascript; charset=utf-8'],
  ['battle-detail.js', 'text/javascript; charset=utf-8'],
  ['battle-detail.css', 'text/css; charset=utf-8'],
  ['media.js', 'text/javascript; charset=utf-8'],
  ['audio.js', 'text/javascript; charset=utf-8'],
  ['ui.js', 'text/javascript; charset=utf-8'],
  ['map.jpg', 'image/jpeg'],
  ['world-map.jpg', 'image/jpeg']
]);
const imageTypes = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif'};
const audioTypes = {mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav'};

function audioRange(header,size) {
  const match=/^bytes=(\d*)-(\d*)$/.exec(header);
  if (!match || (!match[1]&&!match[2])) return null;
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1;
  if (!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||end<start) return null;
  return {start,end};
}

const server = http.createServer((req, res) => {
  if ((req.url||'').split('?')[0]==='/api/trial')return require('./trial.cjs').trial(req,res);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  const pathname = (req.url || '').split('?')[0];
  const name = pathname === '/' ? 'index.html' : pathname.slice(1);
  const artwork = /^assets\/(heroes|units|items|effects|buildings)\/[a-z0-9-]+\.(jpg|jpeg|png|webp|gif|avif)$/.exec(name);
  const film = /^assets\/ultimates\/[a-z0-9-]+\.(mp4|webp)$/.exec(name);
  const audio = /^assets\/audio\/[a-z0-9-]+\.(mp3|ogg|wav)$/.exec(name);
  const bundle = /^assets\/index-[a-zA-Z0-9_-]+\.(js|css)$/.exec(name);
  const scene=/^shudao\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(js|json|css|html|png|jpg|webp|bin|cconb|wasm|ico)$/.exec(name);
  const atlas=/^shudao-art\/[a-z0-9-]+\.(json|webp|png|jpg)$/.exec(name);
  const sceneTypes={js:'text/javascript',json:'application/json',css:'text/css',html:'text/html',bin:'application/octet-stream',cconb:'application/octet-stream',wasm:'application/wasm',ico:'image/x-icon'};
  const ext=(scene||atlas||[])[1];
  const apk=/^downloads\/sanguo-native-\d+\.\d+\.\d+\.apk$/.test(name);
  const type = (apk && 'application/vnd.android.package-archive') || (film && (film[1]==='mp4'?'video/mp4':'image/webp')) || sceneTypes[ext] || imageTypes[ext] || (bundle && files.get(bundle[1]==='js'?'ui.js':'style.css')) || files.get(name) || (artwork && imageTypes[artwork[2]]) || (audio && audioTypes[audio[1]]);
  if (!type) {
    res.writeHead(404).end();
    return;
  }

  const artDir=process.env.SANGUO_SHUDAO_ART || (process.env.SANGUO_TRIAL_DIR && path.join(path.dirname(process.env.SANGUO_TRIAL_DIR),'shudao-art'));
  const override=atlas&&artDir&&path.join(artDir,path.basename(name));
  const baseFile=override&&fs.existsSync(override)?override:path.join(webRoot,name);
  const engine=name==='shudao/cocos-js/cc.js';
  const compressed=engine && /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'') && fs.existsSync(baseFile+'.gz');
  const file=compressed?baseFile+'.gz':baseFile;
  fs.stat(file, (error, stats) => {
    if (error || !stats.isFile()) {
      res.writeHead(404).end();
      return;
    }
    const responseHeaders={
      'Content-Type': type,
      'Content-Length': stats.size,
      'Cache-Control': (name.endsWith('.html')||scene||atlas) ? 'no-cache' : 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff'
    };
    if(apk)responseHeaders['Content-Disposition']='attachment; filename="'+path.basename(name)+'"';
    if(engine)responseHeaders.Vary='Accept-Encoding';
    if(compressed)responseHeaders['Content-Encoding']='gzip';
    if(scene||atlas){
      responseHeaders.ETag='"'+stats.size.toString(16)+'-'+Math.round(stats.mtimeMs).toString(16)+'"';
      if(req.headers['if-none-match']===responseHeaders.ETag){
        delete responseHeaders['Content-Length'];res.writeHead(304,responseHeaders).end();return;
      }
    }
    if (audio || film) responseHeaders['Accept-Ranges']='bytes';
    let range;
    if ((audio||film)&&req.headers.range) {
      range=audioRange(req.headers.range,stats.size);
      if (!range) {
        res.writeHead(416,{'Content-Range':'bytes */'+stats.size}).end();
        return;
      }
      responseHeaders['Content-Range']='bytes '+range.start+'-'+range.end+'/'+stats.size;
      responseHeaders['Content-Length']=range.end-range.start+1;
    }
    res.writeHead(range?206:200,responseHeaders);
    if (req.method === 'HEAD') res.end();
    else fs.createReadStream(file,range).on('error', () => res.destroy()).pipe(res);
  });
});

require('./backup.cjs').schedule(process.env.SANGUO_TRIAL_DIR||path.join(__dirname,'trial-accounts'));
server.listen(Number(process.env.SANGUO_PORT||8078), '127.0.0.1');


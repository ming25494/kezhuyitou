(() => {
'use strict';
const scriptURL = document.currentScript.src;
const base = new URL('../vendor/ffmpeg/', scriptURL);
const nav = document.createElement('button');
nav.className='nav-btn'; nav.dataset.view='audio';
nav.innerHTML='<span class="nav-icon">♫</span>音频转换<span class="nav-count">本机</span>';
document.querySelector('[data-view="media"]').before(nav);
const linkNav=document.createElement('button');
linkNav.className='nav-btn'; linkNav.dataset.view='linkaudio';
linkNav.innerHTML='<span class="nav-icon">↧</span>链接转音频<span class="nav-count">可选在线</span>';
nav.after(linkNav);
const cloneNav=document.createElement('button');
cloneNav.className='nav-btn'; cloneNav.dataset.view='clone';
cloneNav.innerHTML='<span class="nav-icon">◎</span>音色克隆<span class="nav-count">可选在线</span>';
linkNav.after(cloneNav);
const panel=document.createElement('section');
panel.id='audio-converter'; panel.className='hidden';
panel.innerHTML=`
<style>
#audio-converter{margin-top:18px}#audio-converter .audio-controls{display:flex;gap:12px;flex-wrap:wrap;margin:18px 0}
#audio-converter label{display:grid;gap:6px;font-size:12px;color:var(--muted)}
#audio-converter select{padding:10px;border:1px solid var(--line);border-radius:9px;background:white}
#audio-converter .audio-file{padding:10px;border-bottom:1px solid var(--line);font-size:12px;overflow-wrap:anywhere}
#audio-converter .audio-result{border:1px solid var(--line);border-radius:12px;padding:12px;display:grid;gap:10px;font-size:12px}
#audio-converter audio{width:100%;max-width:100%}#audio-converter .audio-note{font-size:12px;line-height:1.8;color:var(--muted)}
#audio-converter progress{width:100%;accent-color:var(--green)}#audio-results{display:grid;gap:12px;margin-top:15px}
#audio-converter .audio-buttons{display:flex;gap:8px;flex-wrap:wrap}
</style>
<div class="dropzone" id="audio-drop">
<div><div class="upload-icon">♫</div><div class="drop-title">选择或拖入音乐文件</div>
<p class="audio-note">支持 MP3、WAV、M4A、AAC、FLAC、OGG、OPUS、AIFF、WMA 等常见未加密音频。<br>单个文件上限 50 MB，每批最多 5 个。手机建议先用小文件。</p>
<button class="btn primary" id="audio-choose">选择音乐</button>
<input type="file" id="audio-input" accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.aiff,.aif,.wma" multiple hidden>
</div></div>
<div id="audio-files"></div>
<div class="audio-controls">
<label>输出格式<select id="audio-format"><option>MP3</option><option>WAV</option><option>M4A</option><option>FLAC</option></select></label>
<label>MP3 / M4A 音质<select id="audio-quality"><option value="192">标准 · 192 kbps</option><option value="320">高品质 · 320 kbps</option><option value="128">小体积 · 128 kbps</option></select></label>
</div>
<p class="audio-note">全部在浏览器本机处理，不上传音乐。首次加载约 32 MB 引擎。WAV 使用 16-bit PCM，FLAC 为无损压缩；有损转无损不能恢复丢失的音质。不支持会员加密文件 NCM / QMC / KGM。</p>
<div class="audio-buttons"><button class="btn lime" id="audio-start" disabled>开始转换</button><button class="btn" id="audio-cancel" disabled>取消转换</button><button class="btn" id="audio-clear">清空文件和结果</button></div>
<p id="audio-status" role="status" aria-live="polite">等待添加音乐文件</p>
<progress id="audio-progress" max="100" value="0" aria-label="音频转换进度"></progress>
<div id="audio-results"></div>
<p class="audio-note">引擎：<a href="https://github.com/ffmpegwasm/ffmpeg.wasm" target="_blank" rel="noopener">ffmpeg.wasm</a> · <a href="vendor/ffmpeg/NOTICE.md" target="_blank">版本、许可证与源码</a></p>
`;
document.querySelector('#tool-area').after(panel);

// 后端地址：同源服务 > 用户保存的在线地址 > 本机服务。
// GitHub Pages 仍可免费打开；只有点击链接抓取/音色克隆时才需要后端。
const isBackendHost = location.port === '18765' || location.hostname.endsWith('.trycloudflare.com');
function readSavedApi(){try{return localStorage.getItem('kezhuyitou_api_base')||'';}catch(e){return '';}}
function cleanApi(value){return (value||'').trim().replace(/\/$/,'');}
let API_BASE = isBackendHost ? '' : cleanApi(readSavedApi()) || 'http://127.0.0.1:18765';
function currentBackendHint(){
  if(isBackendHost)return '公网服务暂时不可用，请稍后刷新页面。';
  if(API_BASE && API_BASE!=='http://127.0.0.1:18765')return '在线服务不可用，请检查地址、CORS 或服务状态。';
  return '未连接在线服务；可输入服务地址，或在本机双击 start.command。';
}
function saveApi(value){
  const next=cleanApi(value);
  try{if(next)localStorage.setItem('kezhuyitou_api_base',next);else localStorage.removeItem('kezhuyitou_api_base');}catch(e){}
  API_BASE=next || (isBackendHost?'':'http://127.0.0.1:18765');
  return API_BASE;
}
async function backendOK(){
  try{const r=await fetch(API_BASE+'/api/health',{cache:'no-store'});return r.ok&&(await r.json()).ok;}
  catch(e){return false;}
}

/* ---------- 链接转音频 ---------- */
const linkPanel=document.createElement('section');
linkPanel.id='link-converter'; linkPanel.className='hidden';
linkPanel.innerHTML=`
<style>
#link-converter{margin-top:18px}#link-converter .lc-row{display:flex;gap:10px;flex-wrap:wrap;align-items:end;margin:14px 0}
#link-converter input[type=url]{flex:1;min-width:240px;padding:11px;border:1px solid var(--line);border-radius:9px}
#link-converter select{padding:10px;border:1px solid var(--line);border-radius:9px;background:#fff}
#link-converter .lc-note{font-size:12px;line-height:1.8;color:var(--muted)}
#link-converter audio{width:100%;max-width:100%;margin-top:8px}
</style>
<div class="card-title">粘贴音视频链接，抓取并转成音频</div>
<p class="lc-note">支持 YouTube、B站、抖音等主流站点及音频直链。需要可选的在线服务或本机服务；服务只下载音频流，不上传。抓取受链接本身可用性、登录/地区限制影响。</p>
<div class="lc-row"><input type="url" id="link-url" placeholder="https://www.youtube.com/watch?v=… 或音频直链">
<label>输出格式<select id="link-format"><option>MP3</option><option>WAV</option><option>M4A</option><option>FLAC</option></select></label>
<label>音质<select id="link-quality"><option value="192">192 kbps</option><option value="320">320 kbps</option><option value="128">128 kbps</option></select></label>
<button class="btn lime" id="link-go">抓取并转换</button></div>
<div id="link-status" class="lc-note" role="status" aria-live="polite">等待输入链接</div>
<div id="link-result"></div>
`;
panel.after(linkPanel);

function addBackendSettings(target, id){
 const box=document.createElement('div');box.className='api-settings';
 box.innerHTML='<style>.api-settings{margin:12px 0;padding:10px;border:1px dashed var(--line);border-radius:9px;font-size:12px;line-height:1.6}.api-settings label{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.api-settings input{flex:1;min-width:240px;padding:8px;border:1px solid var(--line);border-radius:7px}.api-settings button{padding:8px 10px}.api-settings .api-test{color:var(--muted);margin-top:5px}</style><label>在线服务地址<input id="'+id+'" type="url" placeholder="https://你的后端域名（留空=本机）"><button class="btn" type="button">保存并测试</button></label><div class="api-test">GitHub Pages 本身免费；仅这两个功能需要后端。地址只保存在当前浏览器。</div>';
 target.prepend(box);
 const input=box.querySelector('input');const button=box.querySelector('button');
 const saved=readSavedApi(); if(saved)input.value=saved;
 button.onclick=async()=>{saveApi(input.value);button.disabled=true;button.textContent='测试中…';const ok=await backendOK();button.disabled=false;button.textContent='保存并测试';box.querySelector('.api-test').textContent=ok?'在线服务已连接。':currentBackendHint();};
}
addBackendSettings(linkPanel,'link-api-base');

/* ---------- 音色克隆 ---------- */

/* ---------- 音色克隆 ---------- */
const clonePanel=document.createElement('section');
clonePanel.id='voice-clone'; clonePanel.className='hidden';
clonePanel.innerHTML=`
<style>
#voice-clone{margin-top:18px}#voice-clone textarea{width:100%;min-height:84px;padding:11px;border:1px solid var(--line);border-radius:9px;font-size:13px;resize:vertical}
#voice-clone .cl-row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:14px 0}
#voice-clone .cl-note{font-size:12px;line-height:1.8;color:var(--muted)}
#voice-clone audio{width:100%;max-width:100%;margin-top:8px}
#voice-clone .cl-file{padding:10px;border:1px solid var(--line);border-radius:9px;font-size:12px;margin-top:8px}
</style>
<div class="card-title">上传参考音频，克隆音色说话</div>
<p class="cl-note">上传一段 6–30 秒、清晰无伴奏的人声，引擎会克隆其音色并朗读下面文字。需要可选的在线服务或本机服务；模型首次加载较慢。</p>
<textarea id="clone-text" placeholder="输入要让克隆音色朗读的文字，例如：欢迎来到可猪一头，今天帮你把繁琐的工作一次做完。">欢迎来到可猪一头，今天帮你把繁琐的工作一次做完。</textarea>
<div class="cl-row">
<button class="btn" id="clone-choose">选择参考音频</button>
<input type="file" id="clone-input" accept="audio/*,.wav,.mp3,.m4a,.flac,.ogg" hidden>
<span id="clone-file" class="cl-file">未选择参考音频</span>
<label>语言<select id="clone-lang"><option value="zh">中文</option><option value="en">English</option></select></label>
<button class="btn lime" id="clone-go" disabled>克隆并合成</button></div>
<div id="clone-status" class="cl-note" role="status" aria-live="polite">等待上传参考音频</div>
<div id="clone-result"></div>
`;
linkPanel.after(clonePanel);
addBackendSettings(clonePanel,'clone-api-base');

const $=s=>panel.querySelector(s);

let files=[], busy=false, cancelled=false, engine=null, urls=[], loader=null;
const status=s=>{$('#audio-status').textContent=s;};
function render(){
 $('#audio-files').replaceChildren();
 files.forEach((f,i)=>{
  const row=document.createElement('div');row.className='audio-file';
  row.append(document.createTextNode(f.name+' · '+(f.size/1048576).toFixed(2)+' MB '));
  const remove=document.createElement('button');remove.className='btn';remove.textContent='移除';remove.disabled=busy;
  remove.onclick=()=>{files.splice(i,1);render();};row.append(remove);$('#audio-files').append(row);
 });
 $('#audio-start').disabled=busy||!files.length;
 $('#audio-input').disabled=busy;$('#audio-choose').disabled=busy;
 $('#audio-clear').disabled=busy;$('#audio-cancel').disabled=!busy;
 $('#audio-format').disabled=busy;$('#audio-quality').disabled=busy||!['MP3','M4A'].includes($('#audio-format').value);
}
function add(list){
 if(busy)return;
 const rejected=[];
 for(const f of list){
  if(!/\.(mp3|wav|m4a|aac|flac|ogg|opus|aiff|aif|wma)$/i.test(f.name)||!f.size||f.size>50*1048576){rejected.push(f.name);continue;}
  if(files.length===5){rejected.push(f.name);continue;}files.push(f);
 }
 render();status(rejected.length?'未添加（格式、空文件、大小或数量限制）：'+rejected.join('、'):'已添加 '+files.length+' 个文件，选择输出格式后开始转换。');
}
function clearResults(){urls.forEach(URL.revokeObjectURL);urls=[];$('#audio-results').replaceChildren();}
async function getEngine(){
 if(!loader)loader=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src=new URL('ffmpeg.js',base);
  s.onload=resolve;s.onerror=()=>{loader=null;s.remove();reject(new Error('引擎脚本加载失败，请检查网络后重试'));};document.head.append(s);
 });
 await loader;
 if(cancelled)throw new Error('已取消');
 engine=new FFmpegWASM.FFmpeg();
 const current=engine;
 current.on('progress',({progress})=>{$('#audio-progress').value=Math.min(99,Math.max(0,progress*100));});
 let timer;
 try{await Promise.race([
  current.load({coreURL:new URL('ffmpeg-core.js',base).href,wasmURL:new URL('ffmpeg-core.wasm',base).href}),
  new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('引擎加载超时，请检查网络后重试')),120000);})
 ]);}finally{clearTimeout(timer);}
 return current;
}
$('#audio-choose').onclick=()=>$('#audio-input').click();
$('#audio-input').onchange=e=>{add(e.target.files);e.target.value='';};
$('#audio-format').onchange=render;
$('#audio-clear').onclick=()=>{files=[];clearResults();render();status('等待添加音乐文件');$('#audio-progress').value=0;};
$('#audio-drop').ondragover=e=>{e.preventDefault();};
$('#audio-drop').ondrop=e=>{e.preventDefault();add(e.dataTransfer.files);};
$('#audio-cancel').onclick=()=>{cancelled=true;if(engine)engine.terminate();status('正在取消…');};
$('#audio-start').onclick=async()=>{
 if(busy||!files.length)return;
 busy=true;cancelled=false;clearResults();render();$('#audio-progress').value=0;
 const format=$('#audio-format').value.toLowerCase(),quality=$('#audio-quality').value;
 let done=0,failed=0;
 try{
  status('正在加载本机转换引擎（首次约 32 MB）…');
  const ff=await getEngine();
  for(let i=0;i<files.length;i++){
   if(cancelled)break;
   const file=files[i],input='input.'+file.name.split('.').pop().toLowerCase(),output='output.'+format;
   status('正在转换 '+(i+1)+'/'+files.length+'：'+file.name);$('#audio-progress').value=0;
   try{
    await ff.writeFile(input,new Uint8Array(await file.arrayBuffer()));
    const codec={mp3:['-c:a','libmp3lame','-b:a',quality+'k'],wav:['-c:a','pcm_s16le'],m4a:['-c:a','aac','-b:a',quality+'k'],flac:['-c:a','flac']}[format];
    const rc=await ff.exec(['-i',input,'-map','0:a:0','-vn','-ar','44100','-ac','2',...codec,output],180000);
    if(rc!==0)throw new Error('无法解码或转换超时，请确认文件未加密、未损坏，或尝试更短的音频');
    const bytes=await ff.readFile(output);
    if(bytes.length===0)throw new Error('转换结果为空');
    const blob=new Blob([bytes],{type:{mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',flac:'audio/flac'}[format]});
    const url=URL.createObjectURL(blob);urls.push(url);
    const row=document.createElement('div');row.className='audio-result';
    const name=file.name.replace(/\.[^.]+$/,'')+'.'+format;
    const title=document.createElement('strong');title.textContent=name+' · '+(blob.size/1048576).toFixed(2)+' MB';
    const player=document.createElement('audio');player.controls=true;player.preload='metadata';player.src=url;
    const link=document.createElement('a');link.href=url;link.download=name;link.textContent='下载 '+name;link.className='btn primary';
    row.append(title,player,link);$('#audio-results').append(row);done++;
   }catch(e){
    if(cancelled)break;
    failed++;
    const row=document.createElement('p');row.className='audio-note';row.textContent=file.name+'：转换失败 — '+(e.message||String(e));$('#audio-results').append(row);
   }finally{
    if(!cancelled){await ff.deleteFile(input).catch(()=>{});await ff.deleteFile(output).catch(()=>{});}
   }
  }
  status(cancelled?'已取消；已完成的音频仍可下载。':'转换结束：成功 '+done+' 个，失败 '+failed+' 个。请试听并点击下载。');
  $('#audio-progress').value=cancelled?0:100;
 }catch(e){status(cancelled?'已取消转换。':'转换失败：'+(e.message||String(e))+'。请重试或使用更新版本的浏览器。');}
 finally{if(engine){engine.terminate();engine=null;}busy=false;render();}
};
function open(){
 document.querySelector('#tool-area').classList.add('hidden');document.querySelector('#alt-view').classList.add('hidden');panel.classList.remove('hidden');
 document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b===nav));
 document.querySelector('#crumb-current').textContent='音频转换';document.querySelector('#page-title').textContent='音乐格式转换，打开就能用';
 document.querySelector('#page-subtitle').textContent='上传音乐，选择 MP3 / WAV / M4A / FLAC，试听并下载。';
 document.querySelector('#panel-title').textContent='转换音乐音频';document.querySelector('#panel-note').textContent='本机处理，无需连接后台服务';
}
nav.onclick=open;

/* ---------- 链接转音频事件 ---------- */
const L=s=>linkPanel.querySelector(s);
let linkBusy=false;
L('#link-format').onchange=()=>{L('#link-quality').disabled=L('#link-format').value==='WAV'||L('#link-format').value==='FLAC';};
L('#link-go').onclick=async()=>{
 const url=L('#link-url').value.trim();
 if(!/^https?:\/\//i.test(url)){L('#link-status').textContent='请输入以 http:// 或 https:// 开头的链接';return;}
 if(linkBusy)return;
 linkBusy=true;L('#link-go').disabled=true;L('#link-result').replaceChildren();
 const fmt=L('#link-format').value.toLowerCase(),q=L('#link-quality').value;
 try{
  L('#link-status').textContent='正在连接在线服务…';
  if(!await backendOK()){L('#link-status').textContent=currentBackendHint();return;}
  L('#link-status').textContent='正在抓取音频并转成 '+fmt.toUpperCase()+'（最长约 4 分钟）…';
  const form=new FormData();form.append('url',url);form.append('format',fmt);form.append('quality',q);
  const r=await fetch(API_BASE+'/api/link-audio',{method:'POST',body:form});
  if(!r.ok)throw new Error((await r.text()).replace(/^.*"detail":"?|"?}$/g,'').slice(0,200));
  const blob=await r.blob();const cd=r.headers.get('Content-Disposition')||'';
  let name=(cd.match(/filename\*?=?"?([^";]+)"?/i)||[])[1]||('音频.'+fmt);
  const u=URL.createObjectURL(blob);urls.push(u);
  const box=document.createElement('div');box.className='audio-result';
  const p=document.createElement('audio');p.controls=true;p.src=u;
  const a=document.createElement('a');a.href=u;a.download=decodeURIComponent(name);a.className='btn primary';a.textContent='下载 '+(decodeURIComponent(name));
  box.append(p,a);L('#link-result').append(box);
  L('#link-status').textContent='完成：'+decodeURIComponent(name)+' · '+(blob.size/1048576).toFixed(2)+' MB';
 }catch(e){L('#link-status').textContent='失败：'+(e.message||e);}
 finally{linkBusy=false;L('#link-go').disabled=false;}
};

/* ---------- 音色克隆事件 ---------- */
const C=s=>clonePanel.querySelector(s);
let refFile=null,cloneBusy=false;
C('#clone-choose').onclick=()=>C('#clone-input').click();
C('#clone-input').onchange=e=>{
 refFile=e.target.files[0]||null;
 C('#clone-file').textContent=refFile?refFile.name+' · '+(refFile.size/1048576).toFixed(2)+' MB':'未选择参考音频';
 C('#clone-go').disabled=cloneBusy||!refFile||!C('#clone-text').value.trim();
};
C('#clone-text').oninput=()=>{C('#clone-go').disabled=cloneBusy||!refFile||!C('#clone-text').value.trim();};
C('#clone-go').onclick=async()=>{
 if(cloneBusy||!refFile)return;
 const text=C('#clone-text').value.trim();if(!text)return;
 cloneBusy=true;C('#clone-go').disabled=true;C('#clone-result').replaceChildren();
 try{
  C('#clone-status').textContent='正在连接在线服务…';
  if(!await backendOK()){C('#clone-status').textContent=currentBackendHint();return;}
  C('#clone-status').textContent='正在克隆音色并合成，可能需要几十秒到几分钟…';
  const form=new FormData();form.append('text',text);form.append('language',C('#clone-lang').value);form.append('reference',refFile,refFile.name);
  const r=await fetch(API_BASE+'/api/clone',{method:'POST',body:form});
  if(!r.ok)throw new Error((await r.text()).replace(/^.*"detail":"?|"?}$/g,'').slice(0,200));
  const blob=await r.blob();const u=URL.createObjectURL(blob);urls.push(u);
  const box=document.createElement('div');box.className='audio-result';
  const p=document.createElement('audio');p.controls=true;p.src=u;
  const a=document.createElement('a');a.href=u;a.download='克隆音色.wav';a.className='btn primary';a.textContent='下载 克隆音色.wav';
  box.append(p,a);C('#clone-result').append(box);
  C('#clone-status').textContent='完成 · '+(blob.size/1048576).toFixed(2)+' MB';
 }catch(e){C('#clone-status').textContent='失败：'+(e.message||e);}
 finally{cloneBusy=false;C('#clone-go').disabled=!refFile||!C('#clone-text').value.trim();}
};

function openLink(){
 document.querySelector('#tool-area').classList.add('hidden');panel.classList.add('hidden');clonePanel.classList.add('hidden');linkPanel.classList.remove('hidden');
 document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b===linkNav));
 document.querySelector('#crumb-current').textContent='链接转音频';
 document.querySelector('#page-title').textContent='粘贴链接，音频带回来';
 document.querySelector('#page-subtitle').textContent='使用可选在线服务抓取音视频并转成 MP3 / WAV / M4A / FLAC。';
 document.querySelector('#panel-title').textContent='链接转音频';
}
function openClone(){
 document.querySelector('#tool-area').classList.add('hidden');panel.classList.add('hidden');linkPanel.classList.add('hidden');clonePanel.classList.remove('hidden');
 document.querySelectorAll('.nav-btn').forEach(b=>b.classList.toggle('active',b===cloneNav));
 document.querySelector('#crumb-current').textContent='音色克隆';
 document.querySelector('#page-title').textContent='上传一段声音，克隆它的音色';
 document.querySelector('#page-subtitle').textContent='使用可选在线服务克隆音色并朗读文字。';
 document.querySelector('#panel-title').textContent='音色克隆';
}
linkNav.onclick=openLink; cloneNav.onclick=openClone;

document.querySelectorAll('.nav-btn:not([data-view="audio"]):not([data-view="linkaudio"]):not([data-view="clone"]),[data-goto]').forEach(b=>b.addEventListener('click',()=>{
 panel.classList.add('hidden');linkPanel.classList.add('hidden');clonePanel.classList.add('hidden');
}));
window.addEventListener('beforeunload',()=>{if(engine)engine.terminate();urls.forEach(URL.revokeObjectURL);});
if(location.hash==='#audio')open();
else if(location.hash==='#linkaudio')openLink();
else if(location.hash==='#clone')openClone();
})();

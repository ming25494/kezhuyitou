(() => {
'use strict';
const scriptURL = document.currentScript.src;
const base = new URL('../vendor/ffmpeg/', scriptURL);
const nav = document.createElement('button');
nav.className='nav-btn'; nav.dataset.view='audio';
nav.innerHTML='<span class="nav-icon">♫</span>音频转换<span class="nav-count">本机</span>';
document.querySelector('[data-view="media"]').before(nav);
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
document.querySelectorAll('.nav-btn:not([data-view="audio"]),[data-goto]').forEach(b=>b.addEventListener('click',()=>panel.classList.add('hidden')));
window.addEventListener('beforeunload',()=>{if(engine)engine.terminate();urls.forEach(URL.revokeObjectURL);});
if(location.hash==='#audio')open();
})();
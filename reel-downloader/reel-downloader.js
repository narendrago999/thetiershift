(() => {
  const input=document.getElementById('rd-url');
  const check=document.getElementById('rd-check');
  const paste=document.getElementById('rd-paste');
  const status=document.getElementById('rd-status');
  const result=document.getElementById('rd-result');
  const preview=document.getElementById('rd-preview');
  const downloadArea=document.getElementById('rd-download-area');
  const state=document.getElementById('rd-state');
  const title=document.getElementById('rd-result-title');
  let activeObjectUrl=null;
  const showStatus=(message,type='')=>{status.textContent=message;status.className='rd-status '+type;status.hidden=false;};
  const hideResult=()=>{result.hidden=true;preview.replaceChildren();downloadArea.replaceChildren();downloadArea.hidden=true;if(activeObjectUrl){URL.revokeObjectURL(activeObjectUrl);activeObjectUrl=null;}};
  const setBusy=(busy)=>{check.disabled=busy;check.querySelector('span').textContent=busy?'Checking…':'Preview video';};
  function normaliseInstagram(raw){
    let u;try{u=new URL(raw);}catch{return null;}
    const host=u.hostname.toLowerCase().replace(/^www\./,'').replace(/^m\./,'');
    if(host!=='instagram.com')return null;
    const m=u.pathname.match(/^\/(reel|reels|p)\/([A-Za-z0-9_-]+)/i);
    if(!m)return null;
    return {url:'https://www.instagram.com/'+m[1].toLowerCase()+'/'+m[2]+'/',kind:'instagram'};
  }
  function isDirectVideo(u){
    return /\.(mp4|m4v|webm|mov)(?:$|[?#])/i.test(u.pathname+u.search+u.hash);
  }
  function socialPlatform(u){
    const h=u.hostname.toLowerCase().replace(/^www\\./,'').replace(/^m\\./,'');
    if(h==='facebook.com'||h==='fb.watch')return 'facebook';
    if(h==='youtube.com'||h==='youtu.be')return 'youtube';
    return null;
  }
  async function loadSocialPlatform(u,platform){
    const label=platform==='youtube'?'YouTube':'Facebook';
    let src='';
    if(platform==='youtube'){
      let id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v');
      if(!id){const m=u.pathname.match(/\\/(?:shorts|embed)\\/([^/?]+)/);id=m&&m[1];}
      if(!id)throw new Error('Unsupported YouTube link format.');
      src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id);
    }else{src='https://www.facebook.com/plugins/video.php?href='+encodeURIComponent(u.href)+'&show_text=false';}
    title.textContent=label+' video preview';
    const frame=document.createElement('iframe');frame.src=src;frame.title=label+' video preview';frame.loading='lazy';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';
    preview.appendChild(frame);result.hidden=false;state.textContent='Preview only';state.className='rd-state';
    const note=document.createElement('div');note.className='rd-unavailable';note.textContent='This platform embed provides a preview, not the original MP4 file. Use official download options where available, or a direct video URL you are authorised to download.';area.appendChild(note);area.hidden=false;
    showStatus(label+' link recognised. Preview availability depends on the platform. The embed does not provide a downloadable video file.');
  }
  async function loadInstagram(url){
    title.textContent='Instagram Reel preview';
    state.textContent='Preview only';state.className='rd-state';
    const quote=document.createElement('blockquote');
    quote.className='instagram-media';
    quote.setAttribute('data-instgrm-permalink',url);
    quote.setAttribute('data-instgrm-version','14');
    quote.style.cssText='background:#fff;border:0;border-radius:8px;margin:0 auto;max-width:540px;width:100%;';
    const fallback=document.createElement('a');fallback.href=url;fallback.target='_blank';fallback.rel='noopener noreferrer';fallback.textContent='View this Reel on Instagram';quote.appendChild(fallback);
    preview.appendChild(quote);
    const unavailable=document.createElement('div');
    unavailable.className='rd-unavailable';
    unavailable.textContent='This video is not available for download through TierShift right now. Instagram share links do not expose a downloadable MP4 to this static website. You can still view the Reel on Instagram if the post is public and embedding is enabled.';
    downloadArea.appendChild(unavailable);downloadArea.hidden=false;
    result.hidden=false;
    if(!document.querySelector('script[data-instgrm]')){
      const s=document.createElement('script');s.async=true;s.src='https://www.instagram.com/embed.js';s.dataset.instgrm='true';s.onload=()=>{if(window.instgrm&&window.instgrm.Embeds)window.instgrm.Embeds.process();};document.body.appendChild(s);
    }else if(window.instgrm&&window.instgrm.Embeds){window.instgrm.Embeds.process();}
    showStatus('Instagram link recognised. Preview availability depends on the post’s privacy and embedding settings. Download is unavailable from a share link in this no-backend version.','');
  }
  async function loadDirectVideo(url){
    showStatus('Checking whether your browser can access this video file…');
    const response=await fetch(url,{method:'GET',mode:'cors',credentials:'omit'});
    if(!response.ok)throw new Error('The video host did not allow this file to be retrieved.');
    const type=(response.headers.get('content-type')||'').toLowerCase();
    if(!type.startsWith('video/'))throw new Error('The link did not return a recognised video file.');
    const blob=await response.blob();
    if(!blob.size)throw new Error('The video file appears to be empty.');
    if(activeObjectUrl)URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl=URL.createObjectURL(blob);
    const video=document.createElement('video');video.controls=true;video.playsInline=true;video.preload='metadata';video.src=activeObjectUrl;
    preview.appendChild(video);
    title.textContent='Video file preview';
    state.textContent='Download available';state.className='rd-state ready';
    const btn=document.createElement('button');btn.type='button';btn.className='rd-download-btn';btn.textContent='↓  Download video';
    btn.addEventListener('click',()=>{const a=document.createElement('a');a.href=activeObjectUrl;a.download='tiershift-video.'+((type.split('/')[1]||'mp4').split(';')[0]);document.body.appendChild(a);a.click();a.remove();});
    downloadArea.appendChild(btn);downloadArea.hidden=false;result.hidden=false;
    showStatus('This direct video file is accessible. Preview it above and use Download video to save a local copy.','success');
  }
  async function process(){
    const raw=input.value.trim();hideResult();status.hidden=true;
    if(!raw){showStatus('Paste an Instagram Reel link or a direct video file URL first.','error');return;}
    let u;try{u=new URL(raw);}catch{showStatus('Please enter a complete, valid HTTPS link.','error');return;}
    if(u.protocol!=='https:'){showStatus('For safety, only HTTPS links are supported.','error');return;}
    setBusy(true);
    try{
      const instagram=normaliseInstagram(raw);
      if(instagram){await loadInstagram(instagram.url);return;}
      const platform=socialPlatform(u);if(platform){await loadSocialPlatform(u,platform);return;}
      if(isDirectVideo(u)){await loadDirectVideo(u.href);return;}
      showStatus('This link is not a recognised Instagram Reel or direct video file. Please check the URL and try again.','error');
    }catch(err){
      title.textContent='Video unavailable';state.textContent='Not available';state.className='rd-state';
      const message=document.createElement('div');message.className='rd-unavailable';message.textContent='This video is not available for download. The source may block browser access, require authentication, have expired, or not provide a direct video file. TierShift does not bypass those restrictions.';
      preview.appendChild(message);result.hidden=false;
      showStatus(err&&err.message?err.message:'The browser could not access this video.','error');
    }finally{setBusy(false);}
  }
  check.addEventListener('click',process);
  input.addEventListener('keydown',e=>{if(e.key==='Enter')process();});
  paste.addEventListener('click',async()=>{try{input.value=await navigator.clipboard.readText();input.focus();}catch{showStatus('Clipboard access is blocked by your browser. Paste the link into the field manually.','error');}});
  window.addEventListener('beforeunload',()=>{if(activeObjectUrl)URL.revokeObjectURL(activeObjectUrl);});
})();
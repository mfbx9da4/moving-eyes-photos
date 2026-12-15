'use strict';
(() => {
 const tools=[...document.querySelectorAll('[data-pwa-tools]')];
 const installDialog=document.querySelector('#install-dialog');
 let registration,installPrompt,reloadForUpdate=false,ready=false,progress=0,state='saving',persistAttempted=false,installedHere=false;
 const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const controls=`<button class="install-book" type="button"><img src="icons/book-192.png" width="30" height="30" alt=""><span>Add to Home Screen</span></button><p class="offline-status" role="status" aria-live="polite">Saving book for offline…</p><button class="offline-retry" type="button" hidden>Retry download</button><button class="offline-update" type="button" hidden>Refresh book</button>`;
 tools.forEach(element=>element.innerHTML=controls);
 function render(){
  let text;
  if(state==='unsupported')text='Offline saving isn’t available in this browser.';
  else if(state==='error')text=ready?'Your saved book is available. The update didn’t finish.':'The offline download didn’t finish. Try again while online.';
  else if(state==='saving')text=`${ready?'Downloading update':'Saving book for offline'}… ${progress}%`;
  else if(state==='partial')text='Some files need downloading for offline use.';
  else text=navigator.onLine?'Ready offline · full book saved':'Offline · full book available';
  for(const element of tools){
   const status=element.querySelector('.offline-status');if(status.textContent!==text)status.textContent=text;
   element.querySelector('.install-book').hidden=standalone()||installedHere;
   element.querySelector('.offline-retry').hidden=!['error','partial'].includes(state);
   element.querySelector('.offline-update').hidden=!registration?.waiting;
  }
 }
 function askStatus(){registration?.active?.postMessage({type:'OFFLINE_STATUS'});}
 function watchWorker(worker){
  if(!worker)return;
  worker.addEventListener('statechange',()=>{
   if(worker.state==='installed'){
    if(registration.active){state=ready?'ready':'saving';render();}
   }
   if(worker.state==='activated')askStatus();
   if(worker.state==='redundant'){state='error';render();}
  });
 }
 async function register(){
  try{
   registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
   registration.addEventListener('updatefound',()=>watchWorker(registration.installing));
   watchWorker(registration.installing);
   if(registration.active)askStatus();
   if(registration.waiting)render();
  }catch{state='error';render();}
 }
 if('serviceWorker' in navigator&&window.isSecureContext){
  navigator.serviceWorker.addEventListener('message',event=>{
   const message=event.data;if(message?.type!=='OFFLINE_STATUS')return;
   state=message.state;
   if(state==='saving')progress=Math.min(100,Math.floor(message.count/message.total*10)*10);
   if(state==='partial')ready=false;
   if(state==='ready'){
    ready=true;
    // Best effort only; browsers decide whether to grant persistent storage.
    if(!persistAttempted){persistAttempted=true;navigator.storage?.persist?.().catch(()=>{});}
   }
   render();
  });
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(reloadForUpdate)location.reload();else askStatus();});
  register();
 }else{state='unsupported';render();}
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;render();});
 window.addEventListener('appinstalled',()=>{installedHere=true;installPrompt=null;render();});
 window.addEventListener('online',()=>{render();if(registration?.active){askStatus();registration.update().catch(()=>{});}else if(state!=='unsupported')register();});
 window.addEventListener('offline',render);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&registration){askStatus();if(navigator.onLine)registration.update().catch(()=>{});}});
 tools.forEach(element=>{
  element.querySelector('.offline-retry').addEventListener('click',async()=>{
   state='saving';progress=0;render();
   if(!registration?.active&&!registration?.waiting){await register();return;}
   registration.active?.postMessage({type:'CACHE_BOOK'});
   try{await registration.update();}catch{state='error';render();}
  });
  element.querySelector('.offline-update').addEventListener('click',()=>{
   if(!registration?.waiting)return;
   reloadForUpdate=true;registration.waiting.postMessage({type:'APPLY_UPDATE'});
  });
  element.querySelector('.install-book').addEventListener('click',async()=>{
   if(installPrompt){
    const prompt=installPrompt;installPrompt=null;
    try{await prompt.prompt();await prompt.userChoice;}catch{/* The browser menu remains available. */}
    return;
   }
   const contents=document.querySelector('#contents-dialog');if(contents.open)contents.close();
   installDialog.showModal();document.body.style.overflow='hidden';
  });
 });
 document.querySelector('#close-install').addEventListener('click',()=>installDialog.close());
 installDialog.addEventListener('close',()=>{document.body.style.overflow=document.querySelector('dialog[open]')?'hidden':'';});
 installDialog.addEventListener('click',event=>{
  if(event.target!==installDialog)return;
  const r=installDialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)installDialog.close();
 });
 render();
})();

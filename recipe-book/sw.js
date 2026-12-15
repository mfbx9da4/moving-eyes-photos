'use strict';
const BUILD={"version":"13d4e830fc179903","assets":["./app.js","./assets/chilli-con-carne-good-food.jpg","./assets/image-1000.jpg","./assets/image-1005.jpg","./assets/image-1010.jpg","./assets/image-1034.jpg","./assets/image-1049.jpg","./assets/image-1064.jpg","./assets/image-1079.jpg","./assets/image-1094.jpg","./assets/image-1109.jpg","./assets/image-1124.jpg","./assets/image-1134.jpg","./assets/image-1140.jpg","./assets/image-1155.jpg","./assets/image-1170.jpg","./assets/image-1185.jpg","./assets/image-1191.jpg","./assets/image-1196.jpg","./assets/image-1201.jpg","./assets/image-1229.jpg","./assets/image-1244.jpg","./assets/image-1254.jpg","./assets/image-1260.jpg","./assets/image-1275.jpg","./assets/image-1291.jpg","./assets/image-1306.jpg","./assets/image-1321.jpg","./assets/image-1336.jpg","./assets/image-1351.jpg","./assets/image-1366.jpg","./assets/image-1372.jpg","./assets/image-1377.jpg","./assets/image-1382.jpg","./assets/image-1410.jpg","./assets/image-1425.jpg","./assets/image-1440.jpg","./assets/image-1456.jpg","./assets/image-1472.jpg","./assets/image-1487.jpg","./assets/image-1502.jpg","./assets/image-1518.jpg","./assets/image-1533.jpg","./assets/image-1545.jpg","./assets/image-1551.jpg","./assets/image-1557.jpg","./assets/image-1562.jpg","./assets/image-1567.jpg","./assets/image-1602.jpg","./assets/image-1618.jpg","./assets/image-1633.jpg","./assets/image-1645.jpg","./assets/image-1651.jpg","./assets/image-1666.jpg","./assets/image-1676.jpg","./assets/image-1682.jpg","./assets/image-1697.jpg","./assets/image-1712.jpg","./assets/image-1717.jpg","./assets/image-1733.jpg","./assets/image-1743.jpg","./assets/image-1749.jpg","./assets/image-1764.jpg","./assets/image-1775.jpg","./assets/image-1781.jpg","./assets/image-1787.jpg","./assets/image-1792.jpg","./assets/image-1797.jpg","./assets/image-1825.jpg","./assets/image-1840.jpg","./assets/image-1855.jpg","./assets/image-1870.jpg","./assets/image-1886.jpg","./assets/image-1901.jpg","./assets/image-1916.jpg","./assets/image-1926.jpg","./assets/image-193.jpg","./assets/image-1932.jpg","./assets/image-1947.jpg","./assets/image-1962.jpg","./assets/image-1968.jpg","./assets/image-1973.jpg","./assets/image-1978.jpg","./assets/image-198.jpg","./assets/image-2007.jpg","./assets/image-2022.jpg","./assets/image-2037.jpg","./assets/image-204.jpg","./assets/image-2052.jpg","./assets/image-2067.jpg","./assets/image-2082.jpg","./assets/image-2098.jpg","./assets/image-2114.jpg","./assets/image-2125.jpg","./assets/image-2131.jpg","./assets/image-2148.jpg","./assets/image-2163.jpg","./assets/image-2178.jpg","./assets/image-2189.jpg","./assets/image-2198.jpg","./assets/image-2203.jpg","./assets/image-2208.jpg","./assets/image-2419.jpg","./assets/image-2712.jpg","./assets/image-2752.png","./assets/image-706.jpg","./assets/image-717.jpg","./assets/image-722.jpg","./assets/image-727.jpg","./assets/image-732.jpg","./assets/image-743.jpg","./assets/image-762.jpg","./assets/image-773.jpg","./assets/image-788.jpg","./assets/image-799.jpg","./assets/image-804.jpg","./assets/image-809.jpg","./assets/image-842.jpg","./assets/image-857.jpg","./assets/image-872.jpg","./assets/image-882.jpg","./assets/image-888.jpg","./assets/image-903.jpg","./assets/image-918.jpg","./assets/image-933.jpg","./assets/image-948.jpg","./assets/image-964.jpg","./assets/image-979.jpg","./assets/image-994.jpg","./book.json","./contents.js","./icons/book-180.png","./icons/book-192.png","./icons/book-512.png","./icons/book.svg","./index.html","./manifest.webmanifest","./memory.js","./navigation.js","./og.png","./pwa.js","./reading.js","./release.js","./search.js","./styles.css"],"bytes":9968531};
const CACHE_PREFIX='dg-recipe-book-';
const SAFE_CACHE_PREFIX=CACHE_PREFIX+'v2-';
const CACHE_NAME=SAFE_CACHE_PREFIX+BUILD.version;
const ASSETS=BUILD.assets.map(path=>new URL(path,self.registration.scope).href);
const ASSET_SET=new Set(ASSETS);
const INDEX_URL=new URL('./index.html',self.registration.scope).href;
const HOME_URL=new URL('./',self.registration.scope).href;
let downloadTask;
function cleanResponse(response){
 // Navigation requests use redirect: manual. A followed redirect cannot be
 // returned to them, even when its final status is 200 (Safari and Chromium).
 if(!response.redirected)return response;
 const headers=new Headers(response.headers);
 headers.delete('content-encoding');headers.delete('content-length');
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}
async function fetchAsset(key){
 // Sites redirects /index.html to /. Fetch the canonical URL for the shell.
 const url=key===INDEX_URL?HOME_URL:key;
 const response=await fetch(new Request(url,{cache:'reload',credentials:'same-origin'}));
 if(!response.ok||response.type==='opaque'||new URL(response.url||url).origin!==self.location.origin)throw Error('Download failed');
 return cleanResponse(response);
}

async function announce(message){
 const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
 clients.forEach(client=>client.postMessage({type:'OFFLINE_STATUS',version:BUILD.version,...message}));
}
async function cacheStatus(){
 const cache=await caches.open(CACHE_NAME),keys=await cache.keys(),saved=new Set(keys.map(r=>r.url));
 const count=ASSETS.filter(url=>saved.has(url)).length;
 return {ready:count===ASSETS.length,count,total:ASSETS.length,bytes:BUILD.bytes};
}
function downloadBook(){
 if(downloadTask)return downloadTask;
 downloadTask=(async()=>{
  const cache=await caches.open(CACHE_NAME),keys=await cache.keys(),saved=new Set(keys.map(r=>r.url));
  const remaining=ASSETS.filter(url=>!saved.has(url));
  let count=ASSETS.length-remaining.length;
  await announce({state:'saving',count,total:ASSETS.length});
  // Bound concurrent downloads and wait for the entire batch before reporting failure.
  for(let offset=0;offset<remaining.length;offset+=6){
   const results=await Promise.allSettled(remaining.slice(offset,offset+6).map(async url=>{
    const response=await fetchAsset(url);
    await cache.put(url,response);count++;
   }));
   if(results.some(result=>result.status==='rejected'))throw Error('Download incomplete');
   await announce({state:'saving',count,total:ASSETS.length});
  }
  const status=await cacheStatus();
  if(!status.ready)throw Error('Download incomplete');
  return status;
 })().finally(()=>{downloadTask=null;});
 return downloadTask;
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const repairLegacy=(await caches.keys()).some(name=>name.startsWith(CACHE_PREFIX)&&!name.startsWith(SAFE_CACHE_PREFIX));
  try{await downloadBook();}
  catch(error){await caches.delete(CACHE_NAME);await announce({state:'error'});throw error;}
  // Broken v1 navigations cannot display Refresh. Repair them automatically.
  // Subsequent v2 updates keep the normal explicit-refresh behavior.
  if(repairLegacy)await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME)await caches.delete(name);
  await self.clients.claim();
  const status=await cacheStatus();await announce({state:status.ready?'ready':'partial',...status});
 })());
});
self.addEventListener('message',event=>{
 if(event.data?.type==='APPLY_UPDATE'){event.waitUntil(self.skipWaiting());return;}
 if(event.data?.type==='OFFLINE_STATUS'){
  event.waitUntil(cacheStatus().then(status=>event.source?.postMessage({type:'OFFLINE_STATUS',version:BUILD.version,state:status.ready?'ready':'partial',...status})));return;
 }
 if(event.data?.type==='CACHE_BOOK')event.waitUntil((async()=>{
  try{const status=await downloadBook();await announce({state:'ready',...status});}
  catch{await announce({state:'error'});}
 })());
});
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin||!url.href.startsWith(self.registration.scope))return;
 url.hash='';url.search='';
 const key=request.mode==='navigate'?INDEX_URL:url.href;
 if(!ASSET_SET.has(key))return;
 event.respondWith((async()=>{
  let cache,cached;
  try{cache=await caches.open(CACHE_NAME);cached=await cache.match(key);}catch{/* Online reading still works if storage is unavailable. */}
  if(cached)return cleanResponse(cached);
  // Normalize both saved responses and recovery downloads before returning them.
  const response=await fetchAsset(key);
  if(cache)try{await cache.put(key,response.clone());}catch{/* Storage limits must not break an online page. */}
  return response;
 })());
});

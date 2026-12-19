const CACHE_NAME="whisper-shell-v8";
// Keep the existing warmed cache of pinned libraries and fonts.
const ASSETS="whisper-static-v7";
const SHELL_FILES=["./index.html","./manifest.json","./icon-192.png","./icon-512.png"];
const shell=new URL("./index.html",self.registration.scope).href;
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    await cache.addAll(SHELL_FILES.map(path=>new Request(new URL(path,self.registration.scope),{cache:"reload"})));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for(const k of await caches.keys())if(k.startsWith("whisper-shell-")&&k!==CACHE_NAME)await caches.delete(k);
    await self.clients.claim();
  })());
});
let refreshInFlight=null, refreshSequence=0;
function refreshShell(cacheBust=false){
  if(refreshInFlight&&!cacheBust)return refreshInFlight;
  const sequence=++refreshSequence;
  const promise=(async()=>{
    const c=await caches.open(CACHE_NAME),old=await c.match(shell);
    const url=new URL(shell);
    if(cacheBust)url.searchParams.set("whisper_check",String(Date.now()));
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),15000);
    try{
      const res=await fetch(url,{cache:"no-store",signal:controller.signal});
      if(!res.ok)throw Error("HTTP "+res.status);
      const body=await res.clone().text();
      if(!body.includes('id="chat-screen"')||!body.includes("<!doctype html>"))throw Error("Invalid shell");
      const changed=old&&(await old.text())!==body;
      // A superseded request must not replace a newer response.
      if(sequence===refreshSequence){
        try{await c.put(shell,res.clone());}catch{}
      }
      if(changed&&sequence===refreshSequence){
        for(const client of await self.clients.matchAll({type:"window"})){
          client.postMessage({type:"WHISPER_UPDATE"});
        }
      }
      return res;
    }finally{clearTimeout(timer);}
  })();
  refreshInFlight=promise;
  promise.finally(()=>{if(refreshInFlight===promise)refreshInFlight=null;}).catch(()=>{});
  return promise;
}
self.addEventListener("fetch",event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=="GET")return;
 if(req.mode==="navigate"&&u.origin===self.location.origin&&(u.pathname===new URL(shell).pathname||u.pathname===new URL("./",shell).pathname)){
   const cached=caches.open(CACHE_NAME).then(c=>c.match(shell));
   if(u.searchParams.has("whisper_refresh")){
     // User explicitly requested a fresh version. Fall back to a working shell if offline.
     event.respondWith(refreshShell(true).catch(()=>cached.then(old=>old||Response.error())));
   }else{
     const refresh=refreshShell().then(res=>res.clone());
     event.waitUntil(refresh.catch(()=>{}));
     event.respondWith(cached.then(old=>old||refresh).catch(()=>Response.error()));
   }
   return;
 }
 const staticAsset=(u.origin==="https://www.gstatic.com"&&u.pathname.startsWith("/firebasejs/11.0.0/")&&req.destination==="script")||(u.origin==="https://esm.sh"&&req.destination==="script")||((u.origin==="https://fonts.googleapis.com"||u.origin==="https://fonts.gstatic.com")&&["style","font"].includes(req.destination));
 if(!staticAsset)return;
 event.respondWith((async()=>{
   const c=await caches.open(ASSETS),old=await c.match(req);
   if(old)return old;
   const res=await fetch(req);
   if(res.ok)try{await c.put(req,res.clone());}catch{}
   return res;
 })());
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow("./index.html");
    })
  );
});

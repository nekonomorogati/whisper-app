const CACHE_NAME="whisper-shell-v7";
const ASSETS="whisper-static-v7";
const SHELL_FILES=["./index.html","./manifest.json","./icon-192.png","./icon-512.png"];
const shell=new URL("./index.html",self.registration.scope).href;
self.addEventListener("install",event=>{event.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(SHELL_FILES)));self.skipWaiting();});
self.addEventListener("activate",event=>{event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith("whisper-")&&k!==CACHE_NAME&&k!==ASSETS)await caches.delete(k);await self.clients.claim();})());});
self.addEventListener("fetch",event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=="GET")return;
 if(req.mode==="navigate"&&u.origin===self.location.origin&&(u.pathname===new URL(shell).pathname||u.pathname===new URL("./",shell).pathname)){
   const cached=caches.open(CACHE_NAME).then(c=>c.match(shell));
   const refresh=(async()=>{
     const c=await caches.open(CACHE_NAME),old=await cached;
     const res=await fetch(shell,{cache:"no-cache"});
     if(res.ok){
       const changed=old&&(await old.text())!==(await res.clone().text());
       await c.put(shell,res.clone());
       if(changed){for(const client of await self.clients.matchAll({type:"window"}))client.postMessage({type:"WHISPER_UPDATE"});}
     }
     return res;
   })();
   event.waitUntil(refresh.catch(()=>{}));
   event.respondWith(cached.then(old=>old||refresh).catch(()=>Response.error()));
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

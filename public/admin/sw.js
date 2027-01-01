const CACHE_NAME="perfumeria-jb-admin-shell-v126";
const OFFLINE_PAGE="/admin/offline.html";
const STATIC_ASSETS=[
  OFFLINE_PAGE,
  "/manifest-admin.json",
  "/assets/styles.css",
  "/assets/admin-mobile-pwa.css",
  "/assets/admin-full-page-views.css",
  "/assets/admin-mobile-pwa-navigation.css",
  "/assets/admin-mobile-ux.css",
  "/assets/admin-mobile-ux-category-hierarchy.css",
  "/assets/admin-product-wizard.js",
  "/assets/admin-operations-navigation.js",
  "/assets/admin-navigation.js",
  "/assets/admin-catalog-navigation.js",
  "/assets/admin-v2.js",
  "/assets/admin-promotions.js",
  "/assets/admin-credit-status.css",
  "/assets/customer-loyalty.css",
  "/assets/customer-loyalty.mjs",
  "/assets/credit-portfolio.mjs",
  "/assets/admin-creative-studio.js",
  "/assets/admin-creative-studio-canvas.js",
  "/assets/admin-creative-studio-view.js",
  "/assets/admin-creative-studio.css",
  "/assets/admin-auth-watchdog.js",
  "/assets/admin-bootstrap-diagnostics.js",
  "/assets/admin-passkeys.js",
  "/assets/admin-password-visibility.js",
  "/assets/admin-fragrance-assistant.mjs",
  "/assets/admin-product-duplicate-advisor.mjs",
  "/assets/admin-product-duplicate-advisor.css",
  "/assets/maison-jb-admin-compact.css",
  "/assets/jbae-research-cache.mjs",
  "/assets/catalog-options.js",
  "/assets/product-image-framing.js",
  "/assets/product-image-framing-ui.js",
  "/assets/product-image-background-removal.js",
  "/assets/product-image-studio.js",
  "/assets/studio-scenes/burgundy-marble-light.svg",
  "/assets/studio-scenes/burgundy-marble-black.svg",
  "/assets/studio-scenes/blue-night-marble.svg",
  "/assets/jb-analytics-admin.js",
  "/assets/admin-session.js",
  "/assets/admin-date-format.js",
  "/assets/admin-public-orders.js",
  "/assets/admin-after-sales-policy.js",
  "/assets/admin-route-access.mjs",
  "/assets/admin-staff-management.js",
  "/assets/admin-security-management.js",
  "/assets/admin-customer-reviews.js",
  "/assets/admin-commerce-operations.js",
  "/assets/admin-locations.js",
  "/assets/inventory-metrics.js",
  "/assets/catalog-transfer.js",
  "/assets/catalog-pdf.js",
  "/assets/olfactory-notes.js",
  "/assets/catalog-publication.js",
  "/assets/catalog-sharing.mjs",
  "/assets/catalog-share-qr.js",
  "/assets/qrcode-generator.js",
  "/assets/catalog-sharing.css",
  "/assets/campaign-templates.js",
  "/assets/admin-pwa-install.js",
  "/assets/admin-push-notifications.js",
  "/assets/admin-push-notifications.css",
  "/assets/runtime-config.js",
  "/assets/logo-jb-mark.svg",
  "/assets/pwa-admin-icon.svg",
  "/assets/pwa-admin-maskable.svg",
  "/assets/pwa-admin-apple-touch-icon.png"
];

self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    // Force-refresh the lazy Creative Studio loader and its dependencies.
    await cache.delete("/assets/admin-navigation.js");
    // Refresh route-level permissions so new Admin modules are available after the PWA updates.
    await cache.delete("/assets/admin-route-access.mjs");
    await cache.delete("/assets/admin-staff-management.js");
    await cache.delete("/assets/admin-security-management.js");
    await cache.delete("/assets/admin-feedback.js");
    // Refresh the promotions editor when its target scopes or fragrance-family options change.
    await cache.delete("/assets/admin-promotions.js");
    await cache.delete("/assets/admin-creative-studio.js");
    await cache.delete("/assets/admin-creative-studio-canvas.js");
    await cache.delete("/assets/admin-creative-studio-view.js");
    await cache.delete("/assets/admin-creative-studio.css");
    // Refresh Admin navigation, JBAE evidence diagnostics, local research cache, duplicate advisor, product photo studio, and the original-preserving photo editor before precaching the shell.
    await cache.delete("/assets/admin-mobile-pwa.css");
    await cache.delete("/assets/admin-full-page-views.css");
    // Refresh compact form density, customer codes and loyalty reminder helpers.
    await cache.delete("/assets/admin-mobile-ux.css");
    await cache.delete("/assets/admin-mobile-ux-category-hierarchy.css");
    await cache.delete("/assets/maison-jb-admin-compact.css");
    await cache.delete("/assets/admin-fragrance-assistant.mjs");
    await cache.delete("/assets/jbae-research-cache.mjs");
    await cache.delete("/assets/admin-push-notifications.js");
    await cache.delete("/assets/admin-push-notifications.css");
    await cache.delete("/assets/admin-product-wizard.js");
    await cache.delete("/assets/admin-catalog-navigation.js");
    await cache.delete("/assets/admin-v2.js");
    await cache.delete("/assets/customer-loyalty.css");
    await cache.delete("/assets/customer-loyalty.mjs");
    await cache.delete("/assets/admin-auth-ui.js");
    await cache.delete("/assets/admin-auth-watchdog.js");
    await cache.delete("/assets/admin-passkeys.js");
    await cache.delete("/assets/runtime-config.js");
    await cache.delete("/assets/admin-password-visibility.js");
    await cache.delete("/assets/product-image-studio.js");
    await cache.delete("/assets/product-image-background-removal.js");
    await cache.delete("/assets/inventory-metrics.js");
    await cache.addAll(STATIC_ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys
      .filter(key=>key.startsWith("perfumeria-jb-admin-shell-")&&key!==CACHE_NAME)
      .map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch",event=>{
  const request=event.request;
  const url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin)return;

  // Never cache owner sessions, catalog responses, sales, or other API data.
  if(url.pathname.startsWith("/api/"))return;

  // Keep the authenticated Admin document network-only. On network failure,
  // show a static explanation; never persist the login/dashboard HTML.
  if(request.mode==="navigate"&&
    ["/admin","/admin/","/admin/index.html"].includes(url.pathname)){
    event.respondWith(fetch(request).catch(async()=>{
      return await caches.match(OFFLINE_PAGE)||
        new Response("Perfumería JB requiere conexión para abrir la administración.",{
          status:503,
          headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"no-store"}
        });
    }));
    return;
  }

  // Password login is network-only: do not let a stale PWA shell cache shadow its controller.
  if(url.pathname==="/assets/admin-auth-ui.js")return;

  if(!STATIC_ASSETS.includes(url.pathname))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME);
    const cached=await cache.match(request,{ignoreSearch:true});
    try{
      const response=await fetch(request);
      if(response.ok)await cache.put(request,response.clone());
      return response;
    }catch{
      return cached||Response.error();
    }
  })());
});


self.addEventListener("push",event=>{
  event.waitUntil((async()=>{
    let payload={};
    try{
      payload=event.data?event.data.json():{};
    }catch{
      try{payload={body:event.data?.text()||""};}catch{payload={};}
    }
    const requestedTitle=String(payload.title||"MAISON JB").slice(0,80);
    let target="/admin/";
    try{
      const candidate=new URL(String(payload.url||"/admin/"),self.location.origin);
      if(candidate.origin===self.location.origin&&
        (candidate.pathname==="/admin"||candidate.pathname.startsWith("/admin/"))){
        target=candidate.pathname+candidate.search+candidate.hash;
      }
    }catch{}
    await self.registration.showNotification(requestedTitle,{
      body:"Hay una notificación pendiente en tu panel. Abrí MAISON JB Admin para revisarla.",
      icon:"/assets/pwa-admin-icon.svg",
      badge:"/assets/pwa-admin-icon.svg",
      tag:"maison-jb-admin-"+String(payload.notificationId||"alerta").slice(0,100),
      renotify:false,
      data:{url:target},
    });
  })());
});

self.addEventListener("notificationclick",event=>{
  event.notification.close();
  let target="/admin/";
  try{
    const candidate=new URL(String(event.notification.data?.url||"/admin/"),self.location.origin);
    if(candidate.origin===self.location.origin&&
      (candidate.pathname==="/admin"||candidate.pathname.startsWith("/admin/"))){
      target=candidate.pathname+candidate.search+candidate.hash;
    }
  }catch{}
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of windows){
      if(new URL(client.url).origin!==self.location.origin)continue;
      if(!new URL(client.url).pathname.startsWith("/admin"))continue;
      await client.navigate(target);
      return client.focus();
    }
    if(self.clients.openWindow)return self.clients.openWindow(target);
    return undefined;
  })());
});

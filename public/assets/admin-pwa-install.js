const installButton=document.querySelector("[data-admin-pwa-install]");
const status=document.querySelector("[data-admin-pwa-status]");
const iosHelp=document.querySelector("[data-admin-pwa-ios-help]");
const supportsWebInstall=typeof Navigator.prototype.install==="function";
let installPrompt=null;

const isStandalone=()=>window.matchMedia?.("(display-mode: standalone)").matches||
  navigator.standalone===true;
const setStatus=message=>{
  if(!status)return;
  status.textContent=message;
  status.hidden=!message;
};

if(isStandalone()){
  if(installButton)installButton.hidden=true;
  if(iosHelp)iosHelp.hidden=true;
}else if(supportsWebInstall&&installButton){
  installButton.hidden=false;
}

const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||
  (navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
if(isIOS&&!isStandalone()&&iosHelp)iosHelp.hidden=false;

window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();
  if(isStandalone())return;
  installPrompt=event;
  if(!supportsWebInstall&&installButton)installButton.hidden=false;
});

if(installButton){
  installButton.addEventListener("click",async()=>{
    if(installButton.getAttribute("aria-disabled")==="true"||isStandalone())return;
    if(!supportsWebInstall&&!installPrompt)return;

    installButton.setAttribute("aria-disabled","true");
    try{
      if(supportsWebInstall){
        // Keep this call synchronous with the user gesture.
        await navigator.install();
        installButton.hidden=true;
        setStatus("Perfumería JB quedó instalada o abierta.");
      }else{
        const promptEvent=installPrompt;
        installPrompt=null;
        await promptEvent.prompt();
        const choice=await promptEvent.userChoice;
        installButton.hidden=true;
        if(choice?.outcome==="accepted"){
          setStatus("La instalación de Perfumería JB fue aceptada.");
        }else{
          setStatus("La instalación no se completó. Podés volver a intentarlo desde el menú del navegador.");
        }
      }
    }catch(error){
      if(error?.name==="AbortError"){
        setStatus("La instalación fue cancelada o no se pudo completar.");
      }else{
        setStatus("No se pudo iniciar la instalación. Comprobá el navegador y volvé a intentarlo.");
        console.error("Perfumería JB install failed:",error);
      }
      if(!supportsWebInstall)installButton.hidden=true;
    }finally{
      installButton.removeAttribute("aria-disabled");
    }
  });
}

window.addEventListener("appinstalled",()=>{
  installPrompt=null;
  if(installButton)installButton.hidden=true;
  if(iosHelp)iosHelp.hidden=true;
  setStatus("Perfumería JB quedó instalada en este dispositivo.");
});

if("serviceWorker" in navigator){
  const hadActiveController=Boolean(navigator.serviceWorker.controller);
  let reloadedAfterUpdate=false;

  if(hadActiveController){
    navigator.serviceWorker.addEventListener("controllerchange",()=>{
      if(reloadedAfterUpdate)return;
      reloadedAfterUpdate=true;
      window.location.reload();
    });
  }

  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("/admin/sw.js",{scope:"/admin/",updateViaCache:"none"})
      .then(registration=>registration.update().catch(()=>null))
      .catch(()=>{
        setStatus("No se pudo activar el modo de aplicación. Comprobá la conexión y recargá la página.");
      });
  },{once:true});
}else{
  setStatus("Este navegador no admite el modo de aplicación instalable.");
}

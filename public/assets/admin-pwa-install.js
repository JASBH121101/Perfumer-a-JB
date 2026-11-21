const installButton=document.querySelector("[data-admin-pwa-install]");
const status=document.querySelector("[data-admin-pwa-status]");
const iosHelp=document.querySelector("[data-admin-pwa-ios-help]");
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
}

const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||
  (navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
if(isIOS&&!isStandalone()&&iosHelp)iosHelp.hidden=false;

window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();
  if(isStandalone())return;
  installPrompt=event;
  if(installButton)installButton.hidden=false;
});

if(installButton){
  installButton.addEventListener("click",async()=>{
    if(!installPrompt||isStandalone())return;
    const promptEvent=installPrompt;
    installPrompt=null;
    installButton.disabled=true;
    try{
      await promptEvent.prompt();
      const choice=await promptEvent.userChoice;
      if(choice?.outcome==="accepted"){
        installButton.hidden=true;
        setStatus("La instalación de Perfumería JB fue aceptada.");
      }else{
        installButton.hidden=true;
        setStatus("La instalación no se completó. Podés volver a intentarlo desde el menú del navegador.");
      }
    }catch{
      installButton.hidden=true;
      setStatus("No se pudo abrir la instalación. Usá el menú del navegador para añadir la app.");
    }finally{
      installButton.disabled=false;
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
  window.addEventListener("load",()=>{
    navigator.serviceWorker.register("./sw.js",{scope:"./"}).catch(()=>{
      setStatus("No se pudo activar el modo de aplicación. Comprobá la conexión y recargá la página.");
    });
  },{once:true});
}else{
  setStatus("Este navegador no admite el modo de aplicación instalable.");
}

/* MAISON JB Admin — three-step product flow and mobile shortcuts. */
const editor=document.querySelector("#product-editor");
const form=document.querySelector("#product-form");
const scrollRegion=document.querySelector("#product-form-scroll");
const wizardSteps=[...document.querySelectorAll("[data-product-wizard-step]")];
const wizardProgress=document.querySelector("[data-product-wizard-progress]");
const wizardStatus=document.querySelector("[data-product-wizard-status]");
const wizardBar=document.querySelector("[data-product-wizard-bar]");
const wizardProgressTrack=document.querySelector(".product-wizard-progress__track");
const previousButton=document.querySelector("[data-product-wizard-prev]");
const nextButton=document.querySelector("[data-product-wizard-next]");
const saveButton=form?.querySelector('button[type="submit"]');
const mobileWizard=window.matchMedia("(max-width: 767px)");
let currentStep=1;
const stepNames=["Esencial","Detalles y perfil","Inventario y publicación"];
function setWizardStep(step,{focus=false}={}){
  currentStep=Math.max(1,Math.min(3,Number(step)||1));
  const enabled=mobileWizard.matches;
  wizardSteps.forEach((section,index)=>{
    section.hidden=enabled&&index+1!==currentStep;
    if(index+1===currentStep)section.setAttribute("aria-current","step");
    else section.removeAttribute("aria-current");
  });
  if(wizardProgress)wizardProgress.hidden=!enabled;
  if(wizardStatus)wizardStatus.textContent="Paso "+currentStep+" de 3 · "+stepNames[currentStep-1];
  if(wizardBar)wizardBar.style.width=(currentStep/3*100)+"%";
  if(wizardProgressTrack)wizardProgressTrack.setAttribute("aria-valuenow",String(currentStep));
  if(previousButton)previousButton.hidden=!enabled||currentStep===1;
  if(nextButton)nextButton.hidden=!enabled||currentStep===3;
  if(saveButton)saveButton.hidden=enabled&&currentStep!==3;
  if(scrollRegion)scrollRegion.scrollTop=0;
  if(focus&&enabled){
    const target=wizardSteps[currentStep-1]?.querySelector('input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled]),button:not([disabled])');
    target?.focus({preventScroll:true});
  }
}
function firstInvalidWithin(root){
  return [...(root?.querySelectorAll("input,select,textarea")||[])].find(control=>control.willValidate&&!control.validity.valid);
}
function syncResponsiveMode(){
  if(!editor)return;
  const advanced=editor.querySelector(".product-advanced-fields");
  if(!mobileWizard.matches){
    if(advanced)advanced.open=true;
    wizardSteps.forEach(section=>section.hidden=false);
    if(wizardProgress)wizardProgress.hidden=true;
    if(previousButton)previousButton.hidden=true;
    if(nextButton)nextButton.hidden=true;
    if(saveButton)saveButton.hidden=false;
  }else if(!editor.hidden){
    if(advanced)advanced.open=false;
    setWizardStep(currentStep);
  }
}
previousButton?.addEventListener("click",()=>setWizardStep(currentStep-1,{focus:true}));
nextButton?.addEventListener("click",()=>{
  const invalid=firstInvalidWithin(wizardSteps[currentStep-1]);
  if(invalid){invalid.reportValidity();return;}
  setWizardStep(currentStep+1,{focus:true});
});
saveButton?.addEventListener("click",event=>{
  if(!mobileWizard.matches)return;
  const invalid=firstInvalidWithin(form);
  if(!invalid)return;
  event.preventDefault();
  const invalidStep=Number(invalid.closest("[data-product-wizard-step]")?.dataset.productWizardStep||1);
  setWizardStep(invalidStep);
  requestAnimationFrame(()=>invalid.reportValidity());
});
if(editor){
  const observer=new MutationObserver(()=>{
    if(!editor.hidden){
      currentStep=1;
      syncResponsiveMode();
      setWizardStep(1);
    }
  });
  observer.observe(editor,{attributes:true,attributeFilter:["hidden"]});
}
if(typeof mobileWizard.addEventListener==="function")mobileWizard.addEventListener("change",syncResponsiveMode);
else mobileWizard.addListener?.(syncResponsiveMode);
syncResponsiveMode();

/* Quick access to the existing product-creation workflow. */
document.querySelector("#admin-quick-new-product")?.addEventListener("click",()=>{
  document.querySelector("#new-product")?.click();
});

/* Keep the secondary dashboard summary collapsed on phones, expanded on larger screens. */
const secondaryHome=document.querySelector(".admin-home-secondary");
if(secondaryHome){
  const syncHomeDensity=()=>{
    if(mobileWizard.matches)secondaryHome.open=false;
    else secondaryHome.open=true;
  };
  syncHomeDensity();
  if(typeof mobileWizard.addEventListener==="function")mobileWizard.addEventListener("change",syncHomeDensity);
  else mobileWizard.addListener?.(syncHomeDensity);
}

/* Fast multi-select chips for usage moments and recommended climate. */
const chipChoices={
  timesOfDay:["Día","Noche","Oficina","Citas","Diario","Eventos"],
  climateTags:["Calor","Clima fresco","Frío","Templado","Húmedo"]
};
function syncChipState(input,container){
  const selected=new Set(input.value.split(/[,;\n]+/u).map(value=>value.trim().toLocaleLowerCase("es")).filter(Boolean));
  container.querySelectorAll("button[data-chip-value]").forEach(button=>{
    button.setAttribute("aria-pressed",selected.has(button.dataset.chipValue.toLocaleLowerCase("es"))?"true":"false");
  });
}
function enhanceUsageFields(){
  const host=document.querySelector("#attribute-fields");
  if(!host)return;
  for(const [key,choices] of Object.entries(chipChoices)){
    const input=host.querySelector('[name="attribute:'+key+'"]');
    if(!(input instanceof HTMLInputElement)||input.dataset.quickChipsReady==="true")continue;
    input.dataset.quickChipsReady="true";
    const chips=document.createElement("div");
    chips.className="admin-quick-chips";
    chips.setAttribute("aria-label",key==="timesOfDay"?"Momentos de uso":"Clima recomendado");
    for(const value of choices){
      const button=document.createElement("button");
      button.type="button";
      button.className="admin-quick-chip";
      button.dataset.chipValue=value;
      button.setAttribute("aria-pressed","false");
      button.textContent=value;
      button.addEventListener("click",()=>{
        const values=input.value.split(/[,;\n]+/u).map(item=>item.trim()).filter(Boolean);
        const exists=values.some(item=>item.toLocaleLowerCase("es")===value.toLocaleLowerCase("es"));
        const next=exists?values.filter(item=>item.toLocaleLowerCase("es")!==value.toLocaleLowerCase("es")):[...values,value];
        input.value=next.join(", ");
        input.dispatchEvent(new Event("input",{bubbles:true}));
        syncChipState(input,chips);
      });
      chips.append(button);
    }
    input.insertAdjacentElement("afterend",chips);
    input.addEventListener("input",()=>syncChipState(input,chips));
    syncChipState(input,chips);
  }
}
const attributeHost=document.querySelector("#attribute-fields");
if(attributeHost){
  const chipObserver=new MutationObserver(enhanceUsageFields);
  chipObserver.observe(attributeHost,{childList:true,subtree:true});
  enhanceUsageFields();
}

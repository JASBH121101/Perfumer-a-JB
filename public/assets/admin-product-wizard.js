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
  const controls=[...(root?.querySelectorAll("input,select,textarea")||[])];
  return controls.find(control=>{
    if(control.disabled||control.type==="hidden"||control.closest("[hidden]"))return false;
    if(control.required){
      if(control.type==="checkbox")return !control.checked;
      if(control.type==="radio")return !root.querySelector('input[type="radio"][name="'+CSS.escape(control.name)+'"]:checked');
      if(control.type==="file")return !control.files?.length;
      return String(control.value??"").trim()==="";
    }
    return control.willValidate&&!control.validity.valid;
  });
}
function requiredFieldLabel(control){
  const label=control?.labels?.[0]||control?.closest("label");
  const text=String(label?.textContent||"").replace(/\*/gu," ").replace(/\s+/gu," ").trim();
  return text||control?.getAttribute("aria-label")||control?.name||"Campo obligatorio";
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
previousButton?.addEventListener("click",()=>setWizardStep(currentStep-1));
function clearRequiredFieldFeedback(control){
  if(control?.hasAttribute?.("aria-invalid"))control.removeAttribute("aria-invalid");
  if(firstInvalidWithin(wizardSteps[currentStep-1]))return;
  if(wizardStatus)wizardStatus.textContent="Paso "+currentStep+" de 3 · "+stepNames[currentStep-1];
  const editorMessage=document.querySelector("#editor-message");
  if(editorMessage&&editorMessage.textContent.startsWith("Falta completar:"))editorMessage.textContent="";
}
form?.addEventListener("input",event=>clearRequiredFieldFeedback(event.target));
form?.addEventListener("change",event=>clearRequiredFieldFeedback(event.target));
form?.addEventListener("click",event=>{
  const target=event.target?.nodeType===1?event.target:event.target?.parentElement;
  const next=target?.closest?.("[data-product-wizard-next]");
  if(!next||!form.contains(next))return;
  event.preventDefault();
  const activeStep=wizardSteps[currentStep-1]||wizardSteps[0];
  const invalid=firstInvalidWithin(activeStep);
  if(invalid){
    const label=requiredFieldLabel(invalid);
    if(wizardStatus)wizardStatus.textContent="Paso "+currentStep+" de 3 · Falta: "+label;
    const editorMessage=document.querySelector("#editor-message");
    if(editorMessage)editorMessage.textContent="Falta completar: "+label+".";
    invalid.setAttribute("aria-invalid","true");
    invalid.reportValidity?.();
    invalid.focus?.({preventScroll:true});
    return;
  }
  const editorMessage=document.querySelector("#editor-message");
  if(editorMessage)editorMessage.textContent="";
  setWizardStep(currentStep+1);
},true);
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

/* Fast perfume size presets; the numeric field remains editable for custom volumes. */
function enhanceBottleSizeField(){
  const host=document.querySelector("#attribute-fields");
  const input=host?.querySelector('[name="attribute:volumeMl"]');
  if(!(input instanceof HTMLInputElement)||input.dataset.quickSizesReady==="true")return;
  input.dataset.quickSizesReady="true";
  const chips=document.createElement("div");
  chips.className="admin-quick-chips admin-bottle-size-chips";
  chips.setAttribute("aria-label","Tamaños rápidos de botella");
  for(const value of ["30","50","100"]){
    const button=document.createElement("button");
    button.type="button";button.className="admin-quick-chip";button.dataset.bottleSize=value;
    button.textContent=value+" ml";
    button.setAttribute("aria-pressed",String(input.value===value));
    button.addEventListener("click",()=>{
      input.value=value;
      input.dispatchEvent(new Event("input",{bubbles:true}));
      input.dispatchEvent(new Event("change",{bubbles:true}));
      chips.querySelectorAll("button[data-bottle-size]").forEach(item=>item.setAttribute("aria-pressed",String(item===button)));
    });
    chips.append(button);
  }
  const custom=document.createElement("button");
  custom.type="button";custom.className="admin-quick-chip";custom.textContent="Otro tamaño";
  custom.addEventListener("click",()=>{
    chips.querySelectorAll("button[data-bottle-size]").forEach(item=>item.setAttribute("aria-pressed","false"));
    input.focus({preventScroll:true});
    input.select?.();
  });
  chips.append(custom);
  input.insertAdjacentElement("afterend",chips);
}

/* Build editable commercial copy only from facts already entered by the operator. */
function enhanceDescriptionTemplate(){
  const textarea=form?.querySelector('[name="description"]');
  if(!(textarea instanceof HTMLTextAreaElement)||textarea.dataset.templateButtonReady==="true")return;
  textarea.dataset.templateButtonReady="true";
  const button=document.createElement("button");
  button.type="button";button.className="admin-quick-chip admin-description-template";
  button.textContent="Autocompletar plantilla";
  button.addEventListener("click",()=>{
    const getValue=key=>{
      const fields=[...form.querySelectorAll('[name="attribute:'+key+'"]')];
      const checkboxFields=fields.filter(node=>node instanceof HTMLInputElement&&node.type==="checkbox");
      if(checkboxFields.length)return checkboxFields.filter(node=>node.checked).map(node=>node.value).join(", ");
      const node=fields[0];
      if(node instanceof HTMLSelectElement){
        return node.multiple
          ? [...node.selectedOptions].map(option=>option.textContent?.trim()||option.value).filter(Boolean).join(", ")
          : node.selectedOptions?.[0]?.textContent?.trim()||"";
      }
      return String(node?.value||"").trim();
    };
    const lines=[];
    const add=(label,value)=>{if(value)lines.push(label+": "+value);};
    add("Concentración",getValue("concentration"));
    add("Contenido",getValue("volumeMl")?getValue("volumeMl")+" ml":"");
    add("Categoría / estilo",getValue("commercialFamily"));
    add("Familia olfativa",getValue("olfactoryFamily"));
    add("Notas de salida",getValue("topNotes"));
    add("Notas de corazón",getValue("heartNotes"));
    add("Notas de fondo",getValue("baseNotes"));
    add("Ocasión",getValue("timesOfDay"));
    add("Duración estimada",getValue("longevity"));
    const status=document.querySelector("#editor-message");
    if(!lines.length){
      if(status)status.textContent="Completá primero algunos detalles y notas en el paso 2 para generar una descripción.";
      return;
    }
    const generated=lines.join("\n");
    const current=textarea.value.trim();
    if(!current)textarea.value=generated;
    else if(!current.includes(generated))textarea.value=current+"\n\n"+generated;
    textarea.dispatchEvent(new Event("input",{bubbles:true}));
    if(status)status.textContent="Plantilla agregada. Revisá y editá la descripción antes de guardar.";
  });
  textarea.closest("label")?.insertAdjacentElement("afterend",button);
}
const registrationHost=document.querySelector("#attribute-fields");
if(registrationHost){
  const registrationObserver=new MutationObserver(()=>{
    enhanceBottleSizeField();
    enhanceDescriptionTemplate();
  });
  registrationObserver.observe(registrationHost,{childList:true,subtree:true});
}
enhanceDescriptionTemplate();

/* Quick access to the existing product-creation workflow. */
document.querySelector("#admin-quick-new-product")?.addEventListener("click",()=>{
  const dashboard=document.querySelector("#dashboard");
  dashboard?.querySelector('.admin-nav [data-admin-nav="catalog"]')?.click();
  dashboard?.querySelector('[data-catalog-open="products"]')?.click();
  dashboard?.querySelector("#new-product")?.click();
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
    if(!(input instanceof HTMLInputElement)||input.type!=="text"||input.dataset.quickChipsReady==="true")continue;
    input.dataset.quickChipsReady="true";
    const chips=document.createElement("div");
    chips.className="admin-quick-chips";
    chips.setAttribute("aria-label","Clima recomendado");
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

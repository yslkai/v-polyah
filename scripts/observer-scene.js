(() => {
  "use strict";
  const instances=new WeakMap();
  const element=(tag,name,text)=>{const node=document.createElement(tag);node.className=name;if(text)node.textContent=text;return node;};
  function create(settings,items,{onOpen}={}){
    const records=settings.views.map(view=>items.find(item=>item.id===view.photoId&&item.subjectConfirmed));
    if(records.some(item=>!item))throw new Error("Не найдены подтверждённые портреты эпизода");
    const root=element("div","observer-views"),frame=element("button","observer-photo"),controls=element("div","observer-controls");
    root.dataset.view=settings.views[0].photoId;root.style.setProperty("--view-duration",`${settings.switchMs}ms`);
    frame.type="button";frame.setAttribute("aria-haspopup","dialog");frame.style.aspectRatio=`${settings.width} / ${settings.height}`;
    controls.setAttribute("role","group");controls.setAttribute("aria-label","Ракурс документального портрета");
    const caption=element("p","observer-caption","Документальная фотография"),status=element("p","observer-status");status.setAttribute("role","status");
    let current=0,ticket=0,disposed=false;const images=new Map(),buttons=[];
    function image(index,initial=false){
      const previous=images.get(index);if(previous&&!previous.failed)return previous;
      if(previous){previous.node.remove();previous.node.removeAttribute("src");previous.node.removeAttribute("srcset");images.delete(index);}
      const item=records[index],node=element("img","observer-photo-image");node.alt=settings.views[index].alt;
      node.width=item.width;node.height=item.height;node.decoding="async";node.loading=index===0?"lazy":"eager";
      const entry={node,ready:false,pending:null};images.set(index,entry);
      // The second source is assigned only when explicitly selected.
      node.src=item.thumbnail||item.originalSrc||item.src;
      const sources=BookPhotos.sourceSet(item);if(sources){node.srcset=sources;node.sizes="(max-width:430px) calc(100vw - 76px), (max-width:1000px) 480px, 540px";}
      node.addEventListener("error",()=>{entry.failed=true;if(!disposed&&index===0&&current===0)status.textContent="Портрет не загрузился. Можно выбрать другой ракурс.";},{once:true});
      if(initial){node.dataset.active="true";frame.append(node);}
      return entry;
    }
    function ready(index){
      const entry=image(index);if(entry.ready)return Promise.resolve(entry.node);if(entry.pending)return entry.pending;
      entry.pending=new Promise((resolve,reject)=>{
        let settled=false;
        const done=async()=>{if(settled)return;settled=true;try{if(entry.node.decode)await entry.node.decode();entry.ready=true;resolve(entry.node);}catch(error){reject(error);}};
        entry.node.addEventListener("load",done,{once:true});entry.node.addEventListener("error",()=>{if(!settled){settled=true;reject(new Error("Portrait unavailable"));}},{once:true});
        if(entry.node.complete&&entry.node.naturalWidth)done();
      }).catch(error=>{entry.pending=null;entry.node.removeAttribute("src");entry.node.removeAttribute("srcset");if(images.get(index)===entry)images.delete(index);throw error;});
      return entry.pending;
    }
    function show(index){
      current=index;root.dataset.view=settings.views[index].photoId;
      for(const [key,entry]of images){entry.node.dataset.active=String(key===index);entry.node.setAttribute("aria-hidden",String(key!==index));}
      buttons.forEach((button,key)=>button.setAttribute("aria-pressed",String(key===index)));
      frame.setAttribute("aria-label",`Увеличить документальный портрет: ${settings.views[index].label.toLowerCase()}`);
    }
    async function select(index){
      if(disposed||!Number.isInteger(index)||index<0||index>=records.length)return;
      const own=++ticket;
      if(index===current){status.textContent="";frame.removeAttribute("aria-busy");return;}
      status.textContent="Загрузка ракурса…";frame.setAttribute("aria-busy","true");
      try{
        const node=await ready(index);if(disposed||own!==ticket)return;
        if(node.parentNode!==frame){node.dataset.active="false";node.setAttribute("aria-hidden","true");frame.append(node);void node.offsetWidth;}
        show(index);status.textContent="";
      }catch(error){if(!disposed&&own===ticket){status.textContent="Ракурс не загрузился. Нажмите ещё раз.";globalThis.console?.warn?.("[В ПОЛЯХ] Не загрузился портрет",error);}}
      finally{if(own===ticket)frame.removeAttribute("aria-busy");}
    }
    settings.views.forEach((view,index)=>{const button=element("button","",view.label);button.type="button";button.addEventListener("click",()=>select(index));buttons.push(button);controls.append(button);});
    frame.addEventListener("click",()=>onOpen?.(records.map(item=>BookArtisticScenes.photoItem(item)),records[current].id,frame,"original"));
    root.append(frame,caption,controls,status);image(0,true);show(0);
    const view={element:root,select,get index(){return current;},reset(){ticket++;show(0);status.textContent="";frame.removeAttribute("aria-busy");},dispose(){if(disposed)return;disposed=true;ticket++;for(const entry of images.values()){entry.node.removeAttribute("src");entry.node.removeAttribute("srcset");}images.clear();instances.delete(root);}};
    instances.set(root,view);return view;
  }
  function each(root,fn){if(root.matches?.(".observer-views"))fn(instances.get(root));root.querySelectorAll(".observer-views").forEach(node=>fn(instances.get(node)));}
  globalThis.BookObserverScene=Object.freeze({create,get:node=>instances.get(node),destroyWithin:root=>each(root,view=>view?.dispose())});
})();

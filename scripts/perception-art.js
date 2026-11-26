// One independent scene, one bitmap surface, one owner. No render loop.
(() => {
  "use strict";
  const resources=new Map(),surfaces=new WeakMap(),warmLimit=6;let clock=0;
  function trim(){const unused=[...resources.values()].filter(item=>!item.refs&&item.url).sort((a,b)=>a.used-b.used);while(unused.length>warmLimit){const entry=unused.shift();if(entry.blob)URL.revokeObjectURL(entry.url);resources.delete(entry.src);}}
  async function acquire(src){
    let entry=resources.get(src);
    if(!entry){entry={src,refs:0,used:++clock,url:null,blob:false};resources.set(src,entry);entry.promise=(async()=>{
      if(typeof fetch==="function"&&typeof URL!=="undefined"&&URL.createObjectURL){const response=await fetch(src);if(!response.ok)throw new Error(`Wave texture unavailable: ${src}`);entry.url=URL.createObjectURL(await response.blob());entry.blob=true;}else entry.url=src;return entry.url;
    })().catch(error=>{resources.delete(src);throw error;});}
    entry.refs++;entry.used=++clock;
    try{const src=await entry.promise;let released=false;return {src,release(){if(released)return;released=true;entry.refs--;entry.used=++clock;trim();}};}catch(error){entry.refs--;throw error;}
  }
  const later=(fn,delay)=>globalThis.setTimeout?setTimeout(fn,delay):(fn(),null);
  function createSurface(root){
    const element=document.createElement("div");element.className="spread-wave-surface";element.setAttribute("aria-hidden","true");root.prepend(element);root.classList.add("has-spread-waves","perceptive-surface");
    const surface={root,element,owner:null,visible:true,current:null};
    function refresh(){
      const wasArtistic=root.dataset.waveState==="artistic";
      const selected=surface.owner?.state==="artistic"?surface.owner:null;
      root.dataset.waveState=selected?"artistic":"original";
      if(!selected){surface.current=null;return;}
      root.dataset.waveProfile=selected.profile;
      if(!surface.visible)return;
      if(!selected.lease){selected.prepare().catch(error=>selected.error(error));return;}
      const next=selected.image;if(surface.current===next&&next.parentNode===element)return;
      surface.current=next;
      if(next.parentNode!==element)element.append(next);next.hidden=false;next.classList.toggle("is-crossfading",wasArtistic);next.classList.add("is-active");
    }
    surface.refresh=refresh;
    if(typeof IntersectionObserver!=="undefined"){
      surface.observer=new IntersectionObserver(entries=>{surface.visible=entries.some(entry=>entry.isIntersecting);if(!surface.visible){surface.current=null;surface.owner?.clear();}else refresh();},{rootMargin:"320px",threshold:0});surface.observer.observe(root);
    }
    surface.destroy=()=>{surface.observer?.disconnect();element.remove();root.classList.remove("has-spread-waves","perceptive-surface");delete root.dataset.waveState;delete root.dataset.waveProfile;surfaces.delete(root);};
    surfaces.set(root,surface);return surface;
  }
  function mount(root,profile,options={}){
    const config=globalThis.BookPerceptionAssets?.[profile]?.wave;
    if(root.classList.contains("gallery-image-host")){const cleanup=()=>{};cleanup.prepare=async()=>{};cleanup.setState=()=>{};return cleanup;}
    if(!config?.desktop?.src||!config?.mobile?.src){const cleanup=()=>{};cleanup.prepare=async()=>{throw new Error(`Missing required wave profile: ${profile}`);};cleanup.setState=()=>{};return cleanup;}
    if(surfaces.has(root))throw new Error("An artistic surface must have exactly one scene owner");
    const surface=createSurface(root),variant=window.matchMedia?.("(max-width:700px)").matches?"mobile":"desktop",resource=config[variant];
    const image=document.createElement("img");image.className="spread-wave-image";image.alt="";image.decoding="async";image.hidden=true;image.setAttribute("aria-hidden","true");
    let disposed=false,generation=0,pending=null,releaseTimer=null;
    const owner={profile,image,state:"original",lease:null};surface.owner=owner;
    owner.error=error=>{owner.state="original";surface.refresh();options.onFailure?.(error);const notice=root.querySelector(".perception-notice");if(notice)notice.textContent="Не загрузилась художественная текстура. Нажмите ещё раз.";globalThis.console?.error?.("[В ПОЛЯХ] Wave texture",error);};
    owner.clear=()=>{generation++;pending=null;image.hidden=true;image.remove();image.removeAttribute("src");owner.lease?.release();owner.lease=null;};
    owner.prepare=async()=>{
      if(disposed||!surface.visible)return;globalThis.clearTimeout?.(releaseTimer);if(owner.lease)return;if(pending)return pending;const own=++generation;
      pending=(async()=>{const lease=await acquire(resource.src);if(disposed||own!==generation){lease.release();return;}
        try{if(image.decode){image.src=lease.src;await image.decode();}else await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error("Wave decode failed"));image.src=lease.src;});
          if(disposed||own!==generation){lease.release();return;}owner.lease=lease;surface.refresh();
        }catch(error){lease.release();if(disposed||own!==generation)return;image.removeAttribute("src");throw error;}
      })().finally(()=>{if(own===generation)pending=null;});return pending;
    };
    function setState(next){
      owner.state=next;globalThis.clearTimeout?.(releaseTimer);
      if(next!=="artistic"){if(pending){generation++;pending=null;}if(owner.lease)releaseTimer=later(()=>{if(owner.state!=="artistic")owner.clear();},window.matchMedia?.("(prefers-reduced-motion:reduce)").matches?0:650);}
      surface.refresh();
    }
    const cleanup=()=>{if(disposed)return;disposed=true;globalThis.clearTimeout?.(releaseTimer);owner.clear();surface.owner=null;surface.destroy();};
    cleanup.prepare=owner.prepare;cleanup.setState=setState;return cleanup;
  }
  globalThis.BookPerceptionArt=Object.freeze({mount,cacheInfo:()=>({entries:resources.size,referenced:[...resources.values()].reduce((n,e)=>n+e.refs,0),warm:[...resources.values()].filter(e=>!e.refs).length})});
})();

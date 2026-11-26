(() => {
 "use strict";
 const reduced=()=>window.matchMedia?.("(prefers-reduced-motion: reduce)").matches===true;
 const mobile=()=>window.matchMedia?.("(max-width: 700px)").matches===true;
 const rect=node=>{const r=node.getBoundingClientRect();return {left:r.left,top:r.top,width:r.width,height:r.height};};
 // Uniform scaling preserves the printed front's aspect ratio. The neutral back
 // can be as wide as the approved open page, whose aspect ratio differs.
 function geometry(source,target){
  if(![source.width,source.height,target.width,target.height].every(value=>Number.isFinite(value)&&value>0)||![source.left,source.top,target.left,target.top].every(Number.isFinite))throw new Error("Invalid book geometry");
  const scale=source.height/target.height,leaf=target.width/2,spine=target.left+leaf;
  return {scale,leaf,frontWidth:source.width/scale,dx:source.left-spine,dy:source.top-target.top,spine,
   from:`translate3d(${source.left-spine}px,${source.top-target.top}px,0) scale(${scale})`,to:"translate3d(0,0,0) scale(1)"};
 }
 function create(cover,button){
  let session=null,disposed=false;const cache=new Map();
  function prepare(src,state){
   let entry=cache.get(src);
   if(!entry){const image=document.createElement("img");image.decoding="async";entry={settled:false};
    entry.promise=new Promise((resolve,reject)=>{
     entry.cancel=()=>{if(entry.settled)return;entry.settled=true;image.removeAttribute("src");cache.delete(src);reject(new Error("Book preparation cancelled"));};
     image.src=src;(image.decode?image.decode():Promise.resolve()).then(()=>{if(entry.settled)return;entry.settled=true;resolve();},error=>{if(entry.settled)return;entry.settled=true;image.removeAttribute("src");cache.delete(src);reject(error);});
    });cache.set(src,entry);entry.promise.catch(()=>{});
   }
   state.loads.add(entry);return entry.promise;
  }
  function animate(state,element,frames,duration=1500){
   if(!element.animate)return Promise.resolve();const animation=element.animate(frames,{duration,easing:"cubic-bezier(.22,.65,.2,1)",fill:"both"});state.animations.push(animation);
   return animation.finished;
  }
  function begin(reader,focus){
   if(disposed||session||cover.hidden)return null;
   let resolve;const state={reader,focus,animations:[],nodes:[],saved:[],loads:new Set(),done:false,completion:new Promise(r=>resolve=r),resolve,phase:"preparing"};
   session=state;cover.inert=true;reader.inert=true;cover.setAttribute("aria-busy","true");cover.dataset.loading="true";
   state.save=(element,property,value)=>{state.saved.push([element,property,element.style[property],element.hasAttribute("style")]);element.style[property]=value;};
   state.finish=completed=>{if(state.done)return;state.done=true;
    state.animations.forEach(animation=>{try{animation.cancel();}catch{}});state.nodes.forEach(node=>node.remove());state.saved.reverse().forEach(([element,property,value,hadStyle])=>{element.style[property]=value||"";if(!hadStyle&&!element.getAttribute("style")?.trim())element.removeAttribute("style");});
    state.loads.forEach(entry=>{if(!entry.settled)entry.cancel();});
    globalThis.clearTimeout?.(state.timer);globalThis.clearTimeout?.(state.preparationTimer);
    window.removeEventListener?.("resize",state.resize);document.removeEventListener("keydown",state.key);
    reader.hidden=!completed;cover.hidden=completed;reader.inert=false;cover.inert=false;delete reader.dataset.coverOpening;delete cover.dataset.opening;delete cover.dataset.loading;cover.removeAttribute("aria-busy");
    session=null;(completed?(typeof focus==="function"?focus():focus):button)?.focus?.({preventScroll:true});state.resolve({completed,phase:state.phase});
   };
   state.resize=()=>state.finish(true);state.key=event=>{if(event.key==="Escape"){event.preventDefault();state.finish(false);}};
   window.addEventListener("resize",state.resize);document.addEventListener("keydown",state.key);return state;
  }
  function cancel(options={}){session?.finish(options.finish===true);}
  function deadline(state,promise,ms){return new Promise((resolve,reject)=>{state.preparationTimer=setTimeout(()=>reject(new Error("Book resource preparation timed out")),ms);promise.then(value=>{clearTimeout(state.preparationTimer);resolve(value);},error=>{clearTimeout(state.preparationTimer);reject(error);});});}
  function open(reader,target,focus){
   const state=begin(reader,focus);if(!state)return Promise.resolve({completed:false});
   (async()=>{
    try{
     const source=rect(cover.querySelector(".cover-image"));
     const paper=mobile()?["assets/artistic/preface/preface-left-mobile-v1.jpg","assets/artistic/preface/preface-right-mobile-v1.jpg"]:["assets/artistic/preface/preface-spread-v1.jpg","assets/artistic/preface/preface-left-mobile-v1.jpg"];
     const opalSource=cover.querySelector(".cover-opal");
     await deadline(state,Promise.all([prepare(cover.querySelector(".cover-image").getAttribute("src"),state),...(opalSource?[prepare(opalSource.getAttribute("src"),state)]:[]),...paper.map(src=>prepare(src,state)),...Array.from(target.querySelectorAll("img"),image=>prepare(image.getAttribute("src"),state))]),4000);
     if(state.done)return;
     // Remove the source screen from layout while keeping its cold background
     // visible. Target measurement now matches the final document exactly.
     state.save(cover,"position","fixed");state.save(cover,"inset","0");state.save(cover,"zIndex","9");
     reader.hidden=false;reader.dataset.coverOpening="true";state.save(reader,"zIndex","10");state.save(target,"visibility","hidden");
     const destination=rect(target);state.phase="animating";
     if(reduced()||mobile()||destination.width<900||!target.animate){
      target.style.visibility="visible";state.save(reader,"opacity","0");
      await Promise.all([animate(state,cover,[{opacity:1},{opacity:0}],reduced()?0:260),animate(state,reader,[{opacity:0},{opacity:1}],reduced()?0:260)]);
      state.finish(true);return;
     }
     const plan=geometry(source,destination),overlay=document.createElement("div");overlay.className="cover-opening-overlay";overlay.setAttribute("aria-hidden","true");overlay.inert=true;
     const assembly=document.createElement("div");assembly.className="cover-opening-assembly";Object.assign(assembly.style,{left:`${destination.left}px`,top:`${destination.top}px`,width:`${destination.width}px`,height:`${destination.height}px`,transform:plan.from});
     const replica=target.cloneNode(true);replica.classList.add("cover-opening-replica");replica.style.visibility="visible";replica.inert=true;
     for(const element of [replica,...replica.querySelectorAll("*")]){element.removeAttribute("id");element.removeAttribute("aria-labelledby");element.removeAttribute("aria-controls");if(element.matches?.("button,a,input"))element.setAttribute("tabindex","-1");}
     const gap=Math.max(0,plan.leaf-plan.frontWidth);replica.style.clipPath=`inset(0 ${gap}px 0 50%)`;
     const left=replica.querySelector(".preface");if(left)left.style.opacity="0";
     const board=document.createElement("div");board.className="cover-opening-board";board.style.width=`${plan.leaf}px`;
     const front=document.createElement("img");front.className="cover-opening-front";front.src=cover.querySelector(".cover-image").getAttribute("src");front.alt="";front.style.width=`${plan.frontWidth}px`;
     board.append(front);
     if(opalSource){const frozen=opalSource.cloneNode();frozen.className="cover-opening-front-opal";frozen.style.width=`${plan.frontWidth}px`;frozen.style.opacity=typeof getComputedStyle==="function"?(getComputedStyle(opalSource).opacity||".2"):".2";board.append(frozen);}
     const back=document.createElement("div");back.className="cover-opening-back";board.append(back);assembly.append(replica,board);overlay.append(assembly);target.parentElement.append(overlay);state.nodes.push(overlay);
     cover.dataset.opening="true";
     const jobs=[animate(state,assembly,[{transform:plan.from},{transform:plan.to}]),
      animate(state,board,[{transform:"rotateY(0deg)",opacity:1,offset:0},{transform:"rotateY(-92deg)",opacity:1,offset:.52},{transform:"rotateY(-176deg)",opacity:1,offset:.84},{transform:"rotateY(-180deg)",opacity:0,offset:1}]),
      animate(state,replica,[{clipPath:`inset(0 ${gap}px 0 50%)`,offset:0},{clipPath:`inset(0 ${gap}px 0 50%)`,offset:.25},{clipPath:"inset(0 0px 0 0px)",offset:.84},{clipPath:"inset(-100px -160px -180px -160px)",offset:1}]),
      animate(state,cover,[{opacity:1,offset:0},{opacity:.7,offset:.35},{opacity:0,offset:1}])];
     if(left)jobs.push(animate(state,left,[{opacity:0,offset:0},{opacity:0,offset:.78},{opacity:1,offset:1}]));
     for(const navigation of [reader.querySelector(".reader-toolbar"),target.parentElement.querySelector(".section-navigation")])if(navigation)jobs.push(animate(state,navigation,[{opacity:0,offset:0},{opacity:0,offset:.75},{opacity:1,offset:1}]));
     state.timer=setTimeout(()=>state.finish(true),2200);
     await Promise.all(jobs);state.finish(true);
    }catch(error){if(state.done)return;state.phase="fallback";globalThis.console?.warn?.("[В ПОЛЯХ] Opening fallback",error);state.finish(true);}
   })();return state.completion;
  }
  async function direct(reader,render,focus){
   const state=begin(reader,focus);if(!state)return {completed:false};
   state.mode="direct";
   // No preface, replica or leaf turn on resume. Keep the source painted until
   // the actual chapter has completed its ordinary measured restoration.
   window.removeEventListener?.("resize",state.resize);document.removeEventListener("keydown",state.key);
   try{state.save(cover,"position","fixed");state.save(cover,"inset","0");state.save(cover,"zIndex","9");state.save(reader,"visibility","hidden");reader.hidden=false;await render();if(!state.done)state.finish(true);}
   catch(error){state.finish(false);throw error;}
   return state.completion;
  }
  const visibility=()=>{if(document.hidden&&session&&session.mode!=="direct")cancel({finish:true});};
  document.addEventListener("visibilitychange",visibility);
  const media=window.matchMedia?.("(prefers-reduced-motion: reduce)");const preference=()=>{if(reduced()&&session&&session.mode!=="direct")cancel({finish:true});};media?.addEventListener?.("change",preference);
  return {open,direct,cancel,get active(){return !!session;},get phase(){return session?.phase||"idle";},dispose(){disposed=true;cancel();cache.forEach(entry=>entry.cancel());cache.clear();document.removeEventListener("visibilitychange",visibility);media?.removeEventListener?.("change",preference);}};
 }
 globalThis.BookCoverScreen=Object.freeze({create,geometry});
})();

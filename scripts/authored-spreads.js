(() => {
  "use strict";
  const records=new WeakMap(),byBlock=new WeakMap();
  const element=(tag,name)=>{const node=document.createElement(tag);node.className=name;return node;};
  function depthMotif() {
    // An abstract perspective study, outside the photograph; not a reconstruction.
    let frames="";
    for(let i=0;i<9;i++){
      const t=1-Math.pow(.72,i),x=50+620*t,y=390-190*t,w=610*(1-t),h=490*(1-t);
      frames+=`<path d="M${x} ${y+h} V${y} H${x+w} V${y+h}" opacity="${.52-i*.045}"/>`;
    }
    return `<svg viewBox="0 0 800 1100" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="currentColor" stroke-width=".8">${frames}<path d="M-70 1060 720 180M180 1150 720 180M810 1030 720 180" opacity=".3"/><path d="M-30 920Q190 855 400 910T820 886M-30 951Q190 886 400 941T820 917M40 985Q220 925 420 977T820 960" opacity=".22"/></g></svg>`;
  }
  function horizonMotif(){
    return '<svg viewBox="0 0 800 1100" fill="none" xmlns="http://www.w3.org/2000/svg"><g stroke="currentColor" stroke-width=".7"><path d="M-40 320C80 295 145 332 265 305S490 289 570 310 720 297 840 280"/><path d="M-50 355C70 324 170 359 280 333S490 319 590 334 735 322 845 309" opacity=".45"/><path d="M-40 840C120 829 267 850 400 837S690 825 840 833" opacity=".7"/><path d="M-40 866C160 847 245 884 410 861S665 854 840 859" opacity=".3"/><path d="M-20 1005Q155 892 372 838M820 980Q672 882 372 838" opacity=".22"/></g><circle cx="372" cy="838" r="2.4" fill="currentColor" opacity=".65"/></svg>';
  }
  // Canonical source nodes stay owned by the chapter. No clone or second renderer.
  function sourceNodes(flow) { return [...flow.childNodes].flatMap(node=>records.get(node)?.nodes||[node]); }
  function blocks(flow) { return sourceNodes(flow).filter(node=>node.nodeType===1); }
  function mount(flow,groups,chapterId) {
    const mounted=[];
    const order=[...flow.children];
    const scheduled=(globalThis.BookArtisticScenes?.all()||[]).filter(scene=>scene.spread?.enabled);
    const ordinal=scene=>order.findIndex(node=>node.tagName===`H${scene.spread.text?.level}`&&node.textContent===scene.spread.text?.heading);
    scheduled.sort((a,b)=>ordinal(a)-ordinal(b));
    for(const scene of scheduled){
      const config=scene.spread;if(chapterId&&scene.episode.chapterId!==chapterId)continue;if(!scene.enabled||!config?.enabled||!config.text?.heading||!config.text.nextHeading||![1,2,3,4,5,6].includes(config.text.level))continue;
      const group=groups.find(item=>item.scenes?.some(stop=>stop.id===scene.episode.sceneId));
      if(!group||group.isInline)continue;
      const matches=[...flow.children].filter(node=>node.tagName===`H${config.text.level}`&&node.textContent===config.text.heading);
      if(matches.length!==1)continue;
      const heading=matches[0],all=[...flow.childNodes],first=all.indexOf(heading);
      let last=first+1;
      while(last<all.length){const node=all[last];if(/^H[1-6]$/.test(node.tagName||"")&&Number(node.tagName[1])<=config.text.level)break;last++;}
      if(!all[last]||all[last].textContent!==config.text.nextHeading)continue;
      const main=group.scenes.find(stop=>stop.id===scene.episode.sceneId);
      if(!main?.element.querySelector(".is-single-interpretation,.observer-views,.photo-perception"))continue;
      const nodes=all.slice(first,last),root=element("section",`authored-spread authored-${config.composition}`);
      root.dataset.spreadId=scene.id;root.dataset.sectionId=heading.dataset.sectionId||"";root.dataset.transition=config.transition;root.setAttribute("aria-label",`Художественный разворот: ${scene.title}`);
      for(const [name,value]of Object.entries(config.palette||{}))root.style.setProperty(`--spread-${name}`,value);
      const grid=element("div","authored-spread-grid"),visual=element("div","authored-spread-visual"),text=element("div","authored-spread-text");
      const depth=element("div",`authored-spread-depth motif-${config.motif}`);depth.setAttribute("aria-hidden","true");
      if(config.motif==="receding-bays")depth.innerHTML=depthMotif();
      if(config.motif==="open-horizon")depth.innerHTML=horizonMotif();
      const date=element("p","authored-spread-date");date.textContent=config.date;
      const originalFigure=group.figure,parent=originalFigure.parentNode,next=originalFigure.nextSibling,figures=[...originalFigure.childNodes];
      flow.insertBefore(root,heading);visual.append(depth,main.element);
      let detachedFooter=null;
      if(config.headerFirst||config.composition==="observer-horizon"){
        const header=element("header","authored-spread-header");header.append(...(config.headerOrder==="date-title"?[date,heading]:[heading,date]));
        text.append(...nodes.filter(node=>node!==heading));detachedFooter=main.element.querySelector(".episode-footer");if(detachedFooter)text.append(detachedFooter);grid.append(header,visual,text);
      }else{text.append(date,...nodes);grid.append(visual,text);}
      // A literary section can contain several photo scenes, but its main paper
      // never contains the companions. Each scene gets its own clipped surface.
      const surface=element("div","authored-scene-surface");surface.dataset.sceneId=main.id;surface.dataset.sectionId=root.dataset.sectionId;surface.append(grid);root.append(surface);
      // The existing companion photographs keep their widgets, navigation and IDs.
      const companion=element("div","authored-spread-companion");
      const lastBlock=nodes.filter(node=>node.nodeType===1).at(-1);
      for(const stop of group.scenes)if(stop!==main){companion.append(stop.element);stop.sourceAnchor=lastBlock;}
      if(companion.childNodes.length)root.append(companion);
      originalFigure.remove();heading.classList.remove("journey-anchor","photo-episode-anchor");heading.style.removeProperty("--episode-space");
      const record={root,surface,nodes,heading,main,group,originalFigure,parent,next,figures,text,visual,detachedFooter};
      records.set(root,record);nodes.filter(node=>node.nodeType===1).forEach(node=>byBlock.set(node,record));
      group.figure=root;group.isInline=true;main.textPriority=true;
      const perception=globalThis.BookPerception.environmentFor?.(main.element),unbind=perception?.bind(surface),unbindSection=perception?.bind(root,{stateOnly:true});
      if(perception)root.classList.add("perceptive-spread");
      // Companion surfaces are siblings of the main surface, never its owners.
      const companionBindings=[];
      for(const stop of group.scenes)if(stop!==main){stop.element.dataset.sectionId=root.dataset.sectionId;const controller=globalThis.BookPerception.environmentFor?.(stop.element);if(controller)companionBindings.push(controller.bind(stop.element));}
      let started=false,touched=false;
      const touchedByReader=event=>{if(event.target.closest?.(".perception-controls"))touched=true;};
      visual.addEventListener("click",touchedByReader);
      const enter=()=>{
        if(started)return;started=true;root.classList.add("is-in-view");
        if(perception){perception.activate();return;}
        if(!touched&&config.initialVersion==="artistic")BookPerception.get(main.element.querySelector(".is-single-interpretation"))?.select("artistic");
      };
      if(typeof IntersectionObserver!=="undefined"){
        record.observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){enter();record.observer.disconnect();}},{threshold:.04});record.observer.observe(root);
      }else enter();
      record.cleanup=()=>{record.observer?.disconnect();companionBindings.forEach(unbind=>unbind());unbind?.();unbindSection?.();visual.removeEventListener("click",touchedByReader);if(!perception)BookPerception.get(main.element.querySelector(".is-single-interpretation"))?.select("original");globalThis.BookObserverScene?.get(main.element.querySelector(".observer-views"))?.reset();};mounted.push(record);
    }
    return mounted;
  }
  function unmount(flow) {
    for(const root of [...flow.children].reverse()){
      const record=records.get(root);if(!record)continue;record.cleanup();
      for(const node of record.nodes)if(node.nodeType===1)byBlock.delete(node);
      root.replaceWith(...record.nodes);
      if(record.detachedFooter)record.main.element.append(record.detachedFooter);
      record.originalFigure.append(...record.figures);
      const before=record.next?.parentNode===record.parent?record.next:null;
      record.parent?.insertBefore(record.originalFigure,before);
      record.group.figure=record.originalFigure;record.group.isInline=false;delete record.main.textPriority;record.group.scenes.forEach(stop=>delete stop.sourceAnchor);records.delete(root);
    }
  }
  globalThis.BookAuthoredSpreads=Object.freeze({mount,unmount,sourceNodes,blocks,forBlock:node=>byBlock.get(node)});
})();

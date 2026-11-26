(() => {
  "use strict";
  const clamp = value => Math.max(0, Math.min(1, Number(value) || 0));
  const smooth = value => { const x=clamp(value); return x*x*(3-2*x); };
  // One parameter, deterministic spatial reveal. The atlas encodes photographed cloud detail.
  function reveal(progress, threshold) { return smooth((clamp(progress)*1.16-threshold)/.16); }
  function horizon(progress) { return .18+.82*(1-smooth((clamp(progress)-.12)/.73)); }

  class Player {
    constructor({ duration=9000, draw=()=>{}, changed=()=>{}, request, cancel, now=()=>performance.now(), fps=30 }={}) {
      Object.assign(this,{duration,draw,changed,request,cancel,now});
      this.progress=0; this.ready=false; this.visible=false; this.pageVisible=true; this.reduced=false; this.playing=false;this.disposed=false; this.interval=1000/fps;
    }
    playable() { return !this.disposed && this.ready && this.visible && this.pageVisible && !this.reduced && this.progress<1; }
    play() {
      if(this.playing || !this.playable())return false;
      this.playing=true;this.started=this.now();this.from=this.progress;this.nextPaint=this.started;this.changed(this);this.schedule();return true;
    }
    schedule() { if(this.playing)this.frame=this.request(time=>this.tick(time)); }
    tick(time) {
      this.frame=null;if(!this.playing)return;
      this.progress=clamp(this.from+Math.max(0,time-this.started)/this.duration);
      if(time>=this.nextPaint-.5 || this.progress===1){this.draw(this.progress);this.nextPaint+=(Math.floor(Math.max(0,time-this.nextPaint)/this.interval)+1)*this.interval;}
      if(this.progress===1){this.pause();return;}this.schedule();
    }
    pause() { if(this.frame!=null)this.cancel(this.frame);this.frame=null;this.playing=false;this.last=null;this.changed(this); }
    seek(value) { if(this.disposed)return;this.pause();this.progress=clamp(value);this.draw(this.progress);this.changed(this); }
    setReady(value) { this.ready=value;if(!value)this.pause();this.changed(this); }
    setVisible(value) { this.visible=value;if(!value)this.pause();else if(this.ready)this.draw(this.progress);this.changed(this); }
    setPageVisible(value) { this.pageVisible=value;if(!value)this.pause();this.changed(this); }
    setReduced(value) { this.reduced=value;if(value)this.pause();this.changed(this); }
    dispose() { this.disposed=true;this.pause();this.ready=false;this.draw=()=>{};this.changed=()=>{}; }
  }

  function layerAmount(progress, definition, threshold=0) {
    const p=definition.progress,phase=clamp((progress-p.from)/(p.to-p.from));
    const value=definition.mask.thresholdChannel==null?smooth(phase):smooth((phase*(1+(p.softness||.16))-threshold)/(p.softness||.16));
    return p.direction==="out"?p.residual+(1-p.residual)*(1-value):value;
  }
  class Renderer {
    constructor(canvas,images,settings) {
      this.canvas=canvas;this.images=images;this.settings=settings;this.context=canvas.getContext?.("2d",{alpha:false});
      if(!this.context)throw new Error("Canvas unavailable");
      this.base=document.createElement("canvas");this.baseContext=this.base.getContext("2d",{alpha:false});
      if(!this.baseContext)throw new Error("Canvas unavailable");this.layers=[];
    }
    resize(width) {
      const w=Math.round(width),h=Math.round(w*this.settings.height/this.settings.width);
      if(this.w===w&&this.h===h)return;
      this.releaseLayers();this.w=w;this.h=h;this.lastProgress=null;
      this.canvas.width=this.base.width=w;this.canvas.height=this.base.height=h;
      this.baseContext.drawImage(this.images.intermediate,0,0,w,h);
      const scale=w/this.settings.width;
      for(const definition of this.settings.transition.layers){
        const b=definition.bounds,x=Math.round(b.x*scale),y=Math.round(b.y*scale),
          width=Math.max(1,Math.round((b.x+b.width)*scale)-x),height=Math.max(1,Math.round((b.y+b.height)*scale)-y);
        const texture=document.createElement("canvas"),mask=document.createElement("canvas"),work=document.createElement("canvas");
        for(const item of [texture,mask,work]){item.width=width;item.height=height;}
        const tc=texture.getContext("2d"),mc=mask.getContext("2d",{willReadFrequently:true}),wc=work.getContext("2d");
        if(!tc||!mc||!wc)throw new Error("Canvas layer unavailable");
        const image=this.images[definition.image];
        tc.imageSmoothingQuality="high";
        if(definition.image==="culmination")tc.drawImage(image,b.x,b.y,b.width,b.height,0,0,width,height);
        else tc.drawImage(image,0,0,width,height);
        const region=definition.mask.sourceRect,atlas=this.images[definition.mask.asset];
        if(region)mc.drawImage(atlas,region.x,region.y,region.width,region.height,0,0,width,height);
        else mc.drawImage(atlas,0,0,width,height);
        const map=mc.getImageData(0,0,width,height).data,data=mc.createImageData(width,height),weights=new Uint8Array(width*height),thresholds=new Uint8Array(width*height),active=[];
        for(let i=0;i<weights.length;i++){
          weights[i]=map[i*4+definition.mask.channel];thresholds[i]=definition.mask.thresholdChannel==null?0:map[i*4+definition.mask.thresholdChannel];
          if(weights[i])active.push(i);data.data[i*4]=data.data[i*4+1]=data.data[i*4+2]=255;
        }
        this.layers.push({definition,x,y,width,height,texture,mask,work,mc,wc,data,weights,thresholds,active:Uint32Array.from(active),lookup:new Uint8Array(256)});
      }
    }
    draw(progress) {
      if(progress===this.lastProgress)return;this.lastProgress=progress;
      this.context.drawImage(this.base,0,0);
      for(const layer of this.layers){
        const {definition,lookup,active,weights,thresholds,data,mc,wc,width,height}=layer;
        for(let t=0;t<256;t++)lookup[t]=Math.round(layerAmount(progress,definition,t/255)*255);
        if(!lookup.some(value=>value>0))continue;
        const pixels=data.data;
        for(let j=0;j<active.length;j++){const i=active[j];pixels[i*4+3]=Math.round(weights[i]*lookup[thresholds[i]]/255);}
        mc.putImageData(data,0,0);wc.clearRect(0,0,width,height);wc.globalCompositeOperation="source-over";
        wc.drawImage(layer.texture,0,0);wc.globalCompositeOperation="destination-in";wc.drawImage(layer.mask,0,0);
        wc.globalCompositeOperation="source-over";this.context.drawImage(layer.work,layer.x,layer.y);
      }
    }
    releaseLayers() {
      for(const layer of this.layers){for(const canvas of [layer.texture,layer.mask,layer.work]){canvas.width=canvas.height=1;}}
      this.layers=[];
    }
    dispose() {
      this.releaseLayers();this.canvas.width=this.canvas.height=this.base.width=this.base.height=1;this.images=null;
    }
  }
  const instances=new WeakMap();
  const element=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;if(text)node.textContent=text;return node;};
  const button=(text)=>{const node=element("button","nature-text-button",text);node.type="button";return node;};
  function decoded(image) {
    if(image.decode)return image.decode().then(()=>image);
    if(image.complete&&image.naturalWidth)return Promise.resolve(image);
    return new Promise((resolve,reject)=>{image.addEventListener("load",()=>resolve(image),{once:true});image.addEventListener("error",reject,{once:true});});
  }
  function load(src,created) { const image=document.createElement("img");image.decoding="async";created?.(image);image.src=src;return decoded(image); }

  class View {
    constructor(settings, documentary,options={}) {
      settings=globalThis.BookArtisticScenes.normalize(settings);this.settings=settings;this.documentary=documentary;this.disposed=false;this.static=false;this.listeners=[];this.options=options;this.pendingImages=new Set();
      const root=this.element=element("section","nature-render");root.setAttribute("aria-label",settings.title);instances.set(root,this);
      this.frame=element("div","nature-frame");this.poster=element("img","nature-poster");
      Object.assign(this.poster,{src:settings.images.intermediate.src,alt:settings.images.intermediate.alt,width:settings.width,height:settings.height,loading:"lazy",decoding:"async"});
      this.canvas=element("canvas","nature-canvas");this.canvas.hidden=true;this.canvas.setAttribute("aria-hidden","true");this.frame.append(this.poster,this.canvas);
      this.caption=element("p","nature-caption",settings.images.intermediate.label);
      const controls=element("div","nature-controls");controls.setAttribute("role","group");controls.setAttribute("aria-label","Превращение природы");
      this.playButton=button("Воспроизвести");this.playButton.disabled=true;this.playButton.classList.add("nature-play");
      this.pearlButton=button(settings.images.intermediate.shortLabel||"Начальное состояние");this.endButton=button(settings.images.culmination.shortLabel||"Кульминация");this.endButton.disabled=true;
      controls.append(this.playButton,this.pearlButton,this.endButton);
      const label=element("label","nature-slider-label","Степень превращения");this.range=element("input","nature-slider");
      Object.assign(this.range,{type:"range",min:"0",max:"1",step:"0.001",value:"0",disabled:true});label.append(this.range);
      this.status=element("p","nature-status","Подготавливаем превращение…");this.status.setAttribute("role","status");
      const originals=element("details","nature-originals"),summary=element("summary","","Художественные изображения целиком");originals.append(summary);
      for(const [title,url] of [[settings.images.intermediate.shortLabel||"Начальное состояние",settings.images.intermediate.source||settings.images.intermediate.src],[settings.images.culmination.shortLabel||"Кульминация",settings.images.culmination.source||settings.images.culmination.src]]){
        const a=element("a","nature-source-link",title);Object.assign(a,{href:url,target:"_blank",rel:"noopener"});originals.append(a);
      }
      root.append(this.frame,this.caption,controls,label,this.status,originals);
      this.frame.style.aspectRatio=`${settings.width} / ${settings.height}`;this.frame.style.setProperty("--artistic-ratio",String(settings.width/settings.height));this.element.style.maxWidth=`${settings.display.maxWidth||800}px`;
      this.range.hidden=!settings.interaction.manual;label.hidden=!settings.interaction.manual;this.addDocumentary();
      for(const details of root.querySelectorAll("details"))this.listen(details,"toggle",()=>{if(details.open)this.player?.pause();this.options.onLayout?.();});
      this.player=new Player({duration:settings.durationMs,request:callback=>window.requestAnimationFrame(callback),cancel:id=>window.cancelAnimationFrame(id),
        now:()=>performance.now(),draw:p=>this.draw(p),changed:()=>this.sync()});
      this.media=window.matchMedia("(prefers-reduced-motion: reduce)");this.player.setReduced(this.media.matches||settings.motion.reduced==="always-static");this.player.setPageVisible(!document.hidden);
      this.listen(this.playButton,"click",()=>{if(this.player.playing)this.player.pause();else this.player.play();});
      this.listen(this.pearlButton,"click",()=>this.choose(0));this.listen(this.endButton,"click",()=>this.choose(1));
      this.listen(this.range,"input",()=>{if(!this.static)this.player.seek(this.range.value);});
      this.listen(document,"visibilitychange",()=>this.player.setPageVisible(!document.hidden));
      this.motionChanged=event=>{this.player.setReduced(event.matches||this.settings.motion.reduced==="always-static");this.sync();};
      this.media.addEventListener?.("change",this.motionChanged);
      if(typeof IntersectionObserver!=="undefined"){
        this.observer=new IntersectionObserver(entries=>{for(const entry of entries){this.player.setVisible(entry.isIntersecting);if(entry.isIntersecting)this.prepare();}},{threshold:.08});this.observer.observe(root);
      }else{this.player.setVisible(true);Promise.resolve().then(()=>{if(!this.disposed)this.prepare();});}
      const resized=()=>{if(!this.renderer)return;if(!this.player.visible){this.renderWidth=0;return;}try{if(this.updateSize())this.draw(this.player.progress);}catch(error){this.drawFault(error);}};
      if(typeof ResizeObserver!=="undefined"){this.resizeObserver=new ResizeObserver(resized);this.resizeObserver.observe(this.frame);}
      if(window.addEventListener)this.listen(window,"resize",resized);
      this.sync();
    }
    listen(target,type,callback) { target.addEventListener(type,callback);this.listeners.push(()=>target.removeEventListener(type,callback)); }
    addDocumentary() {
      const details=element("details","nature-documentary"),summary=element("summary","","Документальный оригинал");details.append(summary);
      if(!this.documentary){details.append(element("p","","Документальный снимок недоступен в этой сборке."));this.element.append(details);return;}
      const title=element("p","nature-documentary-caption","Документальный оригинал"+(this.documentary.date?" — "+new Intl.DateTimeFormat("ru",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(this.documentary.date+"T00:00:00Z")).replace(/\sг\.$/," года"):""));
      const image=element("img","nature-documentary-image");Object.assign(image,{src:this.documentary.originalSrc||this.documentary.src,alt:this.documentary.alt||this.documentary.description,width:this.documentary.width,height:this.documentary.height,loading:"lazy",decoding:"async"});
      const link=element("a","nature-source-link","Открыть исходную фотографию целиком");Object.assign(link,{href:this.documentary.originalPath||this.documentary.originalSrc||this.documentary.src,target:"_blank",rel:"noopener"});
      details.append(title,image,link);this.element.append(details);
    }
    asset(src) {
      let candidate;
      return load(src,image=>{candidate=image;this.pendingImages.add(image);}).then(image=>{
        this.pendingImages.delete(image);
        if(this.disposed){image.removeAttribute("src");throw new Error("Scene disposed");}return image;
      },error=>{this.pendingImages.delete(candidate);candidate?.removeAttribute("src");throw error;});
    }
    async prepare() {
      if(this.preparing||this.disposed)return;this.preparing=true;
      try{
        const entries=[["intermediate",this.poster],...await Promise.all([["culmination",this.settings.images.culmination.src],...Object.entries(this.settings.resources)].map(async([key,src])=>[key,await this.asset(src)]))];
        await decoded(this.poster);
        if(this.disposed){for(const [,image] of entries)image.removeAttribute("src");return;}
        this.pendingImages.clear();this.images=Object.fromEntries(entries);this.renderer=this.options.rendererFactory ? this.options.rendererFactory(this.canvas,this.images,this.settings) : new Renderer(this.canvas,this.images,this.settings);
        this.updateSize();this.status.textContent="";this.player.setReady(true);if(this.player.visible)this.draw(this.player.progress);
      }catch(error){
        if(this.disposed)return;
        this.renderer?.dispose();this.renderer=null;this.static=true;this.player.setReady(false);
        this.status.textContent="Доступны статические художественные состояния. Документальный оригинал — ниже.";
        globalThis.console?.warn?.("[В ПОЛЯХ] Статический режим сцены природы",error);this.sync();
        if(!this.poster.naturalWidth)this.showStatic(0);
      }
    }
    sync() {
      if(!this.player||this.disposed)return;const p=this.player;
      this.playButton.textContent=p.playing?"Пауза":"Воспроизвести";
      this.playButton.disabled=!p.playing&&!p.playable();this.range.disabled=this.static||!p.ready||!this.settings.interaction.manual;
      this.endButton.disabled=!p.ready&&!this.static;
      this.pearlButton.setAttribute("aria-pressed",String(p.progress===0));this.endButton.setAttribute("aria-pressed",String(p.progress===1));
      if(p.reduced&&p.ready)this.status.textContent="Автоматическое движение отключено. Можно выбрать состояние вручную.";
      else if(!this.static&&p.ready)this.status.textContent="";
    }
    choose(p) { if(this.disposed)return;if(this.static)this.showStatic(p);else this.player.seek(p); }
    present(p) {
      this.range.value=String(p);this.range.setAttribute("aria-valuetext",`${Math.round(p*100)}%`);
      this.poster.alt=p===0?this.settings.images.intermediate.alt:p===1?this.settings.images.culmination.alt:this.settings.progressAlt;
      const caption=p===0?this.settings.images.intermediate.label:p===1?this.settings.images.culmination.label:this.settings.progressLabel;
      if(this.caption.textContent!==caption)this.caption.textContent=caption;
    }
    updateSize() {
      const display=this.settings.display,narrow=window.innerWidth<=700,box=this.frame.getBoundingClientRect();
      const width=Math.max(160,Math.min(narrow?display.mobileWidth:display.desktopWidth,Math.round((box.width||Math.min(window.innerWidth*.8,620))*Math.min(window.devicePixelRatio||1,display.maxDpr))));
      this.player.interval=1000/(narrow?display.mobileFps:display.desktopFps);
      if(this.renderWidth===width)return false;this.renderWidth=width;this.renderer.resize(width);return true;
    }
    draw(p) {
      if(!this.renderer||this.disposed||!this.player.visible||!this.player.pageVisible)return;
      try{
        if(!this.renderWidth)this.updateSize();this.renderer.draw(p);this.canvas.hidden=false;this.present(p);
      }catch(error){this.drawFault(error);}
    }
    drawFault(error) {
      this.player.pause();this.renderer?.dispose();this.renderer=null;this.static=true;this.player.setReady(false);this.canvas.hidden=true;this.player.progress=0;this.present(0);this.status.textContent="Доступны статические художественные состояния.";globalThis.console?.warn?.("[В ПОЛЯХ] Рисование сцены недоступно",error);this.sync();
    }
    async showStatic(p) {
      this.player.pause();const ticket=this.staticTicket=(this.staticTicket||0)+1;
      try{
        const image=await this.asset(p?this.settings.images.culmination.fallback:(this.poster.naturalWidth?this.settings.images.intermediate.src:this.settings.images.intermediate.fallback));
        if(this.disposed||ticket!==this.staticTicket)return;
        image.className="nature-poster";image.alt=p?this.settings.images.culmination.alt:this.settings.images.intermediate.alt;
        image.width=this.settings.width;image.height=this.settings.height;
        this.poster.replaceWith(image);this.poster=image;this.pendingImages.delete(image);this.player.progress=p;this.present(p);this.sync();
      }catch(error){if(!this.disposed){this.status.textContent="Изображение не загрузилось. Предыдущее состояние сохранено.";globalThis.console?.warn?.("[В ПОЛЯХ] Статическое изображение недоступно",error);}}
    }
    dispose() {
      if(this.disposed)return;this.disposed=true;this.player.dispose();this.observer?.disconnect();this.resizeObserver?.disconnect?.();
      this.media.removeEventListener?.("change",this.motionChanged);this.listeners.forEach(remove=>remove());this.listeners=[];
      this.renderer?.dispose();this.renderer=null;this.canvas.width=1;this.canvas.height=1;
      for(const image of Object.values(this.images||{}))image.removeAttribute("src");this.images=null;for(const image of this.pendingImages)image.removeAttribute("src");this.pendingImages.clear();this.poster.removeAttribute("src");this.element.querySelector(".nature-documentary-image")?.removeAttribute("src");instances.delete(this.element);
    }
  }
  function each(root,action) { if(root.matches?.(".nature-render"))action(instances.get(root));root.querySelectorAll(".nature-render").forEach(node=>action(instances.get(node))); }
  globalThis.BookArtisticTransition=globalThis.BookNatureScene=Object.freeze({Player,Renderer,reveal,horizon,layerAmount,create:(settings,documentary,options)=>new View(settings,documentary,options),
    pauseWithin:root=>each(root,view=>view?.player.pause()),destroyWithin:root=>each(root,view=>view?.dispose())});
})();

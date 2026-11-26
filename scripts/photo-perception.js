(() => {
  "use strict";
  const ORIGINAL = "original", ARTISTIC = "artistic";
  const instances=new WeakMap();
  const environments=new WeakMap(),preferences=new Map(),sceneControllers=new Map();
  function canInterpret(item) { return !!(item.artisticEnabled && item.artisticSrc); }
  function caption(item) { return typeof item.caption === "string" ? item.caption.trim() : ""; }
  function alt(item) { return item.alt || item.description || item.title || "Архивная фотография"; }

  // Each mounted occurrence owns its state, including repetitions of the same photo.
  // This module never changes reading state, scroll, scene DOM or page geometry.
  function create(item, onOpen, options = {}) {
    const root = document.createElement("div"); root.className = "photo-perception";
    const interpretation=item.interpretation?.mode==="single-interpretation"?item.interpretation:null;
    if(interpretation)root.classList.add("is-single-interpretation");
    if(interpretation?.switchMs)root.style.setProperty("--perception-duration",`${interpretation.switchMs}ms`);
    root.dataset.version = ORIGINAL; root.dataset.photoId = item.id;
    const frame = document.createElement(onOpen ? "button" : "div");
    frame.className = "perception-frame";
    if (onOpen) { frame.type = "button"; frame.setAttribute("aria-haspopup", "dialog"); }
    if (item.width && item.height) { frame.style.aspectRatio = options.frameRatio?String(options.frameRatio):`${item.width} / ${item.height}`; root.style.setProperty("--photo-ratio",options.frameRatio||item.width / item.height); }
    const image = document.createElement("img"); image.className = "perception-original";
    image.alt = alt(item); image.src = options.fullSize ? (item.originalSrc || item.src) : (item.thumbnail || item.originalSrc || item.src);
    image.decoding = "async"; image.loading = options.fullSize ? "eager" : "lazy";
    if (item.width && item.height) { image.width = item.width; image.height = item.height; }
    if (!options.fullSize && BookPhotos.sourceSet(item)) { image.srcset = BookPhotos.sourceSet(item); image.sizes = options.sizes || "(max-width:700px) 80vw, 620px"; }
    frame.append(image); root.append(frame);
    const provenance=interpretation?document.createElement("p"):null;
    if(provenance){provenance.className="interpretation-caption";root.append(provenance);}
    let version = ORIGINAL, requested = ORIGINAL, ticket = 0, artistic = null, loading = null, pendingImage=null,disposed=false;
    const subscribers=new Set();let beforeReveal=async()=>{};
    const controls = document.createElement("div"); controls.className = "perception-controls";
    controls.setAttribute("role", "group"); controls.setAttribute("aria-label", "Представление фотографии");
    const buttons = new Map();
    const notice = document.createElement("p"); notice.className = "perception-notice";
    notice.setAttribute("role", "status"); notice.setAttribute("aria-live", "polite");

    function show(next, message = "") {
      if(disposed)return;
      version = next; root.dataset.version = next;
      image.setAttribute("aria-hidden", String(next !== ORIGINAL));
      if (artistic) artistic.setAttribute("aria-hidden", String(next !== ARTISTIC));
      for (const [value, button] of buttons) button.setAttribute("aria-pressed", String(value === next));
      notice.textContent = message || (!interpretation&&next === ARTISTIC ? "Художественная версия" : "");
      if(provenance){
        provenance.textContent=next===ARTISTIC?interpretation.artisticCaption:interpretation.originalCaption;
        root.dataset.materialType=next===ARTISTIC?"reflection":"archive";
      }
      if (onOpen) frame.setAttribute("aria-label", `Увеличить ${next === ARTISTIC ? "художественную версию" : "оригинал"}: ${alt(item)}`);
      subscribers.forEach(callback=>callback(next));
    }
    async function prepare() {
      if (loading) return loading;
      loading = new Promise((resolve, reject) => {
        const next = document.createElement("img"); next.className = "perception-artistic";
        pendingImage=next;
        next.alt = interpretation?.artisticAlt||alt(item); next.decoding = "async"; next.setAttribute("aria-hidden", "true");
        if (item.width && item.height) { next.width = item.width; next.height = item.height; }
        let settled = false;
        const done = async () => {
          if (settled) return; settled = true;
          try { if (next.decode) await next.decode(); artistic = next; resolve(next); }
          catch (error) { reject(error); }
        };
        next.addEventListener("load", done, { once:true });
        next.addEventListener("error", () => { if (!settled) { settled = true; reject(new Error("Image unavailable")); } }, { once:true });
        if (!options.fullSize && item.artisticThumbnail && item.thumbnailWidth) {
          next.srcset = `${item.artisticThumbnail} ${item.thumbnailWidth}w, ${item.artisticSrc} ${item.width}w`;
          next.sizes = options.sizes || "(max-width:700px) 80vw, 620px";
        }
        // No artistic URL is assigned before an explicit selection.
        next.src = item.artisticSrc;
        if (next.complete && next.naturalWidth) done();
      }).catch(error => { loading = null; throw error; });
      return loading;
    }
    async function select(next) {
      if(disposed)return;
      root.classList.remove("has-photo-error");
      requested = next; const ownTicket = ++ticket;
      if (next !== ARTISTIC || !canInterpret(item)) { frame.removeAttribute("aria-busy"); show(ORIGINAL); return; }
      frame.setAttribute("aria-busy", "true"); notice.textContent = "Загрузка…";
      try {
        if(version===ARTISTIC){await beforeReveal();if(ownTicket===ticket)show(ARTISTIC);return;}
        const loaded = await prepare();
        if (disposed || ownTicket !== ticket || requested !== ARTISTIC) return;
        await beforeReveal();
        if (disposed || ownTicket !== ticket || requested !== ARTISTIC) return;
        if (loaded.parentElement !== frame) { frame.append(loaded);void loaded.offsetWidth; }
        // The only forced style read is on first attachment, never during scrolling.
        show(ARTISTIC);
      } catch (error) {
        if (!disposed && ownTicket === ticket) {
          globalThis.console?.error?.("[В ПОЛЯХ] Ошибка загрузки художественной версии", { photoId:item.id, url:item.artisticSrc, error });
          requested = ORIGINAL; show(ORIGINAL, error.message?.includes("wave")?"Не загрузилась художественная поверхность. Повторите попытку.":"Не загрузилось. Нажмите ещё раз.");
          root.classList.add("has-photo-error");
        }
      } finally { if (ownTicket === ticket) frame.removeAttribute("aria-busy"); }
    }
    if (canInterpret(item)) {
      for (const [value, label] of [[ORIGINAL,interpretation?.originalLabel||"Оригинал"],[ARTISTIC,interpretation?.artisticLabel||"Иное восприятие"]]) {
        const button = document.createElement("button"); button.type = "button"; button.textContent = label;
        button.dataset.version = value; button.setAttribute("aria-label", value === ORIGINAL ? "Показать документальный оригинал фотографии" : "Показать художественную интерпретацию фотографии");
        button.addEventListener("click", () => select(value)); buttons.set(value, button); controls.append(button);
      }
      root.append(controls, notice);
    }
    if (onOpen) frame.addEventListener("click", () => onOpen(item.id, frame, version));
    image.addEventListener("error", () => options.onOriginalError?.());
    show(ORIGINAL);
    if (options.initialVersion === ARTISTIC && canInterpret(item)) select(ARTISTIC);
    const view={ element:root, select, get version() { return version; },prepareArtistic:prepare,reveal(next){if(next===ARTISTIC&&artistic?.parentElement!==frame){frame.append(artistic);void artistic.offsetWidth;}show(next);},setBeforeReveal(callback){beforeReveal=callback;},subscribe(callback){subscribers.add(callback);return()=>subscribers.delete(callback);},
      dispose(){if(disposed)return;disposed=true;ticket++;subscribers.clear();for(const node of [image,artistic,pendingImage]){node?.removeAttribute("src");node?.removeAttribute("srcset");}instances.delete(root);}};
    instances.set(root,view);return view;
  }
  // Two approved pairs form one atomic scene: no child button can contradict
  // the shared paper. Both pictures and paper decode before a single commit.
  function pair(items,onOpen,options={}){
    const root=document.createElement("div");root.className="photo-perception-pair is-single-interpretation";
    const views=items.map(item=>create(item,onOpen,{...options,initialVersion:ORIGINAL}));
    views.forEach(view=>{view.element.querySelector(".perception-controls")?.remove();view.element.querySelector(".perception-notice")?.remove();root.append(view.element);});
    const controls=document.createElement("div");controls.className="perception-controls";
    const notice=document.createElement("p");notice.className="perception-notice";notice.setAttribute("role","status");notice.setAttribute("aria-live","polite");
    let version=ORIGINAL,ticket=0,disposed=false,beforeReveal=async()=>{};const subscribers=new Set();
    function show(state,message=""){version=state;root.dataset.version=state;views.forEach(view=>view.reveal(state));controls.querySelectorAll("button").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.version===state)));notice.textContent=message;subscribers.forEach(callback=>callback(state));}
    async function select(state){if(disposed)return;const own=++ticket;root.classList.remove("has-photo-error");if(state!==ARTISTIC){root.removeAttribute("aria-busy");show(ORIGINAL);return;}root.setAttribute("aria-busy","true");notice.textContent="Загрузка…";
      try{await Promise.all(views.map(view=>view.prepareArtistic()));if(disposed||own!==ticket)return;await beforeReveal();if(disposed||own!==ticket)return;show(ARTISTIC);}
      catch(error){if(!disposed&&own===ticket){show(ORIGINAL,error.message?.includes("wave")?"Не загрузилась художественная поверхность. Повторите попытку.":"Не загрузилось. Нажмите ещё раз.");root.classList.add("has-photo-error");globalThis.console?.error?.("[В ПОЛЯХ] Ошибка пары фотографий",error);}}
      finally{if(own===ticket)root.removeAttribute("aria-busy");}
    }
    for(const [state,label]of [[ORIGINAL,"Оригинал"],[ARTISTIC,"Иное восприятие"]]){const button=document.createElement("button");button.type="button";button.dataset.version=state;button.textContent=label;button.addEventListener("click",()=>select(state));controls.append(button);}
    root.append(controls,notice);show(ORIGINAL);
    const view={element:root,select,get version(){return version;},setBeforeReveal(callback){beforeReveal=callback;},subscribe(callback){subscribers.add(callback);return()=>subscribers.delete(callback);},dispose(){if(disposed)return;disposed=true;ticket++;subscribers.clear();views.forEach(view=>view.dispose());instances.delete(root);}};
    instances.set(root,view);return view;
  }
  function environment(scene,view){
    const root=view.element;if(environments.has(root))return environments.get(root);
    const config=scene.perception,key=config.storageKey||`v-polyah:perception:v1:${scene.id}`,imageBacked=["single-interpretation","paired-interpretation"].includes(scene.mode);
    let actual=imageBacked?view.version:ORIGINAL,disposed=false,activated=false;
    if(!preferences.has(scene.id)){let state=ORIGINAL;try{if(window.localStorage?.getItem(key)===ARTISTIC)state=ARTISTIC;}catch{}preferences.set(scene.id,state);}
    const targets=new Map();let selection=0;let controls=root.querySelector(".perception-controls"),note=null;
    root.classList.add("book-perception-host");root.style.setProperty("--perception-duration",`${config.durationMs||720}ms`);
    if(!controls){controls=document.createElement("div");controls.className="perception-controls";for(const [value,label]of [[ORIGINAL,"Оригинал"],[ARTISTIC,"Иное восприятие"]]){const button=document.createElement("button");button.type="button";button.textContent=label;button.dataset.version=value;button.addEventListener("click",()=>select(value));controls.append(button);}
      const before=root.querySelector(".observer-controls")||root.querySelector(":scope > .episode-footer");root.insertBefore(controls,before||null);
      note=root.querySelector(".observer-caption");if(!note){note=document.createElement("p");note.className="perception-page-caption";controls.before(note);}
    }
    controls.classList.add("book-perception-controls");controls.setAttribute("role","group");controls.setAttribute("aria-label","Восприятие воспоминания");
    function paint(target){target.dataset.perception=actual;target.dataset.perceptionProfile=config.profile;target.style.setProperty("--perception-duration",`${config.durationMs||720}ms`);for(const [name,value]of Object.entries(config.palette||{}))target.style.setProperty(`--perception-art-${name}`,value);}
    function commit(state){
      if(disposed)return;actual=state===ARTISTIC?ARTISTIC:ORIGINAL;paint(root);targets.forEach((handle,target)=>{paint(target);handle.setState?.(actual);});
      controls.querySelectorAll("button[data-version]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.version===actual)));
      if(note)note.textContent=actual===ARTISTIC?"Оформление — художественное. Снимки — документальные.":"Документальные фотографии";
      const old=preferences.get(scene.id);preferences.set(scene.id,actual);try{window.localStorage?.setItem(key,actual);}catch{}
      if(old!==actual)for(const other of sceneControllers.get(scene.id)||[])if(other!==controller)other.select(actual);
    }
    async function select(state){if(disposed)return;activated=true;const own=++selection;if(imageBacked){await view.select(state);if(!disposed&&own===selection&&actual!==view.version)commit(view.version);}else{try{if(state===ARTISTIC)await Promise.all([...targets.values()].map(handle=>handle.prepare?.()));if(!disposed&&own===selection)commit(state);}catch(error){if(!disposed&&own===selection){commit(ORIGINAL);if(note)note.textContent="Не загрузилась художественная поверхность. Повторите попытку.";globalThis.console?.error?.(error);}}}}
    function unbind(target){targets.get(target)?.();targets.delete(target);}
    function bind(target,options={}){
      if(disposed)return()=>{};if(options.shared)throw new Error("Shared artistic ownership is not supported");paint(target);
      if(!targets.has(target)){const handle=options.stateOnly?(()=>{}):globalThis.BookPerceptionArt?.mount(target,config.profile,{onFailure:()=>select(ORIGINAL)})||(()=>{});targets.set(target,handle);handle.setState?.(actual);}
      return()=>unbind(target);
    }
    function activate(){if(!activated&&!disposed){activated=true;select(preferences.get(scene.id)||ORIGINAL);}}
    const unsubscribe=imageBacked?view.subscribe(commit):()=>{};
    if(imageBacked)view.setBeforeReveal?.(()=>Promise.all([...targets.values()].map(handle=>handle.prepare?.())));
    const controller={select,bind,unbind,activate,get state(){return actual;},dispose(){if(disposed)return;disposed=true;unsubscribe();controller.observer?.disconnect();targets.forEach(cleanup=>cleanup());targets.clear();sceneControllers.get(scene.id)?.delete(controller);environments.delete(root);root.classList.remove("book-perception-host");}};
    if(!sceneControllers.has(scene.id))sceneControllers.set(scene.id,new Set());sceneControllers.get(scene.id).add(controller);
    environments.set(root,controller);paint(root);controls.querySelectorAll("button[data-version]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.version===actual)));
    if(note)note.textContent="Документальные фотографии";
    controller.observe=target=>{if(typeof IntersectionObserver!=="undefined"){controller.observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){activate();controller.observer.disconnect();}},{threshold:.04});controller.observer.observe(target);}else Promise.resolve().then(activate);};
    if(!scene.spread?.enabled&&config.envelope!=="episode"){bind(root);controller.observe(root);}
    return controller;
  }
  function environmentFor(root){return environments.get(root)||environments.get(root?.querySelector?.(".book-perception-host"));}
  function destroyWithin(root){
    const nodes=[...(root.matches?.(".photo-perception,.book-perception-host")?[root]:[]),...root.querySelectorAll(".photo-perception,.book-perception-host")];
    nodes.forEach(node=>{environments.get(node)?.dispose();instances.get(node)?.dispose();});
  }
  globalThis.BookPerception = Object.freeze({ create,pair, canInterpret, caption, alt,environment,environmentFor,destroyWithin,get:element=>instances.get(element) });
})();

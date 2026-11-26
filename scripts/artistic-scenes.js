(() => {
  "use strict";
  // Profiles describe authored masks, not automatic filters or subject detection.
  const profiles=Object.freeze({
    field:{regions:["clouds","distant-horizon","mid-field"],protect:["poles","wires","tree-positions","near-foreground"]},
    water:{regions:["water","reflections","vegetation"],protect:["dam","banks","people"]},
    trail:{regions:["grass","leaves","distant-path"],protect:["people","path-geometry"]},
    portrait:{regions:["sky","field","environment-light"],protect:["face","eyes","hands","clothing","pose","body"]},
    riverside:{regions:["water","reflections","foliage"],protect:["people","shore-geometry"]}
  });
  const scenes=new Map();
  function normalize(input) {
    if(!profiles[input.profile])throw new Error("Unknown artistic subject profile");
    const d=input.display,images=input.images;
    if(input.mode==="paired-interpretation"){
      if(!input.id||!input.episode?.chapterId||!input.episode?.heading||!input.episode?.sceneId||input.pairs?.length!==2||new Set(input.pairs.map(pair=>pair.documentaryId)).size!==2||input.pairs.some(pair=>!pair.artistic?.src)||!input.perception||input.documentaryId!==input.pairs[0].documentaryId||!d?.width||!d?.height)throw new Error("Paired interpretation requires two approved images and one paper profile");
      return {...input,display:{...d,placement:"episode"},motion:{reduced:"instant"}};
    }
    if(input.mode==="environment-only"){
      if(!input.id||!input.episode?.chapterId||!input.episode?.heading||!input.episode?.sceneId||!input.documentaryIds?.length||images||!input.perception)throw new Error("Page atmosphere requires real documentary photographs and an episode");
      return {...input,display:{placement:"group"},motion:{reduced:"instant"}};
    }
    if(input.mode==="documentary-views"){
      if(!input.id||!input.episode?.chapterId||!input.episode?.heading||!input.episode?.sceneId||input.views?.length!==2||new Set(input.views.map(view=>view.photoId)).size!==2||input.documentaryId!==input.views[0].photoId||!(d?.width>0&&d?.height>0))throw new Error("Documentary viewpoints require two distinct archival photographs and an episode");
      if(images||input.durationMs||input.transition||input.views.some(view=>!view.photoId||!view.label||!view.alt)||!(input.switchMs>=350&&input.switchMs<=500))throw new Error("Documentary viewpoints cannot contain artistic stages or generated portraits");
      return {...input,width:d.width,height:d.height,display:{...d,placement:"episode"},motion:{reduced:"instant"}};
    }
    if(input.mode==="single-interpretation"){
      if(!input.id||!input.documentaryId||!input.episode?.chapterId||!input.episode?.heading||!input.episode?.sceneId||!images?.artistic?.src||!(d?.width>0&&d?.height>0))throw new Error("Single interpretation requires provenance, episode, display and one authored image");
      if(images.intermediate||images.culmination||input.durationMs!=null||input.transition||input.interaction?.manual)throw new Error("Single interpretation cannot contain artistic stages or a progress slider");
      if(d.placement&&!["photo","episode"].includes(d.placement))throw new Error("Single interpretation belongs to an archival photograph");
      return {...input,width:d.width,height:d.height,display:{placement:"photo",...d},motion:{reduced:"instant"}};
    }
    if(input.mode&&input.mode!=="layered")throw new Error("Unknown artistic scene mode");
    if(!input.id||!input.documentaryId||!input.episode?.chapterId||!input.episode?.heading||!input.episode?.sceneId||!images?.intermediate?.src||!images?.culmination?.src)throw new Error("Artistic scene requires provenance, episode and both authored states");
    if(!(d?.width>0&&d?.height>0&&input.durationMs>0))throw new Error("Invalid artistic scene dimensions or duration");
    if(input.transition?.renderer!=="masked-layers")throw new Error("Unsupported artistic renderer");
    if(d.placement&&!["photo","episode"].includes(d.placement))throw new Error("Invalid scene placement");
    if(input.motion?.reduced&&!["manual-static","always-static"].includes(input.motion.reduced))throw new Error("Invalid reduced-motion policy");
    const resources={...input.resources};
    const layers=input.transition?.layers?.map(layer=>{
      const bounds=layer.bounds||{x:0,y:0,width:d.width,height:d.height};
      if(!profiles[input.profile].regions.includes(layer.region))throw new Error("Layer region does not match its subject profile");
      if(!layer.id||!(layer.image==="culmination"||resources[layer.image])||!resources[layer.mask?.asset])throw new Error("Missing artistic layer image or mask");
      if(bounds.x<0||bounds.y<0||bounds.width<=0||bounds.height<=0||bounds.x+bounds.width>d.width||bounds.y+bounds.height>d.height)throw new Error("Artistic layer escaped display bounds");
      const p={from:0,to:1,direction:"in",residual:0,...layer.progress};
      if(!(p.to>p.from&&p.from>=0&&p.to<=1)||!["in","out"].includes(p.direction)||p.residual<0||p.residual>1)throw new Error("Invalid layer progression");
      if(![0,1,2].includes(layer.mask.channel)||layer.mask.thresholdChannel!=null&&![0,1,2].includes(layer.mask.thresholdChannel))throw new Error("Invalid mask channel");
      return {...layer,bounds,progress:p};
    });
    if(!layers?.length)throw new Error("Artistic scene needs individually prepared layers");
    return {...input,mode:"layered",width:d.width,height:d.height,resources,
      display:{placement:"photo",mobileWidth:420,desktopWidth:720,mobileFps:24,desktopFps:30,maxDpr:1.5,...d},
      interaction:{manual:true,...input.interaction},
      motion:{reduced:"manual-static",...input.motion},transition:{...input.transition,layers}};
  }
  function register(input) {
    const scene=normalize(input);
    if(scenes.has(scene.id))throw new Error("Duplicate artistic scene ID");
    if([...scenes.values()].some(item=>item.episode.chapterId===scene.episode.chapterId&&item.episode.sceneId===scene.episode.sceneId&&item.documentaryId===scene.documentaryId))throw new Error("Duplicate artistic photograph in episode");
    scenes.set(scene.id,scene);return scene;
  }
  function photoItem(item,scene) {
    if(globalThis.ArchiveManifest?.publicBuild&&!globalThis.ArchiveManifest.authoredScenes)return item;
    scene=scene||(item.perceptionContext?scenes.get(item.perceptionContext):null);
    if(scene?.mode==="paired-interpretation"){
      const pair=scene.pairs.find(pair=>pair.documentaryId===item.id);
      if(!pair)return {...item,artisticEnabled:false,artisticSrc:null,artisticThumbnail:null};
      return photoItem(item,{...scene,mode:"single-interpretation",documentaryId:pair.documentaryId,images:{artistic:pair.artistic}});
    }
    if(scene?.mode==="environment-only")return {...item,perceptionContext:scene.id,artisticEnabled:false,artisticSrc:null,artisticThumbnail:null};
    const documentary=[...scenes.values()].find(entry=>entry.enabled&&entry.mode==="documentary-views"&&entry.views.some(view=>view.photoId===item.id));
    if(documentary){const view=documentary.views.find(view=>view.photoId===item.id);return {...item,perceptionContext:documentary.id,alt:view.alt,artisticEnabled:false,artisticSrc:null,artisticThumbnail:null,caption:`${view.label} · ${documentary.documentaryLabel}`};}
    scene=scene||[...scenes.values()].find(entry=>entry.enabled&&entry.mode==="single-interpretation"&&entry.documentaryId===item.id);
    if(!scene?.enabled||scene.mode!=="single-interpretation"||scene.documentaryId!==item.id)return item;
    return {...item,perceptionContext:scene.id,artisticEnabled:true,artisticSrc:scene.images.artistic.src,artisticThumbnail:null,artisticStyle:"author-supplied-single",artisticReview:"author-provided",artisticPublicationPermission:scene.publicPermission===true,
      interpretation:{mode:scene.mode,frameRatio:scene.display.frameRatio,switchMs:scene.perception?.durationMs,originalLabel:scene.perception?"Оригинал":"Документальный оригинал",artisticLabel:scene.perception?"Иное восприятие":"Художественная интерпретация",
        originalCaption:scene.documentaryLabel||"Документальный оригинал",artisticCaption:scene.images.artistic.label||"Художественная интерпретация воспоминания",artisticAlt:scene.images.artistic.alt||"Художественная интерпретация воспоминания"}};
  }
  function create(scene,item,options={}) {
    if(scene.mode==="paired-interpretation"){
      const items=scene.pairs.map(pair=>photoItem((options.items||[]).find(item=>item.id===pair.documentaryId),scene));
      const onOpen=options.onOpen?((id,trigger,version)=>options.onOpen(items,id,trigger,version)):null;
      const view=BookPerception.pair(items,onOpen,options);BookPerception.environment(scene,view);return view;
    }
    if(scene.mode==="documentary-views"){const view=BookObserverScene.create(scene,options.items||[item],options);if(scene.perception)BookPerception.environment(scene,view);return view;}
    if(scene.mode==="single-interpretation"){const resolved=photoItem(item,scene);const onOpen=options.onOpen?((id,trigger,version)=>options.onOpen([resolved],id,trigger,version)):null;const view=BookPerception.create(resolved,onOpen,{frameRatio:scene.display.frameRatio,...options});if(scene.perception)BookPerception.environment(scene,view);return view;}
    return BookArtisticTransition.create(scene,item,options);
  }
  if(globalThis.DayPerceptionSettings?.enabled){globalThis.DayPerceptionSettings.scenes.forEach(scene=>register(scene));}
  else{
    if(globalThis.NatureSceneSettings?.enabled)register(globalThis.NatureSceneSettings);
    if(globalThis.DamSceneSettings?.enabled)register(globalThis.DamSceneSettings);
    if(globalThis.ObserverSceneSettings?.enabled)register(globalThis.ObserverSceneSettings);
  }
  globalThis.BookArtisticScenes=Object.freeze({profiles,normalize,register,photoItem,create,get:id=>scenes.get(id),
    forEpisode:(chapterId,heading,sceneId)=>[...scenes.values()].find(scene=>scene.display.placement==="episode"&&scene.episode.chapterId===chapterId&&scene.episode.heading===heading&&scene.episode.sceneId===sceneId),
    forPhoto:(chapterId,heading,sceneId,photoId)=>[...scenes.values()].find(scene=>scene.display.placement==="photo"&&scene.episode.chapterId===chapterId&&scene.episode.heading===heading&&scene.episode.sceneId===sceneId&&scene.documentaryId===photoId),
    presentation:(chapterId,heading,sceneId)=>[...scenes.values()].find(scene=>scene.episode.chapterId===chapterId&&scene.episode.heading===heading&&scene.episode.sceneId===sceneId),
    all:()=>[...scenes.values()]});
})();

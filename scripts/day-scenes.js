(() => {
  "use strict";
  function findParagraph(nodes,scene) {
    let section;
    for (const node of nodes) {
      if (/^H[23]$/.test(node.tagName)) section=node.textContent;
      const paragraph=node.classList.contains('book-illustrated-block')?node.firstElementChild:node;
      if (paragraph.tagName==='P' && paragraph.textContent===scene.afterParagraph && (!scene.within || section===scene.within)) return paragraph;
    }
  }
  function sceneAnchor(nodes,chapterId,id) {
    const scene=window.MemorySettings.photographicJourney.find(item=>item.chapterId===chapterId&&item.id===id);
    if(!scene?.photos.some(id=>ArchiveManifest.photos.some(photo=>photo.id===id&&photo.subjectConfirmed&&photo.sceneEligible&&photo.src)))return;
    if(scene.afterParagraph){
      const paragraph=findParagraph(nodes,scene);
      return paragraph?.parentElement.classList.contains('book-illustrated-block')?paragraph.parentElement:paragraph;
    }
    const july=globalThis.BookArtisticScenes?.forEpisode(chapterId,scene.heading,id);
    const print=july&&nodes.find(node=>node.querySelector(`[data-july-print="${july.id}"]`));
    return print||nodes.find(node=>/^H[23]$/.test(node.tagName)&&node.textContent===scene.heading);
  }
  function bookScenePosition(flow,chapterId,id) {
    const july=globalThis.BookArtisticScenes?.all().find(scene=>
      scene.episode.chapterId===chapterId&&scene.episode.sceneId===id);
    const figure=[...flow.querySelectorAll('figure[data-book-photo-scene],figure[data-july-print]')].find(node=>
      node.dataset.bookPhotoScene===id||(july&&node.dataset.julyPrint===july.id));
    if(!figure)return;
    const block=Array.prototype.indexOf.call(flow.children,figure.parentElement);
    if(block<0)return;
    // The existing paginator can resolve the figure's caption even when its paragraph starts on an earlier page.
    let offset=0;
    for(let node=figure.previousSibling;node;node=node.previousSibling)offset+=node.textContent.length;
    return {block,offset,sceneId:id};
  }
  function groups(config,photos,flow,onNavigate,onPhoto,onLayout=()=>{}) {
    const headings=[...flow.children].filter(el=>/^H[23]$/.test(el.tagName));
    const confirmed=photos.filter(item=>item.subjectConfirmed&&item.sceneEligible&&item.src);
    const authoredScenes=!globalThis.ArchiveManifest?.publicBuild||globalThis.ArchiveManifest.authoredScenes;
    const result=[];
    for(const scene of config) {
      const paragraph=scene.afterParagraph&&findParagraph(flow.children,scene);
      const paragraphBlock=paragraph?.parentElement===flow?paragraph:paragraph?.parentElement;
      const anchor=scene.afterParagraph?paragraphBlock?.nextElementSibling:headings.find(el=>el.textContent===scene.heading); if(!anchor)continue;
      let section=paragraphBlock||anchor;
      while(section&&!/^H[23]$/.test(section.tagName))section=section.previousElementSibling;
      const sectionId=section?.dataset.sectionId||"";
      const presentation=globalThis.BookArtisticScenes?.presentation(scene.chapterId,scene.heading,scene.id);
      const contextPhotos=presentation?confirmed.map(item=>BookArtisticScenes.photoItem(item,presentation)):confirmed;
      const images=scene.photos.map(id=>contextPhotos.find(item=>item.id===id)).filter(Boolean); if(!images.length)continue;
      const compact=scene.type==='summer-print'||scene.type==='ink-print'||scene.type==='memory-print';
      const figure=document.createElement("figure");figure.className=`photo-episode episode-${scene.type}`;
      if(scene.chapterId==='chapter-5'&&paragraphBlock?.classList.contains('feb20-block'))figure.classList.add('feb20-insert');
      if(scene.romantic)figure.dataset.photoMood='sonya';
      if(scene.panorama)figure.classList.add('panorama-print');
      figure.id=`photo-scene-${scene.id}`;figure.dataset.sceneId=scene.id;figure.dataset.sectionId=sectionId;figure.dataset.materialType="archive";
      figure.dataset.motion=scene.motion||"none";
      if(scene.palette){figure.style.setProperty("--episode-ground",scene.palette.paper);figure.style.setProperty("--episode-ink",scene.palette.ink);}
      const head=document.createElement("figcaption");head.className="episode-heading";
      const title=document.createElement("h2");title.textContent=scene.title;head.append(title);
      const display=document.createElement("div");display.className="episode-photographs";
      const nature=globalThis.BookArtisticScenes?.forEpisode(scene.chapterId,scene.heading,scene.id);
      if(nature?.enabled && authoredScenes && globalThis.BookArtisticTransition){
        const documentary=photos.find(photo=>photo.id===nature.documentaryId);
        const view=BookArtisticScenes.create(nature,documentary,{onLayout,items:confirmed,
          onOpen:(items,id,trigger,version)=>onPhoto(items,id,trigger,version)});
        figure.classList.add(nature.mode==="documentary-views"?"has-observer-views":nature.perception?"has-page-perception":"has-nature-render");display.append(view.element);
        // A second real river photograph stays documentary beside the approved pair.
        for(const id of nature.companionIds||[]){const source=confirmed.find(item=>item.id===id);if(!source)continue;
          const item={...source,artisticEnabled:false,artisticSrc:null,artisticThumbnail:null,perceptionContext:null,caption:"Документальная фотография"};
          const sheet=document.createElement("div");sheet.className="episode-photo-sheet documentary-companion";
          sheet.append(BookPerception.create(item,(id,trigger)=>onPhoto([item],id,trigger,"original")).element);
          const caption=document.createElement("p");caption.className="episode-photo-description";caption.textContent=item.caption;sheet.append(caption);display.append(sheet);
        }
      }else images.forEach((item,index)=>{
        const sheet=document.createElement("div");sheet.className=`episode-photo-sheet sheet-${index+1}`;
        const sizes=scene.panorama?"(max-width: 1000px) 94vw, 1080px":images.length===1 ? "(max-width:700px) 88vw, 560px" :
          index ? "(max-width:700px) 76vw, 360px" : "(max-width:700px) 88vw, 520px";
        const artistic=presentation?.mode==="environment-only"?null:globalThis.BookArtisticScenes?.forPhoto(scene.chapterId,scene.heading,scene.id,item.id);
        if(artistic&&authoredScenes&&globalThis.BookArtisticTransition){
          sheet.append(BookArtisticScenes.create(artistic,item,{onLayout,sizes,
            onOpen:(items,id,trigger,version)=>onPhoto(items,id,trigger,version)}).element);display.append(sheet);return;
        }
        sheet.append(BookPerception.create(item,(id,trigger,version)=>onPhoto(contextPhotos.filter(photo=>photo.eventId===item.eventId&&(item.eventId||photo.chapterId===scene.chapterId)),id,trigger,version),{sizes}).element);
        const text=compact?scene.title:BookPerception.caption(item);
        if(text){const caption=document.createElement("p");caption.className="episode-photo-description";caption.textContent=text;sheet.append(caption);}
        display.append(sheet);
      });
      const footer=document.createElement("div");footer.className="episode-footer";
      const route=document.createElement("nav");route.className="episode-route";route.setAttribute("aria-label","Архивные сцены эпизода");
      const sceneIndex=config.findIndex(item=>item.id===scene.id);
      config.forEach((destination,destinationIndex)=>{
        if(Math.abs(destinationIndex-sceneIndex)!==1)return;
        const target=headings.find(el=>el.textContent===destination.heading);
        if(!target||!destination.photos.some(id=>confirmed.some(item=>item.id===id)))return;
        const button=document.createElement("button");button.type="button";button.textContent=destinationIndex<sceneIndex ? "← "+destination.shortTitle : destination.shortTitle+" →";
        button.className=destinationIndex<sceneIndex ? "route-previous" : "route-next";
        button.setAttribute("aria-label",(destinationIndex<sceneIndex?"Предыдущая":"Следующая")+" фотовставка: "+destination.shortTitle);
        button.addEventListener("click",()=>onNavigate(target.dataset.sectionId,destination.id));route.append(button);
      });
      footer.append(route);
      if(compact)figure.append(display);else figure.append(head,display,footer);
      if(presentation?.mode==="environment-only")BookPerception.environment(presentation,{element:figure});
      if(presentation?.perception?.envelope==="episode"&&!presentation.spread?.enabled){const controller=BookPerception.environmentFor(figure);controller?.bind(figure);controller?.observe(figure);}
      let group=result.find(item=>item.anchor===anchor);
      if(!group){const container=document.createElement("div");container.className="photo-episode-group";group={anchor,figure:container,isPhoto:true,scenes:[]};result.push(group);}
      group.figure.append(figure);group.scenes.push({id:scene.id,sectionId,element:figure});
    }
    return result;
  }
  function bookIllustration(flow,chapterId,enabled,onPhoto){
    globalThis.BookSix?.unmountBook(flow);
    flow.querySelectorAll('.book-illustrated-block').forEach(block=>block.replaceWith(block.firstElementChild));
    globalThis.BookEpisodePaper?.bind(flow,chapterId);
    if(!enabled)return;
    for(const scene of window.MemorySettings.photographicJourney.filter(s=>s.chapterId===chapterId&&(s.id==='river-2022'||s.afterParagraph))){
    const photos=scene.photos.map(id=>globalThis.ArchiveManifest?.photos.find(p=>p.id===id&&p.sceneEligible&&p.src)).filter(Boolean);
    const heading=[...flow.children].find(el=>el.tagName==='H2'&&el.textContent===scene?.heading),paragraph=scene.afterParagraph?findParagraph(flow.children,scene):heading?.nextElementSibling;
    if(!photos.length||paragraph?.tagName!=='P')continue;
    let block=paragraph.parentElement;
    if(block===flow){block=document.createElement('div');block.className='book-illustrated-block';paragraph.replaceWith(block);block.append(paragraph);}
    for(const photo of photos){
    const figure=document.createElement('figure');figure.className='book-illustration';figure.dataset.bookPhotoScene=scene.id;
    const useThumbnail=scene.printWidth && photo.thumbnail && photo.thumbnailWidth>=scene.printWidth && photo.thumbnailHeight>0;
    const width=useThumbnail?photo.thumbnailWidth:photo.width, height=useThumbnail?photo.thumbnailHeight:photo.height;
    const image=document.createElement('img');image.alt=photo.alt;image.width=width;image.height=height;image.decoding='async';
    if(['chapter-3','chapter-4','chapter-5','chapter-6'].includes(chapterId)){image.style.aspectRatio=`${width} / ${height}`;figure.style.width=`min(100%,${Math.min(280,200*width/height)}px)`;}
    if(scene.printWidth){
      const ratio=width/height;
      // Leave room for the caption, frame and margins on a short book page.
      figure.style.width=`min(100%, ${scene.printWidth}px, calc((var(--six-page-height) - 78px) * ${ratio} + 16px))`;
    }
    if(chapterId==='chapter-5'||chapterId==='chapter-6')image.loading='lazy';
    image.src=useThumbnail?photo.thumbnail:photo.src;
    const caption=document.createElement('figcaption');caption.textContent=scene.title;
    if(scene.romantic)figure.dataset.photoMood='sonya';
    if(scene.panorama)figure.style.width='100%';
    if((scene.panorama || scene.printWidth) && onPhoto){
      const button=document.createElement('button');button.type='button';button.className='archive-photo-open';button.setAttribute('aria-label','Увеличить: '+photo.caption);
      button.append(image);button.addEventListener('click',()=>onPhoto(photos,photo.id,button,'original'));figure.append(button,caption);
    }else figure.append(image,caption);
    block.append(figure);
    }
    }
    if(chapterId==='chapter-6')globalThis.BookSix?.mountBook(flow,onPhoto);
    globalThis.BookEpisodePaper?.bind(flow,chapterId);
  }
  globalThis.BookDayScenes=Object.freeze({groups,bookIllustration,sceneAnchor,bookScenePosition});
})();

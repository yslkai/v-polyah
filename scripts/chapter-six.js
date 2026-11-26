// Inclusive editorial anchors within their original sections.
(()=>{
 const romance = {
  "9–11 июля. Снова больница": [
    [
      "И именно тогда неожиданно возобновилось моё общение с Соней.",
      "«Тебе не страшно ?»"
    ],
    [
      "А Соня продолжала интересоваться моими делами.",
      "Но именно эта забота стала одним из первых приятных моментов нашей дальнейшей истории."
    ]
  ],
  "Встреча с Соней": [
    [
      "Встреча с Соней",
      "И Соня постепенно начинала занимать в моих мыслях особенное место."
    ]
  ],
  "17 июля. Первая прогулка вдвоём": [
    [
      "17 июля. Первая прогулка вдвоём",
      "Самые хорошие вещи постепенно становились удивительно простыми."
    ]
  ],
  "Полночь 19 июля. День рождения Сони": [
    [
      "Полночь 19 июля. День рождения Сони",
      "Наше общение постепенно становилось всё ближе."
    ]
  ],
  "23 июля. Доверие": [
    [
      "23 июля. Доверие",
      "Что я могу оставаться собой."
    ]
  ],
  "Конец июля. «Трезвость лучший трип»": [
    [
      "При этом общение с Соней становилось всё более важной частью моей повседневности.",
      "«трезвость лучший трип»."
    ]
  ],
  "Август. Жизнь становится лучше": [
    [
      "Но параллельно я продолжал много переписываться с Соней.",
      "И постепенно всё чаще думал о том, что хочу начать с ней отношения."
    ]
  ],
  "9 августа. Возвращение домой": [
    [
      "9 августа. Возвращение домой",
      "С этого дня началась новая история."
    ]
  ],
  "11 августа. Бег по лесу": [
    [
      "Позже в переписке с Соней я объяснял, что мы гуляли, бесились и выпускали негативную энергию."
    ]
  ],
  "17 августа. Ещё один отказ": [
    [
      "Позднее написал Соне:",
      "Но я уже хотел сделать это раньше."
    ]
  ],
  "18 августа. Снова у Арины": [
    [
      "Я даже шутил в переписке с Соней, что теперь мы стали друзьями отца Арины."
    ]
  ],
  "Когда дружба начинает меняться": [
    [
      "Развивать отношения с Соней."
    ]
  ],
  "Лето, которого я не ожидал": [
    [
      "У меня появились отношения с Соней."
    ],
    [
      "Согласие Сони встречаться."
    ]
  ],
  "Сентябрь. Смотреть на мир по-другому": [
    [
      "А теперь рядом со мной была Соня."
    ]
  ],
  "Не только отношения": [
    [
      "Не только отношения",
      "И мне очень хотелось научиться делать это правильно."
    ]
  ],
  "19–20 сентября. День рождения Ангелы": [
    [
      "Вечером 19 сентября мы собрались у Сони.",
      "Со мной были Миша, Прохор Н., Соня, Катя из нашей компании, Ксюша и Лиза."
    ]
  ],
  "Дача Али. 24 октября": [
    [
      "Мы с Прохором Н. и Прохором Б. попали на день рождения Али, подруги моей Сони.",
      "И мы отправились."
    ]
  ],
  "26 октября. У Артёма": [
    [
      "Со мной была Соня."
    ]
  ],
  "31 октября. Человеческие эмоции": [
    [
      "31 октября. Человеческие эмоции",
      "«кем бы мы были без них»."
    ]
  ],
  "Ноябрь. Создавать себя каждый день": [
    [
      "Общаться с Соней."
    ]
  ],
  "3 ноября. «Рождение империи»": [
    [
      "Со мной были Соня, Прохор Б., Андрей и Эмиль."
    ]
  ],
  "Больше трёх месяцев с Соней": [
    [
      "Больше трёх месяцев с Соней",
      "Но и в обычной жизни."
    ]
  ],
  "17 ноября. «В ПОЛЯХ»": [
    [
      "Вечером я отправил Соне набросок структуры будущей автобиографии."
    ]
  ],
  "Продолжение следует": [
    [
      "И встречался с Соней уже больше трёх месяцев."
    ]
  ]
};

 const months = {Январь:'winter',Февраль:'spring',Март:'spring',Апрель:'quiet',Май:'quiet',Июнь:'june',Июль:'summer',Август:'summer',Сентябрь:'autumn',Октябрь:'autumn',Ноябрь:'autumn'};
 const music = new Set(['Marilyn Manson','Музыка Мэнсона и прошлое']);
 const authored = new Set(['16 июля. Начало пути','Бесконечный рендер природы','Точка наблюдателя','Плотина','Деревня, бараны и аист','Последний и первый день на Земле']);
 const julyBooks = new WeakMap();
 function unmountBook(flow) {
   if(!julyBooks.has(flow))return;
   for(const node of flow.children)delete node.dataset.julyScene;
   julyBooks.delete(flow);
 }
 function bookPhoto(photo,scene) {
   const view=scene.views?.find(view=>view.photoId===photo.id);
   const art=scene.pairs?.find(pair=>pair.documentaryId===photo.id)?.artistic ||
     (photo.id===scene.documentaryId?scene.images?.artistic:null);
   const companion=scene.companionIds?.includes(photo.id);
   if (!art) return {...photo,staticPrint:true,alt:view?.alt||photo.alt,
     caption:view?`${view.label} · ${scene.documentaryLabel}`:companion?'Документальная фотография':photo.caption};
   return {...photo,staticPrint:true,src:art.src,originalSrc:art.src,thumbnail:art.src,thumbnailWidth:null,
     width:art.width||scene.display.width,height:art.height||scene.display.height,
     alt:art.alt||photo.alt,caption:art.label||photo.caption};
 }
 function mountBook(flow,onPhoto) {
   if(!globalThis.BookArtisticScenes || !globalThis.ArchiveManifest || (ArchiveManifest.publicBuild&&!ArchiveManifest.authoredScenes))return;
   const photos=ArchiveManifest.photos.filter(photo=>photo.subjectConfirmed&&photo.sceneEligible&&photo.src);
   const source=[...flow.children];
   const registry=BookArtisticScenes.all().filter(scene=>scene.enabled&&scene.episode.chapterId==='chapter-6');
   const records=new Map();
   for(const scene of registry) {
     const entry=window.MemorySettings.photographicJourney.find(item=>item.chapterId==='chapter-6'&&item.id===scene.episode.sceneId);
     const main=registry.find(item=>item.spread?.enabled&&item.episode.heading===scene.episode.heading);
     const boundary=main?.spread.text;
     if(!entry||!boundary||!entry.photos.every(id=>photos.some(photo=>photo.id===id)))continue;
     const start=source.findIndex(node=>node.tagName===`H${boundary.level}`&&node.textContent===boundary.heading);
     const end=source.findIndex((node,i)=>i>start&&/^H[1-6]$/.test(node.tagName)&&Number(node.tagName[1])<=boundary.level);
     if(start<0||source[end]?.textContent!==boundary.nextHeading)continue;
     const anchor=scene===main?source[start+1]:source[end-1];
     if(anchor.tagName!=='P')continue;
     let block=anchor.parentElement;
     if(block===flow) {
       block=document.createElement('div');block.className='book-illustrated-block';
       if(anchor.dataset.julyScene) {
         block.dataset.julyScene=anchor.dataset.julyScene;
         delete anchor.dataset.julyScene;
       }
       anchor.replaceWith(block);block.append(anchor);
     }
     const profile=scene.perception?.profile || (scene.mode==='documentary-views'?'render-sky':null);
     const wave=globalThis.BookPerceptionAssets?.[profile]?.wave;
     const album=entry.photos.map(id=>bookPhoto(photos.find(photo=>photo.id===id),scene));
     const figure=document.createElement('figure');figure.className='july-book-print';figure.dataset.julyPrint=scene.id;
     const caption=document.createElement('figcaption');caption.textContent=entry.title;
     const gallery=document.createElement('div');gallery.className='july-print-gallery';
     for(const item of album) {
       const print=BookPhotos.photoButton(item,(id,trigger)=>onPhoto?.(album,id,trigger),
         album.length===1?'(max-width:700px) 85vw, 460px':'(max-width:700px) 42vw, 245px');
       print.classList.add('july-print-open');
       print.style.setProperty('--july-ratio',String(item.width/item.height));
       gallery.append(print);
     }
     figure.append(gallery,caption);block.append(figure);
     records.set(scene.id,{scene,profile,wave});
     if(scene===main) {
       for(let i=start;i<end;i++){
         const node=source[i];
         (node.parentElement===flow?node:node.parentElement).dataset.julyScene=scene.id;
       }
     }
   }
   julyBooks.set(flow,records);
 }
 function snapshot(copy) {
   for(const button of copy.querySelectorAll('button.july-print-open')) {
     const print=document.createElement('div');
     print.className=button.className;
     print.style.setProperty('--july-ratio',button.style.getPropertyValue('--july-ratio'));
     print.append(...button.childNodes);button.replaceWith(print);
   }
 }
 function warmBookPrints(p) {
   if(!julyBooks.has(p.flow))return;
   for(let page=Math.max(0,p.index-1);page<=p.index+1;page++) {
     for(let side=0;side<p.leaves;side++) {
       for(const {element} of p.columnBlocks.get(page*p.leaves+side)||[]) {
         for(const image of element.querySelectorAll('.july-book-print img[loading="lazy"]'))image.setAttribute('loading','eager');
       }
     }
   }
 }
 function bind(flow) {
   let season='winter', section='', end=null;
   for(const node of flow.children) {
     const plain=node.classList.contains('book-illustrated-block')?node.firstElementChild.textContent:node.textContent;
     if (/^H[23]$/.test(node.tagName)) {
       section=plain;end=null;
       if(node.tagName==='H2')season=months[plain.split('.')[0]]||season;
     }
     const range=romance[section]?.find(([first])=>first===plain);
     if(range)end=range.at(-1);
     node.dataset.sixSeason=season;
     node.dataset.sixArt=authored.has(section)?'authored':music.has(section)?'manson':end?'sonya':season;
     if(end===plain)end=null;
   }
 }
 // Group contiguous measured fragments. Gaps between paragraphs share the same paper.
 function add(runs,season,art,top,bottom,scene=null) {
   if(bottom<=top)return;
   const previous=runs.at(-1);
   if(previous?.art===art && previous.season===season && previous.scene===scene) previous.bottom=Math.max(previous.bottom,bottom);
   else runs.push({season,art,top,bottom,scene});
 }
 function panel(run,cls) {
   const element=document.createElement('div');
   element.className=cls;element.dataset.sixSeason=run.season;element.dataset.sixArt=run.art;
   element.setAttribute('aria-hidden','true');
   return element;
 }
 function place(reader,stage,y) {
   reader.sixBackdrop?.remove();reader.sixBackdrop=null;
   if(reader.chapter?.id!=='chapter-6'||!stage.width)return;
   const runs=[],prints=new Map();
   for(const group of reader.journeys||[]) {
     const photo=group.figure.querySelector('.episode-memory-print');
     if(photo)prints.set(group.anchor,{art:photo.dataset.photoMood,height:parseFloat(group.anchor.style.getPropertyValue('--episode-space'))||0});
   }
   for(const row of reader.positions) {
     const node=reader.blocks[row.block].element,{sixSeason:season,sixArt}=node.dataset;
     if(!sixArt)continue;
     // The landscape behind an inline spread belongs to the surrounding
     // chapter. Its inner paper, artwork and controllers remain independent.
     const art=sixArt==='authored'?season:sixArt;
     let top=row.top;
     const photo=prints.get(node);
     if(photo) {
       const previous=runs.at(-1);
       add(runs,previous?.season||season,photo.art||previous?.art||season,top,top+photo.height);
       top+=photo.height;
     }
     add(runs,season,art,top,row.bottom);
   }
   const backdrop=document.createElement('div');backdrop.className='six-backdrop';backdrop.setAttribute('aria-hidden','true');
   const heroBottom=reader.hero.getBoundingClientRect().bottom+y;
   const textBottom=reader.host.getBoundingClientRect().bottom+y;
   const boundaries=runs.map((run,i)=>{
     const previous=runs[i-1];
     if(!previous)return {start:Math.min(run.top,heroBottom-96),fade:0};
     if(run.art==='manson'||previous.art==='manson') {
       // Light and dark text keep their own backgrounds. Blend in the gap
       // between their measured boxes, where neither has a line of prose.
       const fade=Math.min(108,Math.max(0,run.top-previous.bottom));
       return {start:run.top-fade,fade};
     }
     return {start:run.top,fade:Math.min(132,(run.bottom-run.top)/3)};
   });
   runs.forEach((run,i)=>{
     const band=panel(run,'six-band');
     const {start:top,fade}=boundaries[i],next=boundaries[i+1];
     const bottom=next?next.start+next.fade:Math.max(run.bottom,textBottom);
     band.style.top=top-y-stage.top+'px';
     band.style.height=Math.max(0,bottom-top)+'px';
     if(fade) {
       band.classList.add('six-band-blend');
       band.style.setProperty('--land-fade',fade+'px');
     }
     band.append(document.createElement('div'));backdrop.append(band);
   });
   reader.host.before(backdrop);reader.sixBackdrop=backdrop;
 }
 // Measure only prints whose paper differs from the surrounding paragraph.
 // Each map belongs to one pagination layout and is shared by live and turning sheets.
 const printCache = new WeakMap();
 function measurePrints(p) {
   if (!p.flow || printCache.has(p.columnBlocks)) return;
   const areas=new Map();
   const origin=p.flow.getBoundingClientRect();
   for(const figure of p.flow.querySelectorAll('figure[data-photo-mood="sonya"],figure[data-july-print]')) {
     const block=figure.parentElement;
     const scene=figure.dataset.julyPrint;
     if(scene?scene===block.dataset.julyScene:block.dataset.sixArt==='sonya')continue;
     for(const rect of figure.getClientRects()) {
       const column=Math.floor((rect.left-origin.left+1)/p.step);
       if(!areas.has(block))areas.set(block,new Map());
       const columns=areas.get(block);
       if(!columns.has(column))columns.set(column,[]);
       columns.get(column).push({top:rect.top-origin.top,bottom:rect.bottom-origin.top,scene,art:scene?'july':'sonya'});
     }
   }
   printCache.set(p.columnBlocks,areas);
 }
 function paper(host,column,p,blocks) {
   const runs=[],height=p.surfaceGeometry.height;
   const records=julyBooks.get(p.flow);
   for(const item of blocks) {
     const {sixSeason:season,sixArt:art}=item.element.dataset;
     const scene=item.element.dataset.julyScene;
     for(const rect of item.fragments) {
       if(item.first+Math.floor((rect.left+1)/p.step)!==column)continue;
       let top=rect.top;
       const bottom=top+rect.height;
       for(const print of printCache.get(p.columnBlocks)?.get(item.element)?.get(column)||[]) {
         add(runs,season,scene?'july':art,top,Math.min(print.top,bottom),scene||null);
         add(runs,season,print.art,Math.max(top,print.top),Math.min(bottom,print.bottom),print.scene||null);
         top=Math.max(top,print.bottom);
       }
       add(runs,season,scene?'july':art,top,bottom,scene||null);
     }
   }
   const base=[];
   for(const run of runs) {
     add(base,run.season,run.season,run.top,run.bottom);
   }
   function paint(run,top,bottom,enter,exit) {
     const sheet=panel(run,'six-paper');
     sheet.dataset.side=p.leaves===1?'single':column%2?'right':'left';
     // Boundaries are in text-viewport coordinates. Symmetric page padding
     // centers this viewport inside both the live and the mirrored sheet.
     if(top!=null)sheet.style.setProperty('--band-top',`calc(50% + ${top-height/2}px)`);
     if(bottom!=null)sheet.style.setProperty('--band-bottom',`calc(50% + ${bottom-height/2}px)`);
     sheet.style.setProperty('--enter',enter+'px');
     sheet.style.setProperty('--exit',exit+'px');
     return sheet;
   }
   const sheets=[];
   const seasonalFade=(previous,next)=>previous && next ? Math.min(24,(next.bottom-next.top)/3) : 0;
   base.forEach((run,i)=>{
     const next=base[i+1];
     sheets.push(paint(run,i?run.top:null,next?next.top+seasonalFade(run,next):null,
       i?seasonalFade(base[i-1],run):0,0));
   });
   runs.forEach((run,i)=>{
     if(!['sonya','manson','july'].includes(run.art))return;
     const width=Math.min(run.art==='manson'?32:64,(run.bottom-run.top)/3);
     const sheet=paint(run,i?run.top:null,runs[i+1]?run.bottom:null,i?width:0,runs[i+1]?width:0);
     if(run.scene) {
       const record=records?.get(run.scene);
       if(!record)return;
       sheet.dataset.julyScene=run.scene;
       sheet.style.setProperty('--july-stock',record.scene.perception?.palette?.sheet||record.scene.spread.palette.paper);
       if(record.wave) {
         sheet.dataset.julyProfile=record.profile;
         sheet.style.setProperty('--july-wave',`url("${record.wave.desktop.src}")`);
         sheet.style.setProperty('--july-wave-mobile',`url("${record.wave.mobile.src}")`);
       }
     }
     sheets.push(sheet);
   });
   host.prepend(...sheets);
 }
 globalThis.BookSix=Object.freeze({bind,place,paper,measurePrints,romance,mountBook,unmountBook,snapshot,warmBookPrints});
})();

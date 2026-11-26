(() => {
  "use strict";
  function sourceSet(item) {
    return item.thumbnailPath && item.optimizedPath && item.thumbnailWidth && item.width
      ? `${item.thumbnailPath} ${item.thumbnailWidth}w, ${item.optimizedPath} ${item.width}w` : "";
  }
  function photoButton(item, onOpen, sizes = "(max-width:700px) 88vw, 650px") {
    const button = document.createElement("button"); button.type = "button"; button.className = "archive-photo-open";
    button.dataset.photoId = item.id; button.setAttribute("aria-label", `Увеличить: ${item.title}`); button.setAttribute("aria-haspopup", "dialog");
    const image = document.createElement("img"); image.src = item.thumbnail || item.src; image.alt = item.alt || item.description || item.title;
    image.loading = "lazy"; image.decoding = "async";
    // For book prints, the supplied dimensions describe the laid-out scene.
    const useThumbnailSize = item.thumbnail && !item.staticPrint;
    const width = useThumbnailSize ? item.thumbnailWidth || item.width : item.width;
    const height = useThumbnailSize ? item.thumbnailHeight || item.height : item.height;
    if (width && height) { image.width = width; image.height = height; }
    const sources = sourceSet(item); if (sources) { image.srcset = sources; image.sizes = sizes; }
    button.append(image); button.addEventListener("click", () => onOpen(item.id, button));
    return button;
  }
  class PhotoViewer {
    constructor(dialog, onLock) {
      this.dialog = dialog; this.onLock = onLock; this.host = dialog.querySelector(".gallery-image-host");
      dialog.querySelector(".gallery-close").addEventListener("click", () => this.close());
      dialog.querySelector(".gallery-previous").addEventListener("click", () => this.move(-1));
      dialog.querySelector(".gallery-next").addEventListener("click", () => this.move(1));
      dialog.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") { event.preventDefault(); event.stopPropagation(); this.move(event.key === "ArrowLeft" ? -1 : 1); }
        if (event.key === "Escape") event.stopPropagation();
      });
      dialog.addEventListener("click", (event) => {
        if (event.target !== dialog) return;
        const box=dialog.getBoundingClientRect();
        if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)this.close();
      });
      dialog.addEventListener("close", () => { if(!dialog.open)this.restore(); });
    }
    open(items, id, trigger, initialVersion = "original") {
      this.items=items.filter(item=>item.src); this.index=Math.max(0,this.items.findIndex(item=>item.id===id));
      if(!this.items.length)return;
      if(!this.dialog.open) {
        this.trigger=trigger||document.activeElement; this.scrollY=window.scrollY||0; this.openWidth=window.innerWidth;
        this.onLock(true); this.dialog.showModal(); this.locked=true; document.body.classList.add("gallery-open");
      }
      this.render(initialVersion);
    }
    render(initialVersion = "original") {
      const source=this.items[this.index];
      const item=source.staticPrint?source:globalThis.BookArtisticScenes?.photoItem(source)||source;
      BookPerception.destroyWithin(this.host);this.host.replaceChildren();
      if (!source.staticPrint && BookPerception.canInterpret(item)) {
        this.perception=BookPerception.create(item,null,{fullSize:true,initialVersion,frameRatio:item.interpretation?.frameRatio,onOriginalError:()=>{this.dialog.querySelector(".gallery-error").hidden=false;}});
        this.host.append(this.perception.element);
        const scene=globalThis.BookArtisticScenes?.all().find(scene=>scene.id===item.perceptionContext);
        // Scene-originated viewing shares the episode preference. The archive
        // starts documentarily even when that episode was last read artistically.
        if(source.perceptionContext&&scene?.perception){const controller=BookPerception.environment(scene,this.perception);controller.bind(this.host);controller.activate();}
      } else {
        this.perception=null;
        const image=document.createElement("img");image.src=item.originalSrc||item.src;image.alt=BookPerception.alt(item);image.decoding="async";
        if(item.width&&item.height){image.width=item.fullWidth||item.width;image.height=item.fullHeight||item.height;}
        image.addEventListener("error",()=>{this.dialog.querySelector(".gallery-error").hidden=false;});
        this.host.append(image);
      }
      const caption=this.dialog.querySelector(".gallery-caption");
      caption.textContent=BookPerception.caption(item);caption.hidden=!caption.textContent;
      this.dialog.querySelector(".gallery-count").textContent=`${this.index+1} / ${this.items.length}`;
      this.dialog.querySelector(".gallery-previous").disabled=this.index===0;
      this.dialog.querySelector(".gallery-next").disabled=this.index===this.items.length-1;
      this.dialog.querySelector(".gallery-error").hidden=true;
    }
    move(direction){const next=this.index+direction;if(next>=0&&next<this.items.length){this.index=next;this.render();}}
    restore(){
      if(!this.locked)return;this.locked=false;document.body.classList.remove("gallery-open");
      BookPerception.destroyWithin(this.host);this.host.replaceChildren();this.perception=null;
      window.scrollTo({top:this.scrollY,behavior:"instant"});this.onLock(false,this.openWidth!==window.innerWidth);
      if(this.trigger?.isConnected)this.trigger.focus({preventScroll:true});
    }
    close(){this.dialog.close();this.restore();}
  }
  globalThis.BookPhotos=Object.freeze({PhotoViewer,photoButton,sourceSet});
})();

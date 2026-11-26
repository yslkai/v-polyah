(() => {
  "use strict";
  class MemoryReader {
    constructor(flow, host, hero, artLayer, settings, onPosition, onNavigate) {
      Object.assign(this, { flow, host, hero, artLayer, settings, onPosition, onNavigate });
      this.active = false; this.paused = false; this.restoring = false; this.lastAnchor = { block: 0, offset: 0 };
      this.onScroll = () => {
        if (!this.active || this.paused || this.restoring) return;
        clearTimeout(this.scrollTimer); this.scrollTimer = setTimeout(() => this.flush(), 150);
      };
      window.addEventListener("scroll", this.onScroll, { passive: true });
      window.addEventListener("resize", () => {
        if (!this.active || this.paused) return;
        clearTimeout(this.resizeTimer); this.resizeTimer = setTimeout(() => this.reflow(this.lastAnchor), 100);
      });
    }
    mount(chapter, anchor) {
      globalThis.BookAuthoredSpreads?.unmount(this.flow);
      this.chapter = chapter; this.active = true;
      this.host.append(this.flow);
      this.blocks = [...this.flow.children].map((element) => ({ element }));
      const scene = this.settings.scenes[chapter.id] || this.settings.scenes["chapter-1"];
      this.host.closest(".memory-stage").dataset.scene = scene.id;
      for (const key of ["ground", "sheet", "text", "accent", "muted"]) {
        if (scene[key]) this.host.closest(".memory-stage").style.setProperty(`--scene-${key}`, scene[key]);
      }
      this.hero.dataset.entrance = scene.entrance;
      this.hero.replaceChildren();
      const motif = document.createElement("div"); motif.className = `hero-motif motif-${scene.motif}`;
      motif.setAttribute("aria-hidden", "true"); motif.innerHTML = MemoryArt.hero(scene.motif);
      const title = document.createElement("div"); title.className = "memory-title";
      const period = document.createElement("p"); period.className = "memory-period"; period.textContent = `${chapter.period} · Глава ${chapter.roman}`;
      const heading = document.createElement("h1"); heading.tabIndex = -1; heading.textContent = BookLibrary.titleLines(chapter).title;
      title.append(period, heading);
      if (chapter.primaryTitle && chapter.subtitle) { const subtitle = document.createElement("p"); subtitle.className = "memory-subtitle"; subtitle.textContent = chapter.subtitle; title.append(subtitle); }
      const control = document.createElement("button"); control.type = "button"; control.className = "scene-detail";
      control.textContent = ({ folder: "Открыть слой", connections: "Соединить линии", horizon: "Вечерний свет", ink: "Слой чернил", layers: "Слои памяти", sky: "Открыть горизонт" })[scene.motif] || "Открыть слой";
      control.setAttribute("aria-pressed", "false");
      control.addEventListener("click", () => { const pressed = control.getAttribute("aria-pressed") !== "true"; control.setAttribute("aria-pressed", String(pressed)); this.hero.classList.toggle("is-detailed", pressed); });
      this.hero.classList.remove("is-detailed"); this.hero.append(motif, title, control);
      this.buildJourney(chapter);
      this.measure(); this.jump(anchor);
      this.hero.classList.remove("scene-entering"); void this.hero.offsetWidth; this.hero.classList.add("scene-entering");
      const entry = this.entry = (this.entry || 0) + 1;
      Promise.allSettled((this.hero.getAnimations?.({ subtree: true }) || []).map((animation) => animation.finished))
        .then(() => { if (this.entry === entry) this.hero.classList.remove("scene-entering"); });
    }
    buildJourney(chapter) {
      globalThis.BookAuthoredSpreads?.unmount(this.flow);
      this.authoredSpreads=[];
      globalThis.BookNatureScene?.destroyWithin(this.artLayer);
      globalThis.BookObserverScene?.destroyWithin(this.artLayer);
      globalThis.BookPerception?.destroyWithin(this.artLayer);
      this.artLayer.replaceChildren(); this.journeys = [];
      this.observer?.disconnect();
      this.flow.querySelectorAll(".journey-anchor").forEach((element) => { element.classList.remove("journey-anchor", "photo-episode-anchor"); element.style.removeProperty("--episode-space"); });
      if (chapter.id !== "chapter-6" && !this.settings.photographicJourney?.some(scene => scene.chapterId === chapter.id)) return;
      const headings = [...this.flow.children].filter((element) => element.tagName === "H3");
      const photographs = globalThis.ArchiveManifest?.photos || [];
      const photoGroups = BookDayScenes.groups((this.settings.photographicJourney || []).filter(scene => scene.chapterId === chapter.id), photographs, this.flow,
        (sectionId, sceneId) => this.onNavigate(chapter.id, sectionId, sceneId),
        (items, id, trigger, version) => this.onPhoto?.(items, id, trigger, version),
        () => { if(this.active && !this.paused){this.measure();this.lastAnchor=this.locate();this.onPosition(this.lastAnchor,this.fraction());} });
      for (const group of photoGroups) {
        group.anchor.classList.add("journey-anchor", "photo-episode-anchor");
        this.artLayer.append(group.figure); this.journeys.push(group);
      }
      for (let i = 0; chapter.id === "chapter-6" && !photoGroups.length && i < this.settings.journey.length; i++) {
        const stop = this.settings.journey[i];
        const anchor = headings.find((element) => element.textContent === stop.heading);
        if (!anchor) continue;
        anchor.classList.add("journey-anchor");
        const figure = document.createElement("figure"); figure.className = `july-vista vista-${stop.state}`;
        figure.dataset.materialType = "reconstruction";
        const drawing = document.createElement("div"); drawing.className = "vista-drawing"; drawing.innerHTML = MemoryArt.landscape(stop.state); drawing.setAttribute("aria-hidden", "true");
        const caption = document.createElement("figcaption");
        const label = document.createElement("span"); label.className = "vista-label"; label.textContent = stop.label;
        const provenance = document.createElement("span"); provenance.className = "vista-provenance"; provenance.textContent = "Художественный образ памяти";
        caption.append(label, provenance);
        const route = document.createElement("nav"); route.className = "vista-route"; route.setAttribute("aria-label", "Лес, плотина, поле");
        for (const destination of this.settings.journey) {
          const target = headings.find((element) => element.textContent === destination.heading);
          if (!target) continue;
          const button = document.createElement("button"); button.type = "button"; button.textContent = destination.label;
          if (destination.state === stop.state) button.setAttribute("aria-current", "step");
          button.addEventListener("click", () => this.onNavigate(chapter.id, target.dataset.sectionId)); route.append(button);
        }
        figure.append(drawing, caption, route); this.artLayer.append(figure); this.journeys.push({ anchor, figure });
      }
      const ending = chapter.id === "chapter-6" && headings.find((element) => element.textContent === this.settings.closing?.heading);
      if (ending) {
        ending.classList.add("journey-anchor");
        const figure = document.createElement("figure"); figure.className = "closing-memory"; figure.dataset.materialType = "reconstruction";
        const drawing = document.createElement("div"); drawing.className = "closing-drawing";
        drawing.innerHTML = MemoryArt.hero("folder"); drawing.setAttribute("aria-hidden", "true");
        const label = document.createElement("figcaption"); label.className = "closing-label";
        label.textContent = `${this.settings.closing.label} · Художественный образ памяти`;
        figure.append(drawing, label); this.artLayer.append(figure); this.journeys.push({ anchor: ending, figure });
      }
      this.authoredSpreads=globalThis.BookAuthoredSpreads?.mount(this.flow,this.journeys,chapter.id)||[];
      if (typeof IntersectionObserver !== "undefined") {
        this.observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
          if (entry.isIntersecting) { entry.target.classList.add("is-in-view"); this.observer.unobserve(entry.target); }
        }), { threshold: .15 });
        this.journeys.forEach(({ figure }) => this.observer.observe(figure));
      }
    }
    measure() {
      const observers=(this.authoredSpreads||[]).filter(record=>record.root.classList.contains("authored-observer-horizon"));
      this.observerClearance=observers.length?this.navigationInset():0;
      observers.forEach(record=>record.root.style.setProperty("--observer-nav-clearance",`${this.observerClearance}px`));
      for (const group of this.journeys || []) if (group.isPhoto&&!group.isInline) {
        group.anchor.style.setProperty("--episode-space", (Math.ceil(group.figure.getBoundingClientRect().height) + 64) + "px");
      }
      const y = window.scrollY || 0;
      this.positions = this.blocks.flatMap((item, block) => {
        const box = item.element.getBoundingClientRect();
        return box.height > 0 ? [{ block, top: box.top + y, bottom: box.bottom + y }] : [];
      });
      this.prefix = [0]; this.blocks.forEach((item) => this.prefix.push(this.prefix.at(-1) + item.element.textContent.length));
      const stage = this.host.closest(".memory-stage").getBoundingClientRect();
      globalThis.BookEpisodePaper?.placeScene(this, stage, y);
      for (const { anchor, figure, isInline } of this.journeys || []) if(!isInline)figure.style.top = `${anchor.getBoundingClientRect().top - stage.top}px`;
      this.photoPositions = (this.journeys || []).flatMap(group => (group.scenes || []).map(scene => {
        const box = scene.element.getBoundingClientRect();
        return { id: scene.id, textPriority:!!scene.textPriority, block: this.blocks.findIndex(item => item.element === (scene.sourceAnchor||group.anchor)), top: box.top + y, bottom: box.bottom + y };
      }));
      this.observerBounds=observers.map(record=>{const box=record.root.getBoundingClientRect();return {top:box.top+y,bottom:(box.bottom??box.top+box.height)+y};});
      this.spreadBounds=(this.authoredSpreads||[]).map(record=>{const box=record.root.getBoundingClientRect(),block=this.blocks.findIndex(item=>item.element===record.heading);return {top:box.top+y,bottom:(box.bottom??box.top+box.height)+y,block,headingTop:this.positions.find(item=>item.block===block)?.top||box.top+y};});
    }
    textNodes(element) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT); const nodes = [];
      while (walker.nextNode()) if (walker.currentNode.length) nodes.push(walker.currentNode);
      return nodes;
    }
    character(node, index) {
      const range = document.createRange(); range.setStart(node, Math.min(index, node.length - 1)); range.setEnd(node, Math.min(index + 1, node.length));
      return range.getClientRects()[0];
    }
    readLine() { return this.navigationInset(); }
    navigationInset() {
      const toolbar=document.querySelector("#reader-view > .reader-toolbar")?.getBoundingClientRect();
      const tools=document.getElementById("chapter-tools")?.getBoundingClientRect();
      // Use stacked heights before sticky engagement and actual bottoms while fixed.
      // This same clearance is used by locate, all jumps and anchor restoration.
      const height=(toolbar?.height||0)+(tools?.height||0);
      const visibleBottom=Math.max(0,...[toolbar,tools].filter(box=>box&&box.top<=height+20&&box.bottom>0).map(box=>box.bottom));
      return Math.max(145,Math.ceil(Math.max(height,visibleBottom)+20));
    }
    locate() {
      if (!this.positions.length) return this.lastAnchor;
      const y=window.scrollY||0,line=y+this.navigationInset();
      const activeSpread=this.spreadBounds?.find(box=>line>=box.top&&line<box.bottom);
      // A wide/stacked authored header may precede its canonical H3. Entering the
      // village spread must not retain the previous dam section under wrapped bars.
      const scene = this.photoPositions?.find(item => line >= item.top && line < item.bottom&&(!item.textPriority||window.innerWidth<=1000));
      if (scene) return { ...BookTextAnchor.create(this.blocks, scene.block, 0), sceneId: scene.id };
      if(activeSpread&&activeSpread.block>=0&&line<activeSpread.headingTop)return BookTextAnchor.create(this.blocks,activeSpread.block,0);
      if (line < this.positions[0].top) return BookTextAnchor.create(this.blocks, 0, 0);
      let low = 0, high = this.positions.length - 1;
      while (low < high) { const middle = Math.ceil((low + high) / 2); if (this.positions[middle].top <= line) low = middle; else high = middle - 1; }
      const block = this.positions[low].block;
      let offset = 0;
      for (const node of this.textNodes(this.blocks[block].element)) {
        const last = this.character(node, node.length - 1);
        if (last && last.bottom + (window.scrollY || 0) >= line) {
          let a = 0, b = node.length - 1;
          while (a < b) { const m = Math.floor((a + b) / 2); const box = this.character(node, m); if (box && box.bottom + (window.scrollY || 0) >= line) b = m; else a = m + 1; }
          return BookTextAnchor.create(this.blocks, block, offset + a);
        }
        offset += node.length;
      }
      return BookTextAnchor.create(this.blocks, block, 0);
    }
    fraction(anchor = this.lastAnchor) {
      const box = this.flow.getBoundingClientRect();
      if (box.bottom <= (window.innerHeight || 0) + 24 && box.height > 0) return 1;
      return Math.min(1, ((this.prefix[anchor.block] || 0) + anchor.offset) / Math.max(1, this.prefix.at(-1)));
    }
    flush() {
      clearTimeout(this.scrollTimer);
      if (!this.active || this.paused || this.restoring) return;
      this.lastAnchor = this.locate(); this.onPosition(this.lastAnchor, this.fraction());
    }
    jump(anchor) {
      this.lastAnchor = BookTextAnchor.resolve(this.blocks, anchor);
      if (anchor.sceneId) this.lastAnchor.sceneId = anchor.sceneId;
      this.restoring = true;
      let top = this.hero.getBoundingClientRect().top;
      if (anchor.block || anchor.offset) {
        const element = this.blocks[this.lastAnchor.block]?.element;
        if (element) {
          top = element.getBoundingClientRect().top;
          const authored=globalThis.BookAuthoredSpreads?.forBlock(element);
          const atSpreadStart=authored&&element===authored.heading&&!anchor.offset;
          if(atSpreadStart)top=authored.root.getBoundingClientRect().top;
          if (!element.classList.contains("journey-anchor")&&!atSpreadStart) {
            let offset = this.lastAnchor.offset;
            for (const node of this.textNodes(element)) {
              if (offset < node.length) { const box = this.character(node, offset); if (box) top = box.top; break; }
              offset -= node.length;
            }
          }
        }
      }
      const scene = (this.journeys || []).flatMap(group => group.scenes || []).find(item => item.id === anchor.sceneId);
      if (scene) {
        top = scene.element.getBoundingClientRect().top;
        const observer=(this.authoredSpreads||[]).find(record=>record.main===scene&&record.root.classList.contains("authored-observer-horizon"));
        if(observer)top=observer.root.getBoundingClientRect().top;
        if(scene.sourceAnchor){const block=this.blocks.findIndex(item=>item.element===scene.sourceAnchor);if(block>=0)this.lastAnchor={...BookTextAnchor.create(this.blocks,block,0),sceneId:scene.id};}
      }
      const inset=this.navigationInset();
      window.scrollTo({ top: Math.max(0, top + (window.scrollY || 0) - inset), behavior: "instant" });
      clearTimeout(this.restoreTimer); this.restoreTimer = setTimeout(() => { this.restoring = false; }, 100);
      return this.lastAnchor;
    }
    reflow(anchor) { if (this.active && !this.paused) { this.measure(); this.jump(anchor); } }
    pause(value) { if(value)globalThis.BookNatureScene?.pauseWithin(this.artLayer); if (value) this.flush(); this.paused = value; }
    unmount(viewport) {
      this.flush(); this.active = false; clearTimeout(this.scrollTimer); clearTimeout(this.resizeTimer); clearTimeout(this.restoreTimer);
      this.observer?.disconnect();globalThis.BookAuthoredSpreads?.unmount(this.flow);globalThis.BookNatureScene?.destroyWithin(this.artLayer);globalThis.BookObserverScene?.destroyWithin(this.artLayer);globalThis.BookPerception?.destroyWithin(this.artLayer); viewport.append(this.flow);
    }
  }
  globalThis.BookMemory = Object.freeze({ MemoryReader });
})();

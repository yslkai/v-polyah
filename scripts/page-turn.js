/* Measured, bounded page surfaces. The source CSS flow remains the sole reader.
   Internal page placement is separate from the one final UI/progress commit. */
(() => {
  "use strict";
  function turnMode({ reduced, narrow, supported }) {
    if (reduced || !supported) return "instant";
    return narrow ? "simple" : "leaf";
  }
  class BookPageTurn {
    constructor(spread, viewport, flow, pagination, onState = () => {}) {
      Object.assign(this, { spread, viewport, flow, pagination, onState });
      this.active = false; this.animations = []; this.overlay = null;
      this.diagnostics = /(?:\?|&)turnDiagnostics=1(?:&|$)/.test(globalThis.location?.search || '');
      this.diagnosticHistory = [];
      // Do not toggle inert on the entire literary tree each click: inherited
      // interactivity can invalidate styles on thousands of source elements.
      this.guard = event => {
        if (this.active && (event.type === 'click' || event.key === 'Tab')) {
          event.preventDefault(); event.stopImmediatePropagation();
        }
      };
      this.viewport.addEventListener?.('click', this.guard, true);
      document.addEventListener?.('keydown', this.guard, true);
      this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.reduced.addEventListener("change", () => { if (this.reduced.matches) this.cancel('reduced-motion'); else this.prime(); });
    }
    cancel(reason = 'cancelled') {
      if (!this.active || this.cancelling) return;
      this.cancelling = true;
      this.endReason = reason;
      this.animations.forEach((animation) => { try { animation.cancel(); } catch {} });
      try { this.complete?.(); } catch (error) { this.failure = error; }
      this.overlay?.remove();
    }
    matchesViewport(width, height) { return !!this.expectedSize && Math.abs(this.expectedSize.width-width)<1 && Math.abs(this.expectedSize.height-height)<1; }
    material(measured) {
      // Only style reads, before any insertion/placement. Geometry remains
      // cached, while an in-flight chapter mood transition keeps its real tint.
      const paper=getComputedStyle(this.spread), ink=getComputedStyle(this.flow).color;
      const frozen={};for(const name of Object.keys(measured.paper))if(name!=='getPropertyValue')frozen[name]=paper[name];
      const values={};for(const name of ['muted','accent','warm-accent','paper','page-edge','page-patina','turn-duration','leaf-bend'])values['--'+name]=paper.getPropertyValue?.('--'+name);
      frozen.getPropertyValue=name=>values[name] || '';
      const chrome={};for(const slot of ['left','right']){chrome[slot]={};for(const kind of ['running','folio'])if(measured.chrome[slot]?.[kind])chrome[slot][kind]={...measured.chrome[slot][kind],color:values['--muted'] || measured.chrome[slot][kind].color};}
      const layer = pseudo => {const s=getComputedStyle(this.spread,pseudo);return {image:s.backgroundImage,size:s.backgroundSize,position:s.backgroundPosition,repeat:s.backgroundRepeat,opacity:s.opacity};};
      return {...measured, chrome, fold:layer('::before'),texture:layer('::after'),paper:frozen, paperColor:paper.backgroundColor, text:{...measured.text,color:ink}};
    }
    prime() {
      globalThis.clearTimeout?.(this.warmTimer);
      if (this.active || typeof this.pagination.warmPages !== 'function' || this.pagination.leaves !== 2 || this.reduced.matches) return;
      this.warmTimer = globalThis.setTimeout?.(() => {
        if (this.active || document.hidden || !this.viewport.isConnected || this.viewport.closest?.('[hidden]')) return;
        try {
          this.pagination.warmPages?.();
          this.measured = this.capture(); this.measuredGeneration = this.pagination.generation;
          this.expectedSize = { width:this.measured.viewport.width, height:this.measured.viewport.height };
        } catch { this.measured = null; }
      }, 0);
    }
    capture(target = false) {
      const paper = getComputedStyle(this.spread);
      const background = style => ({ image: style.backgroundImage, size: style.backgroundSize,
        position: style.backgroundPosition, repeat: style.backgroundRepeat, opacity: style.opacity });
      const spread = this.spread.getBoundingClientRect(), viewport = this.viewport.getBoundingClientRect();
      const chrome = {};
      for (const slot of ["left", "right"]) {
        chrome[slot] = {};
        for (const [kind, id] of [["running", slot === "left" ? "running-chapter" : "running-section"], ["folio", `folio-${slot}`]]) {
          const node = document.getElementById?.(id);
          if (!node) continue;
          const s = getComputedStyle(node);
          const r = node.hidden ? null : node.getBoundingClientRect();
          if (!r) {
            // The last odd column hides right-side print, but turning back still
            // needs its geometry. These elements share mirrored CSS slots.
            const other = chrome.left?.[kind];
            if (other) chrome[slot][kind] = { ...other, text:node.textContent, color:s.color || other.color, textAlign:s.textAlign || other.textAlign };
            continue;
          }
          if (r.width <= 0 || r.height <= 0) continue;
          chrome[slot][kind] = { text: node.textContent, left: r.left-spread.left-(slot === "right" ? spread.width/2 : 0), top: r.top-spread.top,
            width:r.width, height:r.height, font:s.font, fontFamily:s.fontFamily, fontSize:s.fontSize, lineHeight:s.lineHeight, fontStyle:s.fontStyle, fontWeight:s.fontWeight, letterSpacing:s.letterSpacing, fontVariantNumeric:s.fontVariantNumeric, opacity:s.opacity, color:s.color, textAlign:s.textAlign };
        }
      }
      // ComputedStyle declarations are live. Store values rather than retaining
      // a declaration that changes when the real chapter is placed underneath.
      const freeze = (style, names, variables=[]) => {
        const result={}; for(const name of names) result[name]=style[name];
        const values={}; for(const name of variables) values[name]=style.getPropertyValue?.(name);
        result.getPropertyValue=name=>values[name] || ''; return result;
      };
      return { spread, viewport, chrome, step:this.pagination.step,
        text:freeze(getComputedStyle(this.flow), ['columnGap','columnCount','color']),
        paper:freeze(paper,['backgroundImage','backgroundSize','backgroundPosition','backgroundRepeat','backgroundOrigin','backgroundClip','boxShadow','borderTopLeftRadius','borderTopRightRadius','borderBottomLeftRadius','borderBottomRightRadius'],['--muted','--accent','--warm-accent','--paper','--page-edge','--page-patina','--turn-duration','--leaf-bend']), paperColor: (target && paper.getPropertyValue?.("--paper")) || paper.backgroundColor,
        texture: background(getComputedStyle(this.spread, "::after")),
        fold: background(getComputedStyle(this.spread, "::before")) };
    }
    snapshot(column, slot, measured = this.capture(), print = null) {
      const { spread: spreadRect, viewport: viewportRect, text: style, paper: paperStyle } = measured;
      const step = measured.step;
      const gap = parseFloat(style.columnGap), columnWidth = (viewportRect.width-gap)/2;
      if (!Number.isFinite(step) || !Number.isFinite(gap) || columnWidth <= 0 || Math.abs(step-gap-columnWidth)>.5) throw new Error("Unmatched column geometry");
      const face = document.createElement("div");
      face.className = "leaf-face has-paper-surface";
      face.style.backgroundColor = measured.paperColor;
      face.style.backgroundImage = "none";
      face.style.boxShadow = "none";
      for (const [corner, visible] of [["TopLeft",slot==="left"],["BottomLeft",slot==="left"],["TopRight",slot==="right"],["BottomRight",slot==="right"]]) {
        face.style[`border${corner}Radius`] = visible ? paperStyle[`border${corner}Radius`] || "0px" : "0px";
      }
      face.style.setProperty("--ink", style.color);
      for (const name of ["muted", "accent", "warm-accent", "paper", "page-edge", "page-patina"]) {
        const value = paperStyle.getPropertyValue?.(`--${name}`);
        if (value) face.style.setProperty(`--${name}`, value);
      }
      // Project the actual full-spread material into the selected half. A new
      // generic sheet used to replace the real texture during every turn.
      const surface = document.createElement("div"); surface.className = "leaf-paper";
      const pageWidth = spreadRect.width / 2;
      Object.assign(surface.style, { width: `${spreadRect.width}px`, left: `${slot === "right" ? -pageWidth : 0}px`,
        backgroundColor: measured.paperColor, backgroundImage: paperStyle.backgroundImage || "none",
        backgroundSize: paperStyle.backgroundSize || "auto", backgroundPosition: paperStyle.backgroundPosition || "0 0",
        backgroundRepeat: paperStyle.backgroundRepeat || "repeat" });
      surface.style.backgroundOrigin = paperStyle.backgroundOrigin || "padding-box";
      surface.style.backgroundClip = paperStyle.backgroundClip || "border-box";
      surface.style.boxShadow = (paperStyle.boxShadow || "").split(/,(?![^()]*\))/).filter(value=>value.includes("inset")).join(",") || "none";
      for (const [name, material] of [["fold", measured.fold], ["texture", measured.texture]]) {
        if (!material?.image || material.image === "none") continue;
        const layer = document.createElement("div"); layer.className = `leaf-paper-${name}`;
        Object.assign(layer.style, { backgroundImage: material.image, backgroundSize: material.size || "auto",
          backgroundPosition: material.position || "0 0", backgroundRepeat: material.repeat || "repeat", opacity: material.opacity || "1" });
        surface.append(layer);
      }
      face.append(surface);
      globalThis.BookEpisodePaper?.decorateFace(face,column,this.pagination);
      const crop = document.createElement("div");
      crop.className = "leaf-text-crop";
      crop.style.left = `${viewportRect.left - spreadRect.left + (slot === "right" ? step - pageWidth : 0)}px`;
      crop.style.top = `${viewportRect.top - spreadRect.top}px`;
      crop.style.width = `${step - parseFloat(style.columnGap)}px`;
      crop.style.height = `${viewportRect.height}px`;
      const copy = this.pagination.pageSurface(column).cloneNode(true);
      globalThis.BookSix?.snapshot(copy);
      if (this.stats) this.stats.clonedElements += copy.querySelectorAll("*").length + 1;
      copy.removeAttribute("id");
      copy.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
      Object.assign(copy.style, { width:`${step-gap}px`, height:`${viewportRect.height}px`, color:style.color });
      crop.append(copy); face.append(crop);
      for (const kind of ["running","folio"]) {
        const data = measured.chrome?.[slot]?.[kind];
        const hidden = print ? print.hidden?.[slot] : column >= (this.pagination.columns || this.pagination.count*2);
        if (!data || hidden) continue;
        const caption = document.createElement("div"); caption.className = `leaf-${kind}`; caption.dataset.slot = slot; caption.textContent = print?.[slot]?.[kind] ?? data.text;
        Object.assign(caption.style,{left:`${data.left}px`,top:`${data.top}px`,width:`${data.width}px`,height:`${data.height}px`,bottom:"auto",right:"auto"});
        for(const property of ["font","fontFamily","fontSize","lineHeight","fontStyle","fontWeight","letterSpacing","fontVariantNumeric","opacity","color","textAlign"])if(data[property])caption.style[property]=data[property];
        face.append(caption);
      }
      return face;
    }
    animate(element, frames, options) {
      if (this.animationStarted === null) {
        this.animationStarted=this.clock();
        if(this.stats){this.stats.startLatencyMs=this.animationStarted-this.requestedAt;this.stats.preparationMs=this.stats.startLatencyMs;this.stats.durationMs=options.duration;}
        if(this.diagnostics)globalThis.performance?.mark?.('book-turn:'+this.serial+':start');
      }
      const animation = element.animate(frames, options);
      this.animations.push(animation);
      const generation = this.serial;
      animation.finished.catch(() => { if (this.serial === generation && this.active && !this.cancelling) this.cancel('animation-rejected'); });
      if (!this.timer && typeof globalThis.setTimeout === "function") {
        const serial = this.serial;
        this.timer = setTimeout(()=>{ if(this.active && this.serial===serial)this.cancel('watchdog'); }, options.duration+300);
      }
      return animation;
    }
    async simple(direction, commit, reduced) {
      if (!reduced && typeof this.viewport.animate === "function") {
        if(this.stats) this.stats.durationMs=190;
        this.animate(this.viewport, [
          { opacity: 1, transform: "translateX(0)" },
          { opacity: .94, transform: `translateX(${-direction * 3}px)` }
        ], { duration: 190, easing: "ease-out" });
        await Promise.allSettled(this.animations.map((animation) => animation.finished));
      }
      commit();
    }
    async run(direction, prepareContent, preferences = {}) {
      if (this.active) return false;
      const now = () => globalThis.performance?.now?.() ?? Date.now();
      const started = now();
      this.clock=now;this.requestedAt=started;this.animationStarted=null;
      globalThis.clearTimeout?.(this.warmTimer);
      this.active = true;
      this.cancelling = false; this.serial = (this.serial || 0) + 1;
      if(this.diagnostics)globalThis.performance?.mark?.('book-turn:'+this.serial+':request');
      this.failure = null; this.endReason = 'finished';
      let prepared = false, preparationFailed = false, finalized = false;
      const prepare = () => {
        if (prepared) return;
        if (preparationFailed) throw this.failure;
        try { prepareContent(); prepared = true; }
        catch(error) { preparationFailed = true; this.failure = error; throw error; }
      };
      this.complete = () => { prepare(); if (!finalized) { finalized = true; preferences.finalize?.(); } };
      const focused = document.activeElement, wasInert = this.viewport.inert;
      const restoreFocus = focused && this.viewport.contains(focused);
      try {
        const mode = turnMode({ reduced: this.reduced.matches,
          narrow: preferences.simple || window.matchMedia("(max-width: 700px)").matches || this.pagination.leaves !== 2,
          supported: typeof this.spread.animate === "function" });
        this.stats = { chapter:preferences.chapter || this.spread.closest?.('[data-chapter-id]')?.dataset.chapterId || '',
          sourceElements:this.pagination.sourceElements, mode, clonedElements:0, temporaryElements:0,
          reason:mode==='leaf' ? '' : this.reduced.matches ? 'reduced-motion' : mode==='instant' ? 'WAAPI-unavailable' : preferences.simple ? 'nonadjacent-jump' : 'single-page',
          cacheHit:false, preparationMs:0, startLatencyMs:0, durationMs:0 };
        if (mode !== "leaf") {
          this.onState(true);
          this.stats.startLatencyMs = now()-started;
          await this.simple(direction, prepare, mode === "instant");
          return true;
        }
        const forward = direction > 0;
        const first = this.pagination.index * 2;
        let stationary, front, before;
        try {
          const cached=this.measured && this.measuredGeneration===this.pagination.generation;
          before = cached ? this.material(this.measured) : this.capture();
          this.stats.cacheHit = !!cached && (!this.pagination.surfaces || [first,first+1,preferences.target*2+(forward?0:1)].every(column=>this.pagination.surfaces.has(column)));
          this.expectedSize = { width:before.viewport.width, height:before.viewport.height };
          this.pagination.prepareSurfaces?.([first,first+1,...(Number.isInteger(preferences.target)?[preferences.target*2+(forward?0:1)]:[])]);
          stationary = this.snapshot(first + (forward ? 0 : 1), forward ? "left" : "right", before,preferences.currentPrint);
          front = this.snapshot(first + (forward ? 1 : 0), forward ? "right" : "left", before,preferences.currentPrint);
        } catch (error) {
          this.stats.mode='simple'; this.stats.reason='surface-preparation: '+error.message;
          this.onState(true);
          await this.simple(direction, prepare, false);
          return true;
        }
        // Ordinary turns need no post-placement geometry/style reads at all.
        // All three printed surfaces are ready before the live flow is moved.
        let back;
        if (Number.isInteger(preferences.target)) {
          back = this.snapshot(preferences.target*2+(forward?0:1),forward?'left':'right',before,preferences.print);
        }
        this.onState(true);
        const overlay = document.createElement("div");
        overlay.className = `page-turn-overlay ${forward ? "turn-forward" : "turn-backward"}`;
        overlay.setAttribute("aria-hidden", "true");
        overlay.inert = true;
        stationary.classList.add("stationary-leaf");
        front.classList.add("leaf-front");
        const leaf = document.createElement("div"); leaf.className = "turn-leaf";
        const shade = document.createElement("div"); shade.className = "leaf-shade";
        leaf.append(front);
        overlay.append(stationary, shade, leaf);
        this.overlay = overlay;
        this.spread.append(overlay);
        // Cover both old leaves before internal placement. Printed next-page
        // chrome is prepared here; UI, mood and bookmark are finalized at handoff.
        prepare();
        const abandon = async reason => { this.stats.mode='simple';this.stats.reason=reason;overlay.remove(); this.overlay = null; await this.simple(direction, () => {}, false); };
        if (!back) try {
          // A chapter replacement necessarily lays out the new source once.
          // It still mirrors only its visible blocks, irrespective of length.
          const after = this.capture(true);
          const geometry = m => [m.spread.width,m.spread.height,m.viewport.left-m.spread.left,m.viewport.top-m.spread.top,m.viewport.width,m.viewport.height,m.step,parseFloat(m.text.columnGap)];
          const oldGeometry = geometry(before), nextGeometry = geometry(after);
          if (oldGeometry.some((value,i)=>!Number.isFinite(value)||!Number.isFinite(nextGeometry[i])||Math.abs(value-nextGeometry[i])>.5) || before.text.columnCount!==after.text.columnCount) {
            // Different chapter layouts cannot share one physical leaf. Keep
            // their geometry intact rather than stretching the printed text.
            await abandon('chapter-geometry-change'); return true;
          }
          const column=this.pagination.index * 2 + (forward ? 0 : 1);
          this.pagination.prepareSurfaces?.([column]);
          back = this.snapshot(column, forward ? "left" : "right", after);
          this.expectedSize = { width:after.viewport.width, height:after.viewport.height };
        } catch (error) { await abandon('surface-preparation: '+error.message); return true; }
        back.classList.add("leaf-back"); leaf.append(back);
        const spreadStyle = before.paper;
        const duration = Math.max(500, Math.min(750, parseFloat(spreadStyle.getPropertyValue?.("--turn-duration")) || 640));
        const bend = Math.min(.4, Math.max(.15, (parseFloat(spreadStyle.getPropertyValue?.("--leaf-bend")) || .65)*.45));
        const options = { duration, easing: "cubic-bezier(.42,0,.24,1)", fill: "both" };
        this.stats.preparationMs = now()-started;
        this.stats.startLatencyMs = now()-started;
        this.stats.durationMs = duration;
        this.stats.temporaryElements = overlay.querySelectorAll('*').length;
        this.stats.surfaceGeometryWarnings = this.pagination.surfaceAudit ? [...this.pagination.surfaceAudit.values()].reduce((sum,n)=>sum+n,0) : null;
        this.stats.auditedPages = this.pagination.surfaceAudit?.size || 0;
        this.stats.stagingPeakElements = this.pagination.stagingPeakElements || 0;
        this.stats.cachedElements = this.pagination.surfaces ? [...this.pagination.surfaces.values()].reduce((sum,page)=>sum+page.querySelectorAll('*').length+1,0) : 0;
        this.animate(leaf, [
          { transform: "rotateY(0deg)" },
          { transform: `rotateY(${forward ? -32 : 32}deg) translateZ(4px) scaleX(.998)`, offset:.25 },
          { transform: `rotateY(${forward ? -90 : 90}deg) translateZ(8px) scaleX(.988) skewY(${forward ? -bend : bend}deg)`, offset: .5 },
          { transform: `rotateY(${forward ? -148 : 148}deg) translateZ(3px) scaleX(.998)`, offset:.75 },
          { transform: `rotateY(${forward ? -180 : 180}deg)` }
        ], options);
        this.animate(shade, [{ opacity: 0, transform: "scaleX(.3)" }, { opacity: .18, transform: "scaleX(.8)", offset: .48 }, { opacity: 0, transform: "scaleX(.3)" }], options);
        for (const face of [front, back]) {
          const band = document.createElement("div"); band.className = "leaf-light-band"; face.append(band);
          this.animate(band, [
            { opacity: 0, transform: `translateX(${forward ? 42 : -42}%)` },
            { opacity: .18, transform: "translateX(0)", offset: .48 },
            { opacity: 0, transform: `translateX(${forward ? -42 : 42}%)` }
          ], options);
        }
        this.stats.temporaryElements = overlay.querySelectorAll('*').length;
        await Promise.allSettled(this.animations.map((animation) => animation.finished));
        return true;
      } catch(error) {
        this.failure=error; throw error;
      } finally {
        const animationMs = this.animationStarted === null ? 0 : now()-this.animationStarted;
        if(this.stats && this.animationStarted === null)this.stats.preparationMs=now()-started;
        this.animations.forEach((animation) => { try { animation.cancel(); } catch {} }); this.animations = [];
        globalThis.clearTimeout?.(this.timer); this.timer = null;
        try { if (!preparationFailed) this.complete(); }
        finally { this.overlay?.remove(); this.overlay = null; this.complete = null;
        if (restoreFocus && !wasInert) {
          (focused.isConnected ? focused : this.viewport).focus({ preventScroll: true });
        }
        this.active = false;
        this.onState(false);
        if(this.stats) {
          this.stats.endReason = this.failure ? 'error: '+this.failure.message : this.endReason;
          this.stats.elapsedMs = now()-started;
          this.stats.animationMs = animationMs;
          if(this.diagnostics) {
            globalThis.performance?.mark?.('book-turn:'+this.serial+':end');
            if(this.animationStarted !== null)globalThis.performance?.measure?.('book-turn:'+this.serial+':prepare','book-turn:'+this.serial+':request','book-turn:'+this.serial+':start');
            if(this.serial>20)for(const suffix of ['request','start','end'])globalThis.performance?.clearMarks?.('book-turn:'+(this.serial-20)+':'+suffix);
            if(this.serial>20)globalThis.performance?.clearMeasures?.('book-turn:'+(this.serial-20)+':prepare');
            const data={...this.stats};this.diagnosticHistory.push(data);
            if(this.diagnosticHistory.length>20)this.diagnosticHistory.shift();
            globalThis.console?.table?.([data]);
            globalThis.BookTurnDiagnostics = { last:data, history:this.diagnosticHistory };
          }
        }
        this.prime();
        }
        if (this.failure && !preparationFailed) throw this.failure;
      }
    }
  }
  globalThis.BookLeafTurn = Object.freeze({ BookPageTurn, turnMode });
})();

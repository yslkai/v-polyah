/* Browser CSS columns preserve the rendered Markdown. Saved positions refer to
   the original block and character, independently of screen size or page count. */
(() => {
  "use strict";
  class BookPagination {
    constructor(viewport, flow) {
      this.viewport = viewport; this.flow = flow;
      this.index = 0; this.count = 1; this.blocks = []; this.leaves = 2;
      this.surfaces = new Map(); this.pageAnchors = new Map();
    }
    columnAt(rect) {
      return Math.max(0, Math.floor((rect.left - this.flow.getBoundingClientRect().left + 1) / this.step));
    }
    layout(anchor = null) {
      this.flow.style.transform = "none";
      this.leaves = window.matchMedia("(max-width: 700px)").matches ? 1 : 2;
      const gap = parseFloat(getComputedStyle(this.flow).columnGap);
      const bounds = this.viewport.getBoundingClientRect?.();
      const width = bounds?.width || this.viewport.clientWidth;
      if (width <= 0) return;
      if (this.leaves === 1) this.flow.style.setProperty("--book-column-width", width + "px");
      this.step = (width - gap * (this.leaves - 1)) / this.leaves + gap;
      // Keep a short quotation/figure intact; allow a long one to fragment.
      // Fragment heights, unlike a union bounding box, do not include column gaps.
      const candidates = [...(this.flow.querySelectorAll?.("blockquote, figure, pre") || [])];
      candidates.forEach((element) => element.classList.remove("keep-together"));
      const height = bounds?.height || this.viewport.clientHeight;
      candidates.forEach((element) => {
        const naturalHeight = [...element.getClientRects()].reduce((sum, rect) => sum + rect.height, 0);
        if (naturalHeight > 0 && naturalHeight < height * .7) element.classList.add("keep-together");
      });
      const columns = Math.max(this.leaves, Math.ceil((this.flow.scrollWidth + gap - 1) / this.step));
      this.columns = columns;
      this.count = Math.max(1, Math.ceil(columns / this.leaves));
      // Read the original fragmented flow once per pagination, never per turn.
      // These are fragment boxes, not a union box spanning several columns.
      const origin = this.flow.getBoundingClientRect();
      const at = rect => Math.max(0, Math.floor((rect.left-origin.left+1)/this.step));
      this.columnBlocks = new Map();
      this.blocks = [...this.flow.children].map((element, block) => {
        const rects = [...element.getClientRects()];
        const item = { element, block, first: rects.length ? at(rects[0]) : 0,
          last: rects.length ? at(rects[rects.length-1]) : 0,
          top: rects.length ? rects[0].top-origin.top : 0 };
        item.fragments=rects.map(rect=>({left:rect.left-origin.left-item.first*this.step,top:rect.top-origin.top,width:rect.width,height:rect.height}));
        for (const column of new Set(rects.map(at))) {
          if (!this.columnBlocks.has(column)) this.columnBlocks.set(column, []);
          this.columnBlocks.get(column).push(item);
        }
        return item;
      });
      this.surfaceGeometry = { width, height, gap, step:this.step, leaves:this.leaves };
      this.sourceElements = this.flow.querySelectorAll?.('*').length;
      this.surfaces.clear(); this.pageAnchors.clear(); this.surfaceStyles = new Map(); this.surfaceAudit = new Map(); this.stagingPeakElements=0;
      this.generation = (this.generation || 0) + 1;
      const resolved = anchor ? this.resolveAnchor(anchor) : null;
      this.index = resolved ? this.indexForAnchor(resolved) : Math.min(this.index, this.count - 1);
      this.go(this.index);
      this.location = resolved || this.anchor();
    }
    characterRect(node, offset) {
      const range = document.createRange();
      const index = Math.max(0, Math.min(offset, node.length - 1));
      range.setStart(node, index); range.setEnd(node, index + 1);
      return range.getClientRects()[0];
    }
    textNodes(element) {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const result = [];
      while (walker.nextNode()) if (walker.currentNode.length) result.push(walker.currentNode);
      return result;
    }
    makeAnchor(block, offset) {
      const text = this.blocks[block]?.element.textContent || "";
      return { block, offset, blockHint: text.slice(0, 72), quote: text.slice(offset, offset + 56) };
    }
    resolveAnchor(anchor) {
      let block = Math.max(0, Math.min(anchor.block, this.blocks.length - 1));
      let offset = Math.max(0, anchor.offset);
      if (typeof anchor.blockHint === "string" && anchor.blockHint &&
          !this.blocks[block]?.element.textContent.startsWith(anchor.blockHint)) {
        const candidates = this.blocks.flatMap((item, index) => item.element.textContent.startsWith(anchor.blockHint) ? [index] : []);
        if (candidates.length) block = candidates.sort((a, b) => Math.abs(a - anchor.block) - Math.abs(b - anchor.block))[0];
      }
      const text = this.blocks[block]?.element.textContent || "";
      if (typeof anchor.quote === "string" && anchor.quote && text.slice(offset, offset + anchor.quote.length) !== anchor.quote) {
        const found = text.indexOf(anchor.quote);
        if (found >= 0) offset = found;
      }
      return this.makeAnchor(block, Math.min(offset, Math.max(0, text.length - 1)));
    }
    anchor() {
      const column = this.index * this.leaves;
      let block = this.blocks.findIndex((item) => item.last >= column && item.element.textContent.trim());
      if (block < 0) block = Math.max(0, this.blocks.length - 1);
      const item = this.blocks[block];
      if (!item || item.first >= column) return this.makeAnchor(block, 0);
      let offset = 0;
      for (const node of this.textNodes(item.element)) {
        const end = this.characterRect(node, node.length - 1);
        if (end && this.columnAt(end) >= column) {
          let low = 0, high = node.length - 1;
          while (low < high) {
            const middle = Math.floor((low + high) / 2);
            const rect = this.characterRect(node, middle);
            if (rect && this.columnAt(rect) >= column) high = middle;
            else low = middle + 1;
          }
          return this.makeAnchor(block, offset + low);
        }
        offset += node.length;
      }
      return this.makeAnchor(block, 0);
    }
    indexForAnchor(anchor) {
      const block = this.blocks[Math.min(anchor.block, this.blocks.length - 1)];
      if (!block) return 0;
      let remaining = anchor.offset;
      for (const node of this.textNodes(block.element)) {
        if (remaining < node.length) {
          const rect = this.characterRect(node, remaining);
          if (rect) return Math.min(this.count - 1, Math.floor(this.columnAt(rect) / this.leaves));
        }
        remaining -= node.length;
      }
      return Math.min(this.count - 1, Math.floor(block.first / this.leaves));
    }
    go(index) {
      this.index = Math.max(0, Math.min(Math.trunc(index), this.count - 1));
      // Reading/setting scrollLeft here used to flush the just-written transform
      // and all newly inserted full-chapter clones inside the click handler.
      // The viewport is never scrolled by navigation; focus uses preventScroll.
      this.flow.style.transform = `translateX(${-this.index * this.leaves * this.step}px)`;
    }
    anchorForPage(index) {
      if (!this.pageAnchors.has(index)) {
        const old = this.index;
        try { this.index = index; this.pageAnchors.set(index, this.anchor()); }
        finally { this.index = old; }
      }
      return { ...this.pageAnchors.get(index) };
    }
    warmPages(index = this.index) {
      const keep = new Set();
      for (let page=Math.max(0,index-1); page<=Math.min(this.count-1,index+1); page++) {
        this.anchorForPage(page);
        for (let side=0; side<this.leaves; side++) {
          const column=page*this.leaves+side; keep.add(column);
        }
      }
      this.prepareSurfaces([...keep]);
      for (const column of this.surfaces.keys()) if (!keep.has(column)) { this.surfaces.delete(column); this.surfaceAudit.delete(column); }
      for (const page of this.pageAnchors.keys()) if (Math.abs(page-index)>1) this.pageAnchors.delete(page);
      // Style entries are bounded by the same neighborhood as the templates.
      const blocks = new Set([...keep].flatMap(column => this.columnBlocks.get(column) || []));
      for (const item of this.surfaceStyles.keys()) if (!blocks.has(item)) this.surfaceStyles.delete(item);
    }
    pageSurface(column) {
      if (this.surfaces.has(column)) return this.surfaces.get(column);
      const g = this.surfaceGeometry;
      if (!g) throw new Error('Page geometry has not been measured');
      const page = document.createElement('div'); page.className = 'snapshot-flow';
      page.dataset.column = String(column);
      Object.assign(page.style,{width:`${g.step-g.gap}px`,height:`${g.height}px`});
      // A block is replayed WHOLE in its own column context, with the measured
      // initial occupied height. No paragraph substring or pruned chapter flow
      // is repaginated. This preserves shaping, indentation, hyphens and widows
      // at a boundary, including a paragraph continued from a previous column.
      for (const item of this.columnBlocks.get(column) || []) {
        let frozen = this.surfaceStyles.get(item);
        if (!frozen) {
          const style = getComputedStyle(item.element); frozen = {};
          for (const name of ['width','boxSizing','fontFamily','fontSize','fontWeight','fontStyle','fontStretch','fontVariant','fontKerning','fontFeatureSettings','lineHeight','letterSpacing','wordSpacing','textIndent','textAlign','textAlignLast','whiteSpace','hyphens','overflowWrap','wordBreak','tabSize','marginLeft','marginRight','paddingTop','paddingRight','paddingBottom','paddingLeft','borderTopWidth','borderRightWidth','borderBottomWidth','borderLeftWidth','orphans','widows','breakInside']) {
            if (style[name]) frozen[name] = style[name];
          }
          this.surfaceStyles.set(item, frozen);
        }
        const context = this.flow.cloneNode(false);
        context.removeAttribute('id'); context.removeAttribute('tabindex');
        context.classList.add('page-fragment'); context.dataset.block = String(item.block);
        Object.assign(context.style, { position:'absolute', left:'0px', top:'0px', margin:'0px', padding:'0px',
          width:`${g.width}px`, height:`${g.height}px`, columnCount:String(g.leaves), columnGap:`${g.gap}px`,
          columnFill:'auto', color:'inherit', transition:'none', transform:`translateX(${-(column-item.first)*g.step}px)` });
        const occupied = document.createElement('div'); occupied.className = 'fragment-offset';
        Object.assign(occupied.style, { height:`${Math.max(0,item.top)}px`, margin:'0', padding:'0', border:'0', breakAfter:'auto' });
        const copy = item.element.cloneNode(true);
        copy.removeAttribute('id'); copy.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
        Object.assign(copy.style, frozen, { marginTop:'0px', marginBottom:'0px', breakBefore:'auto', breakAfter:'auto' });
        context.append(occupied, copy); page.append(context);
      }
      this.surfaces.set(column, page);
      return page;
    }
    prepareSurfaces(columns) {
      const pending=columns.filter(column=>!this.surfaceAudit.has(column));
      const pages=pending.map(column=>this.pageSurface(column));
      if(!pages.length)return;
      const records=[];
      for(let i=0;i<pages.length;i++)for(const context of pages[i].children){
        const item=this.blocks[Number(context.dataset.block)],copy=context.children[1];
        if(typeof copy.getClientRects!=='function')continue; // DOM emulators have no CSS layout.
        records.push({column:pending[i],context,item,copy,offset:context.children[0]});
      }
      if(!records.length)return;
      // Calibrate CSS margin collapse (notably the title's ::before ornament)
      // in a bounded, hidden staging area. All reads are batched, then writes.
      // The source chapter is never cloned, removed or reflowed for this.
      const stage=document.createElement('div');stage.className='page-turn-measure';stage.inert=true;stage.setAttribute('aria-hidden','true');
      Object.assign(stage.style,{position:'absolute',left:'0px',top:'0px',width:`${this.surfaceGeometry.width}px`,height:`${this.surfaceGeometry.height}px`,visibility:'hidden',pointerEvents:'none',contain:'layout paint',overflow:'hidden'});
      stage.append(...pages);this.viewport.append(stage);
      this.stagingPeakElements=Math.max(this.stagingPeakElements,stage.querySelectorAll('*').length);
      try{
        for(let pass=0;pass<2;pass++){
          const fixes=[];
          for(const r of records){const rect=r.copy.getClientRects()[0],base=r.context.getBoundingClientRect();if(rect){const delta=rect.top-base.top-r.item.top;if(Math.abs(delta)>.25)fixes.push({offset:r.offset,margin:(parseFloat(r.offset.style.marginBottom)||0)-delta});}}
          if(!fixes.length)break;
          for(const fix of fixes)fix.offset.style.marginBottom=`${fix.margin}px`;
        }
        for(const column of pending)this.surfaceAudit.set(column,0);
        for(const r of records){
          const rects=[...r.copy.getClientRects()],base=r.context.getBoundingClientRect(),expected=r.item.fragments;
          const mismatch=rects.length!==expected.length || rects.some((rect,i)=>{const e=expected[i];return !e||Math.abs(rect.left-base.left-e.left)>.75||Math.abs(rect.top-base.top-e.top)>.75||Math.abs(rect.width-e.width)>.75||Math.abs(rect.height-e.height)>.75;});
          if(mismatch)this.surfaceAudit.set(r.column,(this.surfaceAudit.get(r.column)||0)+1);
        }
      }finally{for(const page of pages)page.remove();stage.remove();}
    }
    reveal(element) {
      const rect = element.getClientRects()[0];
      if (rect) {
        const index = Math.floor(this.columnAt(rect) / this.leaves);
        // Native focus can scroll an overflow:hidden viewport to an off-screen
        // link. Normalize only that exceptional path, before the transform.
        this.viewport.scrollLeft = 0;
        this.go(index);
      }
    }
  }
  window.BookPagination = BookPagination;
  globalThis.BookTextAnchor = Object.freeze({
    create(blocks, block, offset) { return BookPagination.prototype.makeAnchor.call({ blocks }, block, offset); },
    resolve(blocks, anchor) {
      return BookPagination.prototype.resolveAnchor.call({ blocks, makeAnchor: BookPagination.prototype.makeAnchor }, anchor);
    }
  });
})();

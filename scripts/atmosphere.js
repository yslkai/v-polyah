(() => {
  "use strict";
  const matches = (heading, marker) => heading.level === marker.level && heading.text === marker.text;
  function timeline(settings, chapterId, headings) {
    const chapter = settings.chapters[chapterId] || {};
    const changes = [{ block: 0, theme: chapter.theme || settings.defaultTheme }];
    for (const transition of chapter.transitions || []) {
      const heading = headings.find((item) => matches(item, transition.at));
      if (heading) changes.push({ block: heading.block, theme: transition.theme });
    }
    const episodes = (chapter.episodes || []).flatMap((episode) => {
      const from = headings.find((heading) => matches(heading, episode.from));
      const until = episode.until && headings.find((heading) => matches(heading, episode.until));
      return from && (!episode.until || (until && until.block > from.block))
        ? [{ from: from.block, until: until?.block ?? Infinity, theme: episode.theme }] : [];
    });
    changes.sort((a, b) => a.block - b.block);
    return { changes, episodes };
  }
  function themeAt(map, block) {
    const episode = map.episodes.findLast((item) => item.from <= block && block < item.until);
    return episode?.theme || map.changes.findLast((item) => item.block <= block)?.theme;
  }
  function palette(settings, id) {
    return { ...settings.palettes[settings.defaultTheme], ...settings.palettes[id] };
  }
  class BookAtmosphere {
    constructor(settings, root, layers) {
      this.settings = settings; this.root = root; this.layers = layers;
      this.current = null; this.front = 0;
      this.map = timeline(settings, "", []);
    }
    bindChapter(chapter, flow) {
      const headings = [...flow.children].flatMap((element, block) => /^H[1-6]$/.test(element.tagName)
        ? [{ block, level: Number(element.tagName[1]), text: element.textContent }] : []);
      this.map = timeline(this.settings, chapter.id, headings);
    }
    follow(anchor) { this.apply(themeAt(this.map, anchor.block) || this.settings.defaultTheme); }
    reset() { this.apply(this.settings.defaultTheme); }
    apply(id) {
      if (id === this.current) return;
      this.current = id;
      const p = palette(this.settings, id);
      const properties = {
        "paper": p.paper, "ink": p.ink, "muted": p.muted, "accent": p.accent, "warm-accent": p.warm,
        "env-edge": p.edge, "paper-texture": p.texture, "fold-strength": p.fold,
        "book-shadow": `rgba(${p.shadowTint},${p.shadow})`, "cover-echo-opacity": p.glow,
        "page-edge": p.edgeTone, "page-patina": p.patina, "scene-vignette": p.vignette,
        "turn-duration": `${p.turnDuration}ms`, "leaf-bend": p.bend,
        "mood-duration": `${this.settings.transitionMs}ms`
      };
      for (const [name, value] of Object.entries(properties)) this.root.style.setProperty(`--${name}`, String(value));
      this.root.dataset.theme = id;
      const next = 1 - this.front;
      this.layers[next].style.backgroundImage = `radial-gradient(ellipse at ${p.lightX} ${p.lightY}, ${p.light}, transparent 57%), radial-gradient(ellipse at 74% 14%, ${p.sky}, transparent 57%), radial-gradient(ellipse at 50% 40%, ${p.core}, ${p.edge} 100%)`;
      this.layers[next].style.opacity = "1";
      this.layers[this.front].style.opacity = "0";
      this.front = next;
    }
  }
  globalThis.BookMood = Object.freeze({ timeline, themeAt, palette, BookAtmosphere });
})();

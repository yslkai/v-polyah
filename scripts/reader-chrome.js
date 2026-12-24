(() => {
  "use strict";
  const palettes = {
    neutral: ["#201D21", "#544A50", "#A18E98", "#E5D8C8"],
    "chapter-1": ["#25221D", "#605B52", "#9E927C", "#D2C4A7"],
    "chapter-2": ["#172721", "#455D50", "#819A8A", "#C9D0C2"],
    "chapter-3": ["#18271F", "#526044", "#BCA46F", "#F5E7C9"],
    "chapter-4": ["#111317", "#454851", "#A1A3AC", "#EDEDEB"],
    "chapter-5": ["#222128", "#754653", "#8477AB", "#C6B8A6"],
    "chapter-6": ["#20272D", "#80617E", "#98B9BA", "#E5CDA7"],
    winter: ["#18242F", "#405D72", "#87A9BE", "#CCDCE9"],
    spring: ["#243429", "#4B6654", "#879D74", "#C3D6A7"],
    quiet: ["#252D2C", "#526661", "#A5ABA3", "#DEE3D3"],
    june: ["#243128", "#536852", "#A5B18A", "#D6E2BE"],
    summer: ["#2C281D", "#6A5734", "#B39857", "#EDD9A1"],
    authored: ["#252730", "#635474", "#90B9BC", "#F0D4AD"],
    manson: ["#20151C", "#743344", "#B76B93", "#F2C9CD"],
    sonya: ["#39252F", "#815763", "#BF858E", "#F4D3AD"],
       december: ["#454B54", "#737D89", "#E9D5BB", "#F5EFE5"],
    autumn: ["#30251F", "#6E4D3C", "#B18762", "#EAC79C"],
    "sea-memory": ["#18272C", "#3C5A63", "#8AAEAA", "#DBE7DE"],
    "quiet-warmth": ["#292227", "#644B57", "#B18996", "#E5C9BA"],
    february: ["#221C30", "#6B435E", "#8E80BD", "#E6C5D9"]
  };
  const julyByStop = new Map(), julyByScene = new Map();
  for (const scene of globalThis.BookArtisticScenes?.all() || []) {
    if (!scene.enabled || scene.episode.chapterId !== "chapter-6") continue;
    const key = `scene-${scene.id}`, paper = scene.perception?.palette, spread = scene.spread?.palette;
    const edge = paper?.edge || spread?.line || palettes.authored[2];
    palettes[key] = [palettes.authored[0], `color-mix(in srgb,#28313a 55%,${edge})`,
      edge, paper?.sheet || spread?.paper || palettes.authored[3]];
    julyByStop.set(scene.episode.sceneId,key);
    julyByScene.set(scene.id,key);
  }
  const names = ["base", "tone", "glint", "accent"];
  function paint(target, key) {
    if (!Object.hasOwn(palettes, key)) key = "neutral";
    if (target.dataset.chromePalette === key) return;
    target.dataset.chromePalette = key;
    names.forEach((name,index) => target.style.setProperty(`--reader-palette-${name}`,palettes[key][index]));
  }
  function readingPalette(chapterId, block, atmosphere, sceneId) {
    if (chapterId === "chapter-6") {
      const art = block?.dataset.sixArt;
      if (art === "authored") {
        const spreadId = block.dataset.julyScene || globalThis.BookAuthoredSpreads?.forBlock(block)?.root.dataset.spreadId;
        return julyByStop.get(sceneId) || julyByScene.get(spreadId) || art;
      }
      return art || chapterId;
    }
    if (chapterId === "chapter-5" && block?.classList.contains("feb20-block")) return "february";
    if (atmosphere === "sea-memory" || atmosphere === "quiet-warmth") return atmosphere;
    return chapterId;
  }
  function drawerPalette(chapterId) {
    const reader = document.getElementById("reader-view");
    const panel = document.getElementById("chapter-panel");
    const isReading = reader && !reader.hidden && panel && !panel.hidden && panel.dataset.chapterId === chapterId;
    return isReading ? reader.dataset.chromePalette || chapterId : chapterId;
  }
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    const use = document.createElementNS("http://www.w3.org/2000/svg","use");
    svg.setAttribute("class","chrome-icon");
    svg.setAttribute("aria-hidden","true");
    use.setAttribute("href",`#icon-${name}`);
    svg.append(use);
    return svg;
  }
  globalThis.BookChrome = Object.freeze({paint,readingPalette,drawerPalette,icon});
})();

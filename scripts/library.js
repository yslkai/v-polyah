/* Marked owns Markdown syntax. We only group its top-level tokens into chapters.
   Raw token slices keep every paragraph, heading, separator and emphasis. */
(() => {
  "use strict";
  const chapterPattern = /^Глава\s+(\d+|[IVXLCDM]+)(?:\.\s*(.*))?$/iu;
  const romanValues = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  function ordinal(value) {
    if (/^\d+$/.test(value)) return Number(value);
    return [...value.toUpperCase()].reduce((sum, letter, index, letters) => {
      const current = romanValues[letter];
      return sum + (current < (romanValues[letters[index + 1]] || 0) ? -current : current);
    }, 0);
  }
  function roman(number) {
    let result = "";
    for (const [value, letters] of [[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]]) {
      while (number >= value) { result += letters; number -= value; }
    }
    return result;
  }
  function inlineText(tokens) {
    return (tokens || []).map((token) => token.tokens ? inlineText(token.tokens)
      : token.type === "br" ? " " : token.type === "html" ? "" : token.text || "").join("");
  }
  function outline(tokens, chapterId) {
    const occurrences = new Map();
    return tokens.filter((token) => token.type === "heading" && [2, 3].includes(token.depth)).map((token) => {
      const title = inlineText(token.tokens) || token.text;
      const key = `${token.depth}:${token.text}`;
      const occurrence = occurrences.get(key) || 0;
      occurrences.set(key, occurrence + 1);
      let hash = 2166136261;
      for (const letter of key) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619) >>> 0;
      return Object.freeze({ id: `${chapterId}-s-${hash.toString(36)}-${occurrence}`, title, level: token.depth });
    });
  }
  function parseBook(source, markdown, metadata = {}) {
    const normalized = source.replace(/\r\n?/g, "\n");
    const tokens = markdown.lexer(normalized, { gfm: true });
    const starts = [];
    let offset = 0;
    tokens.forEach((token, index) => {
      const match = token.type === "heading" && token.depth === 1 && token.text.match(chapterPattern);
      if (match) starts.push({ index, offset, number: ordinal(match[1]), title: match[2] || "" });
      offset += token.raw.length;
    });
    if (!starts.length) throw new Error("В файле не найдены главы книги.");
    if (tokens.map((token) => token.raw).join("") !== normalized) throw new Error("Не удалось проверить целостность текста.");
    const chapters = starts.map((start, index) => {
      const end = starts[index + 1]?.offset ?? normalized.length;
      const chapterTokens = tokens.slice(start.index + 1, starts[index + 1]?.index);
      const nextHeading = chapterTokens.findIndex((token) => token.type === "heading");
      const introduction = chapterTokens.slice(0, nextHeading < 0 ? chapterTokens.length : nextHeading);
      const italicLines = introduction.filter((token) => token.type === "paragraph" &&
        token.tokens?.length === 1 && token.tokens[0].type === "em").map((token) => token.tokens[0].text);
      const period = italicLines.find((text) => /^\d{4}(?:\s*[–—-]\s*\d{4})?$/.test(text)) || "";
      const subtitle = italicLines.find((text) => text !== period) || "";
      const raw = normalized.slice(start.offset, end);
      const editorial = metadata[`chapter-${start.number}`] || {};
      const primaryTitle = Object.hasOwn(editorial, "primaryTitle") ? editorial.primaryTitle || "" : start.title;
      const secondaryTitle = Object.hasOwn(editorial, "subtitle") ? editorial.subtitle || "" : subtitle;
      return Object.freeze({
        id: `chapter-${start.number}`, number: start.number, roman: roman(start.number),
        primaryTitle, subtitle: secondaryTitle,
        title: primaryTitle || secondaryTitle || tokens[start.index].text,
        sourcePrimaryTitle: start.title, sourceSubtitle: subtitle, period, raw,
        sections: Object.freeze(outline(chapterTokens, `chapter-${start.number}`)),
        start: start.offset, end, weight: raw.length
      });
    });
    if (chapters.some((chapter, index) => index && chapter.number <= chapters[index - 1].number)) throw new Error("Нарушен порядок глав в исходном файле.");
    const beforeChapters = tokens.slice(0, starts[0].index);
    const prefaceStart = beforeChapters.findIndex((token) => token.type === "heading" && /^Предисловие$/iu.test(token.text));
    return Object.freeze({ chapters, totalWeight: chapters.reduce((sum, chapter) => sum + chapter.weight, 0),
      prefaceRaw: prefaceStart >= 0 ? beforeChapters.slice(prefaceStart + 1).map((token) => token.raw).join("") : null });
  }
  const markdownOptions = Object.freeze({ gfm: true, breaks: false, async: false });
  function parseMarkdown(source, parser) { return parser.parse(source, markdownOptions); }
  function renderMarkdown(source, target, parser, purifier) {
    renderHTML(parseMarkdown(source, parser), target, purifier);
  }
  function renderHTML(html, target, purifier) {
    if (typeof purifier?.sanitize !== "function") throw new Error("Безопасное отображение текста недоступно.");
    const fragment = purifier.sanitize(html, {
      RETURN_DOM_FRAGMENT: true,
      ALLOWED_TAGS: ["h1", "h2", "h3", "h4", "h5", "h6", "p", "em", "strong", "del", "hr", "br",
        "a", "blockquote", "ul", "ol", "li", "code", "pre", "table", "thead", "tbody", "tr", "th", "td"],
      ALLOWED_ATTR: ["href", "title", "start", "align"],
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false
    });
    if (fragment?.nodeType !== 11) throw new Error("Безопасное отображение текста недоступно.");
    for (const link of fragment.querySelectorAll("a[href]")) {
      const href = link.getAttribute("href").trim();
      try {
        const base = new URL(target.ownerDocument.baseURI);
        const url = new URL(href, base);
        const sameSite = url.origin === base.origin && ["https:", "http:"].includes(url.protocol);
        const externalHttps = url.protocol === "https:" && /^https:\/\//i.test(href);
        if (!href || (!sameSite && !externalHttps) || url.username || url.password) link.removeAttribute("href");
      } catch {
        link.removeAttribute("href");
      }
      link.rel = "noopener noreferrer";
    }
    target.replaceChildren(fragment);
  }
  // Detect accidental corruption over LAN HTTP, where SubtleCrypto can be absent.
  function preparedChecksum(html) {
    let hash = 2166136261;
    for (let i = 0; i < html.length; i++) hash = Math.imul(hash ^ html.charCodeAt(i), 16777619);
    return hash >>> 0;
  }
  function preparedPath(chapter, revision) {
    if (!/^chapter-[1-9]\d*$/.test(chapter.id) || !/^[a-f0-9]{16}$/.test(revision) ||
        !/^[a-f0-9]{64}$/.test(chapter.prepared?.sha256)) throw new Error("Не найден индекс подготовленной главы. Обновите страницу и попробуйте снова.");
    return `prepared/${chapter.id}.${revision}.${chapter.prepared.sha256.slice(0,16)}.json`;
  }
  async function verifyPrepared(chapter, revision, payload) {
    const {length, checksum, sha256} = chapter.prepared;
    const html = payload?.html;
    const invalid = () => new Error("Версия или содержимое подготовленной главы не совпадает с индексом. Обновите страницу и попробуйте снова.");
    if (payload?.revision !== revision || payload.chapter !== chapter.id || typeof html !== "string" ||
        html.length !== length || preparedChecksum(html) !== checksum) throw invalid();
    if (globalThis.crypto?.subtle) {
      const hash = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
      if (Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("") !== sha256) throw invalid();
    }
    return html;
  }
  function validAnchor(anchor) {
    return anchor && Number.isSafeInteger(anchor.block) && anchor.block >= 0 && anchor.block < 100000 &&
      Number.isSafeInteger(anchor.offset) && anchor.offset >= 0 && anchor.offset < 10000000;
  }
  const readingRevision = "72a58cb942e4b41d7";
  // Start blocks in the 1.0.3 manuscript, paired with current section ID suffixes.
  // Generated from the two outlines and their Marked blocks, without old prose.
  const legacyBlockCounts = [40, 141, 274, 356, 1165, 2653];
  const legacySections = {
    1: [],
    2: [
      [6,"8hy2gi-0"], [13,"q7sygh-0"], [32,"71yaqr-0"], [40,"15pnbec-0"], [49,"15osl3s-0"],
      [61,"1brvkey-0"], [73,"w3bg9g-0"], [102,"mk5y72-0"], [108,"12vz0oh-0"], [120,"1e4f1mh-0"],
      [129,"1e8gw7s-0"]
    ],
    3: [
      [8,"1mi7smn-0"], [21,"de4iu8-0"], [42,"hduo3s-0"], [68,"1x7ikd9-0"], [91,"1ppmcrq-0"],
      [99,"1w90b9b-0"], [122,"4w6imb-0"], [143,"yu2qv5-0"], [158,"4j9t1l-0"], [184,"to23qn-0"],
      [194,"1cc6t4u-0"], [202,"652qlv-0"], [212,"eatfpg-0"], [224,"telho9-0"], [253,"aa3whu-0"]
    ],
    4: [
      [8,"5ivml0-0"], [23,"4fdqnr-0"], [36,"tfkm48-0"], [58,"bimoww-0"], [80,"lm3cmz-0"],
      [110,"1c6u500-0"], [116,"inq7ct-0"], [138,"1lcrz4v-0"], [152,"1elzo4w-0"], [173,"fk9dqr-0"],
      [191,"82nbco-0"], [206,"5xhr5n-0"], [231,"11xcmka-0"], [240,"futip6-0"], [254,"sxhz3k-0"],
      [268,"1x0adra-0"], [285,"um1l9-0"], [294,"3qxaje-0"], [315,"1b91asd-0"]
    ],
    5: [
      [3,"1pyidll-0"], [44,"ggqjcz-0"], [134,"1feyzt4-0"], [182,"1d8jlml-0"], [234,"118wbf4-0"],
      [279,"1r3zch-0"], [310,"8vhw3n-0"], [335,"1m7p3t9-0"], [403,"1arxpqi-0"], [462,"nudnz8-0"],
      [526,"685st0-0"], [549,"f6kows-0"], [580,"1o6b784-0"], [636,"1tz56wh-0"], [685,"132vxaa-0"],
      [712,"bqm4s4-0"], [727,"g1uf7a-0"], [744,"yl8znn-0"], [770,"c90hx9-0"], [841,"2nhfbl-0"],
      [929,"1ypxcq-0"], [1022,"10zcy0-0"]
    ],
    6: [
      [3,"1669ek2-0"], [64,"145ka3y-0"], [94,"1ociae8-0"], [105,"1pg3o7f-0"], [156,"1u9s949-0"],
      [177,"17gh77c-0"], [190,"246emm-0"], [209,"1ktzkzt-0"], [266,"5m83xr-0"], [324,"pqt7qo-0"],
      [356,"1rd4hqm-0"], [384,"1bel3rb-0"], [414,"1p1ex1i-0"], [443,"yt27fy-0"], [453,"1r6azsu-0"],
      [476,"enkovv-0"], [503,"izoqqe-0"], [562,"e2etaa-0"], [586,"1cyj9cg-0"], [622,"10vvxcc-0"],
      [662,"1nk6tv3-0"], [703,"vo65xs-0"], [726,"7kpdu6-0"], [748,"1rati4h-0"], [777,"515v7i-0"],
      [798,"u4oy0p-0"], [812,"1ujn0cr-0"], [826,"1yr26em-0"], [857,"18eoxu9-0"], [879,"1qew3te-0"],
      [900,"1wco2n7-0"], [919,"1fw04ni-0"], [938,"1gr4ee-0"], [987,"sk0rg0-0"], [1006,"1a182ah-0"],
      [1013,"waferx-0"], [1051,"1jqinsd-0"], [1076,"q6w3bp-0"], [1095,"1taw8co-0"], [1112,"ej3yuw-0"],
      [1143,"1m23f6s-0"], [1161,"1rat9px-0"], [1182,"j65apv-0"], [1202,"ukn14m-0"], [1221,"11h52il-0"],
      [1241,"7vtm82-0"], [1276,"1v2l5vl-0"], [1323,"67wm2l-0"], [1339,"10py3ay-0"], [1380,"wgyoe2-0"],
      [1414,"h0vio7-0"], [1430,"npunlf-0"], [1458,"93fuhs-0"], [1491,"v7f8n0-0"], [1499,"fg5gfo-0"],
      [1523,"wgu2lm-0"], [1557,"137chfn-0"], [1585,"149neho-0"], [1617,"m4wmu7-0"], [1642,"6c6ia2-0"],
      [1667,"3e1bvp-0"], [1683,"3vz35q-0"], [1713,"16d8x41-0"], [1750,"1rgdsp-0"], [1795,"g8hvpg-0"],
      [1812,"1o5n6jr-0"], [1831,"lsiil7-0"], [1852,"t778ov-0"], [1871,"1lag80x-0"], [1893,"1hkvvze-0"],
      [1909,"1jk4wyi-0"], [1933,"1xhwsoz-0"], [1958,"wnqw76-0"], [1981,"17htdcg-0"], [1992,"1pnsypw-0"],
      [2022,"1yubw0n-0"], [2056,"1ia9gta-0"], [2072,"1lysmt8-0"], [2087,"anoynb-0"], [2113,"13nqmia-0"],
      [2136,"e0pxif-0"], [2161,"1qg35nr-0"], [2177,"17o166w-0"], [2201,"n25re2-0"], [2225,"198kw94-0"],
      [2241,"92efxy-0"], [2254,"1hb8amm-0"], [2271,"1gxsatz-0"], [2293,"ehnmm2-0"], [2312,"2jz6tm-0"],
      [2346,"1dk206a-0"], [2395,"nz5l3c-0"], [2417,"b530kb-0"], [2437,"s8elxa-0"], [2468,"1i2h5lw-0"],
      [2490,"ymiqxc-0"], [2528,"1rtlt5a-0"], [2560,"fxgzwl-0"], [2590,"uk01g4-0"], [2609,"1giynfu-0"]
    ],
  };
  function uniqueTextPosition(texts, fragment) {
    if (typeof fragment !== "string" || !fragment) return null;
    let match = null;
    for (const [block, text] of texts.entries()) {
      const offset = text.indexOf(fragment);
      if (offset < 0) continue;
      if (match || text.indexOf(fragment, offset + 1) >= 0) return null;
      match = { block, offset };
    }
    return match;
  }
  function restoreLegacyAnchor(chapterId, anchor, elements, sections, sceneElement) {
    const texts = elements.map(element => element.classList.contains("book-illustrated-block")
      ? element.firstElementChild.textContent : element.textContent);
    const sceneBlock = sceneElement ? elements.indexOf(sceneElement) : -1;
    const hint = uniqueTextPosition(texts, anchor.blockHint);
    const quote = uniqueTextPosition(texts, anchor.quote);
    const chapterNumber = Number(chapterId.slice(8));
    const oldSection = anchor.block < legacyBlockCounts[chapterNumber - 1]
      && legacySections[chapterNumber]?.findLast(([start]) => start <= anchor.block);
    const section = oldSection && sections.find(({id}) => id === `${chapterId}-s-${oldSection[1]}`);
    let block = section?.block ?? 0, offset = 0;
    if (sceneBlock >= 0) {
      block = sceneBlock;
    } else if (hint && anchor.quote &&
        texts[hint.block].startsWith(anchor.quote, hint.offset + anchor.offset)) {
      ({block} = hint);
      offset = hint.offset + anchor.offset;
    } else if (quote && (anchor.quote.length >= 12 || texts[quote.block] === anchor.quote)) {
      ({block,offset} = quote);
    } else if (hint && (anchor.blockHint.length >= 12 || texts[hint.block] === anchor.blockHint)) {
      ({block} = hint);
      offset = hint.offset + (anchor.offset < anchor.blockHint.length ? anchor.offset : 0);
    }
    const text = texts[block] || "";
    return { block, offset, blockHint: text.slice(0, 72), quote: text.slice(offset, offset + 56),
      ...(sceneBlock >= 0 ? {sceneId: anchor.sceneId} : {}) };
  }
  class ProgressStore {
    constructor(storage, key, onError = () => {}) { this.storage = storage; this.key = key; this.onError = onError; }
    read() {
      let serialized;
      try { serialized = this.storage.getItem(this.key); }
      catch { this.onError(); return null; }
      try {
        const state = JSON.parse(serialized || "null");
        if (!state || state.version !== 1 || !/^chapter-\d+$/.test(state.last?.chapterId) || !validAnchor(state.last.anchor)) return null;
        const positions = {};
        for (const [id, anchor] of Object.entries(state.positions || {})) {
          if (/^chapter-\d+$/.test(id) && validAnchor(anchor)) positions[id] = anchor;
        }
        return { version: 1, last: state.last, positions };
      } catch { return null; }
    }
    restore(chapterId, anchor, previous, elements, sections, sceneElement) {
      const isStored = previous?.positions[chapterId] === anchor ||
        (previous?.last.chapterId === chapterId && previous.last.anchor === anchor);
      return isStored && anchor.textRevision === undefined
        ? restoreLegacyAnchor(chapterId, anchor, elements, sections, sceneElement?.())
        : anchor;
    }
    write(chapterId, anchor, previous = null) {
      anchor = { ...anchor, textRevision: readingRevision };
      const state = { version: 1, last: { chapterId, anchor }, positions: { ...previous?.positions, [chapterId]: anchor } };
      try { this.storage.setItem(this.key, JSON.stringify(state)); } catch { this.onError(); }
      return state;
    }
  }
  function titleLines(chapter) {
    return { title: chapter.primaryTitle || chapter.subtitle || `Глава ${chapter.roman}`,
      subtitle: chapter.primaryTitle ? chapter.subtitle : "" };
  }
  function chapterLabel(chapter) {
    return [`Глава ${chapter.roman}`, chapter.primaryTitle, chapter.subtitle].filter(Boolean).join(" · ");
  }
  globalThis.BookLibrary = Object.freeze({ parseBook, parseMarkdown, markdownOptions, renderMarkdown, renderHTML,
    preparedChecksum, preparedPath, verifyPrepared, roman, ProgressStore, titleLines, chapterLabel });
})();

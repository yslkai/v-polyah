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
    write(chapterId, anchor, previous = null) {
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

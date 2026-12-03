(() => {
  "use strict";

  const cover = document.querySelector("#cover-view");
  const reader = document.querySelector("#reader-view");
  const openButton = document.querySelector("#open-book");
  const $ = (id) => document.getElementById(id);
  const config = window.bookContent;
  const analytics = globalThis.BookAnalytics;
  const heading = $("preface-heading");
  const photoButton = $("open-photo");
  const dialog = $("photo-dialog");
  const panels = { preface: $("preface-panel"), contents: $("contents-panel"), chapter: $("chapter-panel") };
  const chrome = $("reader-chrome"), chromeSurface = chrome.querySelector(".chrome-surface");
  const primaryTools = reader.querySelector(".reader-toolbar"), chapterTools = $("chapter-tools");
  const disclosure = $("toggle-reader-controls"), pageJump = $("open-page-jump");
  const paginator = new BookPagination($("chapter-viewport"), $("chapter-flow"));
  const atmosphere = new BookMood.BookAtmosphere(BookSettings, document.documentElement,
    [...$("atmosphere").children]);
  atmosphere.reset();
  const turner = new BookLeafTurn.BookPageTurn($("reading-spread"), $("chapter-viewport"), $("chapter-flow"), paginator,
    (active) => {
      reader.dataset.turning = String(active);
      reader.setAttribute("aria-busy", String(active || busy));
      $("reader-index").inert = active;
    });
  let panelName = "preface";
  let bookPromise = null;
  let sourcePromise = null;
  const preparedRequests = new Map();
  let lastPrepared = null;
  let book = null;
  let currentChapter = null;
  let currentAnchor = { block: 0, offset: 0 };
  let busy = false;
  let navigation = 0;
  let switching = false;
  let coverTrigger = openButton;
  const coverScreen = globalThis.BookCoverScreen?.create(cover, openButton);
  let sections = [];
  let readMode = "immersive";
  const memory = new BookMemory.MemoryReader($("chapter-flow"), $("memory-text"), $("memory-hero"), $("memory-artwork"), MemorySettings,
    (anchor, _fraction, scrolled = false) => {
      if (panelName !== "chapter" || readMode !== "immersive" || busy || drawer.dialog.open || gallery.dialog.open) return;
      currentAnchor = anchor; updatePosition(true, true, scrolled);
    }, (id, sectionId, sceneId) => navigateChapter(id, currentAnchor, { sectionId, sceneId }));
  const drawer = new BookDrawer.ReaderDrawer($("reader-drawer"),
    (id, sectionId, sectionTitle) => navigateChapter(id, currentAnchor, { sectionId, sectionTitle }),
    (locked, resized) => {
      memory.pause(locked || gallery.dialog.open);
      analytics?.cover(locked || gallery.dialog.open);
      if (!locked && (readMode === "book" || resized || memory.geometryDirty)) reflow();
    }, (items, id, trigger) => gallery.open(items, id, trigger));
  const gallery = new BookPhotos.PhotoViewer($("gallery-dialog"), (locked, resized) => {
    memory.pause(locked || drawer.dialog.open);
    analytics?.cover(locked || drawer.dialog.open);
    if (!locked && (readMode === "book" || resized || memory.geometryDirty)) reflow();
  });
  memory.onPhoto = (items, id, trigger, version) => gallery.open(items, id, trigger, version);

  function renderPreface(content) {
    heading.textContent = content.preface.title;
    const paragraphs = content.preface.paragraphs.map((text) => {
      const paragraph = document.createElement("p");
      paragraph.textContent = text;
      return paragraph;
    });
    $("preface-body").replaceChildren(...paragraphs.slice(0, 3));
    $("preface-middle").replaceChildren(...paragraphs.slice(3, 6));
    const date = $("preface-date");
    date.textContent = content.preface.date;
    $("preface-end").replaceChildren(...paragraphs.slice(6), date.parentElement);
    document.querySelector("#memory-image").src = content.photo.src;
    document.querySelector("#memory-image").alt = content.photo.alt;
    dialog.querySelector("img").src = content.photo.src;
  }

  function storageError() { $("storage-status").hidden = false; }
  let storage;
  try { storage = window.localStorage; } catch {
    storage = { getItem() { return null; }, setItem() { throw new Error("Storage unavailable"); } };
    storageError();
  }
  const progressStore = new BookLibrary.ProgressStore(storage, config.storageKey, storageError);
  try { readMode = storage.getItem(MemorySettings.modeKey) === "book" ? "book" : "immersive"; } catch {}
  let saved = progressStore.read();
  $("resume-reading").hidden = !saved;

  async function fetchReadingResource(url, decode) {
    if (location.protocol === "file:") throw new Error("Для чтения глав запустите start.cmd и откройте http://localhost:8000.");
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller && setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(url, {signal:controller?.signal,cache:"no-cache"});
      if (!response.ok) throw new Error(`Не удалось загрузить текст (${response.status}). Попробуйте снова.`);
      return await decode(response);
    } catch (error) {
      if (controller?.signal.aborted) throw new Error("Загрузка текста заняла слишком много времени. Попробуйте снова.");
      if (error?.name === "SyntaxError") throw new Error("Получен повреждённый файл главы. Попробуйте снова.");
      if (error?.name === "TypeError") throw new Error("Не удалось получить текст. Проверьте соединение и попробуйте снова.");
      throw error;
    } finally { if (controller) clearTimeout(timer); }
  }

  function loadSource() {
    if (!sourcePromise) sourcePromise = fetchReadingResource(window.BookIndex?.source || config.source,
      async response => (await response.text()).replace(/\r\n?/g, "\n"))
      .catch(error => { sourcePromise = null; throw error; });
    return sourcePromise;
  }

  function loadPrepared(chapter, revision) {
    const url = BookLibrary.preparedPath(chapter, revision);
    if (lastPrepared?.url === url) return lastPrepared;
    if (!preparedRequests.has(url)) {
      const request = fetchReadingResource(url, response => response.json())
        .then(payload => BookLibrary.verifyPrepared(chapter, revision, payload))
        .then(html => ({url,html}))
        .finally(() => preparedRequests.delete(url));
      preparedRequests.set(url,request);
    }
    return preparedRequests.get(url);
  }

  function prefetchSource() {
    if (!window.BookIndex?.preparedRevision) loadSource().catch(() => {});
  }

  function ensureBook() {
    if (book) return book;
    if (!bookPromise) {
      bookPromise = (async () => {
        book = window.BookIndex || BookLibrary.parseBook(await loadSource(), marked, BookSettings.chapters);
        try { renderContents(); return book; }
        catch (error) { book = null; throw error; }
      })().catch((error) => { bookPromise = null; throw error; });
    }
    return bookPromise;
  }

  function renderContents() {
    const items = book.chapters.map((chapter) => {
      const item = document.createElement("li");
      item.dataset.chapterId = chapter.id;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "contents-entry";
      button.dataset.chapterId = chapter.id;
      button.setAttribute("aria-label", `${BookLibrary.chapterLabel(chapter)} · ${chapter.period}`);
      const number = document.createElement("span");
      number.className = "contents-number";
      number.textContent = chapter.roman;
      number.setAttribute("aria-hidden", "true");
      const copy = document.createElement("span");
      copy.className = "contents-copy";
      const titles = BookLibrary.titleLines(chapter);
      for (const [className, text] of [["contents-title", titles.title], ["contents-subtitle", titles.subtitle], ["contents-date", chapter.period]]) {
        if (!text) continue;
        const span = document.createElement("span");
        span.className = className;
        span.textContent = text;
        copy.append(span);
      }
      const material = document.createElement("span");
      material.className = "contents-material";
      material.setAttribute("aria-hidden", "true");
      const arrow = document.createElement("span");
      arrow.className = "contents-arrow";
      arrow.textContent = "›";
      arrow.setAttribute("aria-hidden", "true");
      button.append(material, number, copy, arrow);
      button.addEventListener("click", () => navigateChapter(chapter.id, saved?.positions[chapter.id]));
      item.append(button);
      const state = document.createElement("span");
      state.className = "contents-reading-state";
      (copy.querySelector(".contents-date") || copy).append(state);
      const tools = document.createElement("div"); tools.className = "contents-row-tools";
      const beginning = document.createElement("button");
      beginning.type = "button"; beginning.className = "contents-beginning"; beginning.textContent = "С начала";
      beginning.addEventListener("click", () => navigateChapter(chapter.id));
      tools.append(beginning);
      if (chapter.sections.length) {
        const summary = document.createElement("button"); summary.type = "button"; summary.className = "contents-sections-trigger";
        const majorCount = chapter.sections.filter((section) => section.level === 2).length;
        summary.textContent = `Разделы · ${majorCount || chapter.sections.length}`;
        summary.addEventListener("click", () => perform(() => drawer.sections(chapter, BookSections.currentSection(sections, currentAnchor)?.id)));
        tools.append(summary);
      }
      item.append(tools);
      return item;
    });
    $("contents-list").replaceChildren(...items);
    const firstYear = book.chapters[0].period.split(/[–—-]/)[0];
    const lastYear = book.chapters.at(-1).period.split(/[–—-]/).at(-1);
    $("book-period").textContent = firstYear && lastYear ? `${firstYear} — ${lastYear}` : "";
    syncContents();
  }

  function syncContents() {
    const activeId = currentChapter?.id || saved?.last.chapterId;
    $("contents-list").querySelectorAll(".contents-entry").forEach((button) => {
      const selected = button.dataset.chapterId === activeId;
      if (selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
      button.querySelector(".contents-reading-state").textContent = selected ? " · Вы читаете" : "";
    });
    $("contents-resume").hidden = !book?.chapters.some((chapter) => chapter.id === saved?.last.chapterId);
    const section = BookSections.currentSection(sections, currentAnchor);
    BookSections.markSections($("contents-list"), section?.id);
  }

  function syncBookPrint(anchor = currentAnchor) {
    globalThis.BookEpisodePaper?.update($("reading-spread"),paginator);
    const section = BookSections.currentSection(sections, anchor);
    const text = (id,value) => { if ($(id).textContent !== value) $(id).textContent = value; };
    text("running-chapter", `Глава ${currentChapter.roman} · ${currentChapter.period}`);
    text("running-section", section?.title || BookLibrary.titleLines(currentChapter).title);
    const left = paginator.index * paginator.leaves + 1;
    text("folio-left", String(left)); text("folio-right", String(left+1));
    $("folio-right").hidden = paginator.leaves === 1 || left+1 > (paginator.columns || paginator.count*paginator.leaves);
    $("running-section").hidden = $("folio-right").hidden;
  }

  function syncChapterIndex() {
    const section = BookSections.currentSection(sections, currentAnchor);
    $("current-section").textContent = section?.title || "Начало главы";
    $("current-section").title = $("current-section").textContent;
    const caption = section?.title || BookLibrary.titleLines(currentChapter).title;
    if ($("scene-current-section").textContent !== caption) $("scene-current-section").textContent = caption;
    $("open-sections").hidden = !sections.length;
    if (readMode === "book") syncBookPrint();
    BookSections.markSections($("chapter-sections"), section?.id);
    $("page-number-label").textContent = paginator.leaves === 1 ? "Страница" : "Разворот";
    $("reader-index").querySelector(".index-hint").textContent = sections.length ? "Разделы и страницы"
      : paginator.leaves === 1 ? "Перейти к странице" : "Перейти к развороту";
    $("page-number").max = String(paginator.count);
    if (document.activeElement !== $("page-number")) {
      $("page-number").value = String(paginator.index + 1);
      $("page-number").setAttribute("aria-invalid", "false");
      $("page-jump-error").hidden = true;
    }
    $("page-total").textContent = `из ${paginator.count}`;
    pageJump.querySelector("span").textContent = paginator.leaves === 1 ? "К странице" : "К развороту";
    syncContents();
  }

  function setPageJump(open) {
    const index = $("reader-index");
    index.open = open;
    index.hidden = !open;
    pageJump.setAttribute("aria-expanded", String(open));
  }

  function setReaderControls(open) {
    const moveFocus = !open && (chapterTools.contains(document.activeElement) || $("reader-index").contains(document.activeElement));
    chapterTools.hidden = !open;
    disclosure.setAttribute("aria-expanded", String(open));
    if (!open) setPageJump(false);
    if (moveFocus) disclosure.focus({preventScroll:true});
  }

  function showPanel(name) {
    if (name !== "chapter") analytics?.leave();
    if (name !== "chapter" && memory.active) memory.unmount($("chapter-viewport"));
    panelName = name;
    for (const [key, panel] of Object.entries(panels)) panel.hidden = key !== name;
    $("show-contents").hidden = name === "contents";
    $("reading-context").textContent = name === "chapter"
      ? `${BookLibrary.chapterLabel(currentChapter)} · ${currentChapter.period}` : name === "contents" ? "Содержание" : "Начало истории";
    if (name !== "chapter") atmosphere.reset();
    reader.dataset.mode = name === "chapter" ? readMode : "physical";
    reader.classList.toggle("is-immersive", name === "chapter" && readMode === "immersive");
    $("open-archive").hidden = name === "chapter";
    if (name === "chapter") chromeSurface.prepend(primaryTools);
    else {
      reader.prepend(primaryTools);
      BookChrome.paint(reader,"neutral");
    }
    chrome.hidden = name !== "chapter";
    setReaderControls(false);
    reader.classList.remove("panel-entering");
    // No scale transforms here: column measurements remain in CSS pixels.
    void reader.offsetWidth;
    reader.classList.add("panel-entering");
  }

  function stopPreparation() {
    navigation++;
    busy = false;
    $("app-status").textContent = "";
    reader.setAttribute("aria-busy", String(turner.active));
  }

  async function perform(action, loading = "") {
    if (switching || turner.active || drawer.dialog.open || gallery.dialog.open || dialog.open) return;
    memory.flush();
    const intent = ++navigation;
    busy = true;
    $("app-status").textContent = loading;
    reader.setAttribute("aria-busy", "true");
    try {
      await action(intent);
      if (intent === navigation) $("app-status").textContent = "";
    } catch (error) {
      if (intent === navigation) $("app-status").textContent = error.message || "Не удалось открыть страницу. Попробуйте снова.";
    } finally {
      if (intent === navigation) {
        busy = false; reader.setAttribute("aria-busy", String(turner.active));
      }
    }
  }

  function navigateChapter(id, anchor, options) {
    return perform(intent => showChapter(id, anchor, options, intent), "Подготавливаем страницы…");
  }

  function remember(preserveAnchor = false, persist = true) {
    if (panelName !== "chapter" || !currentChapter) return;
    if (!preserveAnchor) currentAnchor = readMode === "immersive" ? memory.locate() : paginator.anchor();
    atmosphere.follow(currentAnchor);
    const blocks = readMode === "immersive" ? memory.blocks : paginator.blocks;
    BookChrome.paint(reader,BookChrome.readingPalette(currentChapter.id,blocks?.[currentAnchor.block]?.element,
      atmosphere.current,currentAnchor.sceneId));
    if (persist) saved = progressStore.write(currentChapter.id, currentAnchor, saved);
    $("resume-reading").hidden = false;
    syncChapterIndex();
  }

  function chapterPortion() {
    return readMode === "immersive" ? memory.fraction(currentAnchor) : (paginator.index + 1) / paginator.count;
  }

  function trackChapter() {
    if (analytics && panelName === "chapter" && currentChapter && !reader.hidden && !reader.inert && !switching) {
      analytics.show(currentChapter.number, chapterPortion());
    }
  }
  if (analytics) document.addEventListener("book-analytics-allowed", () => { if (!busy) trackChapter(); });

  function updatePosition(preserveAnchor = false, persist = true, moved = false) {
    const unit = paginator.leaves === 1 ? "Страница" : "Разворот";
    $("page-position").textContent = `${unit} ${paginator.index + 1} из ${paginator.count}`;
    $("previous-page").disabled = paginator.index === 0;
    $("next-page").disabled = paginator.index === paginator.count - 1;
    const chapterIndex = book.chapters.indexOf(currentChapter);
    $("previous-chapter").disabled = chapterIndex === 0;
    $("next-chapter").disabled = chapterIndex === book.chapters.length - 1;
    for (const [id, offset, label] of [["previous-chapter", -1, "Предыдущая глава"], ["next-chapter", 1, "Следующая глава"]]) {
      const next = book.chapters[chapterIndex + offset];
      $(id).setAttribute("aria-label", next ? `${label}: ${BookLibrary.chapterLabel(next)}` : label);
    }
    const previousWeight = book.chapters.slice(0, chapterIndex).reduce((sum, chapter) => sum + chapter.weight, 0);
    const portion = chapterPortion();
    const percent = Math.round((previousWeight + currentChapter.weight * portion) / book.totalWeight * 100);
    $("reading-progress").value = percent;
    $("progress-label").textContent = `${percent}% книги`;
    remember(preserveAnchor, persist);
    if (readMode === 'book') turner.prime();
    if (analytics && !reader.hidden && !reader.inert && !switching) {
      analytics.position(currentChapter.number, portion, moved);
    }
  }

  async function showContents(intent) {
    await ensureBook();
    if (intent !== navigation) return;
    syncContents();
    showPanel("contents");
    $("contents-heading").focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  async function showChapter(id, anchor = { block: 0, offset: 0 }, options = {}, intent) {
    await ensureBook();
    if (intent !== navigation) return;
    const chapter = book.chapters.find((item) => item.id === id);
    if (!chapter) { await showContents(intent); return; }
    if (options.sectionTitle) options.sectionId = chapter.sections.find(section => section.title === options.sectionTitle)?.id;
    const differentChapter = currentChapter !== chapter;
    // Same chapter: reuse measured geometry, text nodes and photographic scenes.
    if (!differentChapter && panelName === "chapter" && reader.dataset.mode === readMode && !options.modeSwitch) {
      const target = sections.find(section => section.id === options.sectionId);
      const destination = target ? { block: target.block, offset: 0, ...(options.sceneId ? { sceneId: options.sceneId } : {}) } : anchor;
      $("chapter-flow").querySelectorAll(".section-target").forEach(element => element.classList.remove("section-target"));
      if (target) target.element.classList.add("section-target");
      if (options.sectionId) setReaderControls(false);
      else setPageJump(false);
      if (readMode === "immersive") currentAnchor = memory.jump(destination);
      else {
        const index = paginator.indexForAnchor(destination);
        paginator.go(index); currentAnchor = destination;
      }
      updatePosition(true);
      (target?.element || $("chapter-flow")).focus({ preventScroll: true });
      trackChapter();
      return;
    }
    const previousMode = readMode, nextMode = options.modeSwitch || readMode;
    const canTurn = readMode === "book" && !memory.active && !options.modeSwitch && !reader.hidden && panelName === "chapter" && (differentChapter || options.sectionId) && currentChapter;
    const requestedSection = !differentChapter && sections.find((section) => section.id === options.sectionId);
    const direction = !currentChapter || (differentChapter ? chapter.number > currentChapter.number : requestedSection?.block >= currentAnchor.block) ? 1 : -1;
    const prepared = document.createElement("article");
    if (differentChapter) {
      if (book.preparedRevision) {
        const resource = await loadPrepared(chapter, book.preparedRevision);
        if (intent !== navigation) return;
        BookLibrary.renderHTML(resource.html, prepared, DOMPurify);
        lastPrepared = resource;
      } else {
        const source = chapter.raw === undefined ? await loadSource() : null;
        if (intent !== navigation) return;
        if (source !== null && source.length !== book.chapters.at(-1).end) {
          sourcePromise = null;
          throw new Error("Текст книги не соответствует оглавлению. Обновите страницу и попробуйте снова.");
        }
        BookLibrary.renderMarkdown(chapter.raw ?? source.slice(chapter.start, chapter.end), prepared, marked, DOMPurify);
      }
      // Editorial title overrides are presentation metadata. Paragraphs are untouched.
      const title = prepared.querySelector("h1");
      if (title && chapter.primaryTitle !== chapter.sourcePrimaryTitle) {
        title.textContent = `Глава ${chapter.roman}${chapter.primaryTitle ? `. ${chapter.primaryTitle}` : ""}`;
      }
      if (chapter.subtitle !== chapter.sourceSubtitle) {
        const subtitle = [...prepared.children].slice(0, 6).find((element) =>
          element.tagName === "P" && element.textContent === chapter.sourceSubtitle);
        if (subtitle) { subtitle.textContent = chapter.subtitle; subtitle.hidden = !chapter.subtitle; }
        else if (title && chapter.subtitle) {
          const caption = document.createElement("span");
          caption.className = "chapter-editorial-subtitle";
          caption.textContent = chapter.subtitle;
          title.append(caption);
        }
      }
    }
    setReaderControls(false);
    let mounting = false;
    const prepareChapter = () => {
      mounting = true;
      readMode = nextMode;
      if (memory.active) memory.unmount($("chapter-viewport"));
      if (differentChapter) {
        globalThis.BookSix?.unmountBook($("chapter-flow"));
        $("chapter-flow").replaceChildren(...prepared.childNodes);
      }
      currentChapter = chapter;
      const musicEntry = $("chapter-music");
      if (musicEntry) {
        const year = {"chapter-4":"2024","chapter-5":"2025","chapter-6":"2026"}[chapter.id];
        musicEntry.hidden = !year;
        if (year) musicEntry.href = "music/index.html#year/" + year;
      }
      $("chapter-panel").dataset.chapterId = chapter.id;
      if (panelName !== "chapter") showPanel("chapter");
      else if (!canTurn) $("reading-context").textContent = `${BookLibrary.chapterLabel(chapter)} · ${chapter.period}`;
      reader.dataset.mode = readMode; reader.classList.toggle("is-immersive", readMode === "immersive");
      $("scene-shell").hidden = readMode !== "immersive";
      $("reading-spread").hidden = readMode === "immersive";
      pageJump.hidden = readMode === "immersive";
      $("chapter-panel").querySelector(".page-navigation").hidden = readMode === "immersive";
      $("toggle-reader-mode").querySelector("span").textContent = readMode === "immersive" ? "Книжный режим" : "Художественный режим";
      $("chapter-viewport").setAttribute("aria-label", BookLibrary.chapterLabel(chapter));
      BookDayScenes.bookIllustration($("chapter-flow"),chapter.id,readMode==='book',memory.onPhoto);
      atmosphere.bindChapter(chapter, $("chapter-flow"));
      sections = BookSections.bindSections(chapter, $("chapter-flow"));
      $("chapter-sections").replaceChildren(); $("chapter-sections").hidden = true;
      const target = options.sectionId && sections.find((section) => section.id === options.sectionId);
      const destination = target ? { block: target.block, offset: 0, ...(options.sceneId ? { sceneId: options.sceneId } : {}) } : anchor;
      $("chapter-flow").querySelectorAll(".section-target").forEach((element) => element.classList.remove("section-target"));
      if (target) target.element.classList.add("section-target");
      const title = $("chapter-flow").querySelector("h1");
      if (title) title.classList.add("chapter-title");
      const frontmatter = [...$("chapter-flow").children].slice(0, 6);
      frontmatter.forEach((element) => {
        if (element.tagName === "P" && element.textContent === chapter.period) element.classList.add("chapter-period");
        if (element.tagName === "P" && element.textContent === chapter.subtitle && chapter.subtitle) element.classList.add("chapter-subtitle");
      });
      const opening = [...$("chapter-flow").children].find((element) => element.tagName === "P" &&
        !element.classList.contains("chapter-period") && !element.classList.contains("chapter-subtitle"));
      if (opening) opening.classList.add("opening-paragraph");
      if (readMode === "immersive") {
        memory.mount(chapter, destination); currentAnchor = memory.lastAnchor;
      } else {
        paginator.index = 0; paginator.layout(destination); currentAnchor = paginator.location || destination;
        lastSize = viewportSize();
      }
      if (readMode === "book") syncBookPrint();
    };
    const commitChapter = () => {
      $("reading-context").textContent = `${BookLibrary.chapterLabel(chapter)} · ${chapter.period}`;
      updatePosition(true, false);
      saved = progressStore.write(chapter.id, currentAnchor, saved);
      if (options.modeSwitch) try { storage.setItem(MemorySettings.modeKey, readMode); } catch {}
    };
    try {
      if (canTurn) await turner.run(direction, prepareChapter, { simple: !differentChapter, chapter:chapter.id, finalize:commitChapter });
      else { prepareChapter(); commitChapter(); }
    } catch (error) {
      if (mounting) {
        readMode = previousMode; currentChapter = null; sections = [];
        currentAnchor = saved?.last.anchor || { block:0, offset:0 };
        showPanel("contents"); syncContents();
        $("resume-reading").hidden = !saved;
        $("contents-heading").focus({preventScroll:true});
        window.scrollTo({top:0,behavior:"instant"});
      }
      throw error;
    }
    if (intent !== navigation) return;
    if (readMode === "book") { $("chapter-viewport").focus({ preventScroll: true }); window.scrollTo({ top: 0, behavior: "instant" }); }
    else { $("chapter-flow").tabIndex = -1; (currentAnchor.block ? $("chapter-flow") : $("memory-hero").querySelector("h1")).focus({ preventScroll: true }); }
    trackChapter();
  }

  async function goToPage(index) {
    if (busy || switching || turner.active || panelName !== "chapter" || dialog.open || gallery.dialog.open) return;
    const target = Math.max(0, Math.min(index, paginator.count - 1));
    setPageJump(false);
    if (target !== paginator.index) {
      const distance = target - paginator.index;
      await pageTransaction(Math.sign(distance), target, Math.abs(distance)>1, false);
    }
    $("chapter-viewport").focus({ preventScroll: true });
  }

  async function turnPage(direction) {
    if (panelName !== "chapter" || busy || switching || turner.active || dialog.open || drawer.dialog.open || gallery.dialog.open) return;
    if (readMode === "immersive") {
      window.scrollTo({ top: Math.max(0, (window.scrollY || 0) + direction * (window.innerHeight || 700) * .75),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      return;
    }
    const target = paginator.index + direction;
    if (target < 0 || target >= paginator.count) return;
    try {
      await pageTransaction(direction, target);
    } catch (error) { $("app-status").textContent = error.message || "Не удалось перелистнуть страницу."; }
  }

  function pageTransaction(direction, target, simple = false, moved = true) {
    // Use the existing anchor algorithm against the current measured columns;
    // changing this index alone neither moves the DOM nor writes reading state.
    const old = paginator.index; let anchor;
    try { paginator.index = target; anchor = paginator.anchorForPage ? paginator.anchorForPage(target) : paginator.anchor(); }
    finally { paginator.index = old; }
    const print = (index, location) => ({
      left:{running:`Глава ${currentChapter.roman} · ${currentChapter.period}`,folio:String(index*paginator.leaves+1)},
      right:{running:BookSections.currentSection(sections,location)?.title || BookLibrary.titleLines(currentChapter).title,folio:String(index*paginator.leaves+2)},
      hidden:{right:index*paginator.leaves+2>(paginator.columns || paginator.count*paginator.leaves)}
    });
    return turner.run(direction, () => {
      paginator.go(target); currentAnchor = anchor; syncBookPrint();
    }, { simple, target, chapter:currentChapter.id, currentPrint:print(old,currentAnchor),print:print(target,anchor),
      finalize: () => updatePosition(true, true, moved) });
  }

  async function switchView(from, to, focusTarget) {
    if (switching || from.hidden) return;
    switching = true;
    from.inert = true;
    from.classList.add("is-leaving");
    await Promise.allSettled(from.getAnimations().map((animation) => animation.finished));
    from.hidden = true;
    from.classList.remove("is-leaving");
    from.inert = false;
    to.hidden = false;
    to.classList.add("is-entering");
    window.scrollTo({ top: 0, behavior: "instant" });
    focusTarget.focus({ preventScroll: true });
    await Promise.allSettled(to.getAnimations().map((animation) => animation.finished));
    to.classList.remove("is-entering");
    switching = false;
    
  }

  async function openBook(event) {
    if (switching || busy || turner.active) return;
    coverTrigger = event.currentTarget;
    $("cover-status").textContent = "";
    showPanel("preface");
    if (!coverScreen) {
      await switchView(cover, reader, heading);
      prefetchSource();
      return;
    }
    switching = true;
    try { await coverScreen.open(reader, panels.preface.querySelector(".preface-spread"), heading); }
    finally {
      switching = false;
      if (!reader.hidden) prefetchSource();
    }
  }

  function closePhoto() { dialog.close(); }

  renderPreface(window.bookContent);
  openButton.addEventListener("click", openBook);
  document.querySelector("#cover-open").addEventListener("click", openBook);
  document.querySelector("#close-book").addEventListener("click", async () => {
    if (switching || turner.active || drawer.dialog.open || gallery.dialog.open || dialog.open) return;
    stopPreparation();
    analytics?.leave();
    atmosphere.reset();
    setReaderControls(false);
    BookChrome.paint(reader,"neutral");
    memory.pause(true);
    await switchView(reader, cover, coverTrigger);
    if (memory.active) memory.unmount($("chapter-viewport"));
    memory.pause(false); reader.classList.remove("is-immersive"); reader.dataset.mode = "physical";
  });
  async function enterReading(last, trigger) {
    if (switching || busy || turner.active) return;
    coverTrigger = trigger;
    $("cover-status").textContent = "";
    const intent = ++navigation;
    switching = true; busy = true;
    try {
      const restore = () => last ? showChapter(last.chapterId,last.anchor,{},intent) : showContents(intent);
      if (coverScreen) await coverScreen.direct(reader, restore,
        () => !last ? $("contents-heading") : readMode === "immersive" ? $("memory-hero").querySelector("h1") : $("chapter-viewport"));
      else { await ensureBook(); cover.hidden=true; reader.hidden=false; await restore(); }
    } catch (error) {
      $("cover-status").textContent = error.message || "Не удалось продолжить чтение. Попробуйте ещё раз.";
    } finally { switching = false; busy = false; trackChapter(); }
  }
  $("resume-reading").addEventListener("click", (event) => {
    if (saved?.last) return enterReading(saved.last,event.currentTarget);
  });
  ["show-contents", "preface-contents", "chapter-contents"].forEach((id) => {
    $(id).addEventListener("click", () => perform(showContents, "Открываем оглавление…"));
  });
  $("return-preface").addEventListener("click", () => {
    if (switching || turner.active) return;
    stopPreparation();
    showPanel("preface"); heading.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  $("continue-preface").addEventListener("click", () => {
    const continuation = $("preface-continuation");
    continuation.focus({ preventScroll: true });
    continuation.scrollIntoView({ block: "start" });
  });
  $("begin-reading").addEventListener("click", () => perform(async intent => {
    const data = await ensureBook();
    if (intent === navigation) await showChapter(data.chapters[0].id, undefined, {}, intent);
  }, "Подготавливаем страницы…"));
  $("previous-page").addEventListener("click", () => turnPage(-1));
  $("next-page").addEventListener("click", () => turnPage(1));
  disclosure.addEventListener("click", (event) => {
    if (panelName !== "chapter" || busy || switching || turner.active) return;
    const open = chapterTools.hidden;
    setReaderControls(open);
    // The actions sit above the disclosure in the mobile layout.
    if (open && event.detail === 0) chapterTools.querySelector("button:not([hidden])")?.focus({preventScroll:true});
  });
  pageJump.addEventListener("click", () => {
    if (!busy && !turner.active && readMode === "book" && !chapterTools.hidden) {
      setPageJump($("reader-index").hidden);
      if (!$("reader-index").hidden) $("page-number").focus({preventScroll:true});
    }
  });
  $("reader-index").addEventListener("toggle", () => {
    if (!$("reader-index").open && !$("reader-index").hidden) {
      setPageJump(false);
      pageJump.focus({preventScroll:true});
    }
  });
  $("toggle-reader-mode").addEventListener("click", () => {
    const modeSwitch = readMode === "immersive" ? "book" : "immersive";
    perform(intent => showChapter(currentChapter.id, currentAnchor, { modeSwitch }, intent), "Подготавливаем страницы…");
  });
  $("open-sections").addEventListener("click", () => {
    perform(() => drawer.sections(currentChapter, BookSections.currentSection(sections, currentAnchor)?.id));
  });
  $("open-archive").addEventListener("click", () => perform(async intent => {
    await ensureBook();
    if (intent === navigation) drawer.archive(LivingArchiveData,null,book.chapters);
  }, "Открываем архив…"));
  $("chapter-archive").addEventListener("click", () => perform(() => drawer.archive(LivingArchiveData,currentChapter,book.chapters)));
  $("contents-resume").addEventListener("click", () => {
    if (saved?.last) navigateChapter(saved.last.chapterId,saved.last.anchor);
  });
  $("page-jump").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || switching || turner.active) return;
    const value = $("page-number").value.trim();
    const page = Number(value);
    const invalid = !/^\d+$/.test(value) || !Number.isSafeInteger(page) || page < 1 || page > paginator.count;
    $("page-jump-error").hidden = !invalid;
    $("page-number").setAttribute("aria-invalid", String(invalid));
    if (invalid) {
      $("page-jump-error").textContent = `Укажите число от 1 до ${paginator.count}.`;
      $("page-number").focus(); return;
    }
    try { await goToPage(page - 1); }
    catch (error) { $("app-status").textContent = error.message; }
  });
  for (const [id, direction] of [["previous-chapter", -1], ["next-chapter", 1]]) {
    $(id).addEventListener("click", () => {
      const index = book.chapters.indexOf(currentChapter) + direction;
      if (book.chapters[index]) navigateChapter(book.chapters[index].id);
    });
  }
  document.addEventListener("keydown", (event) => {
    if (reader.hidden || panelName !== "chapter" || dialog.open || drawer.dialog.open || gallery.dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest("input, textarea, select, form, .reader-index[open], [contenteditable], [role=textbox], [role=slider]")) return;
    if (event.key === "Escape" && !chapterTools.hidden && chrome.contains(event.target)) {
      event.preventDefault(); setReaderControls(false); disclosure.focus({preventScroll:true});
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault(); turnPage(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  $("chapter-flow").addEventListener("focusin", (event) => {
    if (panelName === "chapter" && readMode === "book" && !busy && !turner.active) { paginator.reveal(event.target); updatePosition(); }
  });
  let resizeTimer;
  let lastSize = "";
  function viewportSize() {
    const viewport = $("chapter-viewport");
    return viewport.clientWidth && viewport.clientHeight ? `${viewport.clientWidth}:${viewport.clientHeight}` : "";
  }
  function reflow() {
    if (reader.hidden || panelName !== "chapter") return;
    if (drawer.dialog.open || gallery.dialog.open) return;
    if (readMode === "immersive") { memory.reflow(); return; }
    const size = viewportSize();
    if (!size || size === lastSize) return;
    clearTimeout(resizeTimer);
    if (busy || turner.active) { resizeTimer = setTimeout(reflow, 80); return; }
    const beforeAnchor = JSON.stringify(currentAnchor);
    paginator.layout(currentAnchor); currentAnchor = paginator.location || currentAnchor;
    lastSize = size;
    updatePosition(true, JSON.stringify(currentAnchor) !== beforeAnchor);
  }
  new ResizeObserver(() => {
    if (reader.hidden || panelName !== "chapter" || readMode === "immersive") return;
    const viewport = $("chapter-viewport");
    clearTimeout(resizeTimer);
    // Keep the last applied size until layout succeeds. Closing the last modal
    // compares against it even if a resize arrived just before the close.
    const size = viewportSize();
    if (!size || size === lastSize || drawer.dialog.open || gallery.dialog.open) return;
    if (turner.active && !turner.matchesViewport(viewport.clientWidth, viewport.clientHeight)) turner.cancel('resize');
    resizeTimer = setTimeout(reflow, 120);
  }).observe($("chapter-viewport"));
  window.addEventListener("pagehide", () => { coverScreen?.cancel({finish:true}); memory.flush(); turner.cancel('pagehide'); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { memory.flush(); turner.cancel('hidden'); } });
  photoButton.addEventListener("click", () => {
    dialog.showModal();
    document.body.classList.add("has-modal");
  });
  document.querySelector("#close-photo").addEventListener("click", closePhoto);
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) closePhoto();
  });
  // Native <dialog> handles Escape, focus trapping, and inert background content.
  dialog.addEventListener("close", () => {
    document.body.classList.remove("has-modal");
    photoButton.focus({ preventScroll: true });
  });
  if (document.querySelector("[data-music-entry]")) {
    const requested = /^#music-(return|chapter-[456])$/.exec(window.location?.hash || "");
    if (requested) {
      const id = requested[1];
      const last = id === "return" ? saved?.last : {chapterId:id,anchor:saved?.positions[id]};
      enterReading(last,openButton);
    }
  }
})();

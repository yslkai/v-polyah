/* General archive presentation. The drawer owns modal, media and reading state. */
(() => {
  "use strict";
  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function periods(items, chapters) {
    const known = new Set(chapters.map(chapter => chapter.id));
    return [
      { id: "preface", label: "Предисловие", items: items.filter(item => item.id === "first-fragment") },
      ...chapters.map(chapter => ({ id: chapter.id, label: chapter.period, chapter,
        items: items.filter(item => item.chapterIds?.includes(chapter.id)) })),
      { id: "unassigned", label: "Нераспределённое", items: items.filter(item =>
        item.id !== "first-fragment" && !item.chapterIds?.some(id => known.has(id))) }
    ];
  }

  const featuredReplacements = {"chapter-5":{"chapter-5-february-20-02":"chapter-5-2025-08-01-img-4344","chapter-5-february-20-04":"chapter-5-friends-on-bench-01"},"chapter-6":{"chapter-6-four-friends-2026-03-09-panorama":"chapter-6-archive-undated-img_8004","chapter-6-birthday-2026-04-19-02":"chapter-6-sonya-2026-11-04-01"}};
  const byDate = (a, b) => (a.date || "9999").localeCompare(b.date || "9999");

  function featured(groups, periodId) {
    const all = groups.flatMap(group => group.items.map(item => ({ item, group })));
    if (all.length <= 5) return all;
    const narrative = all.filter(({ item }) => item.sceneEligible && !item.eventId)
      .sort((a, b) => (a.item.date || "9999").localeCompare(b.item.date || "9999"));
    const episodes = all.filter(({ item }) => item.sceneEligible && item.eventId);
    const selected = [...narrative.slice(0, 2), ...episodes.slice(0, 1), ...narrative, ...episodes, ...all];
    const picks = [...new Set(selected)].slice(0, 5);
    const replacements = featuredReplacements[periodId];
    if (replacements) {
      for (const [from, to] of Object.entries(replacements)) {
        const slot = picks.findIndex(({ item }) => item.id === from);
        const replacement = all.find(({ item }) => item.id === to);
        if (slot >= 0 && replacement && !picks.includes(replacement)) picks[slot] = replacement;
      }
      picks.sort((a, b) => byDate(a.item, b.item));
    }
    return picks;
  }

  function render(body, items, chapters, groupItems, material, onEpisode, onPeriod = () => {}) {
    const pages = [];
    const intro = node("div", "archive-intro");
    const start = chapters[0]?.period.match(/\d{4}/)?.[0];
    const end = chapters.at(-1)?.period.match(/\d{4}$/)?.[0];
    if (start && end) intro.append(node("p", "archive-range", `${start}–${end}`));
    const timeline = node("nav", "archive-timeline");
    timeline.setAttribute("aria-label", "Периоды живого архива");
    const sequence = node("div", "archive-periods");
    body.append(intro);

    function selectActive(active) {
      if (!active || active.jump.hasAttribute("aria-current")) return;
      pages.find(page => page.jump.hasAttribute("aria-current"))?.jump.removeAttribute("aria-current");
      active.jump.setAttribute("aria-current", "location");
      onPeriod(active.id);
    }
    function select(id) {
      const active = pages.find(page => page.id === id);
      if (!active) { selectActive(pages[0]); return; }
      body.scrollTop = Math.max(0, active.section.offsetTop - timeline.offsetHeight - 12 || 0);
      active.section.focus({ preventScroll: true });
      selectActive(active);
    }
    function onScroll() {
      if (body.clientHeight && body.scrollHeight > body.clientHeight &&
          body.scrollHeight - body.clientHeight - body.scrollTop < 2) {
        selectActive(pages.at(-1));
        return;
      }
      const edge = body.scrollTop + timeline.offsetHeight + 14;
      const lastVisible = pages.findLast(page => page.section.offsetTop <= edge);
      selectActive(lastVisible || pages[0]);
    }

    for (const period of periods(items, chapters)) {
      const groups = groupItems(period.items);
      if (!groups.length) continue;
      const section = node("section", "archive-period");
      section.dataset.epoch = period.id;
      section.id = `archive-period-${period.id}`;
      section.tabIndex = -1;
      const jump = node("button", "archive-period-jump", period.label);
      jump.type = "button";
      jump.setAttribute("aria-controls", section.id);
      jump.addEventListener("click", () => select(period.id));
      timeline.append(jump);
      pages.push({ id: period.id, section, jump });

      const header = node("header", "archive-period-head");
      const titles = node("div", "archive-period-titles");
      if (period.chapter) {
        header.append(node("p", "archive-year", period.label));
        titles.append(node("p", "archive-ordinal", `Глава ${period.chapter.roman}`));
      }
      const title = node("h3", "", period.chapter?.title || period.label);
      title.id = `archive-heading-${period.id}`;
      section.setAttribute("aria-labelledby", title.id);
      titles.append(title);
      if (period.chapter?.primaryTitle && period.chapter.subtitle) {
        titles.append(node("p", "archive-subtitle", period.chapter.subtitle));
      }
      header.append(titles);

      const featureList = node("div", "archive-features");
      const categoryList = node("div", "archive-categories");
      const keyItems = featured(groups, period.id);
      const keyIds = new Set(keyItems.map(({ item }) => item.id));
      const eventIds = new Set();
      function createItem(item, group) {
        const article = material(item, group);
        if (item.date && group.id === "photo") {
          const date = node("time", "archive-capture-date", item.date.split("-").reverse().join("."));
          date.dateTime = item.date;
          article.append(date);
        }
        const event = item.eventId && !eventIds.has(item.eventId)
          && ArchiveManifest.events.find(entry => entry.id === item.eventId);
        if (event?.heading && event.chapterId) {
          eventIds.add(event.id);
          const link = node("button", "archive-episode-link", "К эпизоду в книге");
          link.type = "button";
          link.addEventListener("click", () => onEpisode(event));
          article.append(link);
        }
        return article;
      }
      for (const { item, group } of keyItems) featureList.append(createItem(item, group));
      for (const group of groups) {
        const remaining = group.items.filter(item => !keyIds.has(item.id));
        if (featuredReplacements[period.id] && group.id === "photo") remaining.sort(byDate);
        const category = node(remaining.length ? "details" : "div", "archive-category");
        const label = node(remaining.length ? "summary" : "p", "archive-category-label");
        const icon = globalThis.BookChrome?.icon(globalThis.BookDrawer?.categoryIcon(group.id) || "page");
        if (icon) label.append(icon);
        label.append(node("span", "", group.id === "photo" ? "Фото" : group.label),
          node("span", "archive-count", String(group.items.length)));
        category.append(label);
        if (remaining.length) {
          const collection = node("div", "archive-materials");
          label.setAttribute("aria-expanded", "false");
          category.addEventListener("toggle", () => {
            const open = category.hasAttribute("open");
            label.setAttribute("aria-expanded", String(open));
            if (open && !collection.hasChildNodes()) {
              for (const item of remaining) collection.append(createItem(item, group));
            }
          });
          category.append(collection);
        }
        categoryList.append(category);
      }
      section.append(header, featureList, categoryList);
      sequence.append(section);
    }
    if (pages.length) body.append(timeline, sequence);
    else body.append(node("p", "archive-empty", "В этой версии нет доступных архивных материалов."));
    body.addEventListener("scroll", onScroll, { passive: true });
    return { select, dispose: () => body.removeEventListener("scroll", onScroll) };
  }
  globalThis.BookLivingArchive = Object.freeze({ render });
})();

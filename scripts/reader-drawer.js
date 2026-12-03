(() => {
  "use strict";
  const categories = { photo: ["Фото и видео", "album"], video: ["Видео", "screening"], music: ["Музыка", "discography"],
    note: ["Заметки", "notebook"], person: ["Люди и места", "people"], appearance: ["Внешний образ", "appearance"], additional: ["Дополнительные материалы", "documents"] };
  const types = { archive: "Настоящий архив", reconstruction: "Художественный образ памяти", reflection: "Авторское размышление" };
  const categoryIcon = id => ({photo:"image",video:"image",music:"disc",person:"folder",appearance:"folder"})[id] || "page";
  function archiveGroups(items, chapterId) {
    const selected = items.filter((item) => !chapterId || item.chapterIds?.includes(chapterId));
    return Object.entries(categories).flatMap(([id, [label, style]]) => {
      const materials = selected.filter((item) => item.category === id && types[item.materialType] && item.source &&
        (id !== "photo" && id !== "video" || item.src));
      return materials.length ? [{ id, label, style, items: materials }] : [];
    });
  }
  class ReaderDrawer {
    constructor(dialog, onSelect, onLock, onPhoto) {
      this.dialog = dialog; this.body = dialog.querySelector(".drawer-body");
      this.search = dialog.querySelector("input"); this.onSelect = onSelect; this.onLock = onLock; this.onPhoto = onPhoto;
      dialog.querySelector(".drawer-close").addEventListener("click", () => this.close());
      this.search.addEventListener("input", () => this.filter());
      dialog.addEventListener("click", (event) => {
        if (event.target !== dialog) return;
        const box = dialog.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) this.close();
      });
      dialog.addEventListener("close", () => { if (!dialog.open) this.restore(); });
    }
    show(title, searchable, subtitle) {
      const heading = this.dialog.querySelector("h2");
      heading.textContent = title;
      if (subtitle) {
        const context = document.createElement("span"); context.className = "drawer-heading-context";
        context.textContent = " " + subtitle;
        heading.append(context);
      }
      this.dialog.querySelector(".drawer-search").hidden = !searchable;
      this.search.value = "";
      if (!this.dialog.open) {
        this.scrollY = window.scrollY || 0; this.openWidth = window.innerWidth; this.trigger = document.activeElement;
        this.onLock(true); this.dialog.showModal(); document.body.classList.add("drawer-open");
        this.locked = true;
      }
      this.body.scrollTop = 0;
    }
    restore() {
      if (!this.locked) return;
      globalThis.BookAnalytics?.closeArchive();
      this.clearArchive();
      this.locked = false; document.body.classList.remove("drawer-open");
      window.scrollTo({ top: this.scrollY, behavior: "instant" });
      this.onLock(false, this.openWidth !== window.innerWidth);
      if (this.trigger?.isConnected) this.trigger.focus({ preventScroll: true });
    }
    close() { this.dialog.close(); this.restore(); }
    clearArchive() {
      if (this.locked) for (const media of this.body.querySelectorAll("audio, video")) media.pause();
      this.archiveLayout?.dispose();
      this.archiveLayout = null;
      this.dialog.classList.remove("living-archive");
      this.dialog.querySelector(".archive-back")?.remove();
    }
    context(id) {
      globalThis.BookChrome?.paint(this.dialog,globalThis.BookChrome.drawerPalette(id));
    }
    sections(chapter, activeId) {
      this.clearArchive();
      this.context(chapter.id);
      this.body.replaceChildren();
      const list = document.createElement("ol"); list.className = "drawer-sections";
      for (const section of chapter.sections) {
        const item = document.createElement("li"); item.dataset.search = section.title.toLocaleLowerCase("ru");
        item.className = section.level === 3 ? "drawer-episode" : "drawer-major";
        const button = document.createElement("button"); button.type = "button"; button.textContent = section.title;
        button.className = "drawer-section-link"; button.dataset.sectionId = section.id;
        if (activeId === section.id) button.setAttribute("aria-current", "location");
        button.addEventListener("click", () => { this.close(); this.onSelect(chapter.id, section.id); });
        item.append(button); list.append(item);
      }
      const empty = document.createElement("p"); empty.className = "drawer-no-results";
      empty.textContent = chapter.sections.length ? "По этому заголовку ничего не найдено." : "У этой главы нет отдельных заголовков. Можно читать её с начала.";
      empty.hidden = !!chapter.sections.length;
      this.body.append(list, empty); this.show(`Разделы · глава ${chapter.roman}`, !!chapter.sections.length);
    }
    filter() {
      const query = this.search.value.trim().toLocaleLowerCase("ru").replace(/ё/g, "е");
      let matches = 0;
      this.body.querySelectorAll("[data-search]").forEach((item) => {
        item.hidden = !item.dataset.search.replace(/ё/g, "е").includes(query);
        if (!item.hidden) matches++;
      });
      const empty = this.body.querySelector(".drawer-no-results");
      if (empty) empty.hidden = matches > 0;
    }
    archive(items, chapter = null, chapters = this.chapters || []) {
      this.chapters=chapters;
      if (!chapter) {
        this.openGeneralArchive(items, chapters);
        return;
      }
      this.clearArchive();
      this.body.replaceChildren();
      const groups = archiveGroups(items, chapter.id);
      this.context(chapter.id);
      if (!groups.length) {
        const message = document.createElement("p"); message.className = "archive-empty";
        message.textContent = "В этой главе пока нет опубликованных архивных материалов.";
        this.body.append(message);
      }
      const all = document.createElement("button"); all.type = "button"; all.className = "paper-link";
      all.textContent = "Открыть общий архив";
      all.addEventListener("click", () => this.openGeneralArchive(items, chapters, chapter.id));
      this.body.append(all);
      this.collections(groups,this.body);
      this.show("Архив",false,`Глава ${chapter.roman} · ${BookLibrary.chapterLabel(chapter)}`);
      globalThis.BookAnalytics?.archive(chapter.number);
    }
    openGeneralArchive(items, chapters, selectedId) {
      this.clearArchive();
      this.body.replaceChildren();
      this.dialog.classList.add("living-archive");
      this.context(selectedId);
      this.archiveLayout = BookLivingArchive.render(this.body, items, chapters, archiveGroups,
        (item, group) => this.material(item, group), event => {
          this.close(); this.onSelect(event.chapterId, undefined, event.heading);
        }, id => this.context(id));
      if (selectedId) {
        const chapter = chapters.find(entry => entry.id === selectedId);
        if (chapter) {
          const back = document.createElement("button"); back.type = "button"; back.className = "paper-link archive-back";
          back.textContent = "К архиву главы";
          back.addEventListener("click", () => {
            this.archive(items,chapter,chapters);
            this.body.querySelector("button")?.focus({preventScroll:true});
          });
          this.body.before(back);
        }
      }
      this.show("Живой архив", false);
      this.archiveLayout.select(selectedId);
      globalThis.BookAnalytics?.archive("general");
    }
    material(item, group) {
      const article = document.createElement("article"); article.className = `archive-item material-${item.materialType}`;
      article.dataset.materialType = item.materialType; article.dataset.photoId = item.id;
      const label = document.createElement("p"); label.className = "material-kind"; label.textContent = types[item.materialType];
      const name = document.createElement("h4"); name.textContent = item.title;
      if (group.id !== "photo") article.append(label, name);
      if (item.src && group.id === "photo") {
        article.append(BookPhotos.photoButton(item, (id, trigger) => this.onPhoto?.(
          group.items.filter(photo => photo.eventId === item.eventId), id, trigger), "(max-width:700px) 85vw, 430px"));
      }
      if (group.id === "photo" && BookPerception.caption(item)) { const caption=document.createElement("p"); caption.className="archive-caption"; caption.textContent=BookPerception.caption(item); article.append(caption); }
      const video = group.id === "video", audio = group.id === "music" && /\.(mp3|ogg|wav|m4a)(?:$|[?#])/i.test(item.src || "");
      if ((video || audio) && item.src) {
        const media = document.createElement(video ? "video" : "audio");
        media.controls = true; media.preload = "none"; media.src = item.src;
        if (video && item.thumbnail) media.poster = item.thumbnail;
        if (item.width && item.height) media.style.aspectRatio = `${item.width} / ${item.height}`;
        article.append(media);
      } else if (group.id !== "photo" && item.src) {
        const link = document.createElement("a"); link.className = "paper-link"; link.href = item.src;
        link.textContent = "Открыть материал"; article.append(link);
      }
      if (item.text && group.id !== "photo") { const text = document.createElement("p"); text.textContent = item.text; article.append(text); }
      const provenance = document.createElement("p"); provenance.className = "material-source";
      provenance.textContent = [item.location, item.date, item.source].filter(Boolean).join(" · "); if (group.id !== "photo") article.append(provenance);
      return article;
    }
    collections(groups,host){
      for (const group of groups) {
        const section = document.createElement("section"); section.className = `archive-collection archive-${group.style}`;
        const title = document.createElement("h3");
        const icon = globalThis.BookChrome?.icon(categoryIcon(group.id));
        if (icon) title.append(icon);
        const name = document.createElement("span"); name.textContent = group.label;
        const count = document.createElement("span"); count.className = "archive-count"; count.textContent = String(group.items.length);
        title.append(name,count); section.append(title);
        for (const item of group.items) {
          if (item.eventId && !section.querySelector('[data-event-id="' + item.eventId + '"]')) {
            const heading = document.createElement("div"); heading.className = "album-event"; heading.dataset.eventId = item.eventId;
            const eventTitle = document.createElement("h4"); eventTitle.textContent = "Архив эпизода";
            const event = ArchiveManifest.events.find(event => event.id === item.eventId);
            if(event?.date)eventTitle.textContent+=' · '+event.date;
            if (eventTitle.textContent) heading.append(eventTitle);
            if (event?.heading && event.chapterId) {
              const link = document.createElement("button"); link.type = "button"; link.className = "paper-link";
              link.textContent = "К эпизоду в книге";
              link.addEventListener("click", () => { this.close(); this.onSelect(event.chapterId, undefined, event.heading); });
              heading.append(link);
            }
            section.append(heading);
          }
          section.append(this.material(item, group));
        }
        host.append(section);
      }
    }
  }
  globalThis.BookDrawer = Object.freeze({ ReaderDrawer, archiveGroups, materialTypes: types, categoryIcon });
})();

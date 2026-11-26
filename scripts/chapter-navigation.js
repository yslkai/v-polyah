(() => {
  "use strict";
  function bindSections(chapter, flow) {
    const headings = [...flow.children].flatMap((element, block) => /^H[23]$/.test(element.tagName) ? [{ element, block }] : []);
    return chapter.sections.flatMap((section, index) => {
      const heading = headings[index];
      if (!heading || heading.element.tagName !== `H${section.level}`) return [];
      heading.element.id = section.id;
      heading.element.tabIndex = -1;
      heading.element.dataset.sectionId = section.id;
      return [{ ...section, title: heading.element.textContent, ...heading }];
    });
  }
  function currentSection(sections, anchor) {
    return sections.findLast((section) => section.block <= anchor.block) || null;
  }
  function sectionList(document, sections, onSelect) {
    const list = document.createElement("ol");
    list.className = "section-list";
    let parent = null;
    let nested = null;
    for (const section of sections) {
      const item = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "section-link";
      button.dataset.sectionId = section.id;
      button.textContent = section.title;
      button.addEventListener("click", () => onSelect(section.id));
      item.append(button);
      if (section.level === 2 || !parent) {
        list.append(item);
        if (section.level === 2) { parent = item; nested = null; }
      } else {
        if (!nested) {
          const details = document.createElement("details"); details.className = "episode-list";
          const summary = document.createElement("summary"); summary.textContent = "Эпизоды";
          nested = document.createElement("ol");
          details.append(summary, nested); parent.append(details);
        }
        nested.append(item);
      }
    }
    return list;
  }
  function markSections(root, id) {
    root.querySelectorAll(".section-link").forEach((button) => {
      if (button.dataset.sectionId === id) button.setAttribute("aria-current", "location");
      else button.removeAttribute("aria-current");
    });
  }
  globalThis.BookSections = Object.freeze({ bindSections, currentSection, sectionList, markSections });
})();

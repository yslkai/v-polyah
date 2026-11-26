(() => {
  "use strict";
  // All graphics are abstract drawings. They are never presented as archival photos.
  const svg = (body) => `<svg viewBox="0 0 1200 640" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">${body}</svg>`;
  const horizon = `<path class="art-horizon" d="M0 428C210 418 330 436 525 424S956 413 1200 426"/><path class="art-far" d="M0 480 190 461 374 476 593 447 803 469 1000 452 1200 477V640H0Z"/>`;
  const clouds = `<g class="art-clouds" fill="none"><path d="M-60 123Q90 16 241 91T555 73T870 97T1235 45"/><path d="M-90 145Q70 51 230 116T560 102T873 125T1245 79"/><path d="M-15 180Q130 96 290 153T610 139T930 161T1230 119"/><path d="M30 208Q190 155 350 190T670 174T1000 193T1250 161"/></g>`;
  const forest = `<g class="art-trees">${[38,108,191,267,342,426,505,593,683,774,870,968,1060,1155].map((x,i)=>`<path d="M${x} 610V${170+(i%4)*28}m0 13-45 95h34l-58 91h51l-71 110h178l-68-110h49l-57-91h32l-45-95"/>`).join("")}</g>`;
  const motifs = {
    folder: `<div class="folder-paper-stack"><span class="folder-leaf folder-leaf-back"></span><span class="folder-leaf folder-leaf-middle"></span><span class="folder-front"></span></div>`,
    connections: svg(`<g class="connection-orbits" fill="none"><ellipse cx="610" cy="337" rx="336" ry="220"/><ellipse cx="610" cy="337" rx="220" ry="154"/></g><path class="connection-lines" d="m190 398 176-216 244 155 214-181 207 267-421-86-165 204-79-359 458-26-379 385 586-118"/><g class="connection-points">${[[190,398],[366,182],[610,337],[824,156],[1031,423],[445,541]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="6"/>`).join("")}</g>`),
    horizon: svg(`${clouds}<circle class="art-sun" cx="855" cy="295" r="110"/>${horizon}<g class="art-grasses"><path d="m85 640 12-121m-12 121-30-65m205 65-15-144m15 144 34-88m643 88 18-146m-18 146-37-88m151 88-4-128"/></g>`),
    ink: svg(`<g class="ink-shapes"><path d="M248 80C354 121 345 185 451 180S674 90 732 207 627 359 750 441 651 591 490 522 250 580 231 422 92 348 177 236 160 91 248 80Z"/><path d="M817 70Q1023 88 988 272T1070 479 830 559 902 347 750 220 817 70Z"/></g><path class="ink-cut" d="M112 510 1088 128M190 578 1134 211"/>`),
    layers: svg(`<g class="memory-slips"><path d="m110 157 504-46 45 389-505 50Z"/><path d="m501 105 533 89-54 388-534-79Z"/><path d="m347 205 430-41 31 304-435 44Z"/></g><g class="memory-seams"><path d="M175 265 562 226M610 300 929 352M416 403 747 374"/></g>`),
    sky: svg(`${clouds}${horizon}<g class="sky-rings" fill="none"><ellipse cx="605" cy="390" rx="392" ry="125"/><ellipse cx="605" cy="390" rx="315" ry="99"/></g>`)
  };
  function hero(motif) { return motifs[motif] || motifs.horizon; }
  function landscape(state) {
    const dam = `<path class="art-dam" d="M0 425H1200V462H0ZM197 462h47v178h-47zm252 0h47v178h-47zm252 0h47v178h-47zm252 0h47v178h-47z"/><g class="art-water"><path d="M0 508H1200M0 545H1200M0 589H1200"/></g>`;
    const field = `<g class="art-field"><path d="M0 640 580 430 110 640m260 0 220-210 22 210m250 0L622 430l484 210"/></g>`;
    return svg(`${clouds}${horizon}${state === "forest" ? forest : state === "dam" ? dam : field}`);
  }
  globalThis.MemoryArt = Object.freeze({ hero, landscape });
})();

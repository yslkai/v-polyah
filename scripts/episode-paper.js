/* Permanent February art, bound to exact original blocks. No new reading state. */
(()=>{
 const start='20 февраля я впервые употребил ЛСД.',end='После полуночи я писал Никите, что меня до сих пор очень сильно держит и что я уже успел задуматься практически обо всём. Около 02:47 сообщил, что действие наконец полностью прошло. Почувствовал огромное облегчение, но уснуть сразу не получилось. Я продолжал сидеть со своими мыслями примерно до пяти утра.';
 const ranges = new WeakMap();
 function bind(flow,chapter){
  if(chapter==='chapter-6')globalThis.BookSix?.bind(flow);
  ranges.delete(flow);
  if(chapter!=='chapter-5')return;
  flow.querySelectorAll('.feb20-block').forEach(node=>node.classList.remove('feb20-block'));
  const blocks=[...flow.children],plain=node=>node.classList.contains('book-illustrated-block')?node.firstElementChild.textContent:node.textContent;
  const first=blocks.findIndex(node=>plain(node)===start),last=blocks.findIndex(node=>plain(node)===end);
  if(first<0||last<first)throw Error('Не найдены точные границы сцены 20 февраля.');
  blocks.forEach((node,index)=>node.classList.toggle('feb20-block',index>=first&&index<=last));
  ranges.set(flow, {first, last});
 }

 // Reuse MemoryReader's measured positions, including the reserved photo spaces.
 // The decorative strip is a sibling of the prose; its tiles never enter the flow.
 function placeScene(reader, stage, scrollY) {
  globalThis.BookSix?.place(reader,stage,scrollY);
  const range = ranges.get(reader.flow);
  const first = range && reader.positions.find(row => row.block === range.first);
  const last = first && reader.positions.find(row => row.block === range.last);
  if (!last || !stage.width || last.bottom <= first.top) {
   reader.februarySurface?.remove();
   reader.februarySurface = null;
   return;
  }
  let surface = reader.februarySurface;
  if (!surface) {
   surface = document.createElement('div');
   surface.className = 'feb-scene-surface';
   surface.setAttribute('aria-hidden', 'true');
   reader.host.before(surface);
   reader.februarySurface = surface;
  }
  // The final print sits in the space before the first block of 21 February.
  const following = reader.blocks?.[range.last + 1]?.element;
  const terminalPrint = following && reader.journeys?.find(group =>
   group.anchor === following && group.figure.querySelector('.feb20-insert'));
  const printTop = terminalPrint && reader.positions.find(row => row.block === range.last + 1)?.top;
  const bottom = printTop === undefined || !terminalPrint ? last.bottom
   : Math.max(last.bottom, printTop + terminalPrint.figure.getBoundingClientRect().height);
  const height = bottom - first.top;
  const tileHeight = Math.ceil(Math.max(720, stage.width) * 1387 / 1134);
  const count = Math.ceil(height / tileHeight);
  surface.style.top = (first.top - scrollY - stage.top) + 'px';
  surface.style.height = height + 'px';
  surface.style.setProperty('--tile-height', tileHeight + 'px');
  while (surface.children.length < count) surface.append(document.createElement('div'));
  while (surface.children.length > count) surface.lastElementChild.remove();
  [...surface.children].forEach((tile, index) => {
   tile.style.setProperty('--tile-start', -index * tileHeight + 'px');
   tile.style.setProperty('--tile-end', (height - index * tileHeight) + 'px');
  });
 }

 const inScene = item => item.element.classList.contains('feb20-block');
 function wholeColumn(p, column) {
  const blocks = p.columnBlocks?.get(column);
  return !!blocks?.length && blocks.every(inScene);
 }
 function paper(host, column, p) {
  const blocks = p.columnBlocks?.get(column);
  if(blocks?.[0]?.element.dataset?.sixSeason)globalThis.BookSix?.paper(host,column,p,blocks);
  if (!blocks?.some(inScene)) return;
  const node = document.createElement('div');
  node.className = 'feb-paper';
  node.dataset.side = p.leaves === 1 ? 'single' : column % 2 ? 'right' : 'left';
  node.setAttribute('aria-hidden', 'true');
  if (!wholeColumn(p, column)) {
   const height = p.surfaceGeometry.height;
   // Fragment x is relative to the block's first column, y to the text viewport.
   const fragments = blocks.filter(inScene).flatMap(item => item.fragments.filter(
    rect => item.first + Math.floor((rect.left + 1) / p.step) === column && rect.height > 0));
   if (!fragments.length) return;
   const top = Math.max(0, Math.min(...fragments.map(rect => rect.top)));
   const bottom = Math.min(height, Math.max(...fragments.map(rect => rect.top + rect.height)));
   if (bottom <= top) return;
   node.dataset.boundary = '';
   // Equal top/bottom padding centers the text viewport on both live and turning paper.
   if (!inScene(blocks[0])) node.style.setProperty('--scene-start', `calc(50% + ${top - height / 2}px)`);
   if (!inScene(blocks.at(-1))) node.style.setProperty('--scene-end', `calc(50% + ${bottom - height / 2}px)`);
   node.style.setProperty('--feather', Math.min(22, (bottom - top) / 3) + 'px');
  }
  host.prepend(node);
 }
 function update(spread, p) {
  if(p.columnBlocks && p.flow?.firstElementChild?.dataset.sixSeason)globalThis.BookSix?.measurePrints(p);
  for (const node of [...spread.children]) if (node.classList.contains('feb-paper') || node.classList.contains('six-paper')) node.remove();
  for (let side = 0; side < p.leaves; side++) paper(spread, p.index * p.leaves + side, p);
  globalThis.BookSix?.warmBookPrints(p);
 }
 function decorateFace(face, column, p) {
  // The controller already offsets this full-width sheet behind the visible half.
  paper(face.querySelector('.leaf-paper'), column, p);
 }
 globalThis.BookEpisodePaper=Object.freeze({bind,placeScene,wholeColumn,update,decorateFace,start,end});
})();

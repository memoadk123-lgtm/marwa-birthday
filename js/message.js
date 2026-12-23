/* The message on the card: laid over the 3D paper and written letter by letter. */
(function () {
  'use strict';
  const BD = window.BD, $ = id => document.getElementById(id);
  const MARK = /[\u0610-\u061A\u064B-\u065F\u0670]/;
  let lines = [], finish = null;

  // Letters, each with its vowel marks; lam and alef stay together as one shape.
  function units(text) {
    const out = [];
    for (const ch of Array.from(text)) {
      const last = out[out.length - 1];
      if (last && (MARK.test(ch) || (last[0] === 'ل' && 'اأإآ'.includes(ch)))) out[out.length - 1] += ch; else out.push(ch);
    }
    return out;
  }
  // Shows the first n units; the unseen remainder holds every line break in place.
  function reveal(p, list, n) {
    p.textContent = list.slice(0, n).join('');
    if (n >= list.length) return;
    const rest = document.createElement('span');
    rest.className = 'rest'; rest.textContent = list.slice(n).join('');
    p.appendChild(rest);
  }
  BD.message = {
    build(full) {
      const box = $('lines');
      box.textContent = ''; box.setAttribute('aria-hidden', 'true');
      lines = BD.config.letter.map(text => {
        const p = document.createElement('p'), list = units(text);
        if (!/[\u0600-\u06FF]/.test(text)) { p.dir = 'ltr'; p.lang = 'en'; }
        box.appendChild(p); reveal(p, list, full ? list.length : 0);
        return { p, list };
      });
    },
    clear() { $('lines').textContent = ''; lines = []; finish = null; },
    // rect: where the card is on screen. Text is sized to fill it without crowding.
    lay(rect) {
      const paper = $('paper'), box = $('lines');
      let w, h;
      if (rect) {
        w = rect.w; h = rect.h;
        Object.assign(paper.style, { left: rect.x + 'px', top: rect.y + 'px', width: w + 'px', height: h + 'px', padding: `${h * .095}px ${w * .085}px` });
      } else { w = paper.clientWidth; h = Math.max(300, BD.view.h - 170); }
      const most = Math.min(w * .078, 46), room = h * (rect ? .80 : .9);
      let size = most;
      box.style.fontSize = size + 'px';
      // A line that is only a little too long shrinks the text rather than leaving one word alone.
      const wide = box.clientWidth, span = document.createRange();
      for (const { p } of lines) {
        p.style.whiteSpace = 'nowrap'; p.style.fontSize = ''; span.selectNodeContents(p);
        const over = span.getBoundingClientRect().width / wide;
        if (p.dir === 'ltr') p.style.fontSize = Math.min(1.3, 1.3 * .97 / over) + 'em';
        else if (over > 1.3) p.style.whiteSpace = ''; else if (over > .99) size = Math.min(size, most * .985 / over);
      }
      for (let i = 0; i < 30; i++) { box.style.fontSize = size + 'px'; if (box.offsetHeight <= room) break; size *= .965; }
    },
    get typing() { return !!finish; },
    finish() { if (finish) finish(); },
    async type() {
      let skipped = false;
      const skip = new Promise(go => { finish = () => { skipped = true; go(); }; });
      for (const { p, list } of lines) {
        if (skipped) break;
        let shown = 0;
        const run = BD.tween(list.length * BD.config.typeSpeed / 1000, k => {
          if (skipped) return;
          const n = Math.round(k * list.length);
          if (n === shown) return;
          if (list[n - 1] !== ' ' && n % 2) BD.sound.play('pen');
          shown = n; reveal(p, list, n);
        }, BD.ease.line);
        await Promise.race([run, skip]);
        if (!skipped) await Promise.race([BD.wait(.34), skip]);
      }
      finish = null;
      for (const { p, list } of lines) reveal(p, list, list.length);
    }
  };
})();

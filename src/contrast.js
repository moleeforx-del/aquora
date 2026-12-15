// Match each letter to the rendered surface behind it, including the moving bottle.
function initAdaptiveContrast() {
  const app = document.querySelector('#app');
  const canvas = document.querySelector('#gl');
  const fgCanvas = document.querySelector('#gl-fg');
  if (!app || !canvas) return;
  const sample = document.createElement('canvas');
  sample.width = 256;
  sample.height = 160;
  const context = sample.getContext('2d', {willReadFrequently: true});
  let words = [];
  let needsWrap = true;
  let lastUpdate = 0;
  const observer = new MutationObserver((records) => {
    if (records.some(record => !record.target.parentElement?.closest('svg') && record.target.nodeName !== 'svg')) needsWrap = true;
  });
  observer.observe(app, {childList: true, subtree: true});

  function wrapText() {
    observer.disconnect();
    const walker = document.createTreeWalker(app, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.textContent.trim() && !node.parentElement.closest('script, style, svg, canvas, .contrast-word, [data-nocontrast]')) nodes.push(node);
    }
    for (const node of nodes) {
      const fragment = document.createDocumentFragment();
      for (const token of node.textContent.split(/(\s+)/)) {
        if (!token.trim()) { fragment.append(token); continue; }
        const tokenElement = document.createElement('adaptive-word');
        tokenElement.style.whiteSpace = 'nowrap';
        for (const character of token) {
          const word = document.createElement('adaptive-letter');
          word.className = 'contrast-word';
          word.textContent = character;
          tokenElement.append(word);
        }
        fragment.append(tokenElement);
      }
      node.replaceWith(fragment);
    }
    words = [...app.querySelectorAll('.contrast-word')];
    needsWrap = false;
    observer.observe(app, {childList: true, subtree: true});
  }

  // Called by the scene right after each WebGL render, so the canvas is never read after it was cleared
  // (reading a cleared buffer gave a blank frame and made every letter flash dark for a tick).
  function update(now) {
    if (now - lastUpdate < 120 || document.hidden) return;
    lastUpdate = now;
    if (needsWrap) wrapText();
    // Copy during the same animation frame as WebGL rendering, before its buffer clears.
    context.clearRect(0, 0, sample.width, sample.height);
    context.drawImage(canvas, 0, 0, sample.width, sample.height);
    const bgPixels = context.getImageData(0, 0, sample.width, sample.height).data;
    let fgPixels = bgPixels;
    if (fgCanvas) {
      context.drawImage(fgCanvas, 0, 0, sample.width, sample.height);
      fgPixels = context.getImageData(0, 0, sample.width, sample.height).data;
    }
    const backgrounds = new Map();
    const bodyBg = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g)?.map(Number);
    const pageBase = bodyBg && (bodyBg[3] ?? 1) > 0.5 ? bodyBg.slice(0, 3) : [255, 255, 255];
    for (const word of words) {
      const pixels = word.closest('main') ? bgPixels : fgPixels;
      const rect = word.getBoundingClientRect();
      if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > innerHeight || rect.right < 0 || rect.left > innerWidth) continue;
      let layers = backgrounds.get(word.parentElement);
      if (!layers) {
        layers = [];
        for (let parent = word.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
          const color = getComputedStyle(parent).backgroundColor.match(/[\d.]+/g)?.map(Number);
          if (color && (color[3] ?? 1) > 0) layers.unshift(color);
        }
        backgrounds.set(word.parentElement, layers);
      }
      let dark = 0;
      for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.3, 0.6]) {
        const x = Math.max(0, Math.min(255, Math.floor((rect.left + rect.width * fx) / innerWidth * 256)));
        const y = Math.max(0, Math.min(159, Math.floor((rect.top + rect.height * fy) / innerHeight * 160)));
        const offset = (y * 256 + x) * 4;
        let rgb = pixels[offset + 3] > 127 ? [pixels[offset], pixels[offset + 1], pixels[offset + 2]] : pageBase;
        for (const layer of layers) {
          const alpha = layer[3] ?? 1;
          rgb = rgb.map((value, channel) => value * (1 - alpha) + layer[channel] * alpha);
        }
        const [r, g, b] = rgb;
        const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const orange = r > 100 && r > g * 1.3 && r > b * 1.5;
        if (orange || luminance < 0.53) dark++;
      }
      // hysteresis: flip only on a clear majority, and only once it has held for 4 samples (~0.5s),
      // so a swaying bottle, edges or noise never make letters blink
      const was = word.dataset.contrast, want = dark >= 5 ? '#fff' : dark <= 1 ? '#111' : (was || (dark >= 3 ? '#fff' : '#111'));
      if (!was) { word.dataset.contrast = want; word.style.setProperty('color', want, 'important'); continue; }
      if (want === was) { word._hold = 0; continue; }
      if ((word._hold = (word._hold || 0) + 1) < 4) continue;
      word._hold = 0;
      const color = want;
      {
        word.style.setProperty('color', color, 'important');
        word.dataset.contrast = color;
      }
    }
  }
  window.__afterRender = update;
}
if (document.readyState === "complete") initAdaptiveContrast();
else addEventListener("load", initAdaptiveContrast, {once: true});

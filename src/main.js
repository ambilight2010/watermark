const $ = id => document.getElementById(id);

const canvas = $('v');
const ctx = canvas.getContext('2d');
const wrapper = $('wrapper');
const vpContainer = $('vp-container');

const STORAGE_KEY = 'safemark_pro_v11';

const DEFAULTS = {
  t: '仅供业务办理使用',
  s: '60',
  o: '0.2',
  r: '-25',
  g: '2.5',
  c: '#000000',
  ft: '"Source Han Sans SC","Noto Sans SC","PingFang SC",sans-serif,system-ui,-apple-system',
  lay: 'local-grid',
};

let img = null;
let originalFileName = 'safemark';
let isDrawing = false;
let needsRedraw = false;

let target = { scale: 1, x: 0, y: 0 };
let current = { scale: 1, x: 0, y: 0 };
let isDragging = false;
let dragStart = { x: 0, y: 0 };
let animId = null;

function handleFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  originalFileName = file.name ? file.name.replace(/\.[^/.]+$/, '') : 'pasted_image';
  $('f').value = '';

  const url = URL.createObjectURL(file);
  const tempImg = new Image();
  tempImg.onload = () => {
    img = tempImg;
    URL.revokeObjectURL(url);
    $('welcome').style.display = 'none';
    wrapper.style.display = 'block';
    $('floatCtrl').style.opacity = '1';
    requestDraw();
    requestAnimationFrame(() => resetView(true));
  };
  tempImg.onerror = () => {
    alert('无法加载图片，请尝试其他文件。');
    URL.revokeObjectURL(url);
  };
  tempImg.src = url;
}

function requestDraw() {
  needsRedraw = true;
  if (!isDrawing && img) {
    isDrawing = true;
    requestAnimationFrame(draw);
  }
}

function draw() {
  if (!img) { isDrawing = false; return; }
  if (!needsRedraw) { isDrawing = false; return; }
  needsRedraw = false;

  // 限制导出画布大小以防崩溃，但保持足够清晰
  const MAX_CANVAS_SIZE = 8192;
  let dpr = window.devicePixelRatio || 1;
  let w = img.width;
  let h = img.height;
  
  if (w * dpr > MAX_CANVAS_SIZE || h * dpr > MAX_CANVAS_SIZE) {
    dpr = Math.min(MAX_CANVAS_SIZE / w, MAX_CANVAS_SIZE / h);
  }

  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.drawImage(img, 0, 0, w, h);

  const fs = parseInt($('s').value);
  ctx.font = `600 ${fs}px ${$('ft').value}`;
  ctx.fillStyle = $('c').value;
  ctx.globalAlpha = parseFloat($('o').value);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  const text = $('t').value || ' ';
  const tw = ctx.measureText(text).width;
  const gap = parseFloat($('g').value);
  const rad = parseInt($('r').value) * Math.PI / 180;
  const mode = $('lay').value;
  const isLocal = mode.startsWith('local');
  const isStagger = mode.includes('stagger');
  const stepX = Math.max(tw * gap, tw + 10);
  const stepY = Math.max(fs * gap * 3.5, fs * 2);

  if (!isLocal) {
    const diag = Math.sqrt(w ** 2 + h ** 2);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(rad);
    ctx.translate(-w / 2, -h / 2);
    for (let x = -diag / 2; x < w + diag / 2; x += stepX) {
      for (let y = -diag / 2; y < h + diag / 2; y += stepY) {
        const ox = (isStagger && Math.round(y / stepY) % 2 !== 0) ? stepX / 2 : 0;
        ctx.fillText(text, x + ox, y);
      }
    }
    ctx.restore();
  } else {
    for (let x = 0; x < w + stepX; x += stepX) {
      for (let y = 0; y < h + stepY; y += stepY) {
        const ox = (isStagger && Math.round(y / stepY) % 2 !== 0) ? stepX / 2 : 0;
        ctx.save();
        ctx.translate(x + ox, y);
        ctx.rotate(rad);
        ctx.fillText(text, 0, 0);
        ctx.restore();
      }
    }
  }

  if (needsRedraw) {
    requestAnimationFrame(draw);
  } else {
    isDrawing = false;
  }
}

function resetView(instant = false) {
  if (!img) return;
  const vw = vpContainer.clientWidth;
  const vh = vpContainer.clientHeight;
  const padding = 60;
  const r = Math.min((vw - padding) / img.width, (vh - padding) / img.height);
  target.scale = Math.min(r, 1);
  target.x = (vw - img.width * target.scale) / 2;
  target.y = (vh - img.height * target.scale) / 2;

  if (instant) {
    current = { ...target };
    wrapper.style.transform = `translate3d(${current.x}px, ${current.y}px, 0) scale(${current.scale})`;
  }
  startAnim();
}

function startAnim() {
  if (animId) return;

  function tick() {
    const lerp = 0.2;
    current.scale += (target.scale - current.scale) * lerp;
    current.x += (target.x - current.x) * lerp;
    current.y += (target.y - current.y) * lerp;

    if (
      Math.abs(target.scale - current.scale) > 0.0001 ||
      Math.abs(target.x - current.x) > 0.1 ||
      Math.abs(target.y - current.y) > 0.1
    ) {
      wrapper.style.transform = `translate3d(${current.x}px, ${current.y}px, 0) scale(${current.scale})`;
      animId = requestAnimationFrame(tick);
    } else {
      current = { ...target };
      wrapper.style.transform = `translate3d(${current.x}px, ${current.y}px, 0) scale(${current.scale})`;
      animId = null;
    }
  }
  animId = requestAnimationFrame(tick);
}

function getPos(e) {
  return e.touches
    ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
    : { x: e.clientX, y: e.clientY };
}

function onDragStart(e) {
  if (!img || e.button === 2) return;
  isDragging = true;
  const p = getPos(e);
  dragStart = { x: p.x - target.x, y: p.y - target.y };
}

function onDragMove(e) {
  if (!isDragging || !img) return;
  const p = getPos(e);
  target.x = p.x - dragStart.x;
  target.y = p.y - dragStart.y;
  startAnim();
}

function onDragEnd() {
  isDragging = false;
}

const preventDefaults = e => { e.preventDefault(); e.stopPropagation(); };
['dragenter', 'dragover', 'dragleave', 'drop'].forEach(ev =>
  vpContainer.addEventListener(ev, preventDefaults, false)
);
vpContainer.addEventListener('dragover', () => vpContainer.classList.add('drag-active'), false);
vpContainer.addEventListener('dragleave', () => vpContainer.classList.remove('drag-active'), false);
vpContainer.addEventListener('drop', e => {
  vpContainer.classList.remove('drag-active');
  if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
}, false);

// Paste Support
window.addEventListener('paste', e => {
  const items = (e.clipboardData || e.originalEvent.clipboardData).items;
  for (let item of items) {
    if (item.type.indexOf('image') !== -1) {
      handleFile(item.getAsFile());
      break;
    }
  }
});

vpContainer.addEventListener('mousedown', onDragStart);
window.addEventListener('mousemove', onDragMove);
window.addEventListener('mouseup', onDragEnd);

vpContainer.addEventListener('touchstart', onDragStart, { passive: true });
window.addEventListener('touchmove', onDragMove, { passive: false });
window.addEventListener('touchend', onDragEnd);

$('z-in').addEventListener('click', e => { e.preventDefault(); if (!img) return; target.scale *= 1.25; startAnim(); });
$('z-out').addEventListener('click', e => { e.preventDefault(); if (!img) return; target.scale /= 1.25; startAnim(); });
$('z-reset').addEventListener('click', e => { e.preventDefault(); resetView(); });

$('resetBtn').addEventListener('click', e => {
  e.preventDefault();
  if (!confirm('确定要重置所有参数吗？')) return;
  localStorage.removeItem(STORAGE_KEY);
  Object.keys(DEFAULTS).forEach(k => { if ($(k)) $(k).value = DEFAULTS[k]; });
  refresh(false);
});

function refresh(save = true) {
  ['s', 'o', 'r', 'g'].forEach(k => {
    const valEl = $(`v-${k}`);
    if (valEl) valEl.innerText = $(k).value;
  });
  if (save) {
    const data = {};
    Object.keys(DEFAULTS).forEach(k => data[k] = $(k).value);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
  }
  requestDraw();
}

['t', 's', 'o', 'r', 'g', 'c', 'ft', 'lay'].forEach(id => {
  const el = $(id);
  if (el) el.addEventListener('input', () => refresh(true));
});

$('f').addEventListener('change', e => {
  if (e.target.files.length) handleFile(e.target.files[0]);
});

$('d').addEventListener('click', async e => {
  e.preventDefault();
  if (!img) return;
  
  const btn = $('d');
  const originalText = btn.innerText;
  btn.innerText = '正在生成...';
  btn.disabled = true;

  try {
    // 确保画布是最新的
    needsRedraw = true;
    draw();

    canvas.toBlob(blob => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = `${originalFileName}_watermarked.png`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      
      btn.innerText = '保存成功！';
      setTimeout(() => {
        btn.innerText = originalText;
        btn.disabled = false;
      }, 1500);
    }, 'image/png', 1.0);
  } catch (err) {
    console.error(err);
    alert('保存失败，请重试。');
    btn.innerText = originalText;
    btn.disabled = false;
  }
});

const ro = new ResizeObserver(() => { if (img) resetView(); });
ro.observe(vpContainer);

const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
const config = { ...DEFAULTS, ...saved };
Object.keys(config).forEach(k => { if ($(k)) $(k).value = config[k]; });
refresh(false);

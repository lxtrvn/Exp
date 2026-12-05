
const overlayHost = document.createElement('div');
overlayHost.setAttribute('data-overlay-host', '');
overlayHost.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
const overlayShadow = overlayHost.attachShadow({ mode: 'open' });
const overlayStyle = document.createElement('style');
overlayStyle.textContent = `
  :host { all: initial; pointer-events: none; }
  @keyframes marching-ants {
    0% { stroke-dashoffset: 0; }
    100% { stroke-dashoffset: -12px; }
  }
  .selection-overlay {
    position: fixed;
    pointer-events: none;
  }
  .selection-overlay rect {
    fill: none;
    stroke-width: 3;
    stroke-dasharray: 8 4;
    transition: opacity 0.3s ease-out;
  }
  .selection-overlay.element rect { stroke: #3b82f6; }
  .selection-overlay.component rect { stroke: #93c5fd; }
  .selection-overlay.animated rect {
    animation: marching-ants 0.8s linear infinite;
  }
  .selection-overlay {
    transition: opacity 0.15s ease-out;
  }
  @keyframes marching-stripe {
    to { background-position: 12px 0; }
  }
  @keyframes marching-stripe-vertical {
    to { background-position: 0 12px; }
  }
  .move-drop-indicator {
    position: fixed;
    pointer-events: none;
    background: #3b82f6;
    border-radius: 2px;
    transition: top 0.1s ease-out, left 0.1s ease-out;
  }
  .move-drop-indicator.pending {
    background-color: transparent;
    background-image: repeating-linear-gradient(90deg, #3b82f6 0 8px, transparent 8px 12px);
    animation: marching-stripe 0.8s linear infinite;
  }
  .move-drop-indicator.pending.vertical {
    background-image: repeating-linear-gradient(180deg, #3b82f6 0 8px, transparent 8px 12px);
    animation-name: marching-stripe-vertical;
  }
  .drop-target-highlight {
    position: fixed;
    pointer-events: none;
    border: 2px dashed #3b82f6;
    border-radius: 4px;
    background: rgba(59, 130, 246, 0.05);
    transition: all 0.1s ease-out;
  }
  .selection-overlay.hover rect {
    stroke: #3b82f6;
    opacity: 0.5;
  }
  .selection-overlay.peer rect,
  .selection-overlay.turn-ants rect {
    stroke: var(--author-bg, #3b82f6);
  }
  .selection-overlay.frozen rect {
    stroke: #a1a1aa;
  }
  .move-handle {
    position: fixed;
    width: 16px;
    height: 24px;
    margin: -12px 0 0 -16px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #3b82f6;
    opacity: 0.7;
    cursor: grab;
    pointer-events: auto;
    z-index: 2;
    touch-action: none;
    transition: opacity 0.12s ease-out;
  }
  .move-handle:hover { opacity: 1; }
  .move-handle:active { cursor: grabbing; }
  .move-handle.pending-edit { opacity: 0.25; cursor: not-allowed; }
  .move-handle svg {
    width: 8px;
    height: 12px;
    display: block;
  }
  .overlay-pill {
    position: fixed;
    display: flex;
    pointer-events: none;
    z-index: 1;
    gap: 6px;
    align-items: center;
    max-width: 220px;
    height: 22px;
    padding: 0 8px 0 3px;
    border-radius: 11px;
    background: var(--author-bg, #3b82f6);
    color: #fff;
    font: 11px/1 -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  }
  .overlay-pill-avatar {
    position: relative;
    width: 16px;
    height: 16px;
    flex: none;
    border-radius: 50%;
    overflow: hidden;
    background: rgba(0, 0, 0, 0.22);
  }
  .overlay-pill-avatar-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .overlay-pill-avatar-fallback {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 600;
    font-size: 10px;
  }
  .overlay-pill-text {
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    direction: rtl;
    text-align: left;
  }
  .overlay-pill-text.placeholder {
    font-style: italic;
    opacity: 0.85;
  }
`;
overlayShadow.appendChild(overlayStyle);
document.body.appendChild(overlayHost);

function getBippy() {
  return window.__puttyBippy || null;
}

const RECONCILER_INTERNAL_NAMES = {
  ErrorBoundary: 1,
  Bridge: 1,
  Provider: 1,
  FiberProvider: 1,
  CanvasImpl: 1,
  Canvas: 1,
  StageWrap: 1,
  Stage: 1,
  Layer: 1,
  FastLayer: 1,
};

function userCompositeName(f, isCompositeFiber, getDisplayName) {
  if (!isCompositeFiber(f)) return null;
  const name = getDisplayName(f.type);
  if (
    name &&
    !name.startsWith('_') &&
    /^[A-Z]/.test(name) &&
    !RECONCILER_INTERNAL_NAMES[name]
  ) {
    return name;
  }
  return null;
}

function getComponentNames(element) {
  const bippy = getBippy();
  if (!bippy) return [];
  const { traverseFiber, isCompositeFiber, getDisplayName } = bippy;
  const st = element && element.__puttySceneTarget;
  const sceneFiber = st ? st.getFiber() : null;
  const domFiber = st ? getDomFiberSync(st.canvas) : getDomFiberSync(element);
  const components = [];
  const collect = (startFiber) => {
    if (!startFiber) return;
    traverseFiber(startFiber, (f) => {
      if (components.length >= 3) return true;
      const name = userCompositeName(f, isCompositeFiber, getDisplayName);
      if (name && components.indexOf(name) === -1) components.push(name);
      return false;
    }, true);
  };
  collect(sceneFiber);
  if (components.length < 3) collect(domFiber);
  return components;
}

function summarizeInstancePropsJsx(props) {
  if (!props || typeof props !== 'object') return '';
  const parts = [];
  for (const k of Object.keys(props)) {
    if (k === 'children' || k === 'puttysrc' || parts.length >= 4) continue;
    const v = props[k];
    const t = typeof v;
    if (t === 'string') {
      parts.push(k + '=' + JSON.stringify(v.length > 30 ? v.slice(0, 29) + '…' : v));
    } else if (t === 'number' || t === 'boolean') {
      parts.push(k + '={' + v + '}');
    }
  }
  return parts.join(' ');
}

function getInstanceInfo(element) {
  const bippy = getBippy();
  if (!bippy) return null;
  const { traverseFiber, isCompositeFiber, getDisplayName } = bippy;
  const st = element && element.__puttySceneTarget;
  const resolveFrom = (fiber) => {
    if (!fiber) return null;

    let comp = null;
    traverseFiber(fiber, (f) => {
      if (userCompositeName(f, isCompositeFiber, getDisplayName)) {
        comp = f;
        return true;
      }
      return false;
    }, true);

    let keyed = fiber;
    let kguard = 0;
    while (keyed && keyed.key == null && kguard < 10000) {
      if (comp && keyed === comp.return) { keyed = null; break; }
      keyed = keyed.return;
      kguard++;
    }
    const keyedFiber = keyed && keyed.key != null ? keyed : null;
    const keyedIsHost = keyedFiber ? !isCompositeFiber(keyedFiber) : false;

    let key = null;
    let index = null;
    let listSize = 0;
    if (keyedFiber && keyedFiber.return) {
      key = String(keyedFiber.key);
      let c = keyedFiber.return.child;
      let n = 0;
      let sguard = 0;
      while (c && sguard < 100000) {
        if (c.key != null) {
          if (c === keyedFiber) index = n;
          n++;
        }
        c = c.sibling;
        sguard++;
      }
      listSize = n;
    }

    let count = 0;
    if (comp) {
      let root = comp;
      let guard = 0;
      while (root.return && guard < 10000) {
        root = root.return;
        guard++;
      }
      traverseFiber(root, (f) => {
        if (f.type === comp.type) count++;
        return false;
      });
    }

    const listed = keyedFiber && listSize > 1 && index != null;
    const multiUse = comp && count > 1;
    if (!listed && !multiUse) return null;

    let componentName;
    if (keyedIsHost) {
      componentName = typeof keyedFiber.type === 'string'
        ? keyedFiber.type
        : (element.tagName ? element.tagName.toLowerCase() : 'element');
    } else if (comp) {
      componentName = getDisplayName(comp.type);
    } else {
      componentName = element.tagName ? element.tagName.toLowerCase() : 'element';
    }

    return {
      component: componentName,
      count: listed ? listSize : count,
      props: keyedIsHost || !comp ? '' : summarizeInstancePropsJsx(comp.memoizedProps),
      key: listed ? key : null,
      index: listed ? index : null,
    };
  };

  if (st) {
    return resolveFrom(st.getFiber()) || resolveFrom(getDomFiberSync(st.canvas));
  }
  return resolveFrom(getDomFiberSync(element));
}

function getClassName(el) {
  const cn = el.className;
  if (typeof cn === 'string') return cn;
  if (cn && typeof cn.baseVal === 'string') return cn.baseVal;
  return '';
}

const MAX_CAPTURE_DEPTH = 2;
function applyDepthCap(root, maxDepth) {
  capChildren(root, 0, maxDepth);
}
function capChildren(node, currentDepth, maxDepth) {
  const children = node.children;
  const count = children.length;
  if (count === 0) return;
  if (currentDepth >= maxDepth) {
    const childArray = [];
    for (let i = 0; i < count; i++) childArray.push(children[i]);
    for (const child of childArray) node.removeChild(child);
    const placeholder = node.ownerDocument.createComment(
      ' omitted ' + count + ' descendant element' + (count === 1 ? '' : 's') + ' '
    );
    node.appendChild(placeholder);
    return;
  }
  const childArray = [];
  for (let i = 0; i < count; i++) childArray.push(children[i]);
  for (const child of childArray) {
    capChildren(child, currentDepth + 1, maxDepth);
  }
}


// Prevents invalid selectors from third-party IDs (such as Blockly) from throwing.
(function hardenQuerySelector() {
  [Document.prototype, Element.prototype, DocumentFragment.prototype].forEach(function (proto) {
    var origQuery = proto.querySelector;
    proto.querySelector = function (s) {
      try { return origQuery.call(this, s); } catch (e) { return null; }
    };
    var origQueryAll = proto.querySelectorAll;
    proto.querySelectorAll = function (s) {
      try { return origQueryAll.call(this, s); } catch (e) { return []; }
    };
  });
})();

var MAX_ATTRIBUTE_VALUE_LENGTH = 200;
function capAttributeValues(html) {
  if (!html) return html;
  return html.replace(/([^\s"'>/=]+)="([^"]*)"/g, function (whole, name, value) {
    return value.length > MAX_ATTRIBUTE_VALUE_LENGTH
      ? name + '="' + value.slice(0, MAX_ATTRIBUTE_VALUE_LENGTH) + '..."'
      : whole;
  });
}

function getCssSelector(el) {
  if (!(el instanceof Element)) return '';
  const path = [];
  let current = el;
  while (current && current.nodeType === Node.ELEMENT_NODE) {
    let selector = current.nodeName.toLowerCase();
    if (current.id) {
      selector += '#' + (window.CSS && CSS.escape ? CSS.escape(current.id) : current.id);
      path.unshift(selector);
      break;
    } else {
      let sib = current.previousElementSibling;
      let nth = 1;
      while (sib) {
        if (sib.nodeName.toLowerCase() === selector) nth++;
        sib = sib.previousElementSibling;
      }
      if (nth !== 1) selector += ':nth-of-type(' + nth + ')';
    }
    path.unshift(selector);
    current = current.parentElement;
  }
  return path.join(' > ');
}

let trackedOverlays = [];
let trackingFrame = null;

let peerSelections = [];


// Restricts selector interpolation to digits and a colon.
const SOURCE_REF_RE = /^\d+:\d+$/;

const sourceRefMatches = new Map();
let sourceRefObserver = null;

function scanSourceRef(src) {
  if (!sourceRefObserver) {
    sourceRefObserver = new MutationObserver(function () { sourceRefMatches.clear(); });
    sourceRefObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributeFilter: ['puttysrc'],
    });
  }
  const matches = document.querySelectorAll('[puttysrc="' + src + '"]');
  sourceRefMatches.set(src, matches);
  return matches;
}

function resolveSourceRef(ref) {
  if (!ref || !SOURCE_REF_RE.test(ref.src || '')) return null;
  const matches = sourceRefMatches.get(ref.src) || scanSourceRef(ref.src);
  const node = matches[ref.nth] || null;
  if (node && !node.isConnected) return scanSourceRef(ref.src)[ref.nth] || null;
  return node;
}


const SELECTION_PADDING = 5;
const HOVER_BAND = 8;

function selectionBox(element) {
  const rect = element.getBoundingClientRect();
  const isFullPage = element === document.body ||
                     element === document.documentElement ||
                     (rect.width >= window.innerWidth - 10 && rect.height >= window.innerHeight - 10);
  if (isFullPage) {
    return {
      x: SELECTION_PADDING,
      y: SELECTION_PADDING,
      width: window.innerWidth - SELECTION_PADDING * 2,
      height: window.innerHeight - SELECTION_PADDING * 2,
    };
  }
  return {
    x: rect.left - SELECTION_PADDING,
    y: rect.top - SELECTION_PADDING,
    width: rect.width + SELECTION_PADDING * 2,
    height: rect.height + SELECTION_PADDING * 2,
  };
}

function buildSelectionSvg(className) {
  const strokeWidth = 3;
  const borderRadius = 8;

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', className);

  const svgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  svgRect.setAttribute('x', strokeWidth / 2);
  svgRect.setAttribute('y', strokeWidth / 2);
  svgRect.setAttribute('rx', borderRadius);
  svgRect.setAttribute('ry', borderRadius);

  svg.appendChild(svgRect);
  overlayShadow.appendChild(svg);
  return svg;
}

function placeSelectionSvg(svg, element) {
  return placeSelectionSvgAt(svg, selectionBox(element));
}

function placeSelectionSvgAt(svg, box) {
  const strokeWidth = 3;

  svg.style.position = 'fixed';

  svg.style.left = `${box.x}px`;
  svg.style.top = `${box.y}px`;
  svg.style.width = `${box.width}px`;
  svg.style.height = `${box.height}px`;

  const svgRect = svg.querySelector('rect');
  if (svgRect) {
    svgRect.setAttribute('width', box.width - strokeWidth);
    svgRect.setAttribute('height', box.height - strokeWidth);
  }
  return box;
}

function updateOverlayPosition(entry) {
  const { selector, svg } = entry;
  if (entry.turn) {
    const target =
      (selector ? document.querySelector(selector) : null) || document.body;
    svg.style.display = '';
    entry.box = placeSelectionSvg(svg, target);
    return true;
  }
  const tracked = selector ? selectionEntryFor(selector) : null;
  const reanchored =
    tracked && !tracked.detached && tracked.element && tracked.element.isConnected
      ? tracked.element
      : null;
  const live =
    entry.element && entry.element.isConnected ? entry.element : reanchored;
  if (live) {
    entry.element = live;
    entry.frozenBox = null;
    svg.style.display = '';
    entry.box = placeSelectionSvg(svg, live);
    return true;
  }
  if (!entry.box) {
    svg.style.display = 'none';
    return true;
  }
  if (!entry.frozenBox) {
    // Stores frozenBox in document coordinates so fixed overlays scroll with the page.
    entry.frozenBox = {
      x: entry.box.x + window.scrollX,
      y: entry.box.y + window.scrollY,
      width: entry.box.width,
      height: entry.box.height,
    };
  }
  svg.style.display = '';
  placeSelectionSvgAt(svg, {
    x: entry.frozenBox.x - window.scrollX,
    y: entry.frozenBox.y - window.scrollY,
    width: entry.frozenBox.width,
    height: entry.frozenBox.height,
  });
  return true;
}

function updatePeerSelections() {
  for (const entry of peerSelections) {
    const element = entry.anchor && entry.anchor.kind === 'page'
      ? document.body
      : resolveSourceRef(entry.anchor && entry.anchor.ref);
    if (!element) {
      entry.svg.style.display = 'none';
      continue;
    }
    entry.svg.style.display = '';
    entry.box = placeSelectionSvg(entry.svg, element);
  }
}

function updateMoveIndicator() {
  if (!moveIndicatorEl || !moveIndicatorParams) return;
  const container = document.querySelector(moveIndicatorParams.containerSelector);
  if (!container) {
    moveIndicatorEl.style.display = 'none';
    return;
  }
  const children = Array.from(container.children).filter(child => {
    const style = getComputedStyle(child);
    return style.display !== 'none' && style.position !== 'absolute' && style.position !== 'fixed';
  });
  positionDropIndicator(moveIndicatorEl, children, moveIndicatorParams.insertIndex, container);
}

let frozenOutlines = [];

function updateFrozenOutlines() {
  for (const entry of frozenOutlines) {
    if (!entry.element.isConnected) {
      entry.svg.style.display = 'none';
      continue;
    }
    entry.svg.style.display = '';
    placeSelectionSvg(entry.svg, entry.element);
  }
}

window.__puttyOutlineFrozen = function (element) {
  const entry = { element, svg: buildSelectionSvg('selection-overlay frozen animated') };
  frozenOutlines.push(entry);
  placeSelectionSvg(entry.svg, element);
  if (!trackingFrame) {
    trackingFrame = requestAnimationFrame(trackOverlays);
  }
  return function () {
    entry.svg.remove();
    frozenOutlines = frozenOutlines.filter(e => e !== entry);
  };
};

function trackOverlays() {
  trackedOverlays.forEach(entry => updateOverlayPosition(entry));
  updatePeerSelections();
  updateFrozenOutlines();
  updateMoveIndicator();
  updateMoveHandle();
  updatePillOverlay();
  // Keeps looping while hoveredPillEntry is set so removed entries clear the pill.
  if (trackedOverlays.length > 0 || peerSelections.length > 0 || frozenOutlines.length > 0 || moveIndicatorEl || moveHandleEl || hoveredPillEntry) {
    trackingFrame = requestAnimationFrame(trackOverlays);
  } else {
    trackingFrame = null;
  }
}

function createSelectionSvg(element, style) {
  const selector = getCssSelector(element);
  const svg = buildSelectionSvg(`selection-overlay ${style}`);

  const entry = { selector, element, svg, style, turn: false, working: false };
  updateOverlayPosition(entry);
  trackedOverlays.push(entry);

  if (!trackingFrame) {
    trackingFrame = requestAnimationFrame(trackOverlays);
  }

  return svg;
}

function applyTurnAntsStyle(entry, working, color, pill) {
  entry.working = !!working;
  entry.pill = pill || null;
  entry.svg.setAttribute('class', 'selection-overlay turn-ants' + (entry.working ? ' animated' : ''));
  if (color && color.bg) entry.svg.style.setProperty('--author-bg', color.bg);
  else entry.svg.style.removeProperty('--author-bg');
}

function createTurnAntsOverlay(element, working, color, pill) {
  const selector = getCssSelector(element);
  const existing = trackedOverlays.find(e => e.selector === selector && !e.turn);
  if (existing) {
    existing.style = 'turn-ants';
    existing.turn = true;
    existing.element = null;
    applyTurnAntsStyle(existing, working, color, pill);
    return;
  }
  trackedOverlays = trackedOverlays.filter(entry => {
    if (entry.selector === selector) {
      entry.svg.remove();
      return false;
    }
    return true;
  });
  const entry = {
    selector,
    svg: buildSelectionSvg('selection-overlay turn-ants'),
    style: 'turn-ants',
    turn: true,
    working: false,
    pill: null,
    box: null,
  };
  applyTurnAntsStyle(entry, working, color, pill);
  updateOverlayPosition(entry);
  trackedOverlays.push(entry);
  if (!trackingFrame) {
    trackingFrame = requestAnimationFrame(trackOverlays);
  }
}

function applyPeerSelections(list) {
  const incoming = Array.isArray(list) ? list : [];
  const kept = [];
  const seen = {};
  for (const sel of incoming) {
    if (!sel || typeof sel.id !== 'string' || seen[sel.id]) continue;
    const anchor = sel.anchor;
    if (!anchor) continue;
    if (anchor.kind === 'element' &&
        (!anchor.ref || !SOURCE_REF_RE.test(anchor.ref.src || ''))) continue;
    if (anchor.kind !== 'element' && anchor.kind !== 'page') continue;
    seen[sel.id] = true;
    let entry = peerSelections.find(e => e.id === sel.id);
    if (!entry) {
      entry = {
        id: sel.id,
        anchor: null,
        svg: buildSelectionSvg('selection-overlay peer'),
        pill: null,
        box: null,
      };
    }
    entry.anchor = anchor.kind === 'element'
      ? { kind: 'element', ref: { src: anchor.ref.src, nth: Number(anchor.ref.nth) || 0 } }
      : { kind: 'page' };
    const bg = (sel.color && sel.color.bg) || '#3b82f6';
    entry.svg.style.setProperty('--author-bg', bg);
    entry.pill = sel.pill || null;
    kept.push(entry);
  }
  for (const entry of peerSelections) {
    if (kept.indexOf(entry) !== -1) continue;
    entry.svg.remove();
  }
  peerSelections = kept;
  updatePeerSelections();
  if (peerSelections.length > 0 && !trackingFrame) {
    trackingFrame = requestAnimationFrame(trackOverlays);
  }
}

function inHoverBand(px, py, box) {
  if (px < box.x - HOVER_BAND || px > box.x + box.width + HOVER_BAND) return false;
  if (py < box.y - HOVER_BAND || py > box.y + box.height + HOVER_BAND) return false;
  const insideCore =
    px > box.x + HOVER_BAND && px < box.x + box.width - HOVER_BAND &&
    py > box.y + HOVER_BAND && py < box.y + box.height - HOVER_BAND;
  return !insideCore;
}

function findHoveredEntry(px, py) {
  let winner = null;
  let winnerArea = Infinity;
  for (const entry of trackedOverlays) {
    if (!entry.turn || !entry.box || !inHoverBand(px, py, entry.box)) continue;
    const area = entry.box.width * entry.box.height;
    if (area < winnerArea) { winner = entry; winnerArea = area; }
  }
  for (const entry of peerSelections) {
    if (entry.svg.style.display === 'none' || !entry.box || !inHoverBand(px, py, entry.box)) continue;
    const area = entry.box.width * entry.box.height;
    if (area < winnerArea) { winner = entry; winnerArea = area; }
  }
  return winner;
}

let pillEl = null;

let pillPhotoFailed = null;
let pointerX = 0;
let pointerY = 0;

function positionAtPointer(el) {
  const margin = 6;
  const rect = el.getBoundingClientRect();
  let left = pointerX + 14;
  if (left + rect.width + margin > window.innerWidth) {
    left = pointerX - 14 - rect.width;
  }
  let top = pointerY + 14;
  if (top + rect.height + margin > window.innerHeight) {
    top = pointerY - 14 - rect.height;
  }
  el.style.left = Math.max(margin, left) + 'px';
  el.style.top = Math.max(margin, top) + 'px';
}

let hoveredPillEntry = null;

function buildPill() {
  const root = document.createElement('div');
  root.className = 'overlay-pill';
  root.style.display = 'none';
  const avatar = document.createElement('div');
  avatar.className = 'overlay-pill-avatar';
  const img = document.createElement('img');
  img.className = 'overlay-pill-avatar-img';
  const fallback = document.createElement('div');
  fallback.className = 'overlay-pill-avatar-fallback';
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', () => {
    pillPhotoFailed = img.getAttribute('src');
    img.removeAttribute('src');
    img.style.display = 'none';
    fallback.style.display = '';
  });
  avatar.appendChild(img);
  avatar.appendChild(fallback);
  const textWrap = document.createElement('div');
  textWrap.className = 'overlay-pill-text';
  const textEl = document.createElement('bdi');
  textEl.dir = 'ltr';
  textWrap.appendChild(textEl);
  root.appendChild(avatar);
  root.appendChild(textWrap);
  overlayShadow.appendChild(root);
  return { root, img, fallback, textWrap, textEl };
}

function hidePill() {
  if (pillEl) pillEl.root.style.display = 'none';
  pillPhotoFailed = null;
}

function renderPill(entry) {
  const pill = entry.pill;
  if (!pill) {
    hidePill();
    return;
  }
  if (!pillEl) pillEl = buildPill();
  const placeholder = !pill.text;
  pillEl.textEl.textContent = placeholder ? 'Prompting…' : pill.text;
  pillEl.textWrap.className = placeholder
    ? 'overlay-pill-text placeholder'
    : 'overlay-pill-text';
  pillEl.fallback.textContent = pill.name ? pill.name.trim().charAt(0).toUpperCase() : '?';
  pillEl.img.alt = pill.name || '';
  if (pill.avatar && pill.avatar !== pillPhotoFailed) {
    if (pillEl.img.getAttribute('src') !== pill.avatar) pillEl.img.src = pill.avatar;
    pillEl.img.style.display = '';
    pillEl.fallback.style.display = 'none';
  } else {
    pillEl.img.removeAttribute('src');
    pillEl.img.style.display = 'none';
    pillEl.fallback.style.display = '';
  }
  const accent = entry.svg.style.getPropertyValue('--author-bg') || '#3b82f6';
  pillEl.root.style.setProperty('--author-bg', accent);
  pillEl.root.style.display = '';
  positionAtPointer(pillEl.root);
}

function updatePillOverlay() {
  if (!hoveredPillEntry) return;
  const stillLive = trackedOverlays.indexOf(hoveredPillEntry) !== -1 ||
    (peerSelections.indexOf(hoveredPillEntry) !== -1 && hoveredPillEntry.svg.style.display !== 'none');
  if (!stillLive) {
    hoveredPillEntry = null;
    hidePill();
    return;
  }
  renderPill(hoveredPillEntry);
}

window.addEventListener('mousemove', (e) => {
  pointerX = e.clientX;
  pointerY = e.clientY;
  const entry = findHoveredEntry(e.clientX, e.clientY);
  hoveredPillEntry = entry && entry.pill ? entry : null;
  if (hoveredPillEntry) renderPill(hoveredPillEntry);
  else hidePill();
}, { passive: true });

document.addEventListener('mouseleave', () => {
  hoveredPillEntry = null;
  hidePill();
});

let rightClickEnabled = false;
let hostShortcutsEnabled = false;

document.addEventListener('contextmenu', (e) => {
  if (!rightClickEnabled) return;
  e.preventDefault();
  e.stopPropagation();
  const target = pickTargetOf(e);
  if (!target) return;
  revertEdit();
  cleanupMove();
  sendElementInfo(target, e.clientX, e.clientY, e.shiftKey);
});

document.addEventListener('pointerdown', (e) => {
  const session = activeEditSession();
  if (session) {
    session.pointerInside =
      e.button === 0 && !e.shiftKey && session.element.contains(e.target);
  }
}, true);

document.addEventListener('click', (e) => {
  if (e.shiftKey && rightClickEnabled) {
    e.preventDefault();
    e.stopPropagation();
    const target = pickTargetOf(e);
    if (target) sendElementInfo(target, e.clientX, e.clientY, true);
    return;
  }
  const session = activeEditSession();
  if (session && session.pointerInside) {
    session.pointerInside = false;
    return;
  }
  if (session) cancelEdit();
  window.parent.postMessage({ type: 'PREVIEW_CLICK_ANYWHERE' }, '*');
});

window.addEventListener('keydown', (e) => {
  if (!hostShortcutsEnabled) return;
  if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.repeat) {
    const code = e.code;
    if (
      code === 'Digit1' ||
      code === 'Digit2' ||
      code === 'Digit3' ||
      code === 'BracketLeft' ||
      code === 'BracketRight' ||
      code === 'KeyR'
    ) {
      e.preventDefault();
      e.stopPropagation();
      window.parent.postMessage(
        {
          type: "PREVIEW_HOST_SHORTCUT",
          code,
          altKey: true,
          ctrlKey: false,
          metaKey: false,
          shiftKey: false,
        },
        '*'
      );
    }
  }
}, true);

window.addEventListener('keydown', (e) => {
  if (
    hostShortcutsEnabled &&
    !e.defaultPrevented &&
    e.key === 'Escape' &&
    !e.altKey &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.shiftKey &&
    !activeEditSession() &&
    !moveState
  ) {
    // Defers to a macrotask so app keydown listeners can call preventDefault() first.
    setTimeout(() => {
      if (e.defaultPrevented || !hostShortcutsEnabled || activeEditSession() || moveState) return;
      window.parent.postMessage({ type: "PREVIEW_HOST_ESCAPE" }, '*');
    }, 0);
  }
}, false);


const MAX_ARG_CHARS = 2048;
const MAX_ERROR_CHARS = 8192;
const USER_STACK_FRAME_RE = /\buser\.jsx:\d+:\d+/;
const MAX_SYNTHETIC_STACK_FRAMES = 6;
const SYNTHETIC_STACK_LIMIT = 25;
const LOOP_GUARD_RE = /Loop ran longer than \d+ms; it may never end \(line (\d+)\)/;

function capPreviewText(text, max, noun) {
  if (text.length <= max) return text;
  const marker = '[omitted: the rest of a ' + text.length + ' chars ' + noun + ']';
  return text.slice(0, Math.max(0, max - marker.length)) + marker;
}

function capPreviewField(value, noun) {
  return value == null ? null : capPreviewText(String(value), MAX_ARG_CHARS, noun);
}

function isOpaqueScriptErrorEvent(event) {
  return (
    !event.error &&
    !event.filename &&
    !event.lineno &&
    !event.colno &&
    event.message === 'Script error.'
  );
}

function errorMessageForReport(err) {
  if (err instanceof Error) return String(err);
  if (err !== null && typeof err === 'object' && err.message != null) {
    const name = typeof err.name === 'string' && err.name ? err.name : '';
    const msg = String(err.message);
    return name && !msg.startsWith(name + ':') ? name + ': ' + msg : msg;
  }
  return String(err);
}

function postReportedError(err) {
  const isObj = err !== null && typeof err === 'object';
  window.parent.postMessage({
    type: "PREVIEW_ERROR",
    message: capPreviewField(errorMessageForReport(err), 'message'),
    source: null,
    lineno: 0,
    colno: 0,
    stack: isObj && err.stack != null ? capPreviewField(err.stack, 'stack') : null,
    hookGuard: isObj && typeof err.__puttyHookGuard === 'string' ? err.__puttyHookGuard : null,
  }, '*');
}

function suppressErrorEvent(event) {
  if (typeof event.stopImmediatePropagation === 'function') {
    event.stopImmediatePropagation();
  }
  if (typeof event.preventDefault === 'function') {
    event.preventDefault();
  }
}

let onReportErrorEvent = null;
let pendingOpaqueSuppressCount = 0;
let suppressOpaqueScriptErrorUntil = 0;

const nativeReportError =
  typeof window.__puttyNativeReportError === 'function'
    ? window.__puttyNativeReportError
    : null;

if (nativeReportError) {
  window.__puttyReportErrorHandler = (err) => {
    let sawErrorEvent = false;
    let postedFromErrorEvent = false;
    const prevHandler = onReportErrorEvent;
    onReportErrorEvent = (event) => {
      sawErrorEvent = true;
      if (isOpaqueScriptErrorEvent(event)) {
        suppressErrorEvent(event);
        return 'suppress';
      }
      postedFromErrorEvent = true;
      return 'forward';
    };
    try {
      nativeReportError(err);
    } finally {
      onReportErrorEvent = prevHandler;
    }
    if (!postedFromErrorEvent) {
      postReportedError(err);
      if (!sawErrorEvent) {
        pendingOpaqueSuppressCount++;
        suppressOpaqueScriptErrorUntil = Date.now() + 50;
      }
    }
  };
}

window.addEventListener('error', (event) => {
  if (onReportErrorEvent !== null) {
    if (onReportErrorEvent(event) === 'suppress') return;
  } else if (
    pendingOpaqueSuppressCount > 0 &&
    isOpaqueScriptErrorEvent(event)
  ) {
    if (Date.now() <= suppressOpaqueScriptErrorUntil) {
      pendingOpaqueSuppressCount--;
      suppressErrorEvent(event);
      return;
    }
    pendingOpaqueSuppressCount = 0;
  }
  window.parent.postMessage({
    type: "PREVIEW_ERROR",
    message: capPreviewField(event.message, 'message'),
    source: event.filename,
    lineno: event.lineno,
    colno: event.colno,
    stack: event.error ? capPreviewField(event.error.stack, 'stack') : null,
    // Copies custom __puttyHookGuard onto a plain field because structured clone drops Error properties.
    hookGuard: event.error && event.error.__puttyHookGuard ? event.error.__puttyHookGuard : null,
  }, '*');
});

window.addEventListener('unhandledrejection', (event) => {
  window.parent.postMessage({
    type: "PREVIEW_ERROR",
    message: capPreviewField(event.reason ? event.reason.message || String(event.reason) : 'Unhandled Rejection', 'message'),
    stack: event.reason ? capPreviewField(event.reason.stack, 'stack') : null,
    hookGuard: event.reason && event.reason.__puttyHookGuard ? event.reason.__puttyHookGuard : null,
  }, '*');
});

function serializeConsoleArg(a) {
  // Serializes Errors manually because JSON.stringify drops non-enumerable message and stack properties.
  if (a instanceof Error) {
    const text = String(a);
    if (!a.stack) return text;
    return a.stack.startsWith(text) ? a.stack : text + '\n' + a.stack;
  }
  if (typeof a === 'object') {
    try { return JSON.stringify(a); }
    catch { return String(a); }
  }
  return String(a);
}

function formatConsoleSpecifier(spec, val) {
  if (spec === 'd' || spec === 'i') {
    return typeof val === 'symbol' ? 'NaN' : String(parseInt(val, 10));
  }
  if (spec === 'f') {
    return typeof val === 'symbol' ? 'NaN' : String(parseFloat(val));
  }
  return capPreviewText(String(serializeConsoleArg(val)), MAX_ARG_CHARS, 'argument');
}

function stringifyConsoleArgs(args) {
  if (args.length === 0) return '';
  if (args.length > 1 && typeof args[0] === 'string') {
    let argIdx = 1;
    const fmt = capPreviewText(args[0], MAX_ARG_CHARS, 'argument');
    const formatted = fmt.replace(/%([%soOdif])/g, (match, spec) => {
      if (spec === '%') return '%';
      if (argIdx >= args.length) return match;
      return formatConsoleSpecifier(spec, args[argIdx++]);
    });
    const parts = [formatted];
    for (; argIdx < args.length; argIdx++) {
      parts.push(capPreviewText(String(serializeConsoleArg(args[argIdx])), MAX_ARG_CHARS, 'argument'));
    }
    return capPreviewText(parts.join(' '), MAX_ERROR_CHARS, 'console error');
  }
  const parts = args.map((a) => capPreviewText(String(serializeConsoleArg(a)), MAX_ARG_CHARS, 'argument'));
  return capPreviewText(parts.join(' '), MAX_ERROR_CHARS, 'console error');
}

// Raises V8 stackTraceLimit temporarily to reach user.jsx frames past React internals.
function captureUserConsoleStack() {
  let raw = null;
  const hasLimit = typeof Error.stackTraceLimit === 'number';
  const prevLimit = hasLimit ? Error.stackTraceLimit : 0;
  try {
    if (hasLimit && prevLimit < SYNTHETIC_STACK_LIMIT) {
      Error.stackTraceLimit = SYNTHETIC_STACK_LIMIT;
    }
    raw = new Error().stack;
  } finally {
    if (hasLimit && Error.stackTraceLimit !== prevLimit) {
      Error.stackTraceLimit = prevLimit;
    }
  }
  if (typeof raw !== 'string' || !raw) return null;
  const lines = raw.split('\n');
  const userFrames = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!USER_STACK_FRAME_RE.test(line)) continue;
    userFrames.push(line);
    if (userFrames.length >= MAX_SYNTHETIC_STACK_FRAMES) break;
  }
  return userFrames.length > 0 ? userFrames.join('\n') : null;
}

const STDERR_INFO_RE = /^(?:INFO:\s|I\d{4}\s+\d{2}:\d{2}:\d{2,}\.\d+\s|\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d+\s+\[I:onnxruntime:[^\]]*\])/;
const STDERR_WARN_RE = /^(?:WARNING:\s|warning:\s|wasm streaming compile failed:|falling back to ArrayBuffer instantiation|W\d{4}\s+\d{2}:\d{2}:\d{2,}\.\d+\s|\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d+\s+\[W:onnxruntime:[^\]]*\])/;

const originalConsoleError = console.error;
console.error = (...args) => {
  originalConsoleError.apply(console, args);
  let hookGuard = null;
  let hasErrorArg = false;
  let hasErrorWithStack = false;
  for (const a of args) {
    if (a instanceof Error) {
      hasErrorArg = true;
      if (typeof a.stack === 'string' && a.stack.trim().length > 0) {
        hasErrorWithStack = true;
      }
      if (hookGuard === null && typeof a.__puttyHookGuard === 'string') {
        hookGuard = a.__puttyHookGuard;
      }
    }
  }
  const contained = args.some((a) => a !== null && typeof a === 'object' && a.__puttyContained === true);
  const message = stringifyConsoleArgs(args);
  // Skips React's boundary log for loop-guard errors so componentDidCatch reports them once.
  if (args[0] === '%o\n\n%s\n\n%s\n' && LOOP_GUARD_RE.test(message)) {
    return;
  }
  // Routes Emscripten/WASM info and warning stderr lines to runtime log instead of PREVIEW_CONSOLE_ERROR.
  if (!hasErrorArg && !contained) {
    const trimmed = message.trimStart();
    if (trimmed.length === 0) return;
    const stderrLevel = STDERR_INFO_RE.test(trimmed)
      ? 'console.info'
      : STDERR_WARN_RE.test(trimmed)
        ? 'console.warn'
        : null;
    if (stderrLevel !== null) {
      if (typeof window.__puttyRecordLog === 'function') {
        window.__puttyRecordLog(stderrLevel, message);
      }
      return;
    }
  }
  let reportedMessage = message;
  if (!hasErrorWithStack && hookGuard === null) {
    const userStack = captureUserConsoleStack();
    if (userStack !== null) {
      reportedMessage = capPreviewText(message + '\n' + userStack, MAX_ERROR_CHARS, 'console error');
    }
  }
  window.parent.postMessage({
    type: 'PREVIEW_CONSOLE_ERROR',
    message: reportedMessage,
    hookGuard: hookGuard,
    contained: contained,
  }, '*');
};

['log', 'warn', 'info'].forEach((method) => {
  const original = console[method];
  console[method] = (...args) => {
    original.apply(console, args);
    if (typeof window.__puttyRecordLog === 'function') {
      window.__puttyRecordLog('console.' + method, stringifyConsoleArgs(args));
    }
  };
});

let textEditSession = null;

function activeEditSession() {
  return textEditSession && textEditSession.phase === 'editing' ? textEditSession : null;
}

function awaitingUpdateState(cleanups) {
  return cleanups.length > 0 ? { phase: 'awaiting-code-update', cleanups } : null;
}

function snapshotEditSubtree(element) {
  const elements = [];
  const texts = [];
  const visit = (node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const children = Array.prototype.slice.call(node.childNodes);
      elements.push({ element: node, children });
      for (const child of children) visit(child);
    } else if (node.nodeType === Node.TEXT_NODE) {
      texts.push({ node, data: node.data });
    }
  };
  visit(element);
  return { elements, texts };
}

function applyChildOrder(element, desired) {
  for (let i = element.childNodes.length - 1; i >= 0; i--) {
    const node = element.childNodes[i];
    if (desired.indexOf(node) === -1) element.removeChild(node);
  }
  for (let i = 0; i < desired.length; i++) {
    const want = desired[i];
    if (element.childNodes[i] !== want) {
      element.insertBefore(want, element.childNodes[i] || null);
    }
  }
}

function textNodesWithin(node) {
  const out = [];
  const visit = (n) => {
    for (const child of Array.prototype.slice.call(n.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) out.push(child);
      else if (child.nodeType === Node.ELEMENT_NODE) visit(child);
    }
  };
  visit(node);
  return out;
}

function restoreChildrenKeepingTypedText(element, children) {
  const extras = [];
  let after = -1;
  for (const node of Array.prototype.slice.call(element.childNodes)) {
    const recordedAt = children.indexOf(node);
    if (recordedAt !== -1) {
      after = recordedAt;
      continue;
    }
    if (node.nodeType === Node.TEXT_NODE) {
      extras.push({ node, after });
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      for (const text of textNodesWithin(node)) extras.push({ node: text, after });
    }
  }
  const desired = [];
  for (const extra of extras) if (extra.after === -1) desired.push(extra.node);
  for (let i = 0; i < children.length; i++) {
    desired.push(children[i]);
    for (const extra of extras) if (extra.after === i) desired.push(extra.node);
  }
  applyChildOrder(element, desired);
  return extras.length > 0;
}

// Skips elements where React replaced all recorded children to avoid duplicating text.
function cleanupTypedTextEntry(cleanup) {
  for (const entry of cleanup.snapshot.elements) {
    const stillOurs = entry.children.some((child) => child.parentNode === entry.element);
    if (!stillOurs && entry.children.length > 0) continue;
    applyChildOrder(entry.element, entry.children);
  }
}

function runTypedTextCleanup() {
  if (!textEditSession) return;
  const cleanups =
    textEditSession.phase === 'awaiting-code-update'
      ? textEditSession.cleanups
      : textEditSession.pendingCleanups;
  if (textEditSession.phase === 'awaiting-code-update') textEditSession = null;
  else textEditSession.pendingCleanups = [];
  for (const cleanup of cleanups) cleanupTypedTextEntry(cleanup);
}

function restoreEditSubtree(session, keepTypedText) {
  const { snapshot } = session;
  if (!keepTypedText) {
    for (const entry of snapshot.elements) applyChildOrder(entry.element, entry.children);
    for (const entry of snapshot.texts) {
      if (entry.node.data !== entry.data) entry.node.data = entry.data;
    }
    return awaitingUpdateState(session.pendingCleanups);
  }
  let kept = false;
  for (const entry of snapshot.elements) {
    if (restoreChildrenKeepingTypedText(entry.element, entry.children)) kept = true;
  }
  const cleanups = kept
    ? session.pendingCleanups.concat([{ element: session.element, snapshot }])
    : session.pendingCleanups;
  return awaitingUpdateState(cleanups);
}

let desyncReported = false;

const FIBER_HOST_PORTAL = 4;
const FIBER_HOST_COMPONENT = 5;
const FIBER_HOST_TEXT = 6;
const DESYNC_SAMPLE_CAP = 5;

function ownReactFiber(node) {
  const keys = Object.keys(node);
  for (let i = 0; i < keys.length; i++) {
    if (keys[i].indexOf('__reactFiber$') === 0) return node[keys[i]];
  }
  return null;
}

function hasReactFiber(node) {
  return ownReactFiber(node) !== null;
}

function startSessionObserver(session) {
  session.records = [];
  session.observer = new MutationObserver((records) => {
    for (const record of records) session.records.push(record);
  });
  session.observer.observe(session.element, { subtree: true, childList: true, characterData: true, attributes: true });
}

function drainSessionRecords() {
  const session = activeEditSession();
  if (!session || !session.observer) return [];
  const records = session.records.concat(session.observer.takeRecords());
  session.records = [];
  return records;
}

function isToolingWrite(record) {
  return record.type === 'attributes' && record.attributeName === 'puttysrc';
}

function stopSessionObserver(session) {
  if (session.observer) session.observer.disconnect();
  session.observer = null;
  session.records = [];
}

function editStructureBroken() {
  const session = activeEditSession();
  if (!session) return false;
  for (const entry of session.snapshot.elements) {
    for (const child of entry.children) {
      if (child.parentNode !== entry.element) return true;
    }
  }
  return false;
}

function endEditSessionForReactWrite(records) {
  const session = activeEditSession();
  if (!session) return;
  const reactTexts = [];
  const reactAdded = [];
  const reactRemoved = [];
  for (const record of records) {
    if (record.type === 'characterData') reactTexts.push(record.target);
    if (record.type !== 'childList') continue;
    for (let i = 0; i < record.addedNodes.length; i++) reactAdded.push(record.addedNodes[i]);
    for (let i = 0; i < record.removedNodes.length; i++) reactRemoved.push(record.removedNodes[i]);
  }
  for (const entry of session.snapshot.elements) {
    if (!entry.element.isConnected) continue;
    for (const child of Array.prototype.slice.call(entry.element.childNodes)) {
      if (entry.children.indexOf(child) !== -1) continue;
      if (hasReactFiber(child) || reactAdded.indexOf(child) !== -1) continue;
      entry.element.removeChild(child);
    }
    let anchor = null;
    for (const child of entry.children) {
      if (child.parentNode === entry.element) {
        anchor = child;
        continue;
      }
      if (child.parentNode !== null || reactRemoved.indexOf(child) !== -1) continue;
      entry.element.insertBefore(child, anchor ? anchor.nextSibling : entry.element.firstChild);
      anchor = child;
    }
  }
  for (const entry of session.snapshot.texts) {
    if (reactTexts.indexOf(entry.node) !== -1) continue;
    if (entry.node.isConnected && entry.node.data !== entry.data) entry.node.data = entry.data;
  }
  cleanupEdit();
  window.parent.postMessage({ type: 'EDIT_SESSION_LOST' }, '*');
}

let selectionEntries = [];

function selectionAnchor(element) {
  const src = element.getAttribute ? element.getAttribute('puttysrc') : null;
  if (!src || !SOURCE_REF_RE.test(src)) return null;
  const all = document.querySelectorAll('[puttysrc="' + src + '"]');
  const nodes = Array.prototype.slice.call(all);
  for (let i = 0; i < nodes.length; i++) {
    if (nodes[i] === element) return { src, nth: i, count: nodes.length, nodes };
  }
  return null;
}

// Re-anchors only on full subtree remounts: stamp count matches and no sibling stayed connected.
function reanchorSelection(entry) {
  const anchor = entry.anchor;
  if (!anchor) return null;
  const all = document.querySelectorAll('[puttysrc="' + anchor.src + '"]');
  if (all.length !== anchor.count) return null;
  for (let i = 0; i < anchor.nodes.length; i++) {
    if (i !== anchor.nth && anchor.nodes[i].isConnected) return null;
  }
  const node = all[anchor.nth] || null;
  return node && node.isConnected ? node : null;
}

function selectionEntryFor(selector) {
  const current = selectionEntries.find((e) => e.selector === selector);
  if (current) return current;
  return selectionEntries.find((e) => e.previousSelector === selector) || null;
}

function syncSelectionEntries(selectors) {
  const next = [];
  for (const selector of selectors) {
    if (!selector) continue;
    const known = selectionEntryFor(selector);
    if (known) {
      if (next.indexOf(known) === -1) next.push(known);
      continue;
    }
    const element = document.querySelector(selector);
    if (!element) continue;
    const byElement = selectionEntries.find((e) => e.element === element);
    if (byElement) {
      byElement.previousSelector = byElement.selector;
      byElement.selector = selector;
      if (next.indexOf(byElement) === -1) next.push(byElement);
      continue;
    }
    const description = measureElement(element);
    next.push({
      selector,
      previousSelector: null,
      element,
      description,
      measured: measurementKey(description),
      anchor: selectionAnchor(element),
    });
  }
  selectionEntries = next;
  syncInspectorPassthrough();
}

function resolveHostSelector(selector) {
  const known = selectionEntryFor(selector);
  if (known) return known.element.isConnected ? known.element : null;
  return document.querySelector(selector);
}

const SELECTION_REFRESH_MS = 250;
let selectionRefreshTimer = null;
let selectionRefreshForced = false;

function scheduleSelectionRefresh() {
  if (selectionEntries.length === 0) {
    selectionRefreshForced = false;
    return;
  }
  if (selectionRefreshForced) {
    if (selectionRefreshTimer !== null) {
      clearTimeout(selectionRefreshTimer);
      selectionRefreshTimer = null;
    }
    refreshSelections();
    return;
  }
  if (selectionRefreshTimer !== null) return;
  selectionRefreshTimer = setTimeout(() => {
    selectionRefreshTimer = null;
    refreshSelections();
  }, SELECTION_REFRESH_MS);
}

function refreshSelections() {
  const forced = selectionRefreshForced;
  selectionRefreshForced = false;
  const updates = [];
  for (const entry of selectionEntries.slice()) {
    let reanchored = false;
    let rearmMove = false;
    let rearmEdit = false;
    if (!entry.element.isConnected) {
      const replacement = reanchorSelection(entry);
      if (!replacement) {
        if (!entry.detached) {
          entry.detached = true;
          window.parent.postMessage({ type: 'PREVIEW_SELECTION_LOST', selector: entry.selector }, '*');
        }
        continue;
      }
      entry.detached = false;
      rearmMove = !!moveState && moveState.element === entry.element;
      rearmEdit = !!entry.rearmEdit;
      entry.rearmEdit = false;
      entry.element = replacement;
      entry.anchor = selectionAnchor(replacement);
      reanchored = true;
    } else {
      entry.anchor = selectionAnchor(entry.element);
    }
    const measured = measureElement(entry.element);
    const activeEdit = activeEditSession();
    if (activeEdit && entry.element === activeEdit.element) {
      measured.elementHtml = entry.description.elementHtml;
      measured.textContent = entry.description.textContent;
    }
    if (rearmMove || rearmEdit) {
      const replacementSelector = getCssSelector(entry.element);
      if (rearmEdit) enableEditMode(replacementSelector, false);
      if (rearmMove) enableMoveMode(replacementSelector);
    }
    const key = measurementKey(measured);
    if (!forced && !reanchored && key === entry.measured) continue;
    entry.measured = key;
    try {
      const description = describeElement(entry.element, measured);
      const previous = entry.selector;
      entry.previousSelector = previous;
      entry.selector = description.selector;
      entry.description = description;
      updates.push({ selector: previous, element: description });
    } catch (err) {
      console.warn('app: describing a picked element failed', err);
    }
  }
  if (updates.length === 0) return;
  window.parent.postMessage({ type: 'PREVIEW_SELECTIONS_UPDATED', updates }, '*');
}


function hostElementForFiber(fiber) {
  let cur = fiber ? fiber.return : null;
  while (cur) {
    if (cur.tag === FIBER_HOST_COMPONENT && cur.stateNode instanceof Element) {
      return cur.stateNode;
    }
    if (cur.tag === FIBER_HOST_PORTAL) {
      const portalEl = cur.stateNode && cur.stateNode.containerInfo;
      return portalEl instanceof Element ? portalEl : null;
    }
    cur = cur.return;
  }
  return null;
}

// Browser auto-translate wraps React text nodes in non-React <font> elements.
function isBrowserTranslateFont(el) {
  if (!el || el.tagName !== 'FONT') return false;
  if (el.hasAttribute && el.hasAttribute('puttysrc')) return false;
  if (hasReactFiber(el)) return false;
  if (el.style && el.style.verticalAlign === 'inherit') return true;
  if (
    el.hasAttribute &&
    (el.hasAttribute('_mstmutation') ||
      el.hasAttribute('_msttexthash') ||
      el.hasAttribute('_msthash'))
  ) {
    return true;
  }
  return el.textContent !== null && el.textContent.length > 0;
}

function hasDirectTranslateFontChild(el) {
  if (!el || !el.children) return false;
  for (let i = 0; i < el.children.length; i++) {
    if (isBrowserTranslateFont(el.children[i])) return true;
  }
  return false;
}

function isDocumentTranslated() {
  const rootEl = typeof document !== 'undefined' ? document.documentElement : null;
  if (!rootEl || !rootEl.classList) return false;
  return (
    rootEl.classList.contains('translated-ltr') ||
    rootEl.classList.contains('translated-rtl')
  );
}

function isBrowserTranslatedText(fiber, childContainer) {
  if (fiber.tag !== FIBER_HOST_TEXT) return false;
  const host = hostElementForFiber(fiber) || childContainer;
  if (!(host instanceof Element) || !host.isConnected) return false;
  if (hasDirectTranslateFontChild(host)) return true;
  if (typeof host.closest === 'function') {
    const ancestorFont = host.closest('font');
    if (ancestorFont && isBrowserTranslateFont(ancestorFont)) return true;
  }
  if (
    isDocumentTranslated() &&
    host.parentElement &&
    hasDirectTranslateFontChild(host.parentElement)
  ) {
    return true;
  }
  return false;
}

function desyncSample(node, fiber) {
  if (node.nodeType === Node.TEXT_NODE) {
    const parent = node.parentElement;
    let puttysrc = parent && parent.getAttribute ? parent.getAttribute('puttysrc') : null;
    if (puttysrc === null) {
      const host = hostElementForFiber(fiber);
      if (host && host.getAttribute) puttysrc = host.getAttribute('puttysrc');
    }
    return { tag: '#text', puttysrc };
  }
  const tag = node.tagName ? node.tagName.toLowerCase() : String(node.nodeName);
  return { tag, puttysrc: node.getAttribute ? node.getAttribute('puttysrc') : null };
}

function walkForDesync(fiber, container, found) {
  while (fiber) {
    let childContainer = container;
    if (fiber.tag === FIBER_HOST_PORTAL) {
      childContainer = fiber.stateNode ? fiber.stateNode.containerInfo : null;
    }
    if (!childContainer || childContainer.isConnected) {
      const isHost = fiber.tag === FIBER_HOST_COMPONENT || fiber.tag === FIBER_HOST_TEXT;
      if (isHost && fiber.stateNode instanceof Node && !fiber.stateNode.isConnected) {
        if (!isBrowserTranslatedText(fiber, childContainer)) {
          found.count++;
          if (found.samples.length < DESYNC_SAMPLE_CAP) {
            found.samples.push(desyncSample(fiber.stateNode, fiber));
          }
        }
      } else if (fiber.child) {
        walkForDesync(fiber.child, childContainer, found);
      }
    }
    fiber = fiber.sibling;
  }
}


function checkDesync(root) {
  if (desyncReported || !root || !root.current) return;
  const container = root.containerInfo;
  if (container && !container.isConnected) return;
  const found = { count: 0, samples: [] };
  walkForDesync(root.current, container, found);
  if (found.count === 0) return;
  desyncReported = true;
  window.parent.postMessage({
    type: "PREVIEW_DESYNC",
    count: found.count,
    samples: found.samples,
  }, '*');
}

const DESYNC_COALESCE_MS = 250;
let desyncTimer = null;
let desyncPendingRoot = null;

function scheduleDesyncCheck(root) {
  if (desyncReported || !root) return;
  const container = root.containerInfo;
  if (!container || container.id !== 'root') return;
  desyncPendingRoot = root;
  if (desyncTimer !== null) return;
  desyncTimer = setTimeout(() => {
    desyncTimer = null;
    const pending = desyncPendingRoot;
    desyncPendingRoot = null;
    checkDesync(pending);
  }, DESYNC_COALESCE_MS);
}

let deletedHosts = [];
let committedRenderVersion = null;

function currentRenderVersion() {
  return window.__PLAYGROUND_RENDER_VERSION__ || 0;
}

function inCodeUpdate() {
  return committedRenderVersion !== null && committedRenderVersion !== currentRenderVersion();
}

function notePlaygroundCommit(root) {
  const container = root ? root.containerInfo : null;
  if (!container || container.id !== 'root') return;
  const boundary = root.current ? root.current.child : null;
  const version = boundary && boundary.memoizedProps ? boundary.memoizedProps.version : undefined;
  committedRenderVersion = typeof version === 'number' ? version : currentRenderVersion();
}

function noteDeletedHost(fiber) {
  if (fiber.tag !== FIBER_HOST_COMPONENT || !inCodeUpdate()) return;
  if (fiber.stateNode instanceof Node) deletedHosts.push(fiber.stateNode);
}

function resetAnchoredRefs() {
  const deleted = deletedHosts;
  deletedHosts = [];
  if (deleted.length === 0 || typeof window.__puttyResetAnchoredRefs !== 'function') return;
  window.__puttyResetAnchoredRefs((host) => {
    for (const d of deleted) {
      if (d === host || (typeof d.contains === 'function' && d.contains(host))) return true;
    }
    return false;
  });
}

const sceneFiberRoots = new Set();

function installReactCommitHook() {
  const hook = window.__REACT_DEVTOOLS_GLOBAL_HOOK__;
  if (!hook) {
    console.warn('app: no React devtools hook in the preview; stale edit sessions and preview desync go unnoticed');
    return;
  }
  const prior = hook.onCommitFiberRoot;
  hook.onCommitFiberRoot = function (id, root) {
    try {
      if (root && root.containerInfo && root.containerInfo.id !== 'root') {
        if (root.current && root.current.child) {
          sceneFiberRoots.add(root);
        } else {
          sceneFiberRoots.delete(root);
        }
      }
      if (typeof syncSceneProxies === 'function') syncSceneProxies();
      const activeEdit = typeof textEditSession !== 'undefined' ? activeEditSession() : null;
      if (activeEdit) {
        if (!activeEdit.element.isConnected) {
          const armed = selectionEntries.find(
            (e) => e.element === activeEdit.element
          );
          if (armed) armed.rearmEdit = true;
          endEditSessionForReactWrite([]);
        } else {
          const records = drainSessionRecords().filter((r) => !isToolingWrite(r));
          if (records.length > 0) endEditSessionForReactWrite(records);
        }
      }
      scheduleSelectionRefresh();
      scheduleDesyncCheck(root);
      resetAnchoredRefs();
      notePlaygroundCommit(root);
    } catch (e) {
      console.warn('app: the preview commit hook threw', e);
    }
    if (typeof prior === 'function') return prior.apply(this, arguments);
  };
  const priorUnmount = hook.onCommitFiberUnmount;
  hook.onCommitFiberUnmount = function (id, fiber) {
    try {
      noteDeletedHost(fiber);
    } catch (e) {
      console.warn('app: the preview unmount hook threw', e);
    }
    if (typeof priorUnmount === 'function') return priorUnmount.apply(this, arguments);
  };
}

installReactCommitHook();

function cleanupEdit(nextSession) {
  const session = activeEditSession();
  if (!session) return;
  stopSessionObserver(session);
  const { element } = session;
  const selection = window.getSelection();
  if (selection && selection.anchorNode && element.contains(selection.anchorNode)) {
    selection.removeAllRanges();
  }
  // Restores original contenteditable attribute so contenteditable="false" does not leak into captured HTML.
  if (session.priorContentEditable === null) element.removeAttribute('contenteditable');
  else element.setAttribute('contenteditable', session.priorContentEditable);
  element.style.cursor = session.priorCursor;
  if (element.getAttribute('style') === '') element.removeAttribute('style');
  if (session.handlers) {
    Object.entries(session.handlers).forEach(([evt, fn]) => element.removeEventListener(evt, fn));
  }
  textEditSession =
    nextSession !== undefined
      ? nextSession
      : awaitingUpdateState(session.pendingCleanups);
  syncInspectorPassthrough();
}

function confirmEdit() {
  const session = activeEditSession();
  if (!session) return;
  const { element, originalHtml } = session;
  const newText = element.innerHTML;
  const nextCleanup = restoreEditSubtree(session, true);
  const src = parseSrc(element);
  window.parent.postMessage({
    type: 'EDIT_CONFIRMED',
    originalText: originalHtml,
    newText,
    selector: getCssSelector(element),
    sourceLine: src ? src.line : null,
    sourceCol: src && src.col !== undefined ? src.col : null,
  }, '*');
  cleanupEdit(nextCleanup);
}

function cancelEdit() {
  const session = activeEditSession();
  if (!session) return;
  cleanupEdit(restoreEditSubtree(session, false));
  window.parent.postMessage({ type: 'EDIT_CANCELLED' }, '*');
}

function revertEdit() {
  const session = activeEditSession();
  if (!session) return;
  cleanupEdit(restoreEditSubtree(session, false));
}

function hasPendingEdit() {
  const session = activeEditSession();
  return !!session && session.element.innerHTML !== session.originalHtml;
}

function syncInspectorPassthrough() {
  if (!inspectorOverlayEl) return;
  inspectorOverlayEl.style.pointerEvents =
    activeEditSession() || moveState || selectionEntries.length > 0 ? 'none' : '';
}

const TEXT_LEAF_INLINE_TAGS = {
  A: 1, ABBR: 1, B: 1, BDI: 1, BDO: 1, BR: 1, CITE: 1, CODE: 1, DATA: 1,
  DFN: 1, EM: 1, I: 1, KBD: 1, MARK: 1, Q: 1, S: 1, SAMP: 1, SMALL: 1,
  SPAN: 1, STRONG: 1, SUB: 1, SUP: 1, TIME: 1, U: 1, VAR: 1, WBR: 1,
};

const TEXT_LEAF_ATOM_TAGS = { BR: 1, IMG: 1, SVG: 1 };

function isTextLeafAtom(element) {
  if (element.childNodes.length === 0) return true;
  const tag = element.tagName ? element.tagName.toUpperCase() : '';
  return TEXT_LEAF_ATOM_TAGS[tag] === 1;
}

function isTextLeafSubtree(element) {
  const children = element.children;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (isTextLeafAtom(child)) continue;
    const tag = child.tagName ? child.tagName.toUpperCase() : '';
    if (TEXT_LEAF_INLINE_TAGS[tag] !== 1) return false;
    if (!isTextLeafSubtree(child)) return false;
  }
  return true;
}

function hasOwnText(element) {
  const nodes = element.childNodes;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.nodeType === Node.TEXT_NODE && node.data.trim()) return true;
  }
  return false;
}

function isTextLeaf(element) {
  if (!element || element.nodeType !== Node.ELEMENT_NODE) return false;
  if (!hasOwnText(element)) return false;
  return isTextLeafSubtree(element);
}

function selectElementText(element) {
  if (!isTextLeaf(element)) return;
  const range = document.createRange();
  range.selectNodeContents(element);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function enableEditMode(selector, focus) {
  const element = selector ? document.querySelector(selector) : null;
  if (!element) return;
  if (!isTextLeaf(element)) return;
  cleanupEdit();
  const pendingCleanups = [];
  if (textEditSession && textEditSession.phase === 'awaiting-code-update') {
    for (const cleanup of textEditSession.cleanups) {
      if (
        cleanup.element === element ||
        cleanup.element.contains(element) ||
        element.contains(cleanup.element)
      ) {
        cleanupTypedTextEntry(cleanup);
      } else {
        pendingCleanups.push(cleanup);
      }
    }
  }
  const session = {
    phase: 'editing',
    element,
    originalHtml: element.innerHTML,
    snapshot: snapshotEditSubtree(element),
    priorContentEditable: element.getAttribute('contenteditable'),
    priorCursor: element.style.cursor,
    pointerInside: false,
    observer: null,
    records: [],
    handlers: null,
    pendingCleanups,
  };
  textEditSession = session;
  element.contentEditable = 'true';
  element.style.cursor = 'text';
  syncInspectorPassthrough();
  startSessionObserver(session);

  const handlers = {
    keydown: (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); confirmEdit(); }
      else if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
      else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); document.execCommand('insertText', false, ' '); }
    },
    keyup: (e) => { if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); } },
    pointerdown: (e) => {
      e.stopPropagation();
      // Clears the affordance select-all so dragging inside the element selects text instead of drag-and-drop.
      if (e.shiftKey) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && element.contains(selection.anchorNode)) {
        selection.removeAllRanges();
      }
    },
    click: (e) => {
      session.pointerInside = false;
      if (!e.shiftKey) e.stopPropagation();
    },
    dragstart: (e) => e.preventDefault(),
    paste: (e) => {
      e.preventDefault();
      const text = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
      if (text) document.execCommand('insertText', false, text);
    },
    drop: (e) => e.preventDefault(),
    input: () => {
      drainSessionRecords();
      window.parent.postMessage({ type: 'EDIT_TEXT_CHANGED', hasChanges: element.innerHTML !== session.originalHtml }, '*');
    }
  };
  session.handlers = handlers;
  Object.entries(handlers).forEach(([evt, fn]) => element.addEventListener(evt, fn));

  if (focus) element.focus();
  selectElementText(element);
}

let moveState = null;

function detectMoveType(el) {
  const style = getComputedStyle(el);
  if (style.position === 'absolute' || style.position === 'fixed') {
    return 'reposition';
  }
  return 'reorder';
}

// Preamble line count mapping compiled puttysrc lines back to stored user code.
let userCodeLineOffset = 0;

function parseSrc(el) {
  const node = el?.closest?.('[puttysrc]');
  if (!node) return null;
  const raw = node.getAttribute('puttysrc');
  const idx = raw ? raw.indexOf(':') : -1;
  if (idx < 0) return null;
  const line = Number(raw.slice(0, idx));
  const col = Number(raw.slice(idx + 1));
  if (!Number.isFinite(line)) return null;
  return { line: Math.max(1, line - userCodeLineOffset), col: Number.isFinite(col) ? col : undefined };
}

function getSourceLine(el) {
  return parseSrc(el)?.line;
}

// Keeps sourceRef in compiled line space for cross-browser DOM matching.
function sourceRefOf(el) {
  const node = el?.closest?.('[puttysrc]');
  if (!node) return null;
  const src = node.getAttribute('puttysrc');
  if (!SOURCE_REF_RE.test(src || '')) return null;
  const all = document.querySelectorAll('[puttysrc="' + src + '"]');
  let nth = 0;
  for (let i = 0; i < all.length; i++) {
    if (all[i] === node) { nth = i; break; }
  }
  return { src, nth };
}

function describeSiblings(elements, movedElement) {
  return elements.map(el => ({
    tag: el.tagName,
    text: (el.textContent || '').trim().substring(0, 30),
    sourceLine: getSourceLine(el),
    isMovedElement: el === movedElement,
  }));
}

function capSiblings(siblings) {
  if (siblings.length <= 7) return siblings;
  const movedIdx = siblings.findIndex(s => s.isMovedElement);
  if (movedIdx === -1) return siblings.slice(0, 5);
  const start = Math.max(0, movedIdx - 2);
  const end = Math.min(siblings.length, movedIdx + 3);
  return siblings.slice(start, end);
}

function getVisibleChildren(parent, exclude) {
  return Array.from(parent.children).filter(child => {
    if (exclude && child === exclude) return false;
    const style = getComputedStyle(child);
    return style.display !== 'none' && style.position !== 'absolute' && style.position !== 'fixed';
  });
}

function getLayoutDirection(parent) {
  if (!parent) return 'vertical';
  const style = getComputedStyle(parent);
  const display = style.display;
  if (display.includes('flex')) {
    const dir = style.flexDirection;
    return (dir === 'row' || dir === 'row-reverse') ? 'horizontal' : 'vertical';
  }
  if (display.includes('grid')) {
    const cols = style.gridTemplateColumns;
    if (cols && cols !== 'none') {
      const trackCount = cols.trim().split(/\s+/).length;
      if (trackCount > 1) return 'horizontal';
    }
    return 'vertical';
  }
  return 'vertical';
}

function positionDropIndicator(indicator, children, index, container) {
  const direction = getLayoutDirection(container);
  indicator.classList.toggle('vertical', direction === 'horizontal');
  if (direction === 'horizontal') {
    indicator.style.width = '3px';
    let indicatorX, indicatorY, indicatorHeight;
    if (children.length === 0) {
      const cr = container.getBoundingClientRect();
      indicatorX = cr.left + 8;
      indicatorY = cr.top + 8;
      indicatorHeight = cr.height - 16;
    } else if (index >= children.length) {
      const last = children[children.length - 1].getBoundingClientRect();
      indicatorX = last.right + 2;
      indicatorY = last.top;
      indicatorHeight = last.height;
    } else {
      const target = children[index].getBoundingClientRect();
      indicatorX = target.left - 2;
      indicatorY = target.top;
      indicatorHeight = target.height;
    }
    indicator.style.display = 'block';
    indicator.style.left = indicatorX + 'px';
    indicator.style.top = indicatorY + 'px';
    indicator.style.height = indicatorHeight + 'px';
  } else {
    indicator.style.height = '3px';
    let indicatorX, indicatorY, indicatorWidth;
    if (children.length === 0) {
      const cr = container.getBoundingClientRect();
      indicatorY = cr.top + 8;
      indicatorX = cr.left + 8;
      indicatorWidth = cr.width - 16;
    } else if (index >= children.length) {
      const last = children[children.length - 1].getBoundingClientRect();
      indicatorY = last.bottom + 2;
      indicatorX = last.left;
      indicatorWidth = last.width;
    } else {
      const target = children[index].getBoundingClientRect();
      indicatorY = target.top - 2;
      indicatorX = target.left;
      indicatorWidth = target.width;
    }
    indicator.style.display = 'block';
    indicator.style.top = indicatorY + 'px';
    indicator.style.left = indicatorX + 'px';
    indicator.style.width = indicatorWidth + 'px';
  }
}

const GHOST_INHERITED_STYLES = [
  'color',
  'direction',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'letterSpacing',
  'lineHeight',
  'textAlign',
  'textIndent',
  'textTransform',
  'whiteSpace',
  'wordSpacing',
];

function createGhostElement(element) {
  const rect = element.getBoundingClientRect();
  const computed = getComputedStyle(element);
  const ghost = document.createElement('div');
  ghost.setAttribute('data-move-ghost', '');
  ghost.style.cssText = [
    'position:fixed',
    'pointer-events:none',
    'opacity:0.6',
    'transform:scale(0.95)',
    'box-shadow:0 4px 12px rgba(0,0,0,0.3)',
    'z-index:2147483645',
    'overflow:hidden',
    'width:' + rect.width + 'px',
    'height:' + rect.height + 'px',
    'left:' + rect.left + 'px',
    'top:' + rect.top + 'px',
    'background:' + (computed.background || '#fff'),
  ].join(';');
  for (const prop of GHOST_INHERITED_STYLES) ghost.style[prop] = computed[prop];
  const clone = element.cloneNode(true);
  stripCloneIdentity(clone);
  ghost.appendChild(clone);
  // Appends to document.body outside #root so React ignores it while document styles still apply.
  document.body.appendChild(ghost);
  return ghost;
}

function stripCloneIdentity(node) {
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  node.removeAttribute('id');
  node.removeAttribute('puttysrc');
  const stamped = node.querySelectorAll('[id],[puttysrc]');
  for (const el of stamped) {
    el.removeAttribute('id');
    el.removeAttribute('puttysrc');
  }
}

function createDropIndicator() {
  const indicator = document.createElement('div');
  indicator.className = 'move-drop-indicator';
  indicator.style.width = '100px';
  indicator.style.height = '3px';
  indicator.style.display = 'none';
  overlayShadow.appendChild(indicator);
  return indicator;
}

function getSiblings(element) {
  const parent = element.parentElement;
  if (!parent) return [];
  return Array.from(parent.children).filter(child => {
    const style = getComputedStyle(child);
    return style.display !== 'none' && style.position !== 'absolute' && style.position !== 'fixed';
  });
}

function isDropTarget(el, draggedElement) {
  if (!el || el === draggedElement || draggedElement.contains(el)) return false;
  if (el === document.body || el === document.documentElement) return false;
  if (el.hasAttribute('data-overlay-host')) return false;
  const style = getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden') return false;
  const hasChildren = el.children.length > 0;
  const isContainer = style.display.includes('flex') || style.display.includes('grid');
  return isContainer || hasChildren;
}

let dropTargetHighlight = null;

function showDropTargetHighlight(container) {
  if (!dropTargetHighlight) {
    dropTargetHighlight = document.createElement('div');
    dropTargetHighlight.className = 'drop-target-highlight';
    overlayShadow.appendChild(dropTargetHighlight);
  }
  const rect = container.getBoundingClientRect();
  dropTargetHighlight.style.left = (rect.left - 2) + 'px';
  dropTargetHighlight.style.top = (rect.top - 2) + 'px';
  dropTargetHighlight.style.width = (rect.width + 4) + 'px';
  dropTargetHighlight.style.height = (rect.height + 4) + 'px';
  dropTargetHighlight.style.display = 'block';
}

function hideDropTargetHighlight() {
  if (dropTargetHighlight) {
    dropTargetHighlight.style.display = 'none';
  }
}

function findDropTarget(x, y, draggedElement) {
  overlayHost.style.display = 'none';
  const elementsAtPoint = document.elementsFromPoint(x, y);
  overlayHost.style.display = '';
  for (const el of elementsAtPoint) {
    if (isDropTarget(el, draggedElement)) {
      return el;
    }
  }
  return null;
}

function getDropTargetInsertIndex(container, x, y, draggedElement) {
  const children = Array.from(container.children).filter(child => {
    if (child === draggedElement) return false;
    const style = getComputedStyle(child);
    return style.display !== 'none' && style.position !== 'absolute' && style.position !== 'fixed';
  });
  const direction = getLayoutDirection(container);
  for (let i = 0; i < children.length; i++) {
    const rect = children[i].getBoundingClientRect();
    if (direction === 'horizontal') {
      if (x < rect.left + rect.width / 2) return i;
    } else {
      if (y < rect.top + rect.height / 2) return i;
    }
  }
  return children.length;
}

function findDropIndex(siblings, x, y, direction) {
  for (let i = 0; i < siblings.length; i++) {
    const rect = siblings[i].getBoundingClientRect();
    if (direction === 'horizontal') {
      if (x < rect.left + rect.width / 2) return i;
    } else {
      if (y < rect.top + rect.height / 2) return i;
    }
  }
  return siblings.length;
}

function isNoopDrag(state, x, y) {
  const rect = state.element.getBoundingClientRect();
  return Math.abs(x - state.startX) < rect.width / 2 &&
         Math.abs(y - state.startY) < rect.height / 2;
}

function dragPoint(state, x, y) {
  const rect = state.element.getBoundingClientRect();
  return {
    x: rect.left + (x - state.startX) + rect.width / 2,
    y: rect.top + (y - state.startY) + rect.height / 2,
  };
}

function createMoveHandle() {
  const el = document.createElement('div');
  el.className = 'move-handle';
  el.setAttribute('data-move-handle', '');
  el.setAttribute('title', 'Drag to move');
  el.innerHTML = "<svg viewBox=\"0 0 8 12\" fill=\"currentColor\"><circle cx=\"1.5\" cy=\"1.5\" r=\"1.5\"/><circle cx=\"6.5\" cy=\"1.5\" r=\"1.5\"/><circle cx=\"1.5\" cy=\"6\" r=\"1.5\"/><circle cx=\"6.5\" cy=\"6\" r=\"1.5\"/><circle cx=\"1.5\" cy=\"10.5\" r=\"1.5\"/><circle cx=\"6.5\" cy=\"10.5\" r=\"1.5\"/></svg>";
  el.addEventListener('pointerdown', handleMovePointerDown);
  el.addEventListener('click', (e) => e.stopPropagation());
  overlayShadow.appendChild(el);
  return el;
}

function updateMoveHandle() {
  if (!moveHandleEl) return;
  if (!moveState || !moveState.element.isConnected || moveState.isDragging) {
    moveHandleEl.style.display = 'none';
    return;
  }
  const box = selectionBox(moveState.element);
  const width = 16;
  const gap = 4;
  const halfHeight = 24 / 2;
  if (box.y + box.height <= 0 || box.y >= window.innerHeight) {
    moveHandleEl.style.display = 'none';
    return;
  }
  const outside = box.x - gap;
  const right = outside - width >= 0 ? outside : Math.min(box.x + gap + width, window.innerWidth);
  const middle = box.y + box.height / 2;
  moveHandleEl.style.display = '';
  moveHandleEl.style.left = right + 'px';
  moveHandleEl.style.top = Math.min(Math.max(middle, halfHeight), window.innerHeight - halfHeight) + 'px';
  moveHandleEl.classList.toggle('pending-edit', hasPendingEdit());
}

function enableMoveMode(selector) {
  let element = null;
  try {
    element = selector ? document.querySelector(selector) : null;
  } catch (err) {
    console.warn('enableMoveMode: invalid selector', selector, err);
    return;
  }
  cleanupMove();
  if (!element || element.__puttySceneTarget) return;

  const moveType = detectMoveType(element);
  const siblings = moveType === 'reorder' ? getSiblings(element) : [];
  const originalIndex = siblings.indexOf(element);
  const direction = moveType === 'reorder' ? getLayoutDirection(element.parentElement) : 'vertical';

  moveState = {
    element,
    selector,
    ghost: null,
    dropIndicator: null,
    startX: 0,
    startY: 0,
    moveType,
    originalIndex,
    siblings,
    direction,
    newIndex: originalIndex,
    isDragging: false,
    originalParent: element.parentElement,
    dropTarget: null,
    dropTargetIndex: 0,
    isNoop: false,
  };

  moveHandleEl = createMoveHandle();
  updateMoveHandle();
  document.addEventListener('keydown', handleMoveKeyDown);
  if (!trackingFrame) {
    trackingFrame = requestAnimationFrame(trackOverlays);
  }

  syncInspectorPassthrough();
}

function handleMoveKeyDown(e) {
  if (e.key === 'Escape') {
    e.preventDefault();
    cancelMove();
  }
}

function handleMovePointerDown(e) {
  if (!moveState || moveState.isDragging) return;
  if (hasPendingEdit()) return;
  e.preventDefault();
  e.stopPropagation();

  moveState.startX = e.clientX;
  moveState.startY = e.clientY;

  document.addEventListener('pointermove', handleMovePointerMove);
  document.addEventListener('pointerup', handleMovePointerUp);
  document.addEventListener('pointercancel', handleMovePointerCancel);
}

function handleMovePointerCancel() {
  abortDrag();
}

function handleMovePointerMove(e) {
  if (!moveState) return;

  const deltaX = e.clientX - moveState.startX;
  const deltaY = e.clientY - moveState.startY;

  if (!moveState.isDragging) {
    if (Math.abs(deltaX) <= 5 && Math.abs(deltaY) <= 5) return;
    moveState.isDragging = true;
    window.parent.postMessage({ type: 'MOVE_DRAG_STARTED' }, '*');
    moveState.ghost = createGhostElement(moveState.element);
    moveState.dropIndicator = createDropIndicator();
    moveState.element.classList.add('move-original-faded');
    document.body.style.cursor = 'grabbing';
  }

  if (!moveState.ghost) return;

  const rect = moveState.element.getBoundingClientRect();
  moveState.ghost.style.left = (rect.left + deltaX) + 'px';
  moveState.ghost.style.top = (rect.top + deltaY) + 'px';

  moveState.isNoop = isNoopDrag(moveState, e.clientX, e.clientY);

  if (moveState.moveType === 'reposition') return;

  if (moveState.isNoop) {
    moveState.dropTarget = null;
    if (moveState.dropIndicator) moveState.dropIndicator.style.display = 'none';
    hideDropTargetHighlight();
    return;
  }

  const drop = dragPoint(moveState, e.clientX, e.clientY);
  const potentialTarget = findDropTarget(drop.x, drop.y, moveState.element);
  const isReparent = potentialTarget && potentialTarget !== moveState.originalParent;

  if (isReparent) {
    moveState.dropTarget = potentialTarget;
    moveState.dropTargetIndex = getDropTargetInsertIndex(potentialTarget, drop.x, drop.y, moveState.element);
    showDropTargetHighlight(potentialTarget);

    if (!moveState.dropIndicator) {
      moveState.dropIndicator = createDropIndicator();
    }
    const children = Array.from(potentialTarget.children).filter(child => {
      if (child === moveState.element) return false;
      const style = getComputedStyle(child);
      return style.display !== 'none' && style.position !== 'absolute' && style.position !== 'fixed';
    });
    positionDropIndicator(moveState.dropIndicator, children, moveState.dropTargetIndex, potentialTarget);
  } else {
    moveState.dropTarget = null;
    hideDropTargetHighlight();
    if (moveState.dropIndicator && moveState.siblings.length >= 1) {
      const newIdx = findDropIndex(moveState.siblings, drop.x, drop.y, moveState.direction);
      moveState.newIndex = newIdx;
      positionDropIndicator(moveState.dropIndicator, moveState.siblings, newIdx, moveState.originalParent);
    }
  }
}

function handleMovePointerUp(e) {
  if (!moveState) return;

  document.removeEventListener('pointermove', handleMovePointerMove);
  document.removeEventListener('pointerup', handleMovePointerUp);
  document.removeEventListener('pointercancel', handleMovePointerCancel);

  if (!moveState.isDragging) {
    return;
  }

  if (moveState.isNoop) {
    abortDrag();
    return;
  }

  const deltaX = e.clientX - moveState.startX;
  const deltaY = e.clientY - moveState.startY;

  const hasMoved = Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5;

  const isReparent = moveState.dropTarget && moveState.dropTarget !== moveState.originalParent;

  if (moveState.moveType === 'reorder' && !isReparent && moveState.newIndex === moveState.originalIndex) {
    abortDrag();
    return;
  }

  if (hasMoved || isReparent) {
    const clone = moveState.element.cloneNode(true);
    applyDepthCap(clone, MAX_CAPTURE_DEPTH);
    if (clone.innerHTML.length > 200) clone.innerHTML = clone.innerHTML.substring(0, 200) + '...';

    let containerHtml = '';
    let parentSelector = '';
    let parentSourceLine;
    if (moveState.element.parentElement) {
      const parentClone = moveState.element.parentElement.cloneNode(false);
      containerHtml = capAttributeValues(parentClone.outerHTML);
      parentSelector = getCssSelector(moveState.element.parentElement);
      parentSourceLine = getSourceLine(moveState.element.parentElement);
    }

    let newParentSelector = '';
    let newContainerHtml = '';
    let newParentSourceLine;
    if (isReparent && moveState.dropTarget) {
      newParentSelector = getCssSelector(moveState.dropTarget);
      const newParentClone = moveState.dropTarget.cloneNode(false);
      newContainerHtml = capAttributeValues(newParentClone.outerHTML);
      newParentSourceLine = getSourceLine(moveState.dropTarget);
    }

    let siblings, sourceSiblings;
    if (moveState.moveType === 'reorder' && !isReparent) {
      const reordered = moveState.siblings.filter(s => s !== moveState.element);
      reordered.splice(moveState.newIndex > moveState.originalIndex ? moveState.newIndex - 1 : moveState.newIndex, 0, moveState.element);
      siblings = capSiblings(describeSiblings(reordered, moveState.element));
    }
    if (isReparent && moveState.dropTarget) {
      const sourceChildren = getVisibleChildren(moveState.originalParent, moveState.element);
      sourceSiblings = capSiblings(describeSiblings(sourceChildren, null));
      const targetChildren = getVisibleChildren(moveState.dropTarget, moveState.element);
      targetChildren.splice(moveState.dropTargetIndex, 0, moveState.element);
      siblings = capSiblings(describeSiblings(targetChildren, moveState.element));
    }

    const payload = {
      type: 'MOVE_CONFIRMED',
      selector: moveState.selector,
      elementHtml: capAttributeValues(clone.outerHTML),
      moveType: isReparent ? 'reparent' : moveState.moveType,
      originalIndex: moveState.originalIndex,
      newIndex: moveState.newIndex,
      totalSiblings: moveState.siblings.length,
      containerHtml,
      parentSelector: parentSelector || undefined,
      parentSourceLine,
      deltaX: Math.round(deltaX),
      deltaY: Math.round(deltaY),
      currentClasses: getClassName(moveState.element),
      siblings,
    };
    if (isReparent) {
      payload.newParentSelector = newParentSelector || undefined;
      payload.newContainerHtml = newContainerHtml || undefined;
      payload.newParentSourceLine = newParentSourceLine;
      payload.insertIndex = moveState.dropTargetIndex;
      payload.sourceSiblings = sourceSiblings;
    }
    window.parent.postMessage(payload, '*');
  }

  cleanupMove();
}

function cancelMove() {
  if (!moveState) return;
  window.parent.postMessage({ type: 'MOVE_CANCELLED' }, '*');
  cleanupMove();
}

function abortDrag() {
  if (!moveState) return;
  if (moveState.ghost) {
    moveState.ghost.remove();
    moveState.ghost = null;
  }
  if (moveState.dropIndicator) {
    moveState.dropIndicator.remove();
    moveState.dropIndicator = null;
  }
  if (moveState.element) moveState.element.classList.remove('move-original-faded');
  hideDropTargetHighlight();
  document.removeEventListener('pointermove', handleMovePointerMove);
  document.removeEventListener('pointerup', handleMovePointerUp);
  document.removeEventListener('pointercancel', handleMovePointerCancel);
  document.body.style.cursor = '';
  moveState.isDragging = false;
  moveState.dropTarget = null;
  moveState.isNoop = false;
  updateMoveHandle();
  window.parent.postMessage({ type: 'MOVE_DRAG_ABORTED' }, '*');
}

function cleanupMove() {
  if (moveState) {
    if (moveState.ghost) {
      moveState.ghost.remove();
    }
    if (moveState.dropIndicator) moveState.dropIndicator.remove();
    if (moveState.element) {
      moveState.element.classList.remove('move-original-faded');
    }
    document.removeEventListener('keydown', handleMoveKeyDown);
    document.removeEventListener('pointermove', handleMovePointerMove);
    document.removeEventListener('pointerup', handleMovePointerUp);
    document.removeEventListener('pointercancel', handleMovePointerCancel);
    document.body.style.cursor = '';
  }
  if (moveHandleEl) {
    moveHandleEl.remove();
    moveHandleEl = null;
  }
  hideDropTargetHighlight();
  moveState = null;
  syncInspectorPassthrough();
}

let moveIndicatorEl = null;
let moveHandleEl = null;
let moveIndicatorParams = null;
let inspectorActive = false;
let hoverSelector = null;
let inspectorOverlayEl = null;

function clearHoverOverlay() {
  if (!hoverSelector) return;
  trackedOverlays = trackedOverlays.filter(entry => {
    if (entry.style === 'hover') {
      entry.svg.remove();
      return false;
    }
    return true;
  });
  hoverSelector = null;
}

function measureElement(target) {
  const st = target && target.__puttySceneTarget;
  let rawHtml = '';
  if (st) {
    rawHtml = st.getElementHtml();
  } else {
    const clone = target.cloneNode(true);
    const activeEdit = activeEditSession();
    if (activeEdit && target === activeEdit.element) {
      if (activeEdit.priorContentEditable === null) clone.removeAttribute('contenteditable');
      else clone.setAttribute('contenteditable', activeEdit.priorContentEditable);
      clone.style.cursor = activeEdit.priorCursor;
      if (clone.getAttribute('style') === '') clone.removeAttribute('style');
    }
    applyDepthCap(clone, MAX_CAPTURE_DEPTH);
    if (clone.innerHTML.length > 200) {
      clone.innerHTML = clone.innerHTML.substring(0, 200) + '...';
    }
    rawHtml = clone.outerHTML;
  }
  const rect = target.getBoundingClientRect();
  const selector = getCssSelector(target);
  const html = capAttributeValues(rawHtml);
  const tagName = st ? st.tagName : target.tagName;
  const src = parseSrc(target);
  const sourceLine = src?.line;
  const sourceCol = src?.col;
  const sourceRef = sourceRefOf(target);
  const textContent = st
    ? (st.getTextContent() || '')
    : (target.textContent?.trim().substring(0, 50) || '');
  const textEditable = isTextLeaf(target);
  const ariaLabel = target.getAttribute('aria-label') || '';
  const className = getClassName(target);
  const elemRect = {
    top: Math.round(rect.top),
    left: Math.round(rect.left),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
  };
  let siblingTags = '';
  if (!st && target.parentElement) {
    siblingTags = Array.from(target.parentElement.children)
      .filter(el => el !== target)
      .slice(0, 10)
      .map(el => {
        const tag = el.tagName.toLowerCase();
        const type = el.getAttribute('type');
        const role = el.getAttribute('role');
        const text = el.textContent?.trim().substring(0, 30);
        let s = '<' + tag;
        if (type) s += ' type="' + type + '"';
        if (role) s += ' role="' + role + '"';
        s += '>';
        if (text) s += '"' + text + '"';
        return s;
      })
      .join(', ');
  }
  return {
    selector,
    elementHtml: html,
    tagName,
    sourceLine,
    sourceCol,
    sourceRef,
    textContent,
    ariaLabel,
    className,
    elementRect: elemRect,
    siblingTags,
    textEditable,
  };
}

function measurementKey(measured) {
  return JSON.stringify([
    measured.selector,
    measured.elementHtml,
    measured.sourceLine,
    measured.sourceCol,
    measured.sourceRef,
    measured.textContent,
    measured.ariaLabel,
    measured.className,
    measured.elementRect.top + Math.round(window.scrollY),
    measured.elementRect.left + Math.round(window.scrollX),
    measured.elementRect.width,
    measured.elementRect.height,
    measured.textEditable,
  ]);
}

function describeElement(target, measured) {
  const componentNames = getComponentNames(target);
  const instance = getInstanceInfo(target);
  return Object.assign({}, measured, { componentNames, instance: instance || undefined });
}

function sendElementInfo(target, x, y, shiftKey) {
  const description = describeElement(target, measureElement(target));
  window.parent.postMessage(Object.assign({
    type: 'PREVIEW_CONTEXT_MENU',
    x,
    y,
    shiftKey: !!shiftKey,
  }, description), '*');
}

let sceneProxyHost = null;
let sceneProxySeq = 0;
const sceneNodeToProxy = new WeakMap();

function ensureSceneProxyHost() {
  if (sceneProxyHost && sceneProxyHost.isConnected) return sceneProxyHost;
  sceneProxyHost = document.createElement('div');
  sceneProxyHost.setAttribute('data-app-scene-proxies', '');
  sceneProxyHost.style.cssText = 'display:none !important;pointer-events:none !important;';
  document.body.appendChild(sceneProxyHost);
  return sceneProxyHost;
}

function syncSceneProxies() {
  for (const root of Array.from(sceneFiberRoots)) {
    const ci = root && root.containerInfo;
    const st = ci && typeof ci.getState === 'function' ? ci.getState() : null;
    if (st && st.gl && st.gl.domElement && !st.gl.domElement.isConnected) {
      sceneFiberRoots.delete(root);
    }
  }
  if (!sceneProxyHost) return;
  const children = Array.from(sceneProxyHost.children);
  for (let i = 0; i < children.length; i++) {
    const proxy = children[i];
    const st = proxy.__puttySceneTarget;
    if (!st) continue;
    if (!st.isAlive()) {
      proxy.remove();
    } else {
      st.syncPuttysrc();
    }
  }
}

function getDomFiberSync(el) {
  const bippy = getBippy();
  if (!bippy) return null;
  let cur = el;
  while (cur && cur !== document.body) {
    const fiber = bippy.getFiber(cur);
    if (fiber) return fiber;
    cur = cur.parentElement;
  }
  return null;
}

function unwrapHookRefValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('current' in val) {
    const inner = val.current;
    if (inner && typeof inner === 'object' && 'obj' in inner && 'alive' in inner) {
      return inner.obj;
    }
    return val;
  }
  return null;
}

function findR3fContext(canvas) {
  for (const root of sceneFiberRoots) {
    const st = root && root.containerInfo && typeof root.containerInfo.getState === 'function'
      ? root.containerInfo.getState()
      : null;
    if (st && st.gl && st.gl.domElement === canvas && st.scene && st.camera && st.raycaster) {
      return { state: st, fiberRoot: root };
    }
  }
  return null;
}

function findKonvaContext(canvas) {
  let domFiber = getDomFiberSync(canvas);
  let stage = null;
  let fiberRoot = null;
  while (domFiber) {
    let hs = domFiber.memoizedState;
    while (hs) {
      const refObj = unwrapHookRefValue(hs.memoizedState);
      const cur = refObj && refObj.current;
      if (cur && typeof cur === 'object') {
        if (typeof cur.getIntersection === 'function' && cur.content && cur.content.contains(canvas)) {
          stage = cur;
        } else if (cur.containerInfo && cur.current && cur.containerInfo.content && cur.containerInfo.content.contains(canvas)) {
          fiberRoot = cur;
          if (!stage) stage = cur.containerInfo;
        }
      }
      hs = hs.next;
    }
    if (stage && fiberRoot) break;
    domFiber = domFiber.return;
  }
  if (!stage) return null;
  return { stage, fiberRoot };
}

function findFiberInRoot(fiberRoot, matchFn) {
  if (!fiberRoot || !fiberRoot.current) return null;
  const bippy = getBippy();
  if (!bippy) return null;
  return bippy.traverseFiber(fiberRoot.current, (f) => !!matchFn(f)) || null;
}

function findPuttysrcOnFiberChain(fiber) {
  let cur = fiber;
  let guard = 0;
  while (cur && guard < 200) {
    guard++;
    const src = cur.memoizedProps && cur.memoizedPropssrc;
    if (typeof src === 'string' && SOURCE_REF_RE.test(src)) return src;
    cur = cur.return;
  }
  return null;
}

function getOrCreateSceneProxy(hitNode, spec) {
  const existing = sceneNodeToProxy.get(hitNode);
  if (existing && existing.isConnected) {
    existing.__puttySceneTarget.syncPuttysrc();
    return existing;
  }

  let stampedNode = hitNode;
  const resolveDirectSrc = () => {
    let cur = hitNode;
    while (cur && cur !== spec.rootNode) {
      const src = spec.readNodeSrc(cur);
      if (typeof src === 'string' && SOURCE_REF_RE.test(src)) {
        stampedNode = cur;
        return src;
      }
      cur = cur.parent;
    }
    return null;
  };

  const getFiber = () => {
    const direct = findFiberInRoot(spec.fiberRoot, (f) => spec.matchesFiber(f, hitNode));
    if (direct) return direct;
    resolveDirectSrc();
    if (stampedNode !== hitNode) {
      return findFiberInRoot(spec.fiberRoot, (f) => spec.matchesFiber(f, stampedNode));
    }
    return null;
  };

  const readPuttysrc = () => {
    const ownSrc = spec.readNodeSrc(hitNode);
    if (typeof ownSrc === 'string' && SOURCE_REF_RE.test(ownSrc)) {
      stampedNode = hitNode;
      return ownSrc;
    }
    return findPuttysrcOnFiberChain(getFiber()) || resolveDirectSrc();
  };

  const host = ensureSceneProxyHost();
  const proxyEl = document.createElement('div');
  sceneProxySeq += 1;
  proxyEl.id = 'app-scene-' + sceneProxySeq;

  const syncPuttysrc = () => {
    const src = readPuttysrc();
    if (src) proxyEl.setAttribute('puttysrc', src);
    else proxyEl.removeAttribute('puttysrc');
    return src;
  };
  syncPuttysrc();

  let lastRect = new DOMRect(0, 0, 0, 0);
  proxyEl.getBoundingClientRect = () => {
    if (!spec.isAlive()) {
      proxyEl.remove();
      return lastRect;
    }
    lastRect = spec.computeRect();
    return lastRect;
  };

  proxyEl.__puttySceneTarget = {
    canvas: spec.canvas,
    tagName: spec.tagName,
    isAlive: spec.isAlive,
    syncPuttysrc,
    getFiber,
    getTextContent: spec.getTextContent,
    getElementHtml: () => spec.getElementHtml(syncPuttysrc()),
  };

  host.appendChild(proxyEl);
  sceneNodeToProxy.set(hitNode, proxyEl);
  return proxyEl;
}

function isR3fObjectVisible(obj) {
  let cur = obj;
  while (cur) {
    if (cur.visible === false) return false;
    cur = cur.parent;
  }
  return true;
}

function isR3fLineOrHelper(obj) {
  if (!obj) return true;
  if (obj.isLine || obj.isLine2 || obj.isLineSegments || obj.isLineSegments2 || obj.isLineLoop) return true;
  const t = String(obj.type || '');
  return t.indexOf('Line') !== -1 || t.indexOf('Helper') !== -1 || t === 'Grid';
}

function isR3fClipSpaceQuad(obj) {
  if (!obj || !obj.isMesh) return false;
  const mat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
  const vs = mat && typeof mat.vertexShader === 'string' ? mat.vertexShader : '';
  return vs.indexOf('gl_Position') !== -1 && vs.indexOf('projectionMatrix') === -1;
}

function computeR3fScreenRect(hitObj, canvas, state, instanceId) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return rect;
  if (isR3fClipSpaceQuad(hitObj)) return rect;
  try {
    if (typeof state.camera.updateMatrixWorld === 'function') state.camera.updateMatrixWorld();
    if (typeof hitObj.updateWorldMatrix === 'function') hitObj.updateWorldMatrix(true, false);
    const Vector3 = state.scene.position.constructor;
    let worldMat = hitObj.matrixWorld;
    if (instanceId != null && typeof hitObj.getMatrixAt === 'function') {
      const Matrix4 = hitObj.matrixWorld.constructor;
      const instMat = new Matrix4();
      hitObj.getMatrixAt(instanceId, instMat);
      worldMat = hitObj.matrixWorld.clone().multiply(instMat);
    }
    const geom = hitObj.geometry;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    const projectPoint = (v) => {
      v.project(state.camera);
      const sx = rect.left + ((v.x + 1) / 2) * rect.width;
      const sy = rect.top + ((-v.y + 1) / 2) * rect.height;
      if (sx < minX) minX = sx;
      if (sy < minY) minY = sy;
      if (sx > maxX) maxX = sx;
      if (sy > maxY) maxY = sy;
    };

    const gType = geom && geom.type ? String(geom.type) : '';
    const isSpherical =
      gType === 'SphereGeometry' ||
      gType === 'IcosahedronGeometry' ||
      gType === 'OctahedronGeometry' ||
      gType === 'DodecahedronGeometry';

    if (isSpherical && geom) {
      if (!geom.boundingSphere && typeof geom.computeBoundingSphere === 'function') {
        geom.computeBoundingSphere();
      }
      const baseR = (geom.parameters && typeof geom.parameters.radius === 'number')
        ? geom.parameters.radius
        : (geom.boundingSphere ? geom.boundingSphere.radius : 0);
      if (baseR > 0) {
        const center = geom.boundingSphere && geom.boundingSphere.center
          ? geom.boundingSphere.center.clone().applyMatrix4(worldMat)
          : new Vector3().setFromMatrixPosition(worldMat);
        const scale = new Vector3().setFromMatrixScale(worldMat);
        const r = baseR * Math.max(Math.abs(scale.x), Math.abs(scale.y), Math.abs(scale.z));
        const me = state.camera.matrixWorld.elements;
        const right = new Vector3(me[0], me[1], me[2]).normalize().multiplyScalar(r);
        const up = new Vector3(me[4], me[5], me[6]).normalize().multiplyScalar(r);
        projectPoint(center.clone().add(right).add(up));
        projectPoint(center.clone().add(right).sub(up));
        projectPoint(center.clone().sub(right).add(up));
        projectPoint(center.clone().sub(right).sub(up));
      }
    }

    if (!Number.isFinite(minX) && geom) {
      if (!geom.boundingBox && typeof geom.computeBoundingBox === 'function') {
        geom.computeBoundingBox();
      }
      const bb = geom.boundingBox;
      if (bb) {
        const v = new Vector3();
        for (let ix = 0; ix < 2; ix++) {
          for (let iy = 0; iy < 2; iy++) {
            for (let iz = 0; iz < 2; iz++) {
              v.set(
                ix ? bb.max.x : bb.min.x,
                iy ? bb.max.y : bb.min.y,
                iz ? bb.max.z : bb.min.z
              ).applyMatrix4(worldMat);
              projectPoint(v);
            }
          }
        }
      }
    }

    if (!Number.isFinite(minX)) {
      const center = new Vector3().setFromMatrixPosition(worldMat);
      projectPoint(center);
      minX -= 16; minY -= 16; maxX += 16; maxY += 16;
    }

    const left = Math.round(Math.max(rect.left, Math.min(rect.right - 4, minX)));
    const top = Math.round(Math.max(rect.top, Math.min(rect.bottom - 4, minY)));
    const right = Math.round(Math.min(rect.right, Math.max(left + 4, maxX)));
    const bottom = Math.round(Math.min(rect.bottom, Math.max(top + 4, maxY)));
    return new DOMRect(left, top, Math.max(4, right - left), Math.max(4, bottom - top));
  } catch (e) {
    return rect;
  }
}

function getOrCreateR3fInstanceKey(hitObj, instanceId) {
  if (instanceId == null) return hitObj;
  if (!hitObj.__puttyInstKeys) hitObj.__puttyInstKeys = new Map();
  let key = hitObj.__puttyInstKeys.get(instanceId);
  if (!key) {
    key = { hitObj, instanceId, parent: hitObj.parent };
    hitObj.__puttyInstKeys.set(instanceId, key);
  }
  return key;
}

function getOrCreateR3fSceneProxy(hitObj, canvas, state, fiberRoot, instanceId) {
  const proxyKey = getOrCreateR3fInstanceKey(hitObj, instanceId);
  return getOrCreateSceneProxy(proxyKey, {
    canvas,
    rootNode: state.scene,
    fiberRoot,
    tagName: hitObj.isInstancedMesh ? 'instancedMesh' : 'mesh',
    readNodeSrc: (cur) => {
      const real = cur === proxyKey ? hitObj : cur;
      return real && (realsrc || (real.__r3f && real.__r3f.props && real.__r3f.propssrc));
    },
    matchesFiber: (f, node) => {
      const real = node === proxyKey ? hitObj : node;
      return (
        f.stateNode === real ||
        f.stateNode === real.__r3f ||
        (f.stateNode && f.stateNode.object === real)
      );
    },
    isAlive: () => {
      if (!canvas.isConnected) return false;
      let p = hitObj;
      while (p) {
        if (p === state.scene) return true;
        p = p.parent;
      }
      return false;
    },
    computeRect: () => computeR3fScreenRect(hitObj, canvas, state, instanceId),
    getTextContent: () => '',
    getElementHtml: (puttysrc) => {
      const tag = hitObj.isInstancedMesh ? 'instancedMesh' : 'mesh';
      const gType = hitObj.geometry && hitObj.geometry.type ? hitObj.geometry.type : 'Geometry';
      const mat = Array.isArray(hitObj.material) ? hitObj.material[0] : hitObj.material;
      const color = mat && mat.color && typeof mat.color.getHexString === 'function'
        ? '#' + mat.color.getHexString()
        : '';
      const pos = hitObj.position
        ? '[' + [hitObj.position.x, hitObj.position.y, hitObj.position.z].map((n) => Number(n.toFixed(2))).join(', ') + ']'
        : '';
      let attrs = ' geometry="' + gType + '"';
      if (color) attrs += ' material-color="' + color + '"';
      if (instanceId != null) attrs += ' instanceId={' + instanceId + '}';
      else if (pos) attrs += ' position="' + pos + '"';
      if (puttysrc) attrs += ' puttysrc="' + puttysrc + '"';
      return '<' + tag + attrs + ' />';
    },
  });
}

function pickR3fSceneObject(canvas, clientX, clientY) {
  const ctx = findR3fContext(canvas);
  if (!ctx) return null;
  const { state, fiberRoot } = ctx;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;

  try {
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    if (!state.__puttyRaycaster) {
      const Raycaster = state.raycaster.constructor;
      const rc = new Raycaster();
      if (rc.params && rc.params.Line) rc.params.Line.threshold = 0.08;
      state.__puttyRaycaster = rc;
      const Vector2 = state.pointer.constructor;
      state.__puttyNdc = new Vector2();
    }
    state.__puttyNdc.set(ndcX, ndcY);
    state.__puttyRaycaster.setFromCamera(state.__puttyNdc, state.camera);
    const rawHits = state.__puttyRaycaster.intersectObjects(state.scene.children, true);
    const visibleHits = rawHits.filter((h) => h && h.object && isR3fObjectVisible(h.object));
    if (visibleHits.length > 0) {
      const solidHits = visibleHits.filter((h) => !isR3fLineOrHelper(h.object));
      const chosenHit = solidHits.length > 0 ? solidHits[0] : visibleHits[0];
      const instId = typeof chosenHit.instanceId === 'number' ? chosenHit.instanceId : null;
      return getOrCreateR3fSceneProxy(chosenHit.object, canvas, state, fiberRoot, instId);
    }
    let clipQuad = null;
    state.scene.traverse((o) => {
      if (!clipQuad && isR3fObjectVisible(o) && isR3fClipSpaceQuad(o)) clipQuad = o;
    });
    if (clipQuad) {
      return getOrCreateR3fSceneProxy(clipQuad, canvas, state, fiberRoot, null);
    }
    return null;
  } catch (e) {
    return null;
  }
}

function isFullStageKonvaBackground(node, stageW, stageH) {
  if (!node || typeof node.getClassName !== 'function') return false;
  const cls = node.getClassName();
  if (cls !== 'Rect' && cls !== 'Image') return false;
  const cr = typeof node.getClientRect === 'function' ? node.getClientRect() : null;
  if (!cr) return false;
  return (
    cr.width >= stageW * 0.92 &&
    cr.height >= stageH * 0.92 &&
    Math.abs(cr.x) <= stageW * 0.05 &&
    Math.abs(cr.y) <= stageH * 0.05
  );
}

// Konva getIntersection loops without bound on custom Shape hitCanvas pixels, causing GPU readback stalls.
// Bounds the antialias check to a few pixels and skips stages without hit shapes.
function boundedKonvaIntersection(stage, pos, allShapes) {
  let hasHitShapes = false;
  for (let i = 0; i < allShapes.length; i++) {
    const s = allShapes[i];
    if (!s || typeof s.getClassName !== 'function') continue;
    if (s.getClassName() !== 'Shape') {
      hasHitShapes = true;
      break;
    }
    if (s.attrs && typeof s.attrs.hitFunc === 'function') {
      hasHitShapes = true;
      break;
    }
    const sf = s.attrs && s.attrs.sceneFunc;
    if (typeof sf === 'function' && sf.toString().indexOf('fillStrokeShape') !== -1) {
      hasHitShapes = true;
      break;
    }
  }
  if (!hasHitShapes) return null;

  const layers = stage && stage.children;
  if (!layers) return null;
  const offsets = [
    [0, 0],
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let li = layers.length - 1; li >= 0; li--) {
    const layer = layers[li];
    if (
      !layer ||
      (typeof layer.isListening === 'function' && !layer.isListening()) ||
      (typeof layer.isVisible === 'function' && !layer.isVisible())
    ) {
      continue;
    }
    if (typeof layer._getIntersection !== 'function') {
      if (typeof layer.getIntersection === 'function') {
        const fallbackHit = layer.getIntersection(pos);
        if (fallbackHit) return fallbackHit;
      }
      continue;
    }
    for (let oi = 0; oi < offsets.length; oi++) {
      const res = layer._getIntersection({
        x: pos.x + offsets[oi][0],
        y: pos.y + offsets[oi][1],
      });
      if (res && res.shape) return res.shape;
      if (!res || !res.antialiased) break;
    }
  }
  return null;
}

let konvaProbeState = null;

function getKonvaProbe() {
  if (konvaProbeState) return konvaProbeState;
  const PW = 240;
  const PH = 150;
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const raw = c.getContext('2d', { willReadFrequently: true });
  if (!raw) return null;
  const origClear = CanvasRenderingContext2D.prototype.clearRect;
  const origFillRect = CanvasRenderingContext2D.prototype.fillRect;
  const origBeginPath = CanvasRenderingContext2D.prototype.beginPath;
  const origRect = CanvasRenderingContext2D.prototype.rect;
  const origFill = CanvasRenderingContext2D.prototype.fill;
  const visited = new Uint32Array(PW * PH);
  const queue = new Int32Array(PW * PH);
  const state = {
    PW,
    PH,
    sw: 1,
    sh: 1,
    atOrigin: true,
    fullPath: false,
    raw,
    origClear,
    wrap: null,
    visited,
    queue,
    visitTag: 1,
  };
  const isBackdropRect = (x, y, w, h) =>
    state.atOrigin &&
    Math.abs(x) <= state.sw * 0.15 &&
    Math.abs(y) <= state.sh * 0.15 &&
    Math.abs(w) >= state.sw * 0.85 &&
    Math.abs(h) >= state.sh * 0.85;
  raw.clearRect = function () {};
  raw.fillRect = function (x, y, w, h) {
    if (isBackdropRect(x, y, w, h)) return;
    return origFillRect.call(raw, x, y, w, h);
  };
  raw.beginPath = function () {
    state.fullPath = false;
    return origBeginPath.call(raw);
  };
  raw.rect = function (x, y, w, h) {
    if (isBackdropRect(x, y, w, h)) state.fullPath = true;
    return origRect.call(raw, x, y, w, h);
  };
  raw.fill = function () {
    if (state.fullPath) return;
    return origFill.apply(raw, arguments);
  };
  state.wrap = new Proxy(raw, {
    get(t, k) {
      if (k === '_context') return t;
      if (k === 'fillStrokeShape') {
        return (sh) => {
          const f = sh && typeof sh.fill === 'function' ? sh.fill() : null;
          if (f) {
            t.fillStyle = f;
            t.fill();
          }
          const st = sh && typeof sh.stroke === 'function' ? sh.stroke() : null;
          if (st) {
            t.strokeStyle = st;
            t.stroke();
          }
        };
      }
      const v = t[k];
      return typeof v === 'function' ? v.bind(t) : v;
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    },
  });
  konvaProbeState = state;
  return konvaProbeState;
}

function getKonvaShapeMask(shape, sw, sh) {
  const fn = typeof shape.sceneFunc === 'function' ? shape.sceneFunc() : null;
  if (typeof fn !== 'function' || sw <= 0 || sh <= 0) return null;
  const now = performance.now();
  const cached = shape.__puttyMaskCache;
  if (cached && cached.sw === sw && cached.sh === sh && now - cached.at < 75) {
    return cached.isBackdrop ? null : cached;
  }
  const probe = getKonvaProbe();
  if (!probe) return null;
  const { PW, PH, raw, origClear, wrap } = probe;
  probe.sw = sw;
  probe.sh = sh;
  probe.fullPath = false;
  probe.atOrigin = true;
  origClear.call(raw, 0, 0, PW, PH);
  raw.save();
  try {
    raw.globalAlpha = 1;
    raw.globalCompositeOperation = 'source-over';
    raw.scale(PW / sw, PH / sh);
    if (typeof shape.getAbsoluteTransform === 'function') {
      const m = shape.getAbsoluteTransform().getMatrix();
      probe.atOrigin = Math.abs(m[4]) <= sw * 0.15 && Math.abs(m[5]) <= sh * 0.15;
      raw.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
    }
    fn(wrap, shape);
  } catch (e) {
    raw.restore();
    return null;
  }
  raw.restore();

  const rgba = raw.getImageData(0, 0, PW, PH).data;
  const mask = new Uint8Array(PW * PH);
  const rowFill = new Uint16Array(PH);
  let filled = 0;
  for (let y = 0; y < PH; y++) {
    const row = y * PW;
    let rf = 0;
    for (let x = 0; x < PW; x++) {
      if (rgba[(row + x) * 4 + 3] > 115) {
        mask[row + x] = 1;
        filled++;
        rf++;
      }
    }
    rowFill[y] = rf;
  }
  const isBackdrop = filled === 0 || filled >= PW * PH * 0.85;
  const entry = { sw, sh, at: now, isBackdrop, mask, rowFill, PW, PH };
  shape.__puttyMaskCache = entry;
  return isBackdrop ? null : entry;
}

function extractKonvaMaskIsland(maskEntry, centerCellX, centerCellY, searchRadius) {
  const { mask, rowFill, PW, PH, sw, sh } = maskEntry;
  let seedX = -1;
  let seedY = -1;
  let bestD2 = Infinity;
  for (let dy = -searchRadius; dy <= searchRadius; dy++) {
    const yy = centerCellY + dy;
    if (yy < 0 || yy >= PH) continue;
    for (let dx = -searchRadius; dx <= searchRadius; dx++) {
      const xx = centerCellX + dx;
      if (xx < 0 || xx >= PW) continue;
      if (mask[yy * PW + xx]) {
        const d2 = dx * dx + dy * dy;
        if (d2 < bestD2) {
          bestD2 = d2;
          seedX = xx;
          seedY = yy;
        }
      }
    }
  }
  if (seedX < 0) return null;

  const probe = getKonvaProbe();
  probe.visitTag = (probe.visitTag + 1) | 0 || 1;
  const tag = probe.visitTag;
  const { visited, queue } = probe;
  const seedOnSpanRow = rowFill[seedY] > PW * 0.58;

  let head = 0;
  let tail = 0;
  const startIdx = seedY * PW + seedX;
  visited[startIdx] = tag;
  queue[tail++] = startIdx;

  let minX = seedX;
  let maxX = seedX;
  let minY = seedY;
  let maxY = seedY;

  while (head < tail && tail < 9000) {
    const cur = queue[head++];
    const cy = (cur / PW) | 0;
    const cx = cur - cy * PW;
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;

    for (let dy = -2; dy <= 2; dy++) {
      const ny = cy + dy;
      if (ny < 0 || ny >= PH) continue;
      if (!seedOnSpanRow && rowFill[ny] > PW * 0.58) continue;
      const rowOff = ny * PW;
      for (let dx = -2; dx <= 2; dx++) {
        const nx = cx + dx;
        if (nx < 0 || nx >= PW) continue;
        const nIdx = rowOff + nx;
        if (mask[nIdx] && visited[nIdx] !== tag) {
          visited[nIdx] = tag;
          queue[tail++] = nIdx;
        }
      }
    }
  }

  if (tail < 2) return null;

  const padX = sw / PW;
  const padY = sh / PH;
  const x = Math.max(0, (minX * sw) / PW - padX);
  const y = Math.max(0, (minY * sh) / PH - padY);
  const right = Math.min(sw, ((maxX + 1) * sw) / PW + padX);
  const bottom = Math.min(sh, ((maxY + 1) * sh) / PH + padY);
  return {
    cx: (minX + maxX) * 0.5,
    cy: (minY + maxY) * 0.5,
    bounds: { x, y, width: Math.max(6, right - x), height: Math.max(6, bottom - y) },
    at: performance.now(),
  };
}

function computeKonvaScreenRect(node, stage, islandRecord) {
  const rect = stage.content.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return rect;
  const sw = (typeof stage.width === 'function' ? stage.width() : 0) || rect.width;
  const sh = (typeof stage.height === 'function' ? stage.height() : 0) || rect.height;
  let cr = null;
  if (islandRecord) {
    if (performance.now() - islandRecord.at > 80) {
      const maskEntry = getKonvaShapeMask(node, sw, sh);
      if (maskEntry) {
        const tracked = extractKonvaMaskIsland(
          maskEntry,
          Math.round(islandRecord.cx),
          Math.round(islandRecord.cy),
          7
        );
        if (tracked) {
          islandRecord.cx = tracked.cx;
          islandRecord.cy = tracked.cy;
          islandRecord.bounds = tracked.bounds;
          islandRecord.at = tracked.at;
        }
      }
    }
    cr = islandRecord.bounds;
  } else {
    cr = node.getClientRect();
  }
  const sx = rect.width / sw;
  const sy = rect.height / sh;
  const left = Math.round(rect.left + cr.x * sx);
  const top = Math.round(rect.top + cr.y * sy);
  const width = Math.max(4, Math.round(cr.width * sx));
  const height = Math.max(4, Math.round(cr.height * sy));
  return new DOMRect(left, top, width, height);
}

function getOrCreateKonvaSceneProxy(hitNode, canvas, stage, fiberRoot, islandRecord) {
  const className = typeof hitNode.getClassName === 'function' ? hitNode.getClassName() : 'Shape';
  const proxyKey = islandRecord || hitNode;
  return getOrCreateSceneProxy(proxyKey, {
    canvas,
    rootNode: stage,
    fiberRoot,
    tagName: className,
    readNodeSrc: (cur) => {
      const real = cur === islandRecord ? hitNode : cur;
      return real && real.attrs && real.attrssrc;
    },
    matchesFiber: (f, node) => f.stateNode === (node === islandRecord ? hitNode : node),
    isAlive: () =>
      canvas.isConnected &&
      typeof hitNode.getStage === 'function' &&
      hitNode.getStage() === stage,
    computeRect: () => computeKonvaScreenRect(hitNode, stage, islandRecord || null),
    getTextContent: () => {
      const t = hitNode.attrs && hitNode.attrs.text;
      return typeof t === 'string' ? t.trim().substring(0, 50) : '';
    },
    getElementHtml: (puttysrc) => {
      const attrs = hitNode.attrs || {};
      const parts = [];
      const keys = ['name', 'id', 'text', 'x', 'y', 'width', 'height', 'radius', 'fill', 'stroke', 'points'];
      for (let i = 0; i < keys.length; i++) {
        const k = keys[i];
        if (!(k in attrs) || attrs[k] === undefined) continue;
        if ((k === 'width' || k === 'height' || k === 'x' || k === 'y') && islandRecord) continue;
        const v = attrs[k];
        if (typeof v === 'string') parts.push(k + '="' + v.slice(0, 40) + '"');
        else if (typeof v === 'number') parts.push(k + '={' + Math.round(v * 100) / 100 + '}');
        else if (Array.isArray(v)) parts.push(k + '={[' + v.slice(0, 6).map((n) => Math.round(Number(n) * 10) / 10).join(',') + ']}');
      }
      if (islandRecord && islandRecord.bounds) {
        parts.push(
          'region={' +
            Math.round(islandRecord.bounds.x) +
            ',' +
            Math.round(islandRecord.bounds.y) +
            ',' +
            Math.round(islandRecord.bounds.width) +
            'x' +
            Math.round(islandRecord.bounds.height) +
            '}'
        );
      }
      if (puttysrc) parts.push('puttysrc="' + puttysrc + '"');
      return '<' + className + (parts.length ? ' ' + parts.join(' ') : '') + ' />';
    },
  });
}

function getOrCreateKonvaIslandRecord(shape, island) {
  if (!shape.__puttyIslands) shape.__puttyIslands = [];
  const list = shape.__puttyIslands;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    const dx = it.cx - island.cx;
    const dy = it.cy - island.cy;
    if (dx * dx + dy * dy <= 36) {
      it.cx = island.cx;
      it.cy = island.cy;
      it.bounds = island.bounds;
      it.at = island.at;
      return it;
    }
  }
  if (list.length > 48) list.shift();
  const rec = { cx: island.cx, cy: island.cy, bounds: island.bounds, at: island.at, parent: shape.parent };
  list.push(rec);
  return rec;
}

function pickKonvaSceneObject(canvas, clientX, clientY) {
  const ctx = findKonvaContext(canvas);
  if (!ctx) return null;
  const { stage, fiberRoot } = ctx;
  const rect = stage.content.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  const sw = (typeof stage.width === 'function' ? stage.width() : 0) || rect.width;
  const sh = (typeof stage.height === 'function' ? stage.height() : 0) || rect.height;
  const pos = {
    x: ((clientX - rect.left) / rect.width) * sw,
    y: ((clientY - rect.top) / rect.height) * sh,
  };

  try {
    const allShapes = typeof stage.find === 'function' ? stage.find('Shape') : [];
    const hit = boundedKonvaIntersection(stage, pos, allShapes);
    if (hit && !isFullStageKonvaBackground(hit, sw, sh)) {
      if (typeof hit.getClassName === 'function' && hit.getClassName() === 'Shape') {
        const maskEntry = getKonvaShapeMask(hit, sw, sh);
        if (maskEntry) {
          const cellX = Math.round((pos.x / sw) * (maskEntry.PW - 1));
          const cellY = Math.round((pos.y / sh) * (maskEntry.PH - 1));
          const island = extractKonvaMaskIsland(maskEntry, cellX, cellY, 3);
          if (island) {
            const rec = getOrCreateKonvaIslandRecord(hit, island);
            return getOrCreateKonvaSceneProxy(hit, canvas, stage, fiberRoot, rec);
          }
          return getOrCreateKonvaSceneProxy(hit, canvas, stage, fiberRoot, null);
        }
      } else {
        return getOrCreateKonvaSceneProxy(hit, canvas, stage, fiberRoot, null);
      }
    }
    for (let i = allShapes.length - 1; i >= 0; i--) {
      const s = allShapes[i];
      if (!s || typeof s.getClassName !== 'function' || s.getClassName() !== 'Shape') continue;
      if (typeof s.isVisible === 'function' && !s.isVisible()) continue;
      const maskEntry = getKonvaShapeMask(s, sw, sh);
      if (!maskEntry) continue;
      const cellX = Math.round((pos.x / sw) * (maskEntry.PW - 1));
      const cellY = Math.round((pos.y / sh) * (maskEntry.PH - 1));
      const island = extractKonvaMaskIsland(maskEntry, cellX, cellY, 2);
      if (island) {
        const rec = getOrCreateKonvaIslandRecord(s, island);
        return getOrCreateKonvaSceneProxy(s, canvas, stage, fiberRoot, rec);
      }
    }
    return null;
  } catch (e) {
    return null;
  }
}

function isPickableTarget(el) {
  return !!el && el !== document.body && el !== document.documentElement;
}

function resolveSceneTarget(el, clientX, clientY) {
  if (!isPickableTarget(el)) return null;
  let canvas = el.tagName === 'CANVAS' ? el : null;
  if (!canvas && el.classList && el.classList.contains('konvajs-content')) {
    canvas = el.querySelector('canvas');
  }
  if (!canvas) return el;
  const r3fProxy = pickR3fSceneObject(canvas, clientX, clientY);
  if (r3fProxy) return r3fProxy;
  const konvaProxy = pickKonvaSceneObject(canvas, clientX, clientY);
  if (konvaProxy) return konvaProxy;
  return canvas;
}

function getElementUnderOverlay(x, y) {
  const wasInert = !!(document.body && document.body.hasAttribute('inert'));
  if (wasInert) document.body.removeAttribute('inert');
  if (inspectorOverlayEl) inspectorOverlayEl.style.pointerEvents = 'none';
  overlayHost.style.display = 'none';
  const rawEl = document.elementFromPoint(x, y);
  syncInspectorPassthrough();
  overlayHost.style.display = '';
  if (wasInert) document.body.setAttribute('inert', '');
  return resolveSceneTarget(rawEl, x, y);
}

function pickTargetOf(e) {
  return getElementUnderOverlay(e.clientX, e.clientY);
}

function activateInspector() {
  if (inspectorOverlayEl) return;
  inspectorOverlayEl = document.createElement('div');
  inspectorOverlayEl.setAttribute('data-inspector-shield', '');
  inspectorOverlayEl.style.cssText = 'position:fixed;inset:0;z-index:2147483646;cursor:crosshair;';
  document.body.appendChild(inspectorOverlayEl);

  inspectorOverlayEl.addEventListener('mousemove', (e) => {
    const target = getElementUnderOverlay(e.clientX, e.clientY);
    if (!target) { clearHoverOverlay(); return; }
    const selector = getCssSelector(target);
    if (selector === hoverSelector) return;
    clearHoverOverlay();
    hoverSelector = selector;
    createSelectionSvg(target, 'hover');
  });

  inspectorOverlayEl.addEventListener('mouseleave', () => {
    clearHoverOverlay();
  });

  inspectorOverlayEl.addEventListener('mousedown', (e) => {
    e.preventDefault();
  });

  inspectorOverlayEl.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const target = getElementUnderOverlay(e.clientX, e.clientY);
    if (!target) return;
    clearHoverOverlay();
    sendElementInfo(target, e.clientX, e.clientY, e.shiftKey);
  });
}

function deactivateInspector() {
  if (inspectorOverlayEl) {
    inspectorOverlayEl.remove();
    inspectorOverlayEl = null;
  }
  clearHoverOverlay();
}

window.addEventListener('message', (event) => {
  if (event.data?.type === "CODE_UPDATE") {
    // Runs before the runtime CODE_UPDATE listener because this is the first module script.
    if (activeEditSession() && editStructureBroken()) {
      revertEdit();
      window.parent.postMessage({ type: 'EDIT_SESSION_LOST' }, '*');
    }
    runTypedTextCleanup();
    desyncReported = false;
    selectionRefreshForced = true;
  }
  if (event.data?.type === 'SYNC_OVERLAYS') {
    const wasActive = inspectorActive;
    inspectorActive = !!event.data.inspectorActive;
    if (inspectorActive && !wasActive) {
      activateInspector();
    } else if (!inspectorActive && wasActive) {
      deactivateInspector();
    }
    if ('turnAnts' in event.data) {
      const groups = Array.isArray(event.data.turnAnts) ? event.data.turnAnts : [];
      const desired = new Map();
      for (const g of groups) {
        if (!g) continue;
        const rawSelectors = Array.isArray(g.selectors) ? g.selectors : [];
        const canonicals = [];
        for (const s of rawSelectors) {
          if (!s) continue;
          const el = document.querySelector(s);
          if (el) canonicals.push(getCssSelector(el));
        }
        if (canonicals.length === 0) {
          canonicals.push(getCssSelector(document.body));
        }
        const working = g.state === 'working';
        for (const c of canonicals) {
          const prev = desired.get(c);
          if (!prev) {
            desired.set(c, { working, color: g.color || null, pill: g.pill || null });
            continue;
          }
          if (working) prev.working = true;
          if (!prev.color && g.color) prev.color = g.color;
          if (!prev.pill && g.pill) prev.pill = g.pill;
        }
      }
      trackedOverlays = trackedOverlays.filter(entry => {
        if (!entry.turn) return true;
        if (!desired.has(entry.selector)) {
          entry.svg.style.opacity = '0';
          setTimeout(() => entry.svg.remove(), 150);
          return false;
        }
        return true;
      });
      const existingSelectors = new Set();
      for (const entry of trackedOverlays) {
        if (!entry.turn) continue;
        const want = desired.get(entry.selector);
        applyTurnAntsStyle(entry, want.working, want.color, want.pill);
        existingSelectors.add(entry.selector);
      }
      for (const [canonical, want] of desired) {
        if (existingSelectors.has(canonical)) continue;
        const el = document.querySelector(canonical) || document.body;
        createTurnAntsOverlay(el, want.working, want.color, want.pill);
        existingSelectors.add(canonical);
      }
    }

    if ('picks' in event.data) {
      const picks = Array.isArray(event.data.picks) ? event.data.picks : [];
      syncSelectionEntries(picks);

      for (const entry of trackedOverlays) {
        if (entry.turn || !entry.element || !entry.element.isConnected) continue;
        entry.selector = getCssSelector(entry.element);
      }

      const desired = new Map();
      const held = new Set();
      for (const selector of picks) {
        if (!selector) continue;
        const el = resolveHostSelector(selector);
        if (el) desired.set(getCssSelector(el), el);
        else held.add(selector);
      }

      trackedOverlays = trackedOverlays.filter((entry) => {
        if (entry.turn || entry.style === 'hover') return true;
        if (desired.has(entry.selector)) {
          desired.delete(entry.selector);
          return true;
        }
        if (held.has(entry.selector)) return true;
        entry.svg.style.opacity = '0';
        setTimeout(() => entry.svg.remove(), 150);
        return false;
      });

      for (const [selector, el] of desired) {
        if (trackedOverlays.some((e) => e.turn && e.selector === selector)) continue;
        const hoverEntry =
          hoverSelector === selector
            ? trackedOverlays.find((e) => e.style === 'hover')
            : null;
        if (hoverEntry) {
          hoverEntry.svg.setAttribute('class', 'selection-overlay element');
          hoverEntry.style = 'element';
          hoverEntry.turn = false;
          hoverEntry.element = el;
          hoverSelector = null;
          continue;
        }
        createSelectionSvg(el, 'element');
      }
    }

    if ('moveIndicator' in event.data) {
      const mi = event.data.moveIndicator || null;
      if (mi && mi.containerSelector) {
        if (!moveIndicatorEl) {
          moveIndicatorEl = document.createElement('div');
          moveIndicatorEl.className = 'move-drop-indicator pending';
          overlayShadow.appendChild(moveIndicatorEl);
        }
        moveIndicatorParams = mi;
        updateMoveIndicator();
        if (!trackingFrame) {
          trackingFrame = requestAnimationFrame(trackOverlays);
        }
      } else if (moveIndicatorEl) {
        moveIndicatorEl.remove();
        moveIndicatorEl = null;
        moveIndicatorParams = null;
      }
    }

    if ('rightClickEnabled' in event.data) {
      rightClickEnabled = !!event.data.rightClickEnabled;
    }
    if ('hostShortcutsEnabled' in event.data) {
      hostShortcutsEnabled = !!event.data.hostShortcutsEnabled;
    }

    if (trackedOverlays.length === 0 && peerSelections.length === 0 && !moveIndicatorEl && !moveHandleEl && !hoveredPillEntry && trackingFrame) {
      cancelAnimationFrame(trackingFrame);
      trackingFrame = null;
    }
  }
  if (event.data?.type === 'SYNC_PEER_SELECTIONS') {
    applyPeerSelections(event.data.selections);
  }
  if (event.data?.type === 'SET_USER_CODE_LINE_OFFSET') {
    userCodeLineOffset = Number(event.data.offset) || 0;
  }
  // Iframe inert does not propagate inward in Chromium, so toggle inert on document.body.
  if (event.data?.type === 'SET_APP_INERT') {
    var appInert = !!event.data.inert;
    document.body.toggleAttribute('inert', appInert);
    if (appInert && document.activeElement && document.activeElement !== document.body) {
      try {
        document.activeElement.blur();
      } catch (err) {
        console.warn('preview: blur on inert failed', err);
      }
    }
  }
  if (event.data?.type === 'ENABLE_EDIT_MODE') enableEditMode(event.data.selector, event.data.focus !== false);
  if (event.data?.type === 'EDIT_APPLY') confirmEdit();
  if (event.data?.type === 'EDIT_CANCEL') cancelEdit();
  if (event.data?.type === 'END_SESSIONS') {
    revertEdit();
    cleanupMove();
  }
  if (event.data?.type === 'ENABLE_MOVE_MODE') enableMoveMode(event.data.selector);
  if (event.data?.type === 'CANCEL_MOVE') cancelMove();
  if (event.data?.type === 'SIMULATE_CONTEXT_MENU') {
    const selector = event.data.selector;
    const element = selector ? document.querySelector(selector) : document.body.firstElementChild;
    if (element) {
      const description = describeElement(element, measureElement(element));
      window.parent.postMessage(Object.assign({
        type: 'SIMULATED_CONTEXT_RESULT',
      }, description), '*');
    }
  }
});

// Module scripts register after parse, so signal readiness for the host to push overlays.
window.parent.postMessage({ type: 'PUTTY_OVERLAYS_READY' }, '*');


<script setup lang="ts">
// Adapted from pseudoyuOS MachineLayer.vue and machine.css. See public/pseudoyuOS-LICENSE.txt.
import { onMounted, onUnmounted, ref } from 'vue';

const frame = ref<HTMLDivElement>();
const label = ref<HTMLElement>();
let target: HTMLElement | null = null;
let resize: ResizeObserver;
let changes: MutationObserver;
let events: AbortController;
let pressed = false;
let touch = false;

function clear() {
  target = null;
  pressed = false;
  frame.value?.classList.remove('on');
  resize.disconnect();
  changes.disconnect();
}

function hasText(x: number, y: number, width: number, height: number) {
  const range = document.createRange();
  for (let i = 0; i <= 8; i++) {
    for (const offset of [0, height / 2, height]) {
      const el = document.elementFromPoint(x + width * i / 8, y + offset);
      if (el?.closest('input, svg, .controls, .hardware')) return true;
      for (const node of el?.childNodes ?? []) {
        if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
        range.selectNodeContents(node);
        if (Array.from(range.getClientRects()).some((r) =>
          r.left < x + width && r.right > x && r.top < y + height && r.bottom > y,
        )) return true;
      }
    }
  }
  return false;
}

function place(snap = false) {
  const box = frame.value;
  const caption = label.value;
  if (!target || !box || !caption) return;
  if (!target.isConnected || target.closest('[inert], :disabled') || !target.offsetWidth) {
    clear();
    return;
  }

  // The headline reserves room for the longest line. Frame only the visible phrase.
  const content = target.querySelector('.activity-pair:not([aria-hidden])') ?? target;
  const rect = content.getBoundingClientRect();
  const pad = pressed ? 1 : 4;
  const x = Math.max(0, rect.left - pad);
  const y = Math.max(0, rect.top - pad);
  const w = Math.min(innerWidth, rect.right + pad) - x;
  const h = Math.min(innerHeight, rect.bottom + pad) - y;
  if (w < 12 || h < 12) {
    box.classList.remove('on');
    return;
  }
  box.classList.toggle('snap', snap);
  box.classList.add('on');
  box.style.transform = `translate(${x}px, ${y}px)`;
  box.style.width = `${w}px`;
  box.style.height = `${h}px`;
  caption.textContent = target.dataset.lock ?? '';
  caption.style.visibility = 'hidden';
  if (!caption.textContent) return;

  const bounds = target.closest('.win')?.getBoundingClientRect();
  const left = Math.max(0, bounds?.left ?? 0);
  const right = Math.min(innerWidth, bounds?.right ?? innerWidth);
  const lw = caption.offsetWidth;
  const lh = caption.offsetHeight;
  const spots = [[0, -lh - 3], [-lw - 6, 0], [w + 6, 0], [0, h + 3], [w - lw, -lh - 3]];
  for (const [dx, dy] of spots) {
    if (x + dx < left || x + dx + lw > right || y + dy < 0 || y + dy + lh > innerHeight) continue;
    if (hasText(x + dx, y + dy, lw, lh)) continue;
    caption.style.left = `${dx}px`;
    caption.style.top = `${dy}px`;
    caption.style.visibility = 'visible';
    break;
  }
}

function follow(node: EventTarget | null) {
  const next = node instanceof Element ? node.closest<HTMLElement>('[data-lock]') : null;
  if (next === target) return;
  const first = !target;
  clear();
  if (!next || touch) return;
  target = next;
  resize.observe(next);
  changes.observe(next, { attributeFilter: ['data-lock', 'disabled'] });
  place(first);
}

onMounted(() => {
  events = new AbortController();
  const { signal } = events;
  resize = new ResizeObserver(() => place());
  changes = new MutationObserver(() => place());
  document.addEventListener('pointerover', (event) => {
    touch = event.pointerType === 'touch';
    follow(touch ? null : event.target);
  }, { signal });
  document.addEventListener('pointerout', (event) => {
    if (!event.relatedTarget) clear();
  }, { signal });
  document.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch') return clear();
    if (event.target instanceof Node && target?.contains(event.target)) {
      pressed = true;
      place();
    }
  }, { signal });
  document.addEventListener('pointerup', () => {
    if (!pressed) return;
    pressed = false;
    place();
  }, { signal });
  document.addEventListener('pointercancel', clear, { signal });
  document.addEventListener('keydown', () => { touch = false; }, { signal });
  document.addEventListener('focusin', (event) => {
    if (!touch) follow(event.target);
  }, { signal });
  document.addEventListener('focusout', (event) => {
    if (event.target === target && !event.relatedTarget) clear();
  }, { signal });
  document.addEventListener('scroll', () => place(true), { capture: true, passive: true, signal });
  window.addEventListener('resize', () => place(true), { signal });
  window.addEventListener('blur', clear, { signal });
});

onUnmounted(() => {
  events.abort();
  clear();
});
</script>

<template>
  <div ref="frame" class="lockf" aria-hidden="true">
    <i v-for="corner in 4" :key="corner"></i>
    <b ref="label"></b>
  </div>
</template>

<style scoped>
.lockf {
  position: fixed;
  contain: layout style;
  left: 0;
  top: 0;
  z-index: 60;
  pointer-events: none;
  opacity: 0;
  --slide: 140ms cubic-bezier(0.2, 0.9, 0.3, 1);
  transition: transform var(--slide), width var(--slide), height var(--slide), opacity 120ms;
}
.lockf.on {
  opacity: 1;
}
.lockf.snap {
  transition-property: opacity;
}
i {
  position: absolute;
  width: 12px;
  height: 12px;
  --mark: linear-gradient(var(--yellow), var(--yellow));
  --edge: linear-gradient(#0e0e0d, #0e0e0d);
  background:
    var(--mark) 1px 1px / 10px 2px,
    var(--mark) 1px 1px / 2px 10px,
    var(--edge) 0 0 / 12px 4px,
    var(--edge) 0 0 / 4px 12px;
  background-repeat: no-repeat;
}
i:nth-child(1) { top: 0; left: 0; }
i:nth-child(2) { top: 0; right: 0; transform: rotate(90deg); }
i:nth-child(3) { bottom: 0; right: 0; transform: rotate(180deg); }
i:nth-child(4) { bottom: 0; left: 0; transform: rotate(270deg); }
b {
  position: absolute;
  padding: 2px 6px;
  background: #0e0e0d;
  color: var(--yellow);
  font: 500 11px/13px var(--mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  white-space: nowrap;
}
@media (prefers-reduced-motion: reduce) {
  .lockf { transition: none; }
}
@media print {
  .lockf { display: none; }
}
</style>

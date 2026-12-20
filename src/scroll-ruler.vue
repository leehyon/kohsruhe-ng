<script setup lang="ts">
// Adapted from pseudoyuOS motion.ts (reticle) and machine.css. See public/pseudoyuOS-LICENSE.txt.
import { onMounted, onUnmounted, ref } from 'vue';

const WIDTH = 11;

const props = withDefaults(defineProps<{ sections?: string }>(), {
  sections: '.hero, #records .band',
});
const ruler = ref<HTMLElement>();
const span = ref<HTMLElement>();
const shown = ref(false);
const marks = ref<number[]>([]);
const active = ref(-1);
let top = 0;
let length = 0;
let height = 1;
let queued = 0;
let resizes: ResizeObserver;
let changes: MutationObserver;
let moving = 0;
let events: AbortController;

function place() {
  const y = window.scrollY;
  const vh = window.innerHeight;
  const bracket = span.value;
  if (bracket) {
    bracket.style.transform = `translateY(${Math.min(1, y / height) * length}px)`;
    bracket.style.height = `${Math.max(8, vh / height * length)}px`;
  }
  let current = -1;
  marks.value.forEach((at, index) => {
    if (at <= y + vh * 0.3) current = index;
  });
  active.value = current;
}

function measure() {
  queued = 0;
  const el = ruler.value;
  if (!el) return;
  height = document.documentElement.scrollHeight;
  const vh = window.innerHeight;
  const win = document.querySelector<HTMLElement>('.win');
  const bar = document.querySelector<HTMLElement>('.status');
  const scrollable = Boolean(win) && height - vh >= 24;
  shown.value = scrollable;
  if (!win || !scrollable) return;

  const wb = win.getBoundingClientRect();
  // the ruler rides the window's right edge in the map margin; with no margin beside the window (a phone) it stands down
  if (window.innerWidth - wb.right < WIDTH + 8) {
    shown.value = false;
    return;
  }
  // clear of the window's caption: it scrolls away, the sticky status bar stays
  const head = win.querySelector(':scope > .caption')?.getBoundingClientRect().bottom
    ?? wb.top;
  top = Math.max(bar?.getBoundingClientRect().bottom ?? 0, head + window.scrollY) + 12;
  const left = wb.right - 4;
  const key = document.querySelector('.map-key')?.getBoundingClientRect();
  const keyOverlaps = key && left - 2 < key.right && left + WIDTH + 2 > key.left;
  length = (keyOverlaps ? key.top - 8 : vh - 12) - top;
  if (length < 48) {
    shown.value = false;
    return;
  }
  Object.assign(el.style, {
    top: `${top}px`,
    height: `${length}px`,
    left: `${left}px`,
  });
  marks.value = [...document.querySelectorAll<HTMLElement>(props.sections)]
    .map((section) => section.getBoundingClientRect().top + window.scrollY);
  place();
}

function later() {
  queued ||= requestAnimationFrame(measure);
}

onMounted(() => {
  events = new AbortController();
  const { signal } = events;
  resizes = new ResizeObserver(later);
  resizes.observe(document.body);
  changes = new MutationObserver(later);
  const records = document.querySelector('#records') ?? document.querySelector('.win main');
  if (records) changes.observe(records, { childList: true, subtree: true });
  window.addEventListener('scroll', () => {
    moving ||= requestAnimationFrame(() => {
      moving = 0;
      if (shown.value) place();
    });
  }, { passive: true, signal });
  window.addEventListener('resize', later, { passive: true, signal });
  later();
});

onUnmounted(() => {
  events.abort();
  resizes.disconnect();
  changes.disconnect();
  cancelAnimationFrame(queued);
  cancelAnimationFrame(moving);
});
</script>

<template>
  <div ref="ruler" class="ruler" :hidden="!shown" aria-hidden="true">
    <span
      v-for="(at, index) in marks" :key="`${index}-${at}`" class="mark"
      :class="{ on: index === active }" :style="{ top: `${at / height * length}px` }"
    ></span>
    <b ref="span" class="span"></b>
  </div>
</template>

<style scoped>
/* the homepage's scrollbar: a ruler on the window's right edge, ticks every 5%, one per section (the one being
   read in yellow) and a bracket for the screen's span. The page scrolls natively */
.ruler {
  position: fixed;
  z-index: 30;
  width: 11px;
  pointer-events: none;
  background:
    repeating-linear-gradient(var(--muted) 0 1px, transparent 1px 5%) 3px 0 / 5px 100% no-repeat;
  opacity: 0.72;
}
.ruler[hidden] {
  display: none;
}
.mark {
  position: absolute;
  left: 0;
  width: 11px;
  height: 1px;
  background: var(--muted);
}
.mark.on {
  height: 3px;
  margin-top: -1px;
  background: var(--yellow);
  box-shadow: 0 0 0 1px #0e0e0d;
}
.span {
  position: absolute;
  top: 0;
  left: -2px;
  width: 15px;
  border-block: 1px solid var(--ink);
}
@media print {
  .ruler {
    display: none;
  }
}
</style>

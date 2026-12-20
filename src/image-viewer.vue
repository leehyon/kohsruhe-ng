<script setup lang="ts">
// A print opened over the page, in a window of its own: arrows or ‹ › step through the prints in the
// order they hang, a swipe does the same, Esc or a click on the dimmed page closes it. Adapted from
// pseudoyuOS App.vue's image viewer. See public/pseudoyuOS-LICENSE.txt.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

import type { PhotoEntry } from './photos';

const props = defineProps<{ photos: PhotoEntry[]; index: number }>();
const emit = defineEmits<{ close: []; step: [index: number] }>();

const viewer = ref<HTMLElement>();
const closeButton = ref<HTMLButtonElement>();
let opener: HTMLElement | null = null;
let keys: AbortController;
let touchX = 0;
let touchY = 0;

const photo = computed(() => props.photos[props.index]);

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function trap(event: KeyboardEvent) {
  if (!viewer.value) return;
  const stops = Array.from(viewer.value.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
  if (!stops.length) return;
  const at = stops.indexOf(document.activeElement as HTMLButtonElement);
  event.preventDefault();
  const next = event.shiftKey
    ? stops[(at <= 0 ? stops.length : at) - 1]
    : stops[(at + 1) % stops.length];
  next?.focus();
}

function onKeydown(event: KeyboardEvent) {
  // A native modal (the search palette) takes precedence over the viewer.
  if (event.defaultPrevented || document.querySelector('dialog:modal')) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    emit('close');
  } else if (event.key === 'ArrowRight' && props.index < props.photos.length - 1) {
    event.preventDefault();
    emit('step', props.index + 1);
  } else if (event.key === 'ArrowLeft' && props.index > 0) {
    event.preventDefault();
    emit('step', props.index - 1);
  } else if (event.key === 'Tab') {
    trap(event);
  }
}

function startSwipe(event: TouchEvent) {
  touchX = event.touches[0]?.clientX ?? 0;
  touchY = event.touches[0]?.clientY ?? 0;
}

function endSwipe(event: TouchEvent) {
  const end = event.changedTouches[0];
  if (!end || document.querySelector('dialog:modal')) return;
  const dx = end.clientX - touchX;
  const dy = end.clientY - touchY;
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
  if (dx < 0 && props.index < props.photos.length - 1) emit('step', props.index + 1);
  else if (dx > 0 && props.index > 0) emit('step', props.index - 1);
}

onMounted(() => {
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  keys = new AbortController();
  window.addEventListener('keydown', onKeydown, { signal: keys.signal });
  void nextTick(() => closeButton.value?.focus({ preventScroll: true }));
});

onUnmounted(() => {
  keys.abort();
  if (opener?.isConnected) opener.focus({ preventScroll: true });
});
</script>

<template>
  <Teleport to="body">
    <div
      v-if="photo"
      ref="viewer"
      class="viewer"
      role="dialog"
      aria-modal="true"
      :aria-label="`Image: ${photo.caption}`"
      @click="$emit('close')"
      @touchstart.passive="startSwipe"
      @touchend.passive="endSwipe"
    >
      <figure class="lb" @click.stop>
        <div class="wbar">
          <span class="ell">{{ photo.caption }} · {{ photo.place }}</span>
          <span class="grow"></span>
          <template v-if="photos.length > 1">
            <button
              type="button" class="x" aria-label="Previous image" :disabled="index <= 0"
              @click="$emit('step', index - 1)"
            >‹</button>
            <span class="at">CAM {{ pad(index + 1) }}/{{ pad(photos.length) }}</span>
            <button
              type="button" class="x" aria-label="Next image" :disabled="index >= photos.length - 1"
              @click="$emit('step', index + 1)"
            >›</button>
          </template>
          <button
            ref="closeButton" type="button" class="x" aria-label="Close"
            @click="$emit('close')"
          >×</button>
        </div>
        <img
          :src="photo.file" :alt="photo.caption" :width="photo.width" :height="photo.height"
          :style="{ '--w': `${photo.width}px`, '--r': photo.width / photo.height }"
        >
      </figure>
    </div>
  </Teleport>
</template>

<style scoped>
/* the image in a window of its own over the dimmed page; a click anywhere outside the window closes it */
.viewer {
  position: fixed;
  inset: 0;
  z-index: 500;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(5, 5, 5, 0.86);
  cursor: zoom-out;
}
.lb {
  margin: 0;
  max-width: 100%;
  background: var(--paper);
  border: 1px solid var(--edge);
  box-shadow: 3px 3px var(--edge);
  cursor: default;
}
.wbar {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 0 0 8px;
  overflow: hidden;
  background: #10100f;
  color: #c5c2ba;
  font: 600 12px/1 var(--mono);
  white-space: nowrap;
}
.lb .ell {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.grow {
  flex: 1;
}
.lb .x {
  flex: none;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  background: none;
  border: 0;
  color: #c5c2ba;
  font: 400 20px/1 var(--mono);
  cursor: pointer;
}
.lb .x:hover:not(:disabled) {
  color: var(--yellow);
}
.lb .x:focus-visible {
  outline-offset: -4px;
}
.lb .x:disabled {
  opacity: 0.35;
  cursor: default;
}
.lb .at {
  padding: 0 4px;
  font: 400 11px/1 var(--mono);
  font-variant-numeric: tabular-nums;
  color: #8e8b82;
  white-space: nowrap;
}
.lb img {
  display: block;
  max-width: calc(100vw - 50px);
  max-height: calc(100dvh - 78px);
  object-fit: contain;
  background: var(--well);
}
/* its shape known: as wide as it is, the screen or the screen's height allow, and tall by its ratio */
.lb img:where([style*='--r']) {
  width: min(var(--w), calc(100vw - 50px), calc((100dvh - 78px) * var(--r)));
  aspect-ratio: var(--r);
  height: auto;
}
/* a finger needs 44px, and the window keeps one size from image to image, so ‹ › stay under the finger */
@media (max-width: 720px), (pointer: coarse) {
  .lb .x {
    width: 44px;
    height: 44px;
  }
  .wbar {
    height: 44px;
  }
  .lb img {
    width: calc(100vw - 50px);
    height: calc(100dvh - 96px);
    max-height: none;
  }
}
@media (max-width: 720px) {
  .viewer {
    padding: 8px;
  }
  .lb img {
    width: calc(100vw - 18px);
    max-width: calc(100vw - 18px);
    height: calc(100dvh - 70px);
  }
}
@media print {
  .viewer {
    display: none;
  }
}
</style>

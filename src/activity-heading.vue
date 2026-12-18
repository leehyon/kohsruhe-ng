<script setup lang="ts">
import { onMounted, onUnmounted, ref, watchEffect } from 'vue';

const ACTIVITIES = [
  ['going to bed early', 'doomscrolling.'],
  ['running', 'playing video games.'],
  ['writing code', 'reviewing AI-generated code.'],
  ['reading books', 'asking AI to read them.'],
  ['learning new things', 'installing new tools.'],
  ['touching grass', 'touching keycaps.'],
  ['fixing bugs', 'creating new ones.'],
  ['being productive', 'customizing the terminal.'],
  ['living in the future', 'debugging the present.'],
] as const;
const ROTATION_INTERVAL = 6500;

const heading = ref<HTMLHeadingElement>();
const active = ref(0);
const ready = ref(false);
const turned = ref(false);
const paused = ref(false);
const reducedMotion = ref(false);
const visible = ref(false);
const foreground = ref(false);
const hovered = ref(false);
const focused = ref(false);
let motion: MediaQueryList | undefined;
let observer: IntersectionObserver | undefined;

function nextActivity() {
  active.value = (active.value + 1) % ACTIVITIES.length;
  turned.value = true;
}

function syncMotion() {
  reducedMotion.value = motion?.matches ?? false;
}

function syncVisibility() {
  foreground.value = !document.hidden;
}

function setHovered(event: PointerEvent, value: boolean) {
  if (event.pointerType === 'mouse') hovered.value = value;
}

watchEffect((cleanup) => {
  if (!ready.value || reducedMotion.value || paused.value || !visible.value ||
    !foreground.value || hovered.value || focused.value) return;

  const timer = window.setInterval(nextActivity, ROTATION_INTERVAL);
  cleanup(() => window.clearInterval(timer));
});

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  syncMotion();
  syncVisibility();
  motion.addEventListener('change', syncMotion);
  document.addEventListener('visibilitychange', syncVisibility);
  observer = new IntersectionObserver(([entry]) => { visible.value = entry.isIntersecting; });
  if (heading.value) observer.observe(heading.value);
  ready.value = true;
});

onUnmounted(() => {
  observer?.disconnect();
  motion?.removeEventListener('change', syncMotion);
  document.removeEventListener('visibilitychange', syncVisibility);
});
</script>

<template>
  <h1 ref="heading" class="activity-heading">
    Leehyon, in Putuo, Shanghai, is
    <button
      class="activity-next"
      type="button"
      aria-description="Show next activity"
      :class="{ turned }"
      :disabled="!ready"
      @click="nextActivity"
      @focus="focused = true"
      @blur="focused = false"
      @pointerenter="setHovered($event, true)"
      @pointerleave="setHovered($event, false)"
    >
      <span
        v-for="([before, after], index) in ACTIVITIES"
        :key="before"
        class="activity-pair"
        :aria-hidden="index !== active ? true : undefined"
      ><s>{{ before }}</s>{{ ' ' }}<span class="activity-correction">{{ after }}</span></span>
    </button>
  </h1>
  <button
    type="button"
    class="activity-toggle"
    :class="{ available: ready && !reducedMotion }"
    @click="paused = !paused"
  >{{ paused ? 'Resume rotation' : 'Pause rotation' }}</button>
</template>

<style scoped>
.activity-heading {
  margin: 0;
  font: 600 clamp(32px, 3.15vw, 40px)/1.1 "Segoe UI", system-ui, sans-serif;
  letter-spacing: -0.025em;
}
.activity-next {
  display: grid;
  width: 100%;
  margin-top: 6px;
  font-size: clamp(24px, 2.35vw, 30px);
  line-height: 1.35;
  letter-spacing: inherit;
  text-align: left;
  overflow-wrap: anywhere;
}
/* Inactive lines reserve their wrapped height without entering the accessibility tree. */
.activity-pair {
  grid-area: 1 / 1;
}
.activity-pair[aria-hidden="true"] {
  visibility: hidden;
}
.activity-pair s {
  color: var(--muted);
  text-decoration-thickness: 2px;
}
.activity-next:enabled .activity-correction,
.activity-toggle {
  text-decoration: underline;
  text-decoration-color: var(--rule);
  text-underline-offset: 0.16em;
}
.activity-next:hover .activity-correction,
.activity-toggle:hover {
  text-decoration-color: currentColor;
}
.activity-toggle {
  align-self: flex-start;
  min-height: 30px;
  margin-top: 4px;
  color: var(--muted);
  font: 12px/1.4 var(--mono);
  visibility: hidden;
}
.activity-toggle.available {
  visibility: visible;
}
@media (prefers-reduced-motion: no-preference) {
  .turned .activity-pair:not([aria-hidden]) s {
    animation: mark-correction 150ms ease-out 160ms both;
  }
  .turned .activity-pair:not([aria-hidden]) .activity-correction {
    animation: reveal-correction 220ms ease-out 210ms both;
  }
  @keyframes mark-correction {
    from { text-decoration-color: transparent; }
    to { text-decoration-color: currentColor; }
  }
  @keyframes reveal-correction {
    from { opacity: 0; }
    to { opacity: 1; }
  }
}
</style>

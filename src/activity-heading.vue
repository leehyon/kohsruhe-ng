<script setup lang="ts">
// Adapted from pseudoyuOS MachineHome.vue. See public/pseudoyuOS-LICENSE.txt.
import { onMounted, onUnmounted, ref } from 'vue';

const ACTIVITIES = [
  ['going to bed early', 'doomscrolling'],
  ['running', 'playing video games'],
  ['writing code', 'reviewing AI-generated code'],
  ['reading books', 'asking AI to read them'],
  ['learning new things', 'installing new tools'],
  ['touching grass', 'touching keycaps'],
  ['fixing bugs', 'creating new ones'],
  ['being productive', 'customizing the terminal'],
  ['living in the future', 'debugging the present'],
] as const;
const GLYPHS = '#%&/<>=+*01';

const button = ref<HTMLButtonElement>();
const active = ref(0);
const ready = ref(false);
const turned = ref(false);
const struck = ref(false);
const decoding = ref(false);
const shown = ref<string[]>([]);
let visible = false;
let motion: MediaQueryList | undefined;
let observer: IntersectionObserver | undefined;
let rotation: number;
let strikeTimer: number;
let decodeTimer: number;

function clearSequence() {
  window.clearTimeout(strikeTimer);
  window.clearInterval(decodeTimer);
  decoding.value = false;
  shown.value = [];
}

function decode() {
  const text = ACTIVITIES[active.value][1];
  let step = 0;
  decodeTimer = window.setInterval(() => {
    const resolved = Math.floor(text.length * ++step / 12);
    const noise = text.slice(resolved).replace(/\S/g, () =>
      GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
    );
    shown.value = (text.slice(0, resolved) + noise).split(' ');
    if (step === 12) clearSequence();
  }, 34);
}

function startSequence() {
  clearSequence();
  struck.value = Boolean(motion?.matches);
  if (struck.value) return;

  decoding.value = turned.value;
  strikeTimer = window.setTimeout(() => {
    struck.value = true;
    if (turned.value) strikeTimer = window.setTimeout(decode, 420);
  }, turned.value ? 380 : 900);
}

function nextActivity() {
  active.value = (active.value + 1) % ACTIVITIES.length;
  turned.value = true;
  startSequence();
}

function syncMotion() {
  clearSequence();
  turned.value = false;
  struck.value = true;
}

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  motion.addEventListener('change', syncMotion);
  observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  if (button.value) observer.observe(button.value);
  ready.value = true;
  startSequence();
  rotation = window.setInterval(() => {
    if (!visible || document.hidden || motion?.matches) return;
    if (!button.value?.matches(':hover, :focus')) nextActivity();
  }, 5200);
});

onUnmounted(() => {
  clearSequence();
  window.clearInterval(rotation);
  observer?.disconnect();
  motion?.removeEventListener('change', syncMotion);
});
</script>

<template>
  <h1 class="activity-heading">
    <span class="activity-intro">
      Leehyon, in<br>
      <span class="location" data-lock="Location">Putuo, Shanghai</span>, is
    </span>
    <button
      ref="button"
      class="activity-next"
      type="button"
      :aria-label="`${ACTIVITIES[active][0]} ${ACTIVITIES[active][1]}.`"
      aria-description="Show next activity"
      :data-lock="`Activity ${active + 1}/${ACTIVITIES.length} · Click for another`"
      :disabled="!ready"
      @click="nextActivity"
    >
      <span
        v-for="([before, after], index) in ACTIVITIES"
        :key="before"
        class="activity-pair"
        :class="{ turned: turned && active === index, struck: struck && active === index }"
        :aria-hidden="index !== active ? true : undefined"
      ><s>{{ before }}</s>{{ ' ' }}<template
        v-for="(word, i) in after.split(' ')" :key="i"
      >{{ i ? ' ' : '' }}<span
        class="activity-correction"
        :class="{ decoding: decoding && active === index }"
      >{{ word }}<span
        v-if="decoding && active === index" class="noise" aria-hidden="true"
      >{{ shown[i] }}</span></span></template>.</span>
    </button>
  </h1>
</template>

<style scoped>
.activity-heading {
  margin: 8px 0 0;
  font: 600 40px/44px "IBM Plex Sans", "Segoe UI", system-ui, sans-serif;
  letter-spacing: -0.01em;
  text-wrap: balance;
  container-type: inline-size;
}
.activity-intro {
  font-size: min(1em, 10.5cqi);
}
.activity-next {
  display: grid;
  width: 100%;
  padding-block: 0.1em;
  font: inherit;
  font-size: min(1em, 10cqi);
  letter-spacing: inherit;
  text-align: left;
  overflow-wrap: anywhere;
  text-wrap: balance;
}
/* Inactive lines reserve their wrapped height without entering the accessibility tree. */
.activity-pair {
  grid-area: 1 / 1;
  place-self: start;
  max-width: 100%;
  min-width: 0;
  width: fit-content;
  cursor: pointer;
}
.activity-pair[aria-hidden="true"] {
  visibility: hidden;
}
.location,
.activity-pair {
  transition: background-color 120ms;
}
.location,
.activity-correction {
  text-decoration: underline 2px var(--rule);
  text-underline-offset: 0.14em;
}
.location:hover,
.activity-pair:hover {
  background: var(--yellow);
  color: #0a0a0a;
}
.activity-pair s,
.activity-correction {
  position: relative;
  display: inline-block;
  max-width: 100%;
}
.activity-next:enabled s {
  text-decoration: none;
}
.struck s {
  color: var(--muted);
}
.struck:hover s {
  color: #59554d;
}
s::before,
s::after {
  content: '';
  position: absolute;
  pointer-events: none;
}
s::before {
  inset: -0.04em -0.1em;
  border: 2px solid var(--yellow);
  opacity: 0;
}
s::after {
  inset: calc(50% - 0.04em) -0.06em auto;
  height: 0.13em;
  background: currentColor;
  transform: scaleX(0);
  transform-origin: left center;
}
.struck s::after {
  transform: scaleX(1);
}
/* Each word wraps independently; only the temporary glyph layer is constrained. */
.decoding {
  color: transparent;
}
.noise {
  position: absolute;
  inset: 0;
  overflow: clip;
  white-space: nowrap;
  color: var(--ink);
}
.activity-pair:hover .noise {
  color: #0a0a0a;
}
@media (max-width: 720px) {
  .activity-heading {
    font-size: 28px;
    line-height: 32px;
  }
  .location,
  .activity-correction {
    text-underline-offset: 4px;
  }
}
@media (pointer: coarse) {
  .activity-pair {
    position: relative;
  }
  .activity-pair::after {
    content: '';
    position: absolute;
    inset: -6px 0;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .struck s {
    transition: color 120ms 300ms;
  }
  .struck s::before {
    animation: lock 620ms steps(1) both;
  }
  .struck s::after {
    transition: transform 220ms steps(5, end) 110ms;
  }
  .turned {
    animation: flash 240ms steps(1);
  }
  @keyframes lock {
    0% { opacity: 1; inset: -0.22em -0.3em; }
    18% { inset: -0.04em -0.1em; }
    72% { opacity: 1; }
    73%, 100% { opacity: 0; }
  }
  @keyframes flash {
    0% { opacity: 0; }
    30% { opacity: 1; }
    50% { opacity: 0.2; }
    65%, 100% { opacity: 1; }
  }
}
</style>

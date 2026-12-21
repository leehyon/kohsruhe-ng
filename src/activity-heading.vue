<script setup lang="ts">
// Adapted from pseudoyuOS MachineHome.vue. See public/pseudoyuOS-LICENSE.txt.
import { onMounted, onUnmounted, ref } from 'vue';

// Only the changing parts participate in the strike and decode sequence.
const ACTIVITIES = [
  { lead: 'posting', struck: ['daily', 'weekly'], after: 'occasionally', tail: '' },
  { lead: '', struck: ['reading'], after: 'asking AI to read', tail: 'books' },
  { lead: '', struck: ['fixing'], after: 'shipping', tail: 'bugs' },
  { lead: '', struck: ['running'], after: 'playing video games', tail: '' },
  { lead: 'touching', struck: ['grass'], after: 'keycaps', tail: '' },
  { lead: '', struck: ['going to bed early'], after: 'doomscrolling', tail: '' },
  { lead: 'talking to', struck: ['humans'], after: 'agents', tail: '' },
  { lead: '', struck: ['writing'], after: 'reviewing AI-generated', tail: 'code' },
  { lead: '', struck: ['learning new things'], after: 'installing new tools', tail: '' },
  { lead: '', struck: ['being productive'], after: 'customizing the terminal', tail: '', compact: true },
  { lead: '', struck: ['living in the future'], after: 'debugging the present', tail: '', compact: true },
];

const STRIKE_MS = 420;
const READ_MS = 380;

/** The whole line as read aloud: lead-in, struck words and correction. */
function sentence({ lead, struck, after, tail }: (typeof ACTIVITIES)[number]) {
  return [lead, ...struck, after, tail].filter(Boolean).join(' ') + '.';
}
const GLYPHS = '#%&/<>=+*01';

const button = ref<HTMLButtonElement>();
const active = ref(0);
const ready = ref(false);
const strikeCount = ref(0);
const visibleCount = ref(1);
const sequencing = ref(false);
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
  sequencing.value = false;
  shown.value = [];
}

function decode(text: string, complete: () => void) {
  let step = 0;
  decodeTimer = window.setInterval(() => {
    const resolved = Math.floor(text.length * ++step / 12);
    const noise = text.slice(resolved).replace(/\S/g, () =>
      GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
    );
    shown.value = (text.slice(0, resolved) + noise).split(' ');
    if (step === 12) {
      window.clearInterval(decodeTimer);
      shown.value = [];
      complete();
    }
  }, 34);
}

function startSequence(delay = READ_MS) {
  clearSequence();
  strikeCount.value = 0;
  if (motion?.matches) return;
  visibleCount.value = 1;
  sequencing.value = true;
  const { struck, after } = ACTIVITIES[active.value];
  function strikeNext() {
    strikeCount.value++;
    strikeTimer = window.setTimeout(() => {
      if (visibleCount.value === struck.length) {
        decode(after, clearSequence);
      } else {
        decode(struck[visibleCount.value], () => {
          visibleCount.value++;
          strikeTimer = window.setTimeout(strikeNext, READ_MS);
        });
      }
    }, STRIKE_MS);
  }
  strikeTimer = window.setTimeout(strikeNext, delay);
}

function nextActivity() {
  active.value = (active.value + 1) % ACTIVITIES.length;
  startSequence();
}

onMounted(() => {
  motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  motion.addEventListener('change', clearSequence);
  observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  if (button.value) observer.observe(button.value);
  ready.value = true;
  startSequence(900);
  rotation = window.setInterval(() => {
    if (!visible || document.hidden || motion?.matches) return;
    if (!button.value?.matches(':hover, :focus')) nextActivity();
  }, 5200);
});

onUnmounted(() => {
  clearSequence();
  window.clearInterval(rotation);
  observer?.disconnect();
  motion?.removeEventListener('change', clearSequence);
});
</script>

<template>
  <h1 class="activity-heading">
    <span class="activity-intro">
      Leehyon, in<br class="activity-break">{{ ' ' }}
      <span class="location" data-lock="Location">Putuo, Shanghai</span>, is
    </span>
    <button
      ref="button"
      class="activity-next"
      type="button"
      :aria-label="sentence(ACTIVITIES[active])"
      aria-description="Show next activity"
      :data-lock="`Activity ${active + 1}/${ACTIVITIES.length} · Click for another`"
      :disabled="!ready"
      @click="nextActivity"
    >
      <span
        v-for="(item, index) in ACTIVITIES"
        :key="item.after"
        class="activity-pair"
        :class="{ compact: item.compact }"
        :aria-hidden="index !== active ? true : undefined"
      >
        <template v-if="item.lead">{{ item.lead }}{{ ' ' }}</template>
        <template v-for="(word, i) in item.struck" :key="word">
          <template v-if="index !== active || !sequencing || i < visibleCount || (i === visibleCount && shown.length)">
            {{ i ? ' ' : '' }}<s :class="{
              struck: ready && index === active && (!sequencing || i < strikeCount),
              decoding: index === active && sequencing && i === visibleCount,
            }">{{ word }}<span
              v-if="index === active && sequencing && i === visibleCount" class="noise" aria-hidden="true"
            >{{ shown[0] }}</span></s>
          </template>
        </template>
        <template v-if="index !== active || !sequencing || (visibleCount === item.struck.length && shown.length)">
          <template v-for="(word, i) in item.after.split(' ')" :key="i">
            {{ ' ' }}<span
              class="activity-correction"
              :class="{ decoding: sequencing && active === index }"
            >{{ word }}<span
              v-if="sequencing && active === index" class="noise" aria-hidden="true"
            >{{ shown[i] }}</span></span>
          </template>
        </template>
        <span v-if="item.tail" class="activity-tail">{{ ' ' }}{{ item.tail }}</span>.</span>
    </button>
  </h1>
</template>

<style scoped>
.activity-heading {
  margin: 8px 0 0;
  font: 600 40px/44px var(--text-font);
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
  font-size: min(1em, 9.5cqi);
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
.activity-pair.compact {
  font-size: min(1em, 7.8cqi);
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
s.struck {
  color: var(--muted);
}
.activity-pair:hover s.struck {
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
s.struck::after {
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
@media (max-width: 920px) {
  .activity-heading {
    text-wrap: wrap;
  }
  .activity-break {
    display: none;
  }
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
  s.struck {
    transition: color 120ms 300ms;
  }
  s.struck::before {
    animation: lock 540ms steps(1) forwards;
  }
  s.struck::after {
    transition: transform 220ms steps(5, end) 110ms;
  }
  @keyframes lock {
    0% { opacity: 1; inset: -0.22em -0.3em; }
    18% { inset: -0.04em -0.1em; }
    72% { opacity: 1; }
    73%, 100% { opacity: 0; }
  }
}
</style>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

const HOLD_MS = 800;
const profile = ref<HTMLElement>();
const scanned = ref(false);
const inView = ref(false);
const scanRun = ref(0);
const accessReady = ref(false);
const access = ref<'idle' | 'checking' | 'denied'>('idle');
let observer: IntersectionObserver | undefined;
let holdTimer: ReturnType<typeof setTimeout> | undefined;

function runScan() {
  scanned.value = true;
  scanRun.value += 1;
}

function checkAccess() {
  if (access.value === 'checking') return;
  access.value = 'checking';
  holdTimer = setTimeout(() => {
    holdTimer = undefined;
    access.value = 'denied';
  }, HOLD_MS);
}

function holdAccess(event: PointerEvent) {
  if (event.isPrimary && event.button === 0) checkAccess();
}

function cancelCheck() {
  if (holdTimer === undefined) return;
  clearTimeout(holdTimer);
  holdTimer = undefined;
  access.value = 'idle';
}

function activateAccess(event: MouseEvent) {
  if (event.detail === 0) checkAccess();
}

onMounted(() => {
  accessReady.value = true;
  if (!profile.value || typeof IntersectionObserver === 'undefined') return;
  observer = new IntersectionObserver(([entry]) => {
    if (!entry) return;
    inView.value = entry.isIntersecting;
    if (!scanned.value && entry.intersectionRatio >= 0.15) runScan();
  }, { threshold: [0, 0.15] });
  observer.observe(profile.value);
});

onUnmounted(() => {
  observer?.disconnect();
  cancelCheck();
});
</script>

<template>
  <div ref="profile" class="profile" :class="{ scanned, 'in-view': inView }">
    <div class="identity">
      <div
        class="badge"
        role="button"
        tabindex="0"
        aria-label="Scan portrait"
        @click="runScan"
        @keydown.enter.prevent="runScan"
        @keydown.space.prevent="runScan"
      >
        <img class="portrait" src="/avatar.webp" alt="Illustrated portrait of Koh" width="768" height="768">
        <div class="badge-meta" aria-hidden="true">
          <span>CCTV · CAM 04</span>
          <span class="rec"><i></i>REC</span>
        </div>
        <div class="badge-meta" aria-hidden="true"><span>SUBJECT 01</span></div>
        <i :key="`scan-${scanRun}`" class="scan" aria-hidden="true" />
        <div :key="`lock-${scanRun}`" class="face-lock" aria-hidden="true">
          <span class="face-lock-tag">FACE MATCH · x1A</span>
          <span class="face-lock-id">CONF 98.7%</span>
        </div>
      </div>
      <dl class="identity-fields">
        <dt>True name</dt>
        <dd>
          <div class="redaction">
            <button
              class="redacted" :class="{ checking: access === 'checking' }"
              type="button" :disabled="!accessReady"
              aria-label="Check access to true name" title="Press and hold to check access"
              :style="{ '--hold-duration': `${HOLD_MS}ms` }"
              @pointerdown="holdAccess" @pointerup="cancelCheck" @pointerleave="cancelCheck"
              @pointercancel="cancelCheck" @blur="cancelCheck" @contextmenu.prevent
              @click="activateAccess"
            ></button>
            <span class="access-status" role="status">{{ access === 'denied' ? 'Access denied' : '' }}</span>
          </div>
        </dd>
        <dt>Aliases</dt><dd>x1A · Koh</dd>
        <dt>Location</dt><dd>Shanghai, China</dd>
        <dt>Mail</dt><dd><a class="link" href="mailto:leehyon@live.com">leehyon@live.com</a></dd>
      </dl>
    </div>
    <div class="profile-content">
      <div class="profile-label" aria-hidden="true">Personal statement</div>
      <div class="bio">
        <h3>Hey, I am Leehyon, a mechanical engineer turned software engineer.</h3>
        <p>Originally trained in mechanical engineering at KIT in Germany, I somehow ended up writing C/C++ for cars in Shanghai.
          I enjoy technology, the outdoors, and figuring out how things work (or why they don't).</p>
        <p>Kohsruhe is my personal space for thoughts on tech, life, and everything in between. 
          The name is a mix of Koh and Ruhe (German for peace), with a not-so-subtle reference to Karlsruhe, where I spent my student years.</p>
        <p>Mostly random thoughts, occasionally useful stuff. Welcome aboard!</p>
      </div>
      <h3 class="profile-label path-label">Background</h3>
      <ol class="path" role="list">
        <li>
          <span>Karlsruhe, Germany</span>
          <div class="path-tree">
            <strong>KIT · Mechanical Engineering</strong>
            <span class="branch">├─ Thesis · Composite Materials</span>
            <span class="branch">└─ Internship · Fraunhofer ICT</span>
          </div>
        </li>
        <li>
          <span>Shanghai, China</span>
          <div class="path-tree">
            <strong>Automotive Engineering</strong>
            <span class="branch">├─ Chassis Development Engineer</span>
            <span class="branch">└─ Embedded Software Engineer · Present</span>
          </div>
        </li>
      </ol>
    </div>
  </div>
</template>

<style scoped>
.profile {
  display: grid;
  grid-template-columns: minmax(220px, 30%) minmax(0, 1fr);
  gap: clamp(24px, 4vw, 40px);
}
.badge {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  aspect-ratio: 1;
  padding: 10px;
  overflow: hidden;
  background: #171e2a;
  border: 1px solid #424953;
  color: #eeeae0;
  font: 500 11px/1.4 var(--mono);
  letter-spacing: .08em;
  cursor: crosshair;
  -webkit-tap-highlight-color: transparent;
}
.portrait {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center 38%;
}
.badge-meta {
  position: relative;
  z-index: 2;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font: 500 11px/16px var(--mono);
  letter-spacing: .1em;
  color: #eeeae0;
  text-shadow: 0 0 3px rgba(0, 0, 0, .8);
}
.face-lock {
  --l: 18px;
  --t: 2px;
  position: absolute;
  z-index: 1;
  left: 25%;
  top: 21%;
  width: 50%;
  height: 48%;
  border: 1px solid #f2e02a66;
  background:
    linear-gradient(var(--yellow), var(--yellow)) 0 0 / var(--l) var(--t),
    linear-gradient(var(--yellow), var(--yellow)) 0 0 / var(--t) var(--l),
    linear-gradient(var(--yellow), var(--yellow)) 100% 0 / var(--l) var(--t),
    linear-gradient(var(--yellow), var(--yellow)) 100% 0 / var(--t) var(--l),
    linear-gradient(var(--yellow), var(--yellow)) 0 100% / var(--l) var(--t),
    linear-gradient(var(--yellow), var(--yellow)) 0 100% / var(--t) var(--l),
    linear-gradient(var(--yellow), var(--yellow)) 100% 100% / var(--l) var(--t),
    linear-gradient(var(--yellow), var(--yellow)) 100% 100% / var(--t) var(--l);
  background-repeat: no-repeat;
  opacity: 0;
  pointer-events: none;
  transition: opacity 300ms ease-out;
}
.face-lock-tag,
.face-lock-id {
  position: absolute;
  font: 600 9px/13px var(--mono);
  letter-spacing: .08em;
  white-space: nowrap;
}
.face-lock-tag {
  left: -1px;
  bottom: calc(100% + 4px);
  padding: 1px 4px;
  background: var(--yellow);
  color: #0a0a0a;
}
.face-lock-id {
  right: -1px;
  top: calc(100% + 4px);
  color: var(--yellow);
  text-shadow: 0 0 3px rgba(0, 0, 0, .8);
}
.scanned .face-lock {
  opacity: 1;
}
.badge-meta span:last-child {
  text-align: right;
}
.badge-meta .rec {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.rec i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #e5484d;
  box-shadow: 0 0 4px #e5484dcc;
}
.scan {
  position: absolute;
  inset: 0 0 auto;
  height: 25%;
  background: linear-gradient(transparent, #ffe82238);
  border-bottom: 1px solid var(--yellow);
  opacity: 0;
  pointer-events: none;
}
.identity-fields {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 14px;
  margin: 14px 0 0;
  font: 500 12px/1.5 var(--mono);
}
.identity-fields :is(dt, dd) {
  margin: 0;
  padding: 8px 0;
  border-bottom: 1px solid var(--rule);
}
.identity-fields dt,
.path li > span {
  color: var(--muted);
  text-transform: uppercase;
}
.identity-fields dd {
  overflow-wrap: anywhere;
}
.identity-fields .link {
  text-decoration: none;
}
.redaction {
  display: inline-grid;
  vertical-align: middle;
}
.redaction > * {
  grid-area: 1 / 1;
}
.redacted {
  inline-size: 15ch;
  min-block-size: 24px;
  background: linear-gradient(var(--yellow), var(--yellow)) left / 0 100% no-repeat #070707;
  border: 1px solid var(--rule);
  touch-action: pan-y;
}
.redacted.checking {
  background-size: 100% 100%;
}
.access-status {
  align-self: center;
  text-align: center;
  text-transform: uppercase;
  color: var(--yellow);
  pointer-events: none;
}
.profile-label {
  margin: 0;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--rule);
  font: 600 11px/1.4 var(--mono);
  letter-spacing: .12em;
  text-transform: uppercase;
}
.bio {
  margin-top: 12px;
  border-inline-start: 2px solid var(--ink);
  padding-inline-start: 14px;
}
.bio h3 {
  margin: 0;
  font: 600 clamp(17px, 1.6vw, 20px)/1.25 var(--text-font);
}
.bio p {
  margin: 12px 0 0;
}
.path-label {
  margin-top: 24px;
}
.path {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  padding: 0;
  margin: 12px 0 0;
  list-style: none;
  font: 500 12px/1.4 var(--mono);
}
.path li {
  display: grid;
  grid-template-rows: auto 1fr;
  gap: 5px;
}
.path-tree {
  display: grid;
  gap: 4px;
  align-content: start;
  overflow-wrap: anywhere;
}
.path li + li strong::before {
  content: '';
  position: absolute;
  top: 50%;
  right: 100%;
  width: 16px;
  border-top: 1px solid var(--ink);
}
.path strong {
  position: relative;
  display: block;
  padding: 6px 8px;
  background: #172238;
  color: #eeeae0;
  font-weight: 500;
}
.branch {
  color: var(--muted);
  padding-inline-start: 4px;
  white-space: pre-wrap;
}
@media (max-width: 720px) {
  .profile {
    grid-template-columns: minmax(0, 1fr);
  }
  .identity {
    display: grid;
    grid-template-columns: minmax(0, 44fr) minmax(0, 56fr);
    gap: 12px;
    align-items: start;
  }
  .badge {
    aspect-ratio: 1;
    padding: 8px;
  }
  .badge-meta {
    gap: 2px;
    font-size: 8px;
    line-height: 12px;
    letter-spacing: 0;
  }
  .identity-fields {
    margin-top: 0;
    column-gap: 8px;
    font-size: 11px;
  }
  .identity-fields :is(dt, dd) {
    padding: 6px 0;
  }
  .redacted {
    inline-size: 10ch;
  }
  .face-lock-tag {
    left: 2px;
    top: 2px;
    bottom: auto;
    font-size: 7px;
    line-height: 11px;
  }
  .face-lock-id {
    right: 2px;
    top: calc(100% - 15px);
    font-size: 7px;
    line-height: 11px;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .redacted.checking {
    transition: background-size var(--hold-duration) linear;
  }
  .scanned .scan {
    animation: scan-card 1.2s ease-out;
  }
  .scanned .face-lock {
    animation: face-lock-in .9s ease-out;
  }
  .scanned .rec i {
    animation: rec-blink 1.4s steps(1, end) infinite;
  }
  .scanned:not(.in-view) .rec i {
    animation-play-state: paused;
  }
}
@keyframes scan-card {
  0% { transform: translateY(-100%); }
  15%, 80% { opacity: 1; }
  100% { transform: translateY(400%); }
}
@keyframes face-lock-in {
  0% { opacity: 0; transform: scale(1.14); }
  25% { opacity: 1; transform: scale(1.14); }
  35% { opacity: .25; transform: scale(1.08); }
  50% { opacity: 1; transform: scale(1.06); }
  65% { opacity: .55; transform: scale(1); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes rec-blink {
  0%, 60% { opacity: 1; }
  61%, 100% { opacity: .25; }
}
</style>

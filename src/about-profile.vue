<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

import { channels } from './site';

const profile = ref<HTMLElement>();
const scanned = ref(false);
let observer: IntersectionObserver | undefined;

onMounted(() => {
  if (!profile.value || typeof IntersectionObserver === 'undefined') return;
  observer = new IntersectionObserver(([entry]) => {
    if (!entry || entry.intersectionRatio < 0.15) return;
    scanned.value = true;
    observer?.disconnect();
  }, { threshold: 0.15 });
  observer.observe(profile.value);
});

onUnmounted(() => observer?.disconnect());
</script>

<template>
  <div ref="profile" class="profile" :class="{ scanned }">
    <div class="identity">
      <div class="badge" aria-hidden="true">
        <div class="badge-meta"><span>ARCHIVE / 01</span><span>ID CARD</span></div>
        <div class="mark"><strong>KOH</strong></div>
        <div class="badge-meta"><span>KOH SRH</span><span>SHANGHAI</span></div>
        <i class="scan" />
      </div>
      <dl class="identity-fields">
        <dt>Alias</dt><dd><mark>Koh</mark></dd>
        <dt>Location</dt><dd>Shanghai, China</dd>
        <dt>Contact</dt>
        <dd class="contacts">
          <a class="link" href="https://github.com/leehyon">GitHub</a>
          <a class="link" href="mailto:leehyon@live.com">Email</a>
          <a class="link" rel="me" href="https://ohai.social/@leehyon">Mastodon</a>
        </dd>
      </dl>
    </div>
    <div class="profile-content">
      <div class="profile-label" aria-hidden="true">Personal statement</div>
      <div class="bio">
        <h3>Hi, I’m Leehyon. You can call me Koh.</h3>
        <p>I studied for a master’s degree in mechanical engineering at KIT in Karlsruhe,
          Germany. These days I write embedded software for cars in Shanghai. Away from the
          keyboard, I like to get outside, <RouterLink class="link" :to="channels.photos.path">take photos</RouterLink>,
          and read.</p>
        <p>I started <strong>Kohsruhe</strong> to <RouterLink class="link" :to="channels.blog.path">get back into writing</RouterLink>.
          I could tell you it’s <em>Koh</em> plus <em lang="de">Ruhe</em>, German for “peace and quiet.”
          Honestly, I borrowed the name from Karlsruhe and came up with the explanation later.</p>
        <p class="now"><mark>Now</mark> I’m renovating my home and tinkering with AI.</p>
      </div>
      <h3 class="profile-label path-label">Background</h3>
      <ol class="path" role="list">
        <li><span>Karlsruhe, Germany</span><strong>KIT · Mechanical Engineering</strong></li>
        <li><span>Shanghai, China</span><strong>Automotive Embedded Software</strong></li>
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
  background:
    repeating-linear-gradient(0deg, #090c1455 0 1px, transparent 1px 4px),
    radial-gradient(ellipse at 45% 38%, #3e4957, #171e2a 76%);
  border: 1px solid #424953;
  color: #eeeae0;
  font: 500 11px/1.4 var(--mono);
  letter-spacing: .08em;
}
.badge-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}
.mark {
  align-self: center;
  padding: 8px 16px;
  border: 1px solid var(--yellow);
  box-shadow: 0 0 0 5px #171e2a88;
  color: var(--yellow);
  font: 600 clamp(42px, 6vw, 76px)/1 var(--mono);
  letter-spacing: -.06em;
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
.path li span {
  color: var(--muted);
  text-transform: uppercase;
}
.contacts {
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
}
.contacts a {
  display: inline-flex;
  align-items: center;
  min-height: 24px;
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
  font: 600 clamp(20px, 2vw, 25px)/1.25 var(--text-font);
}
.bio p {
  margin: 12px 0 0;
}
.now {
  color: var(--muted);
}
mark {
  padding: 1px 5px;
  background: var(--yellow);
  color: #19191d;
  font: 600 11px/1.4 var(--mono);
  text-transform: uppercase;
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
  padding: 6px 8px;
  background: #172238;
  color: #eeeae0;
  font-weight: 500;
}
@media (max-width: 720px) {
  .profile {
    grid-template-columns: minmax(0, 1fr);
  }
  .badge {
    aspect-ratio: auto;
    min-height: 180px;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .scanned .scan {
    animation: scan-card 1.2s ease-out;
  }
}
@keyframes scan-card {
  0% { transform: translateY(-100%); }
  15%, 80% { opacity: 1; }
  100% { transform: translateY(400%); }
}
</style>

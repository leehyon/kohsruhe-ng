<script setup lang="ts">
// The Lab page: what is being built, counted first and then listed group by group. Layout follows pseudoyuOS
// ListProjects.vue (a numbers row, then a table with a band per group). See public/pseudoyuOS-LICENSE.txt.
import { computed } from 'vue';

import { channelIndex } from './archive';
import ChannelHeading from './channel-heading.vue';
import { hostOf, lab } from './lab';
import SiteShell from './site-shell.vue';
import { useChannelNav } from './site';

const { go } = useChannelNav();
const CHANNEL = channelIndex('Lab');
const groups = Object.keys(lab);
const all = computed(() => groups.flatMap((group) => lab[group]));
// the numbers row: counted from the list itself
const numbers = computed(() => [
  ['Projects', all.value.length],
  ['Groups', groups.length],
  ['With a link', all.value.filter((entry) => entry.link).length],
  ['Local', all.value.filter((entry) => !entry.link).length],
] as const);
</script>

<template>
  <SiteShell :channel="CHANNEL" section="Lab" sections=".band" @select="go">
    <main class="lab-page">
      <section class="band">
        <ChannelHeading :channel="CHANNEL">{{ all.length }} projects</ChannelHeading>
        <dl class="nums">
          <div v-for="[label, value] in numbers" :key="label">
            <dt>{{ label }}</dt>
            <dd>{{ value }}</dd>
          </div>
        </dl>
        <div class="tbl">
          <div class="tr head" aria-hidden="true">
            <span>Name</span><span>What it is</span><span>Where</span>
          </div>
          <template v-for="group in groups" :key="group">
            <div class="tr band">
              <span>{{ group }} <i class="mono muted">{{ lab[group].length }}</i></span>
            </div>
            <component
              :is="entry.link ? 'a' : 'div'"
              v-for="entry in lab[group]"
              :key="entry.name"
              class="tr"
              :href="entry.link"
              :target="entry.link ? '_blank' : undefined"
              :rel="entry.link ? 'noopener' : undefined"
              :data-lock="entry.link ? hostOf(entry.link) : undefined"
            >
              <span class="title" lang="zh-CN">{{ entry.name }}</span>
              <span class="sec">{{ entry.desc }}</span>
              <span class="mono muted">{{ entry.link ? hostOf(entry.link) : 'local' }}</span>
            </component>
          </template>
        </div>
      </section>
    </main>
  </SiteShell>
</template>

<style scoped>
.band {
  padding: 31px 39px 35px;
}
/* the numbers row: a sunken panel split in four */
.nums {
  margin: 0 0 16px;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  background: var(--well);
  border: 1px solid var(--rule);
  box-shadow: inset 1px 1px var(--line);
}
.nums > div {
  padding: 10px 12px 12px;
}
.nums > div + div {
  box-shadow: inset 1px 0 var(--line);
}
.nums dt {
  font: 500 11px/16px var(--mono);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--muted);
}
.nums dd {
  margin: 4px 0 0;
  font: 500 28px/32px var(--mono);
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
/* tables: a sunken list with a raised header */
.tbl {
  padding: 1px;
  background: var(--well);
  border: 1px solid var(--rule);
  box-shadow: inset 1px 1px var(--line);
  font: 13.5px/20px system-ui, "Microsoft YaHei", sans-serif;
}
.tr {
  display: grid;
  grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.4fr) 200px;
  gap: 12px;
  align-items: center;
  min-height: 30px;
  padding: 0 12px;
  border-bottom: 1px solid var(--line);
  color: inherit;
  text-decoration: none;
}
.tr:last-child {
  border-bottom: 0;
}
.tr.head {
  min-height: 24px;
  font: 600 12px/16px system-ui, "Microsoft YaHei", sans-serif;
  color: var(--muted);
  background: var(--paper);
  border-bottom: 1px solid var(--rule);
}
.tr.band {
  grid-template-columns: minmax(0, 1fr);
  font-weight: 600;
  background: var(--paper);
}
.tr.band .mono {
  margin-left: 8px;
  font-style: normal;
}
a.tr:hover {
  background: var(--paper);
}
.tr .title {
  overflow-wrap: anywhere;
}
.sec {
  color: var(--muted);
  overflow-wrap: anywhere;
}
.mono {
  font: 400 12px/1 var(--mono);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.muted {
  color: var(--muted);
}
@media (max-width: 920px) {
  .band {
    padding: 24px 23px;
  }
}
@media (max-width: 720px) {
  .nums {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .nums > div:nth-child(3) {
    box-shadow: inset 0 1px var(--line);
  }
  .nums > div:nth-child(4) {
    box-shadow:
      inset 1px 0 var(--line),
      inset 0 1px var(--line);
  }
  .nums dd {
    font-size: 24px;
    line-height: 28px;
  }
  .tr:not(.head):not(.band) {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
    padding-top: 6px;
    padding-bottom: 6px;
  }
  .tr:not(.head):not(.band) :nth-child(2) {
    font-size: 12px;
  }
  .tr.head {
    display: none;
  }
}
@media (max-width: 620px) {
  .band {
    padding: 22px 13px;
  }
}
</style>

<script setup lang="ts">
import { ref } from 'vue'
import { useVisible } from './visible'

// The skapi.com landing page's "Records That Carry Their Own Access Rules" drawing, in DDBD's ink and paper:
// the writer saves a private record shared with bob; the writer and bob read it, everyone else is refused.
const root = ref<SVGElement | null>(null)
const playing = useVisible(root)

const READERS = [
  { name: 'writer', y: 50, ok: true, d: 'M216 95C230 95 226 50 237 50' },
  { name: 'bob', y: 95, ok: true, d: 'M216 95H237' },
  { name: 'others', y: 140, ok: false, d: 'M216 95C230 95 226 140 237 140' },
]
</script>

<template>
  <svg ref="root" class="wbac-dia" :class="{ playing }" viewBox="0 26 320 140" fill="none" role="img"
    aria-labelledby="wbac-dia-title wbac-dia-desc">
    <title id="wbac-dia-title">Writer-based access control</title>
    <desc id="wbac-dia-desc">The writer saves a record that is private and shared with bob. The writer and bob can read
      it; every other user is refused.</desc>

    <!-- the writer -->
    <circle class="ink" cx="34" cy="84" r="9" />
    <path class="ink" d="M18 114a16 13 0 0 1 32 0" />
    <text class="txt mid" x="34" y="134">writer</text>
    <path class="wire" d="M56 95H96" />
    <path class="accent flow" d="M56 95H96" />

    <!-- the record, with its access rule inside it -->
    <rect class="surface" x="96" y="38" width="120" height="114" />
    <text class="txt ink-txt" x="106" y="60">{ "msg": "hi" }</text>
    <line class="hair" x1="106" y1="74" x2="206" y2="74" />
    <text class="txt" x="106" y="94">access:</text>
    <path class="accent thin" d="M108.5 108v-2.5a3.5 3.5 0 0 1 7 0v2.5M106.5 108h11v8h-11z" />
    <text class="txt strong" x="124" y="116">private</text>
    <text class="txt" x="106" y="138">shared: bob</text>

    <!-- each reader, answered by the record's rule -->
    <g v-for="(r, k) in READERS" :key="r.name">
      <path :class="r.ok ? 'wire' : 'refused'" :d="r.d" />
      <path v-if="r.ok" class="accent flow" :d="r.d" />
      <circle class="user" cx="244" :cy="r.y" r="7" />
      <text class="txt ink-txt" x="257" :y="r.y + 4">{{ r.name }}</text>
      <path class="pop" :class="r.ok ? 'accent' : 'cross'"
        :d="r.ok ? `M303 ${r.y}l3 3 7-7` : `M304 ${r.y - 4}l8 8M312 ${r.y - 4}l-8 8`" :style="{ '--k': k }" />
    </g>
  </svg>
</template>

<style scoped>
.wbac-dia {
  width: 100%;
  height: auto;
  display: block;
  overflow: visible;
  stroke-linecap: round;
  stroke-linejoin: round;
  font-family: var(--vp-font-family-mono);
  font-variant-ligatures: none;
  font-feature-settings: "calt" 0, "liga" 0;
}
.txt { fill: var(--dd-muted); font-size: 10px; }
.ink-txt { fill: var(--dd-ink); }
.strong { fill: var(--dd-ink); font-weight: 700; }
.mid { text-anchor: middle; }
.ink { stroke: var(--dd-ink); stroke-width: 1.5; }
.hair { stroke: var(--dd-line); stroke-width: 1; }
.surface { fill: var(--dd-paper); stroke: var(--dd-ink); stroke-width: 1.5; filter: drop-shadow(2px 2px 0 var(--dd-shadow)); }
.user { fill: var(--dd-paper); stroke: var(--dd-ink); stroke-width: 1.5; }
.wire { stroke: var(--dd-line); stroke-width: 1.5; }
.accent { stroke: var(--dd-ink); stroke-width: 2; }
.thin { stroke-width: 1.2; }
.refused { stroke: var(--dd-muted); stroke-width: 1.2; stroke-dasharray: 3 4; opacity: 0.7; }
.cross { stroke: var(--dd-ink); stroke-width: 2; }

/* short dashes running from the writer into the record and out to each reader allowed to read it */
.flow { stroke-dasharray: 3 9; animation: flow 1.2s linear infinite; }
@keyframes flow { to { stroke-dashoffset: -12; } }

/* each reader's tick or cross comes in one after another, then starts over */
.pop {
  transform-box: fill-box;
  transform-origin: center;
  animation: pop 4.8s ease infinite;
  animation-delay: calc(var(--k, 0) * 0.45s);
}
@keyframes pop {
  0%, 6% { opacity: 0; transform: scale(0.6); }
  14%, 88% { opacity: 1; transform: none; }
  100% { opacity: 0; }
}

/* paused while off screen */
.flow, .pop { animation-play-state: paused; }
.playing :is(.flow, .pop) { animation-play-state: running; }

/* without motion: the finished picture */
@media (prefers-reduced-motion: reduce) {
  .flow, .pop { animation: none; }
}
</style>

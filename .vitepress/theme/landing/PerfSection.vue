<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import perf from './perf.json'

// DDBD's own measurements: one query as the database grows a hundredfold. perf.json also holds the other
// databases measured beside it and access levels 2 and 3; the page shows DDBD alone (owner, 2026-12-28), as
// skapi.com does (web-skapi src/components/ddbdBenchmark.vue: keep the two in step).
// The chart is Session, a signed-in user: the case where DDBD checks the session and every record itself.
// Each tile says how many records came back, since that is what the time follows.
const CALLERS: Record<string, string> = { '0': 'Public', '1': 'Session (signed-in user)' }
const points = perf.scaling['1']
const last = points[points.length - 1]
const before = points[points.length - 2]
const tableRows = perf.table.filter((r) => r.level in CALLERS)
const fmt = (v: number) => v.toFixed(1)
const count = (n: number) => n.toLocaleString('en')
const short = (n: number) => (n >= 1e6 ? `${n / 1e6}M` : `${n / 1e3}k`)

// chart geometry: a plain scale from zero. Phones get a narrower drawing, so its text stays readable.
const narrow = ref(false)
let mq: MediaQueryList | null = null
const onMq = () => (narrow.value = !!mq?.matches)
onMounted(() => {
  mq = window.matchMedia('(max-width: 639px)')
  onMq()
  mq.addEventListener('change', onMq)
})
onBeforeUnmount(() => mq?.removeEventListener('change', onMq))
const W = computed(() => (narrow.value ? 340 : 640))
const L = 56, R = 12, T = 14, B = 44, H = 300
const TOP = Math.ceil(Math.max(...points.map((p) => p.dd))) + 1
const TICKS = Array.from({ length: TOP + 1 }, (_, i) => i)
// each size in the middle of its third of the plot
const xOf = (i: number) => L + ((W.value - L - R) * (i + 0.5)) / points.length
const yOf = (v: number) => T + (1 - v / TOP) * (H - T - B)
const line = computed(() => points.map((p, i) => `${i ? 'L' : 'M'}${xOf(i)} ${yOf(p.dd)}`).join(' '))
const chartLabel = 'Median query time by number of records stored: '
  + points.map((p) => `${count(p.records)} records, ${fmt(p.dd)} ms`).join('; ')
</script>

<template>
  <section class="sec perf">
    <div class="wrap">
      <p class="num">04 · Performance</p>
      <h2>A Million Records, Answered in {{ fmt(last.dd) }}&nbsp;ms</h2>
      <p class="intro">Query time grows with the answer, not with the database. With ten times the data, from
        {{ count(before.records) }} records to {{ count(last.records) }}, the same query took only {{ fmt(last.dd - before.dd) }}&nbsp;ms longer.</p>

      <div class="perf-grid">
        <div class="tiles">
          <p class="tiles-head">Up to {{ perf.limit }} records per query, median time</p>
          <div v-for="(p, i) in points" :key="p.records" class="tile" :class="{ dd: i === points.length - 1 }">
            <span class="tile-name">{{ count(p.records) }} records<small>{{ Math.round(p.rows) }} returned on average</small></span>
            <span class="tile-val">{{ fmt(p.dd) }} <small>ms</small></span>
          </div>
          <p class="tiles-foot">These times include checking the user's session and their access to each record. DDBD does
            both itself.</p>
        </div>

        <figure class="chart">
          <svg :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="chartLabel">
            <g class="grid">
              <g v-for="t in TICKS" :key="t">
                <line :x1="L" :x2="W - R" :y1="yOf(t)" :y2="yOf(t)" />
                <text :x="L - 10" :y="yOf(t) + 4" text-anchor="end">{{ t }} ms</text>
              </g>
              <text v-for="(p, i) in points" :key="p.records" class="xl" :x="xOf(i)" :y="H - 16"
                text-anchor="middle">{{ narrow ? short(p.records) : `${count(p.records)} records` }}</text>
            </g>
            <path class="line" :d="line" />
            <circle v-for="(p, i) in points" :key="i" class="dot" :cx="xOf(i)" :cy="yOf(p.dd)" r="5" />
            <text v-for="(p, i) in points" :key="'v' + i" class="val" :x="xOf(i)" :y="yOf(p.dd) - 14"
              text-anchor="middle">{{ fmt(p.dd) }} ms</text>
          </svg>
          <figcaption>Median time per query, by number of records stored.</figcaption>
        </figure>
      </div>

      <details class="numbers">
        <summary>All results at 1,000,000 records</summary>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr><th>Query</th><th>Who is asking</th><th>Records returned</th><th>Median</th><th>95% within</th></tr>
            </thead>
            <tbody>
              <tr v-for="r in tableRows" :key="r.cond + r.level">
                <td>tag A, num {{ r.cond === 'lt' ? '<' : '>' }} X</td>
                <td>{{ CALLERS[r.level] }}</td>
                <td>{{ r.rows }}</td>
                <td>{{ fmt(r.dd) }} ms</td>
                <td>{{ fmt(r.dd_p95) }} ms</td>
              </tr>
            </tbody>
          </table>
        </div>
      </details>

      <details class="numbers">
        <summary>How this was measured</summary>
        <ul class="method">
          <li><b>Machine:</b> Intel Xeon Platinum 8175M server, 2&nbsp;cores, 7.6&nbsp;GB RAM, Linux. All data in
            memory.</li>
          <li><b>Data:</b> 10,000, 100,000 and 1,000,000 records. Each has a unique number from 1 to 1,000,000,000 and one
            of 10&nbsp;tags (A to J). Each record got an access level: 00 (public) on 0.1% of the records, 01 on 0.9%, 02
            on 9% and 03 on 90%. The Session user is at level 1.</li>
          <li><b>The query:</b> the {{ perf.limit }}&nbsp;records tagged A whose number is nearest above X, as full
            record JSON.</li>
          <li><b>{{ perf.engines.dd }}:</b> default settings apart from the cache size; <code>getRecords</code> over its
            socket (one JSON line per request, no HTTP), on a connection that never signs in for Public and one signed in
            once as the user for Session.</li>
          <li><b>Memory:</b> a 1.3&nbsp;GB cache, warmed by reading every record once before anything was measured.</li>
          <li><b>Settled after loading:</b> <code>ddbd admin compact</code> rewrote the files into one sorted run.</li>
          <li><b>Runs:</b> one Node.js client on the same machine, one query at a time: {{ perf.runs }}&nbsp;queries per
            case with random values of X, after 30&nbsp;warm-up queries. The times do not include a network. The test is
            <code>npm run bench</code> in the
            <a href="https://github.com/broadwayinc/benchmark-ddbd" target="_blank" rel="noopener">DDBD benchmark project</a>.</li>
        </ul>
      </details>
      <p class="repo"><a href="https://github.com/broadwayinc/benchmark-ddbd" target="_blank" rel="noopener">Run the benchmark yourself on GitHub</a></p>
    </div>
  </section>
</template>

<style scoped>
.sec { padding: 112px 0; border-bottom: 1px solid var(--dd-line); }
.wrap { max-width: 1152px; margin: 0 auto; padding: 0 32px; }
.num { font-size: 12px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: var(--dd-muted); margin: 0 0 18px; }
h2 { font-size: clamp(28px, 3.6vw, 42px); line-height: 1.12; font-weight: 700; letter-spacing: -0.03em; margin: 0 0 24px; max-width: 52rem; }
.intro { max-width: 50rem; color: var(--dd-muted); font-size: 16px; line-height: 1.75; margin: 0 0 36px; }
code { font-size: 0.9em; background: var(--dd-soft); padding: 2px 6px; }

.perf-grid { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.6fr); gap: 40px; align-items: start; }
.tiles { display: grid; gap: 12px; }
.tiles-head { font-size: 12px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--dd-muted); margin: 0 0 4px; }
.tile { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 16px 18px; border: 1px solid var(--vp-c-border); background: var(--dd-paper); }
.tile.dd { border: 1.5px solid var(--dd-ink); box-shadow: 4px 4px var(--dd-shadow); }
.tile-name { font-size: 13px; line-height: 1.5; color: var(--dd-muted); white-space: nowrap; }
.tile-name small { display: block; font-size: 11.5px; font-weight: 400; color: var(--dd-muted); }
.tile.dd .tile-name { color: var(--dd-ink); font-weight: 600; }
.tile-val { font-size: 30px; font-weight: 700; letter-spacing: -0.02em; white-space: nowrap; }
.tile-val small { font-size: 14px; font-weight: 600; color: var(--dd-muted); }
.tiles-foot { font-size: 14px; line-height: 1.65; color: var(--dd-muted); margin: 8px 0 0; }

.chart { position: relative; margin: 0; padding: 20px 20px 16px; border: 1.5px solid var(--dd-ink); background: var(--dd-paper); box-shadow: 6px 6px var(--dd-shadow); }
.chart svg { width: 100%; height: auto; display: block; overflow: visible; font-family: var(--vp-font-family-mono); }
.grid line { stroke: var(--dd-line); stroke-width: 1; }
.grid text { fill: var(--dd-muted); font-size: 12px; }
.grid .xl { fill: var(--dd-ink); font-size: 12.5px; }
.line { fill: none; stroke: var(--dd-ink); stroke-width: 3; stroke-linejoin: round; }
.dot { fill: var(--dd-ink); stroke: var(--dd-paper); stroke-width: 2; }
/* a ring of paper round the number, so a grid line never runs through it */
.val { fill: var(--dd-ink); stroke: var(--dd-paper); stroke-width: 5; paint-order: stroke; font-size: 14px; font-weight: 700; }
figcaption { font-size: 13px; line-height: 1.6; color: var(--dd-muted); margin-top: 12px; }

.numbers { margin-top: 28px; border-top: 1px solid var(--dd-line); padding-top: 18px; }
.numbers summary { cursor: pointer; font-weight: 600; font-size: 14.5px; }
.tbl-wrap { overflow-x: auto; margin-top: 16px; }
table { width: 100%; border-collapse: collapse; font-size: 13.5px; font-variant-numeric: tabular-nums; }
th { text-align: left; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dd-muted); font-weight: 600; padding: 10px 12px; border-bottom: 1.5px solid var(--dd-ink); white-space: nowrap; }
td { padding: 10px 12px; border-bottom: 1px solid var(--dd-line); white-space: nowrap; }
.method { margin: 16px 0 0; padding-left: 18px; font-size: 14px; line-height: 1.7; color: var(--dd-muted); display: grid; gap: 8px; max-width: 56rem; }
.method b { color: var(--dd-ink); white-space: nowrap; }
.nw { white-space: nowrap; }
.method a, .repo a { color: var(--dd-ink); text-decoration: underline; text-underline-offset: 3px; }
.repo { margin: 18px 0 0; font-size: 14px; font-weight: 600; }


@media (max-width: 959px) {
  .perf-grid { grid-template-columns: minmax(0, 1fr); }
  .sec { padding: 80px 0; }
}
@media (max-width: 639px) {
  .wrap { padding: 0 16px; }
  .sec { padding: 64px 0; }
  .chart { padding: 12px; box-shadow: 4px 4px var(--dd-shadow); }
}
</style>

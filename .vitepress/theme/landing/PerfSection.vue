<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import perf from './perf.json'
import { DB_LOGOS, DDBD_WAVES } from './dbLogos'

// Measured results (see "How this was measured"), the same as the DDBD presentation's: the tag query as the
// database grows, for public records (Public) or for a user signed in at access level 1 (Session). The measured
// results for access levels 2 and 3 stay in perf.json but are not shown.
type Key = 'dd' | 'pg' | 'mongo'
const SERIES: { key: Key; name: string; short: string }[] = [
  { key: 'dd', name: perf.engines.dd, short: 'DDBD' },
  { key: 'pg', name: perf.engines.pg, short: 'PostgreSQL' },
  { key: 'mongo', name: perf.engines.mongo, short: 'MongoDB' },
]
const LEVELS = [
  { level: '0', label: 'Public' },
  { level: '1', label: 'Session' },
]
// the table shows the same two cases as the filter
const tableRows = perf.table.filter((r) => LEVELS.some((l) => l.level === r.level))
const level = ref('0')
const points = computed(() => (perf.scaling as Record<string, any[]>)[level.value])
const at1m = computed(() => points.value[points.value.length - 1])
const label = computed(() => LEVELS.find((l) => l.level === level.value)!.label)
const levelLabel = (lv: string) => LEVELS.find((l) => l.level === lv)!.label
// within 5% of each other counts as the same time
const near = (a: number, b: number) => Math.max(a, b) / Math.min(a, b) < 1.05
const fmt = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2))
// one decimal below 10x, so a ratio is never rounded up into a bigger claim
const ratio = (a: number, b: number) => (b / a >= 10 ? `${Math.round(b / a)}×` : `${(b / a).toFixed(1)}×`)
const joinList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
// the line under the tiles: DDBD against each other database, whichever way round it went
const footSlower = computed(() => SERIES.filter((s) => s.key !== 'dd' && !near(at1m.value[s.key], at1m.value.dd) && at1m.value[s.key] > at1m.value.dd))
const footFaster = computed(() => SERIES.filter((s) => s.key !== 'dd' && !near(at1m.value[s.key], at1m.value.dd) && at1m.value[s.key] < at1m.value.dd))
const footSame = computed(() => SERIES.filter((s) => s.key !== 'dd' && near(at1m.value[s.key], at1m.value.dd)))

// chart geometry: log y, three evenly spaced sizes on x. Phones get a narrower drawing, so its text stays readable.
const narrow = ref(false)
let mq: MediaQueryList | null = null
const onMq = () => (narrow.value = !!mq?.matches)
onMounted(() => {
  mq = window.matchMedia('(max-width: 639px)')
  onMq()
  mq.addEventListener('change', onMq)
})
onBeforeUnmount(() => mq?.removeEventListener('change', onMq))
const W = computed(() => (narrow.value ? 380 : 640))
const L = computed(() => (narrow.value ? 52 : 64))
const R = computed(() => (narrow.value ? 116 : 166))
const H = 340, T = 18, B = 46
const PW = computed(() => W.value - L.value - R.value)
const PH = H - T - B
const allVals = computed(() => points.value.flatMap((p: any) => SERIES.map((s) => p[s.key] as number)))
const lo = computed(() => Math.pow(10, Math.floor(Math.log10(Math.min(...allVals.value)))))
const hi = computed(() => Math.pow(10, Math.ceil(Math.log10(Math.max(...allVals.value)))))
const xOf = (i: number) => L.value + (i * PW.value) / 2
const yOf = (v: number) => T + ((Math.log10(hi.value) - Math.log10(v)) / (Math.log10(hi.value) - Math.log10(lo.value))) * PH
const ticks = computed(() => {
  const out: number[] = []
  for (let v = lo.value; v <= hi.value * 1.001; v *= 10) out.push(v)
  return out
})
const tickLabel = (v: number) => (v < 1 ? `${v} ms` : `${Math.round(v)} ms`)
const paths = computed(() =>
  SERIES.map((s) => ({ ...s, d: points.value.map((p: any, i: number) => `${i ? 'L' : 'M'}${xOf(i)} ${yOf(p[s.key])}`).join(' ') })),
)
// end labels, pushed apart when they would overlap
const endLabels = computed(() => {
  const last = points.value[points.value.length - 1]
  const ls = SERIES.map((s) => ({ ...s, v: last[s.key] as number, y: yOf(last[s.key]) })).sort((a, b) => a.y - b.y)
  for (let i = 1; i < ls.length; i++) if (ls[i].y - ls[i - 1].y < 30) ls[i].y = ls[i - 1].y + 30
  // pushed below the plot: move the whole stack up so the last label stays inside
  const over = ls[ls.length - 1].y - (T + PH)
  if (over > 0) ls.forEach((l) => (l.y -= over))
  return ls
})
const sizeLabel = (n: number) => (n >= 1e6 ? `${n / 1e6}M` : `${n / 1e3}k`)
// the tooltip opens to the right of the first point, to the left of the last, centred otherwise
const tipStyle = computed(() => {
  if (hover.value === null) return {}
  const left = `${(xOf(hover.value) / W.value) * 100}%`
  const shift = hover.value === 0 ? 'translateX(12px)' : hover.value === points.value.length - 1 ? 'translateX(calc(-100% - 12px))' : 'translateX(-50%)'
  return { left, transform: shift }
})
const hover = ref<number | null>(null)

</script>

<template>
  <section class="sec perf">
    <div class="wrap">
      <p class="num">04 · Performance</p>
      <h2>Query time grows with the answer, not with the database</h2>
      <p class="intro">How long DDBD, PostgreSQL and MongoDB take to answer the same query as more records
        are stored.</p>

      <div class="filter" role="group" aria-label="Records read: public, or what a signed-in user may read">
        <span class="filter-lbl">Records read</span>
        <!-- one group, so the buttons wrap to the next line together -->
        <span class="filter-btns">
          <button v-for="l in LEVELS" :key="l.level" type="button" :class="{ on: level === l.level }"
            :aria-pressed="level === l.level" @click="level = l.level">{{ l.label }}</button>
        </span>
      </div>
      <p class="filter-note">
        <template v-if="level === '0'"><b>Public records: no database checks a session or a record, DDBD
          included.</b> The like-for-like comparison.</template>
        <template v-else><b>Only DDBD checks the session and each record's access, on every request.</b> PostgreSQL
          and MongoDB leave that to the app.</template>
      </p>

      <div class="perf-grid">
        <div class="tiles">
          <p class="tiles-head">1,000,000&nbsp;records, median of {{ perf.runs }}&nbsp;queries</p>
          <div v-for="s in SERIES" :key="s.key" class="tile" :class="s.key">
            <span class="tile-name"><i class="mk" :class="s.key" />
              <!-- the database's own mark before its name -->
              <svg v-if="s.key === 'dd'" class="db-logo" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
                <rect class="ddbd-tile" width="64" height="64" rx="14" />
                <path v-for="w in DDBD_WAVES" :key="w" class="ddbd-wave" :d="w" />
              </svg>
              <img v-else-if="DB_LOGOS[s.key].img" class="db-logo" :src="DB_LOGOS[s.key].img" alt="" width="18" height="18" />
              <svg v-else class="db-logo" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path :d="DB_LOGOS[s.key].d" :fill="DB_LOGOS[s.key].color" />
              </svg>{{ s.name }}</span>
            <span class="tile-val">{{ fmt(at1m[s.key]) }} <small>ms</small></span>
          </div>
          <p class="tiles-foot">
            <template v-if="footSlower.length">DDBD answered
              {{ joinList(footSlower.map((s) => `${ratio(at1m.dd, at1m[s.key])}\u00a0faster than ${s.short}`)) }}.</template>
            <template v-for="(s, k) in footFaster" :key="s.key">{{ (footSlower.length || k ? ' ' : '') + s.short }} answered
              {{ ratio(at1m[s.key], at1m.dd) }}&nbsp;faster than DDBD.</template>
            <template v-for="(s, k) in footSame" :key="s.key">{{ (footSlower.length || footFaster.length || k ? ' ' : '') + s.short }} and DDBD
              answered in about the same time.</template>
          </p>
        </div>

        <figure class="chart">
          <svg :viewBox="`0 0 ${W} ${H}`" role="img"
            :aria-label="`Median query time by number of records, ${label}`">
            <g class="grid">
              <g v-for="t in ticks" :key="t">
                <line :x1="L" :x2="L + PW" :y1="yOf(t)" :y2="yOf(t)" />
                <text :x="L - 10" :y="yOf(t) + 4" text-anchor="end">{{ tickLabel(t) }}</text>
              </g>
              <text v-for="(p, i) in points" :key="p.records" class="xl" :x="xOf(i)" :y="H - 18"
                text-anchor="middle">{{ sizeLabel(p.records) }}{{ narrow ? '' : ' records' }}</text>
            </g>
            <line v-if="hover !== null" class="cross" :x1="xOf(hover)" :x2="xOf(hover)" :y1="T" :y2="T + PH" />
            <g v-for="s in paths" :key="s.key" class="series" :class="s.key">
              <path :d="s.d" />
              <g v-for="(p, i) in points" :key="i">
                <rect v-if="s.key === 'dd'" :x="xOf(i) - 5" :y="yOf(p.dd) - 5" width="10" height="10" />
                <circle v-else-if="s.key === 'pg'" :cx="xOf(i)" :cy="yOf(p.pg)" r="5" />
                <path v-else :d="`M${xOf(i)} ${yOf(p.mongo) - 6} l6 6 l-6 6 l-6 -6 z`" />
              </g>
            </g>
            <g class="ends">
              <g v-for="e in endLabels" :key="e.key">
                <!-- the mark, then the name and the value beside it -->
                <svg v-if="e.key === 'dd'" :x="L + PW + 12" :y="e.y - 8" width="15" height="15" viewBox="0 0 64 64" aria-hidden="true">
                  <rect class="ddbd-tile" width="64" height="64" rx="14" />
                  <path v-for="w in DDBD_WAVES" :key="w" class="ddbd-wave" :d="w" />
                </svg>
                <image v-else-if="DB_LOGOS[e.key].img" :href="DB_LOGOS[e.key].img" :x="L + PW + 12" :y="e.y - 8" width="15" height="15" />
                <svg v-else :x="L + PW + 12" :y="e.y - 8" width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
                  <path :d="DB_LOGOS[e.key].d" :fill="DB_LOGOS[e.key].color" />
                </svg>
                <text :x="L + PW + 32" :y="e.y + 4" class="end-name">{{ e.short }}</text>
                <text :x="L + PW + 32" :y="e.y + 18" class="end-val">{{ fmt(e.v) }} ms</text>
              </g>
            </g>
            <rect v-for="(p, i) in points" :key="'hit' + i" class="hit" :x="xOf(i) - PW / 4" :y="T"
              :width="PW / 2" :height="PH" tabindex="0" :aria-label="`${sizeLabel(p.records)} records`"
              @mouseenter="hover = i" @mouseleave="hover = null" @focus="hover = i" @blur="hover = null" />
          </svg>
          <div v-if="hover !== null" class="tip" :style="tipStyle">
            <strong>{{ points[hover].records.toLocaleString('en') }} records</strong>
            <span v-for="s in SERIES" :key="s.key"><i class="mk" :class="s.key" />{{ s.short }}
              <b>{{ fmt(points[hover][s.key]) }} ms</b></span>
            <span class="tip-rows">{{ points[hover].rows }} records per answer on average</span>
          </div>
          <figcaption>Median time per query, log scale, by number of records stored.</figcaption>
        </figure>
      </div>

      <details class="numbers">
        <summary>All results at 1,000,000 records</summary>
        <div class="tbl-wrap">
          <table>
            <thead>
              <tr><th>Query</th><th>Records read</th><th>Records returned</th><th>DDBD</th><th>PostgreSQL</th><th>MongoDB</th></tr>
            </thead>
            <tbody>
              <tr v-for="r in tableRows" :key="r.cond + r.level">
                <td>tag A, num {{ r.cond === 'lt' ? '<' : '>' }} X</td>
                <td>{{ levelLabel(r.level) }}</td>
                <td>{{ r.rows }}</td>
                <td :class="{ win: r.dd <= r.pg && r.dd <= r.mongo }">{{ fmt(r.dd) }} ms</td>
                <td>{{ fmt(r.pg) }} ms</td>
                <td>{{ fmt(r.mongo) }} ms</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="tbl-note"><b>Public</b> reads the records anyone may read (access level 00): DDBD answers them with no
          sign-in, no session lookup and no record check, and PostgreSQL and MongoDB read them with one plain query on
          <code>level = 0</code>. <b>Session</b> is a user signed in at access level 1, who may read the records at
          level 1 or below: DDBD checks the session and every record's access on each request and its times
          include both, while PostgreSQL and MongoDB check neither; the app connects with one database account and
          adds <code>level &lt;= L</code> to the query. Measured on their own, those checks cost DDBD 1 to 5% of a query.</p>
      </details>

      <details class="numbers">
        <summary>How this was measured</summary>
        <ul class="method">
          <li><b>Machine:</b> Intel Xeon Platinum 8175M server, 2&nbsp;cores, 7.6&nbsp;GB RAM, Linux. All data in
            memory.</li>
          <li><b>Data:</b> 10,000, 100,000 and 1,000,000 records, the same in all three databases: a unique number
            from 1 to 1,000,000,000 and one of 10&nbsp;tags (A to J). Each record got an access level: 00 (public) on
            0.1% of the records, 01 on 0.9%, 02 on 9% and 03 on 90%.</li>
          <li><b>The query:</b> the {{ perf.limit }}&nbsp;records tagged A whose number is nearest above X, as full
            record JSON, the same records in the same order from each database.</li>
          <li><b>{{ perf.engines.dd }}:</b> default settings apart from the cache size; <code>getRecords</code> over its socket (one JSON line
            per request, no HTTP), on a connection that never signs in for Public and one signed in once as the user
            for Session.</li>
          <li><b>{{ perf.engines.pg }}:</b> one table with the tag, number, access level and record JSON; indexes on
            (tag, number, level) and (tag, level, number). The query an app developer writes, as a prepared
            statement, through the <code>pg</code> driver. JIT off.</li>
          <li><b>{{ perf.engines.mongo }}:</b> one document per record with the same fields and the same two indexes;
            one <code>find</code> sorted by number, through the <code>mongodb</code> driver.</li>
          <li><b>Memory:</b> the same cache for all three (1.3&nbsp;GB), each warmed by reading every record once
            before anything was measured.</li>
          <li><b>Settled after loading:</b> PostgreSQL got <code>VACUUM ANALYZE</code> and <code>CHECKPOINT</code>, and
            DDBD got <code>ddbd admin compact</code>, which rewrites its files into one sorted run.</li>
          <li><b>Runs:</b> one Node.js client on the same machine, one query at a time: {{ perf.runs }}&nbsp;queries per
            case with random values of X, after 30&nbsp;warm-up queries. The databases took turns query by query, so
            any change in the machine's speed reached all of them alike. Every answer from PostgreSQL and MongoDB held
            exactly DDBD's records, in the same order. The test is <code>npm run bench</code> in the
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

.perf {
  --pf-dd: var(--dd-ink);
  --pf-pg: #6b6b6b;
  --pf-mongo: #8a8a8a;
}
:global(.dark) .perf { --pf-pg: #a3a3a3; --pf-mongo: #8a8a8a; }

.filter { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; }
.filter-note { max-width: 50rem; font-size: 14px; line-height: 1.7; color: var(--dd-muted); margin: 0 0 28px; }
.filter-note b, .tbl-note b { color: var(--vp-c-text-1); font-weight: 600; }
.filter-lbl { font-size: 13px; color: var(--dd-muted); margin-right: 6px; white-space: nowrap; }
/* the group moves below the label as one; on a phone narrower than the four buttons they wrap inside it */
.filter-btns { display: flex; flex-wrap: wrap; gap: 8px; }
.filter button {
  font: 600 13px/1 var(--vp-font-family-mono);
  padding: 9px 14px;
  border: 1.5px solid var(--vp-c-border);
  background: var(--dd-paper);
  color: var(--dd-ink);
  white-space: nowrap;
}
.filter button.on { background: var(--dd-ink); color: var(--dd-paper); border-color: var(--dd-ink); }
@media (hover: hover) and (pointer: fine) { .filter button:not(.on):hover { border-color: var(--dd-ink); } }

.perf-grid { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1.6fr); gap: 40px; align-items: start; }
.tiles { display: grid; gap: 12px; }
.tiles-head { font-size: 12px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--dd-muted); margin: 0 0 4px; }
.tile { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 16px 18px; border: 1px solid var(--vp-c-border); background: var(--dd-paper); }
.tile.dd { border: 1.5px solid var(--dd-ink); box-shadow: 4px 4px var(--dd-shadow); }
.tile-name { font-size: 13px; color: var(--dd-muted); display: inline-flex; align-items: center; gap: 10px; white-space: nowrap; }
.tile.dd .tile-name { color: var(--dd-ink); font-weight: 600; }
.tile-val { font-size: 30px; font-weight: 700; letter-spacing: -0.02em; white-space: nowrap; }
.tile:not(.dd) .tile-val { font-size: 24px; font-weight: 600; color: var(--dd-muted); }
.tile-val small { font-size: 14px; font-weight: 600; color: var(--dd-muted); }
.tiles-foot { font-size: 14px; line-height: 1.65; color: var(--dd-muted); margin: 8px 0 0; }

.mk { display: inline-block; width: 10px; height: 10px; flex: none; }
.mk.dd { background: var(--pf-dd); }
.mk.pg { background: var(--pf-pg); border-radius: 50%; }
.mk.mongo { width: 9px; height: 9px; background: var(--pf-mongo); transform: rotate(45deg); }

.chart { position: relative; margin: 0; padding: 20px 20px 16px; border: 1.5px solid var(--dd-ink); background: var(--dd-paper); box-shadow: 6px 6px var(--dd-shadow); }
.chart svg { width: 100%; height: auto; display: block; overflow: visible; font-family: var(--vp-font-family-mono); }
.grid line { stroke: var(--dd-line); stroke-width: 1; }
.grid text { fill: var(--dd-muted); font-size: 12px; }
.grid .xl { fill: var(--dd-ink); font-size: 12.5px; }
.cross { stroke: var(--dd-ink); stroke-width: 1; }
.series path:first-child { fill: none; stroke-width: 2; stroke-linejoin: round; }
.series.dd path:first-child { stroke: var(--pf-dd); stroke-width: 3; }
.series.pg path:first-child { stroke: var(--pf-pg); }
.series.mongo path:first-child { stroke: var(--pf-mongo); stroke-dasharray: 6 4; }
.series.dd rect { fill: var(--pf-dd); stroke: var(--dd-paper); stroke-width: 2; }
.series.pg circle { fill: var(--pf-pg); stroke: var(--dd-paper); stroke-width: 2; }
.series.mongo g path { fill: var(--pf-mongo); stroke: var(--dd-paper); stroke-width: 2; }
.end-name { fill: var(--dd-ink); font-size: 12.5px; font-weight: 700; }
.end-val { fill: var(--dd-muted); font-size: 12px; }
/* the database marks, in the tiles and beside the chart's end labels. DDBD's is
   the site's logo: an ink tile with paper waves, so it inverts with the theme. */
.db-logo { width: 18px; height: 18px; flex: none; }
.ddbd-tile { fill: var(--dd-ink); }
.ddbd-wave { fill: none; stroke: var(--dd-paper); stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
.hit { fill: transparent; outline: none; cursor: crosshair; }
.tip {
  position: absolute;
  top: 24px;
  display: grid;
  gap: 4px;
  min-width: 210px;
  padding: 10px 12px;
  background: var(--dd-paper);
  border: 1.5px solid var(--dd-ink);
  box-shadow: 3px 3px var(--dd-shadow);
  font-size: 12.5px;
  pointer-events: none;
}
.tip span { display: flex; align-items: center; gap: 8px; }
.tip b { margin-left: auto; }
.tip-rows { color: var(--dd-muted); font-size: 11.5px; }
figcaption { font-size: 13px; line-height: 1.6; color: var(--dd-muted); margin-top: 12px; }

.numbers { margin-top: 28px; border-top: 1px solid var(--dd-line); padding-top: 18px; }
.numbers summary { cursor: pointer; font-weight: 600; font-size: 14.5px; }
.tbl-wrap { overflow-x: auto; margin-top: 16px; }
table { width: 100%; border-collapse: collapse; font-size: 13.5px; font-variant-numeric: tabular-nums; }
th { text-align: left; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--dd-muted); font-weight: 600; padding: 10px 12px; border-bottom: 1.5px solid var(--dd-ink); white-space: nowrap; }
td { padding: 10px 12px; border-bottom: 1px solid var(--dd-line); white-space: nowrap; }
td.win { font-weight: 700; background: var(--dd-ink); color: var(--dd-paper); }
.tbl-note { font-size: 14px; line-height: 1.7; color: var(--dd-muted); margin: 16px 0 0; max-width: 52rem; }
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
  .tip { min-width: 180px; }
}
</style>

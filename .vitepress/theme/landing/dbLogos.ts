// The databases in the benchmark (PerfSection.vue), keyed like its series.
// MongoDB's is a 24x24 single path from Simple Icons (CC0, simpleicons.org,
// v13.21.0) in its brand colour. PostgreSQL's single-path mark is only the outline,
// so it is the official full-colour elephant (blue body, white outlines:
// Devicon 2.16.0 postgresql-original, MIT) in public/logos/postgresql.svg.
// DDBD's mark is drawn in the component from the site's own logo.
export const DB_LOGOS: Record<'pg' | 'mongo', { d?: string; color?: string; img?: string }> = {
  pg: { img: '/logos/postgresql.svg' },
  mongo: { color: '#47A248', d: 'M17.193 9.555c-1.264-5.58-4.252-7.414-4.573-8.115-.28-.394-.53-.954-.735-1.44-.036.495-.055.685-.523 1.184-.723.566-4.438 3.682-4.74 10.02-.282 5.912 4.27 9.435 4.888 9.884l.07.05A73.49 73.49 0 0111.91 24h.481c.114-1.032.284-2.056.51-3.07.417-.296.604-.463.85-.693a11.342 11.342 0 003.639-8.464c.01-.814-.103-1.662-.197-2.218zm-5.336 8.195s0-8.291.275-8.29c.213 0 .49 10.695.49 10.695-.381-.045-.765-1.76-.765-2.405z' },
}

// DDBD's mark (public/logo.svg): three waves on a 64x64 tile
export const DDBD_WAVES = [
  'M16 20 C21 13 27 13 32 20 S43 27 48 20',
  'M16 32 C21 25 27 25 32 32 S43 39 48 32',
  'M16 44 C21 37 27 37 32 44 S43 51 48 44',
]

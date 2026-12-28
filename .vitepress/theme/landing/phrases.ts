// Keeps the words of a phrase on one line, so a sentence never breaks at an odd place ("at a / lower
// cost", "read- / only"): the spaces after small words become no-break spaces, and the browser breaks
// the line at one of the others. The same rules as skapi.com's landing page (web-skapi
// src/code/line-breaks.ts), for English only. Runs once on the finished page, over plain text; code,
// diagrams and commands are left alone.
const LEADS = new Set(('a an the to of in on at by for from with and or nor but so as if no not is are was be its your our their it '
  + 'you we i who can that which when only every each any all one two than into up per has have under behind without').split(' '))
const LIMIT = 26

const bare = (w: string) => w.replace(/^[("“]+/, '')
const ends = (w: string) => /[.!?:]["”)]*$/.test(w)
const leads = (w: string) => LEADS.has(bare(w).toLowerCase())

function hold(text: string): string {
  const words = text.replace(/\s+/g, ' ').split(' ')
  if (words.length < 3) return text
  const keep: boolean[] = []
  let start = 0
  for (let i = 0; i < words.length - 1; i++) {
    const last = i === words.length - 2 && ends(words[i + 1])
    keep[i] = !ends(words[i]) && !!words[i] && !!words[i + 1]
      && (last || leads(words[i]) || (i > 0 && ends(words[i - 1]) && words[i].length <= 4))
    if (keep[i] && words.slice(start, i + 2).join(' ').length > LIMIT) {
      // too long: end the phrase before its last small words, never right after one
      let at = i
      while (at > start && leads(words[at])) at--
      if (at === i || leads(words[at])) keep[i] = false
      else { keep[at] = false; start = at + 1 }
    }
    if (!keep[i]) start = i + 1
  }
  return words.map((w, i) => w.replace(/(?<=[A-Za-z0-9])-(?=[A-Za-z0-9])/g, '-\u2060') + (i < words.length - 1 ? (keep[i] ? '\u00a0' : ' ') : '')).join('')
}

export function keepPhrases(root: HTMLElement) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const texts: Text[] = []
  while (walk.nextNode()) texts.push(walk.currentNode as Text)
  for (const t of texts) {
    if (!t.data.trim() || !t.parentElement?.closest('p, h2, h3, figcaption, li')) continue
    if (t.parentElement.closest('pre, code, svg, button, .cmd, .code')) continue
    t.data = hold(t.data)
  }
}

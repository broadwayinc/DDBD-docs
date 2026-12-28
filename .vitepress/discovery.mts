// What search engines and AI tools read besides the pages: each page's own description and canonical address,
// robots.txt, llms.txt (a map of the documentation) and llms-full.txt (all of it as markdown). The sitemap is
// VitePress's own (config.mts, `sitemap`). All of it is made at build time from the pages and the sidebar, so
// a new page is in there as soon as it is in the sidebar.
import fs from 'node:fs'
import path from 'node:path'
import type { HeadConfig, SiteConfig, TransformPageContext } from 'vitepress'

export const ORIGIN = 'https://ddbd.skapi.com'
export const DESCRIPTION =
  'DDBD is an open source, schemaless record database built for AI agents. Each record carries its own access rules (WBAC), so no server is needed in between.'

/** The public address of a page's file. */
const urlOf = (file: string) => `${ORIGIN}/${file.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '.html')}`

/** The first paragraph of a page as plain text, cut at a sentence or a word to fit a search result. */
export function summary(markdown: string, limit = 158): string {
  const text = markdown.replace(/^---\n[\s\S]*?\n---\n/, '').replace(/```[\s\S]*?```/g, '')
  const first = text.split(/\n\s*\n/).map((p) => p.trim()).find((p) => p && !/^(#|\||[-*] |\d+\. |:::|<|!\[|>)/.test(p)) ?? ''
  const plain = first.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim()
  if (plain.length <= limit) return plain
  const end = plain.slice(0, limit + 1).lastIndexOf('. ')
  if (end > limit * 0.5) return plain.slice(0, end + 1)
  return plain.slice(0, plain.lastIndexOf(' ', limit - 1)) + '…'
}

const read = (srcDir: string, file: string) => fs.readFileSync(path.join(srcDir, file), 'utf8')

/** The canonical address and the link preview of one page. */
export function pageHead({ pageData, title, description, siteConfig }: { pageData: any; title: string; description: string; siteConfig: SiteConfig }): HeadConfig[] {
  if (pageData.relativePath === '404.md' || pageData.isNotFound) return [['meta', { name: 'robots', content: 'noindex' }]]
  const url = urlOf(pageData.relativePath)
  const home = pageData.relativePath === 'index.md'
  const head: HeadConfig[] = [
    ['link', { rel: 'canonical', href: url }],
    ['meta', { name: 'robots', content: 'max-image-preview:large, max-snippet:-1' }],
    ['meta', { property: 'og:type', content: home ? 'website' : 'article' }],
    ['meta', { property: 'og:site_name', content: 'DDBD' }],
    ['meta', { property: 'og:url', content: url }],
    ['meta', { property: 'og:title', content: title }],
    ['meta', { property: 'og:description', content: description }],
    ['meta', { name: 'twitter:card', content: 'summary' }],
  ]
  if (home)
    head.push(['script', { type: 'application/ld+json' }, JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'DDBD',
      url: `${ORIGIN}/`,
      description: DESCRIPTION,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Linux, macOS',
      license: 'https://www.apache.org/licenses/LICENSE-2.0',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      sameAs: ['https://github.com/broadwayinc/DDBD'],
      publisher: { '@type': 'Organization', name: 'Skapi', url: 'https://www.skapi.com/' },
    })])
  return head
}

/** A page's own description, unless its frontmatter has one. */
export function describe(pageData: any, { siteConfig }: TransformPageContext) {
  if (pageData.relativePath === 'index.md') return { description: DESCRIPTION }
  if (pageData.frontmatter.description) return
  const text = summary(read(siteConfig.srcDir, pageData.filePath || pageData.relativePath))
  if (text) return { description: text }
}

export function writeFiles(config: SiteConfig) {
  const groups = config.site.themeConfig.sidebar as { text: string; items: { text: string; link: string }[] }[]
  const intro = `# DDBD\n\n> ${DESCRIPTION}\n\nDDBD runs as one program on your own server (Linux or macOS) and answers over HTTP with JSON. It is the record design behind Skapi (https://www.skapi.com) and BunnyQuery (https://www.bunnyquery.com). Source code, Apache-2.0: https://github.com/broadwayinc/DDBD\n`
  const map = groups.map((g) => `## ${g.text}\n\n${g.items.map((i) => {
    const file = `${i.link.slice(1)}.md`
    return `- [${i.text}](${urlOf(file)}): ${summary(read(config.srcDir, file), 200)}`
  }).join('\n')}`)
  const full = groups.flatMap((g) => g.items.map((i) => {
    const file = `${i.link.slice(1)}.md`
    return `Source: ${urlOf(file)}\n\n${read(config.srcDir, file).replace(/^---\n[\s\S]*?\n---\n/, '').trim()}`
  }))
  const out = (name: string, text: string) => fs.writeFileSync(path.join(config.outDir, name), text)
  out('llms.txt', `${intro}\nAll pages in one file: ${ORIGIN}/llms-full.txt\n\n${map.join('\n\n')}\n`)
  out('llms-full.txt', `${intro}\n${full.join('\n\n---\n\n')}\n`)
  out('robots.txt', `# ddbd.skapi.com\n#\n# Everything is public documentation. AI agents and crawlers are welcome: ${ORIGIN}/llms.txt\n\nUser-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`)
}

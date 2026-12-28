import { defineConfig } from 'vitepress'
import { DESCRIPTION, ORIGIN, describe, pageHead, writeFiles } from './discovery.mts'

export default defineConfig({
  title: "DDBD",
  description: DESCRIPTION,
  // search engines and AI tools: see discovery.mts
  sitemap: { hostname: ORIGIN },
  transformPageData: describe,
  transformHead: ({ pageData, title, description, siteConfig }) => pageHead({ pageData, title, description, siteConfig }),
  buildEnd: writeFiles,
  // Links end in .html: the site is served as plain files (S3 behind CloudFront at ddbd.skapi.com), which
  // finds /guide.html but not /guide. With clean URLs, any page opened directly (a bookmark, a shared link, a
  // refresh) would show the 404 page. Turn this back on only where the host serves foo.html for /foo.
  cleanUrls: false,
  // one code theme for both modes: light text on a dark block, so code reads the same everywhere
  markdown: {
    theme: 'github-dark',
    config(md) {
      // Inline code that starts with "--" (an option such as `--private-key-ttl`) gets the class "opt", so
      // custom.css can keep it on one line: browsers otherwise break it after a hyphen in narrow table columns.
      const render = md.renderer.rules.code_inline!
      md.renderer.rules.code_inline = (tokens, idx, options, env, self) => {
        if (tokens[idx].content.startsWith('--')) tokens[idx].attrJoin('class', 'opt')
        return render(tokens, idx, options, env, self)
      }
    },
  },
  lastUpdated: false,
  // the visitor's system colour mode until they use the toggle; their choice is then kept in localStorage
  // (vitepress-theme-appearance) and wins on every later visit
  appearance: true,
  head: [
    ['link', { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    // the browser bar follows the system mode as the page does (#ffffff / #0e0e0e = --dd-paper)
    ['meta', { name: 'theme-color', media: '(prefers-color-scheme: light)', content: '#ffffff' }],
    ['meta', { name: 'theme-color', media: '(prefers-color-scheme: dark)', content: '#0e0e0e' }],
    // The page text is JetBrains Mono. Its file is found only after the stylesheet is read, so without this
    // the page first draws in a fallback font and then jumps when the file arrives. The preload starts the
    // download at once, and the script keeps the page hidden until the font is in (or has failed to load),
    // so the page appears once, in its own font. Without JavaScript the page shows as before.
    ['link', { rel: 'preload', href: '/fonts/jetbrains-mono-latin.woff2', as: 'font', type: 'font/woff2', crossorigin: '' }],
    ['style', {}, 'html.dd-font-wait #app{visibility:hidden}'],
    ['script', {}, `(function(){if(!window.FontFace||!document.fonts)return;var d=document.documentElement;d.classList.add('dd-font-wait');var show=function(){d.classList.remove('dd-font-wait')};new FontFace('JetBrains Mono','url(/fonts/jetbrains-mono-latin.woff2) format("woff2")',{weight:'400 600'}).load().then(function(f){document.fonts.add(f);show()},show)})()`],
    // An address without a file extension (a link from before pages ended in .html, such as
    // /introduction/getting-started) reaches the 404 page on this host. Send it on to the .html page.
    // Pages served normally end in .html, so this does nothing there.
    ['script', {}, `(function(){var p=location.pathname;if(p!=='/'&&!/\\/$/.test(p)&&!/\\.[a-z0-9]+$/i.test(p))location.replace(p+'.html'+location.search+location.hash)})()`],
  ],
  themeConfig: {
    logo: { light: '/logo.svg', dark: '/logo-dark.svg', alt: 'DDBD' },
    siteTitle: 'DDBD',
    nav: [
      { text: 'Getting Started', link: '/introduction/getting-started', activeMatch: '^/introduction/' },
      { text: 'API Reference', link: '/api-reference/database', activeMatch: '^/api-reference/' },
      { text: 'Command Line', link: '/admin/command-line', activeMatch: '^/admin/' },
    ],
    // The source code, as an icon at the right of the top bar (in the menu on phones)
    socialLinks: [{ icon: 'github', link: 'https://github.com/broadwayinc/DDBD', ariaLabel: 'DDBD on GitHub' }],
    sidebar: [
      {
        text: 'Introduction',
        items: [
          { text: 'What is DDBD?', link: '/introduction/what-is-ddbd' },
          { text: 'Getting started', link: '/introduction/getting-started' },
          { text: 'Version history', link: '/introduction/version-history' },
        ],
      },
      {
        text: 'Database',
        items: [
          { text: 'Introduction', link: '/database/introduction' },
          { text: 'Creating records', link: '/database/create' },
          { text: 'Fetching records', link: '/database/fetch' },
          { text: 'Access levels', link: '/database/access-levels' },
          { text: 'Access rules', link: '/database/access-rules' },
          { text: 'Indexing', link: '/database/indexing' },
          { text: 'Tags', link: '/database/tags' },
          { text: 'Unique ID', link: '/database/unique-id' },
          { text: 'Updating records', link: '/database/update' },
          { text: 'Deleting records', link: '/database/delete' },
          { text: 'Referencing', link: '/database/referencing' },
          { text: 'Subscriptions and feed', link: '/database/subscription' },
        ],
      },
      {
        text: 'Users',
        items: [
          { text: 'Introduction', link: '/users/introduction' },
          { text: 'Login and sessions', link: '/users/login' },
          { text: 'Agent keys', link: '/users/agent-keys' },
          { text: 'Client-side encryption', link: '/users/encryption' },
        ],
      },
      {
        text: 'API Reference',
        items: [
          { text: 'Connection', link: '/api-reference/connection' },
          { text: 'Database', link: '/api-reference/database' },
          { text: 'Agent keys', link: '/api-reference/agent-keys' },
          { text: 'Data types', link: '/api-reference/data-types' },
        ],
      },
      {
        text: 'Admin',
        items: [
          { text: 'Command line', link: '/admin/command-line' },
          { text: 'Admin shell', link: '/admin/admin-shell' },
          { text: 'User shell', link: '/admin/user-shell' },
          { text: 'Web admin', link: '/admin/web-admin' },
          { text: 'Settings', link: '/admin/settings' },
          { text: 'Operations', link: '/admin/operations' },
        ],
      },
    ],
    outline: { level: [2, 3] },
    search: { provider: 'local' },
    footer: { message: 'Released under the Apache License 2.0.', copyright: 'Copyright 2026 SKAPI INC.' },
  },
  vite: {
    server: {
      allowedHosts: ['seoul.broadwayinc.computer', 'us.broadwayinc.computer', 'us-dev.broadwayinc.computer', 'dev.broadwayinc.computer'],
    },
  },
})

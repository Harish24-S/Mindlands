import { useEffect } from 'react'
import { SITE_URL } from '@/lib/site'

interface Meta {
  title: string
  description?: string
  path?: string
  noIndex?: boolean
}

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    document.head.appendChild(el)
  }
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
}

/** Sets document title, description, canonical and social tags per route. */
export function usePageMeta({ title, description, path, noIndex }: Meta) {
  useEffect(() => {
    const full = title.includes('Mindlands') ? title : `${title} · Mindlands`
    document.title = full
    const desc =
      description ?? 'Mindlands is a free browser-based brain-training arcade with focus, memory, pattern and reaction games, 48 levels and a daily challenge.'
    upsertMeta('meta[name="description"]', { name: 'description', content: desc })
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: full })
    upsertMeta('meta[property="og:description"]', { property: 'og:description', content: desc })
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: full })
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: desc })
    const url = `${SITE_URL}${path ?? window.location.pathname}`
    upsertMeta('meta[property="og:url"]', { property: 'og:url', content: url })
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.appendChild(canonical)
    }
    canonical.href = url
    let robots = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')
    if (noIndex) {
      if (!robots) {
        robots = document.createElement('meta')
        robots.name = 'robots'
        document.head.appendChild(robots)
      }
      robots.content = 'noindex,follow'
    } else if (robots) {
      robots.remove()
    }
  }, [title, description, path, noIndex])
}

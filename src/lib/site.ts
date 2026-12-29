/**
 * Site-wide configuration driven by environment variables.
 * Set these in Cloudflare Pages → Settings → Environment variables (or a .env file).
 */
const env = import.meta.env

/** Canonical origin, no trailing slash. Replace with your real domain. */
export const SITE_URL: string = (env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') || 'https://mindlands.example.com'

export const SITE_NAME = 'Mindlands'
export const SITE_TAGLINE = 'Train your focus. Challenge your mind. Beat your best.'

/** Set VITE_CONTACT_EMAIL before launch. Until then pages say there is no address yet, rather than show a fake one. */
export const CONTACT_EMAIL: string | null = (env.VITE_CONTACT_EMAIL as string | undefined) || null

export const ADS = {
  enabled: String(env.VITE_ADS_ENABLED ?? 'false') === 'true',
  /** e.g. ca-pub-0000000000000000 (placeholder – never ship a fake ID) */
  publisherId: (env.VITE_ADSENSE_PUBLISHER_ID as string | undefined) || '',
  slots: {
    infoTop: (env.VITE_ADSENSE_SLOT_INFO_TOP as string | undefined) || '',
    infoBottom: (env.VITE_ADSENSE_SLOT_INFO_BOTTOM as string | undefined) || '',
    results: (env.VITE_ADSENSE_SLOT_RESULTS as string | undefined) || '',
  },
}

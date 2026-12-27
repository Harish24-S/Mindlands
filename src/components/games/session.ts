import { createContext, useContext } from 'react'

export type Announce = (message: string, urgency?: 'polite' | 'assertive') => void

/**
 * One announcer per session. Games describe what changed ("Round 2 of 3…") instead of
 * marking pieces of the HUD as live regions, which made screen readers read every score tick.
 */
export const AnnounceContext = createContext<Announce>(() => {})
export const useAnnounce = () => useContext(AnnounceContext)

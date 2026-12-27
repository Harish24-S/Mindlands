import { describe, expect, it } from 'vitest'
import { answerFromKey, createInputGuard, DOUBLE_TAP_MS, gridMove, stageScrollTarget } from '@/lib/stage'

describe('stageScrollTarget', () => {
  it('stays at the top of the page when the whole stage fits', () => {
    expect(stageScrollTarget({ stageTop: 130, stageBottom: 700, viewport: 768, pinned: 64 })).toBe(0)
    expect(stageScrollTarget({ stageTop: 130, stageBottom: 768, viewport: 768, pinned: 64 })).toBe(0)
  })
  it('lines the stage up under a pinned header when it does not fit', () => {
    expect(stageScrollTarget({ stageTop: 130, stageBottom: 800, viewport: 640, pinned: 64 })).toBe(130 - 64 - 8)
  })
  it('uses the full height when the header scrolls away', () => {
    expect(stageScrollTarget({ stageTop: 141, stageBottom: 520, viewport: 390, pinned: 0 })).toBe(133)
  })
  it('never returns a negative offset', () => {
    expect(stageScrollTarget({ stageTop: 40, stageBottom: 900, viewport: 400, pinned: 64 })).toBe(0)
  })
})

describe('input guard', () => {
  it('accepts each decision once', () => {
    const g = createInputGuard()
    expect(g.once('trial-1')).toBe(true)
    expect(g.once('trial-1')).toBe(false)
    expect(g.once('trial-2')).toBe(true)
  })
  it('treats a quick second tap on the same tile as a double tap, but not on another tile', () => {
    const g = createInputGuard()
    expect(g.isDoubleTap('a', 1000)).toBe(false)
    expect(g.isDoubleTap('a', 1000 + DOUBLE_TAP_MS - 1)).toBe(true)
    expect(g.isDoubleTap('b', 1000 + DOUBLE_TAP_MS)).toBe(false)
  })
  it('accepts the same tile again once the window has passed', () => {
    const g = createInputGuard()
    g.isDoubleTap('a', 1000)
    expect(g.isDoubleTap('a', 1000 + DOUBLE_TAP_MS)).toBe(false)
  })
})

describe('answerFromKey', () => {
  const key = (k: string, extra = {}) => ({ key: k, repeat: false, ctrlKey: false, metaKey: false, altKey: false, ...extra })
  it('maps number keys to answers within range', () => {
    expect(answerFromKey(key('1'), 4)).toBe(0)
    expect(answerFromKey(key('4'), 4)).toBe(3)
    expect(answerFromKey(key('5'), 4)).toBeNull()
    expect(answerFromKey(key('0'), 4)).toBeNull()
  })
  it('ignores held keys, browser shortcuts and other keys', () => {
    expect(answerFromKey(key('1', { repeat: true }), 4)).toBeNull()
    expect(answerFromKey(key('1', { ctrlKey: true }), 4)).toBeNull()
    expect(answerFromKey(key('1', { metaKey: true }), 4)).toBeNull()
    expect(answerFromKey(key(' '), 4)).toBeNull()
    expect(answerFromKey(key('Enter'), 4)).toBeNull()
  })
})

describe('gridMove', () => {
  it('moves by column and row and wraps', () => {
    expect(gridMove('ArrowRight', 0, 4, 16)).toBe(1)
    expect(gridMove('ArrowDown', 1, 4, 16)).toBe(5)
    expect(gridMove('ArrowLeft', 0, 4, 16)).toBe(15)
    expect(gridMove('ArrowUp', 1, 4, 16)).toBe(13)
    expect(gridMove('End', 3, 4, 16)).toBe(15)
    expect(gridMove('Tab', 3, 4, 16)).toBeNull()
  })
})

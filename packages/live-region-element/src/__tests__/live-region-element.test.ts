import {afterEach, beforeEach, describe, test, expect, vi} from 'vitest'
import {LiveRegionElement, compareMessages} from '../live-region-element'
import {Ordering} from '../order'
import {Deferred} from '../Deferred'
import '../define'

test('visually hides announcements without an inline style element', () => {
  const root = document.createElement('live-region').shadowRoot
  expect(root?.querySelector('style')).toBeNull()
  expect(root?.adoptedStyleSheets[0]?.cssRules[0]?.cssText).toContain('clip-path: inset(50%)')
})

test('preserves a working shadow stylesheet on upgrade', () => {
  const host = document.createElement('prestyled-live-region')
  const root = host.attachShadow({mode: 'open'})
  const style = document.createElement('style')
  style.textContent = ':host { clip-path: inset(50%) }'
  root.append(style)
  document.body.append(host)
  try {
    expect(style.sheet).not.toBeNull()
    customElements.define('prestyled-live-region', class extends LiveRegionElement {})
    expect(host).toBeInstanceOf(LiveRegionElement)
    expect(root.adoptedStyleSheets).toHaveLength(0)
    expect(root.querySelectorAll('style')).toHaveLength(1)
  } finally {
    host.remove()
  }
})

test('creates and announces from the shadow root when Trusted Types blocks HTML parsing', () => {
  const innerHTMLDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML')
  expect(innerHTMLDescriptor?.set).toBeDefined()
  Object.defineProperty(Element.prototype, 'innerHTML', {
    ...innerHTMLDescriptor,
    set() {
      throw new TypeError('TrustedHTML required')
    },
  })

  try {
    const liveRegion = document.createElement('live-region') as LiveRegionElement
    liveRegion.delay = 0

    expect(liveRegion.shadowRoot?.getElementById('polite')?.getAttribute('aria-live')).toBe('polite')
    expect(liveRegion.shadowRoot?.getElementById('polite')?.getAttribute('aria-atomic')).toBe('true')
    expect(liveRegion.shadowRoot?.getElementById('assertive')?.getAttribute('aria-live')).toBe('assertive')
    expect(liveRegion.shadowRoot?.getElementById('assertive')?.getAttribute('aria-atomic')).toBe('true')

    liveRegion.announce('polite announcement')
    liveRegion.announce('assertive announcement', {politeness: 'assertive'})

    expect(liveRegion.getMessage('polite')).toBe('polite announcement')
    expect(liveRegion.getMessage('assertive')).toBe('assertive announcement')
  } finally {
    if (innerHTMLDescriptor) {
      Object.defineProperty(Element.prototype, 'innerHTML', innerHTMLDescriptor)
    }
  }
})

describe('live-region-element', () => {
  let liveRegion: LiveRegionElement

  beforeEach(() => {
    vi.useFakeTimers()
    liveRegion = document.createElement('live-region') as LiveRegionElement
    document.body.appendChild(liveRegion)
  })

  afterEach(() => {
    document.body.removeChild(liveRegion)
    vi.restoreAllMocks()
  })

  test('announce() message', () => {
    liveRegion.announce('test')
    expect(liveRegion.getMessage('polite')).toBe('test')
  })

  test('announce() uses `polite` as default politeness', () => {
    liveRegion.announce('test')
    expect(liveRegion.getMessage('polite')).toBe('test')
  })

  test('announce() with `assertive` politeness', () => {
    liveRegion.announce('test', {
      politeness: 'assertive',
    })
    expect(liveRegion.getMessage('polite')).toBe('')
    expect(liveRegion.getMessage('assertive')).toBe('test')
  })

  test('announce() with delayMs', () => {
    liveRegion.announce('test', {
      delayMs: 1000,
    })
    expect(liveRegion.getMessage('polite')).toBe('')
    vi.runAllTimers()
    expect(liveRegion.getMessage('polite')).toBe('test')
  })

  test('cancel announce() with delayMs', () => {
    const {cancel} = liveRegion.announce('test', {
      delayMs: 1000,
    })
    expect(liveRegion.getMessage('polite')).toBe('')

    cancel()
    vi.runAllTimers()

    expect(liveRegion.getMessage('polite')).toBe('')
  })

  test('await announce()', async () => {
    const announcement = liveRegion.announce('test', {
      delayMs: 1000,
    })
    expect(liveRegion.getMessage('polite')).toBe('')

    vi.runAllTimers()
    await announcement
    expect(liveRegion.getMessage('polite')).toBe('test')
  })

  test('cancel await announce()', async () => {
    const announcement = liveRegion.announce('test', {
      delayMs: 1000,
    })
    expect(liveRegion.getMessage('polite')).toBe('')

    vi.advanceTimersByTime(500)
    announcement.cancel()
    vi.runAllTimers()
    await announcement
    expect(liveRegion.getMessage('polite')).toBe('')
  })

  test('queue announcements with announce()', async () => {
    const delayMs = 150
    liveRegion.delay = delayMs
    liveRegion.announce('test1')
    liveRegion.announce('test2')
    liveRegion.announce('test3')

    expect(liveRegion.getMessage('polite')).toBe('test1')

    vi.advanceTimersByTime(delayMs)
    expect(liveRegion.getMessage('polite')).toBe('test2')

    vi.advanceTimersByTime(delayMs)
    expect(liveRegion.getMessage('polite')).toBe('test3')
  })

  test('announceFromElement()', () => {
    const element = document.createElement('div')
    element.textContent = 'test'
    liveRegion.announceFromElement(element)
    expect(liveRegion.getMessage('polite')).toBe('test')
  })

  test('announceFromElement() with `assertive` politeness', () => {
    const element = document.createElement('div')
    element.textContent = 'test'
    liveRegion.announceFromElement(element, {
      politeness: 'assertive',
    })
    expect(liveRegion.getMessage('polite')).toBe('')
    expect(liveRegion.getMessage('assertive')).toBe('test')
  })

  describe('compareMessages', () => {
    test('messages with same politeness, a scheduled at same time as b', () => {
      const now = Date.now()
      expect(
        compareMessages(
          {
            contents: 'test',
            politeness: 'polite',
            scheduled: now,
            deferred: new Deferred(),
          },
          {
            contents: 'test',
            politeness: 'polite',
            scheduled: now,
            deferred: new Deferred(),
          },
        ),
      ).toBe(Ordering.Equal)
    })

    test('messages with same politeness, a scheduled before b', () => {
      const now = Date.now()
      expect(
        compareMessages(
          {
            contents: 'test',
            politeness: 'polite',
            scheduled: now,
            deferred: new Deferred(),
          },
          {
            contents: 'test',
            politeness: 'polite',
            scheduled: now + 1000,
            deferred: new Deferred(),
          },
        ),
      ).toBe(Ordering.Less)
    })

    test('messages with same politeness, a scheduled after b', () => {
      const now = Date.now()
      expect(
        compareMessages(
          {
            contents: 'test',
            politeness: 'polite',
            scheduled: now + 1000,
            deferred: new Deferred(),
          },
          {
            contents: 'test',
            politeness: 'polite',
            scheduled: now,
            deferred: new Deferred(),
          },
        ),
      ).toBe(Ordering.Greater)
    })

    test('messages with different politeness', () => {
      const now = Date.now()
      expect(
        compareMessages(
          {
            contents: 'test',
            politeness: 'assertive',
            scheduled: now,
            deferred: new Deferred(),
          },
          {
            contents: 'test',
            politeness: 'polite',
            scheduled: now,
            deferred: new Deferred(),
          },
        ),
      ).toBe(Ordering.Less)
    })
  })

  test('announce() after clear()', async () => {
    liveRegion.announce('test1')
    expect(liveRegion.getMessage('polite')).toBe('test1')

    liveRegion.clear()
    liveRegion.announce('test2')
    expect(liveRegion.getMessage('polite')).toBe('test2')
  })

  test('clear() completes pending announcements without delivering them', async () => {
    const delayed = liveRegion.announce('delayed', {delayMs: 1000})
    const completed = vi.fn()
    void delayed.then(completed)

    liveRegion.clear()
    await delayed

    expect(completed).toHaveBeenCalledOnce()
    vi.runAllTimers()
    expect(liveRegion.getMessage('polite')).toBe('')
  })
})

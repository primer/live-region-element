import {afterEach, beforeEach, describe, test, expect, vi} from 'vitest'
import {announce, announceFromElement} from '../'
import {LiveRegionElement} from '../live-region-element'

describe('Global announcements', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  describe('announce()', () => {
    test('handles a live region without `announce()`', async () => {
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      Object.defineProperty(liveRegion, 'announce', {configurable: true, value: undefined})
      document.body.appendChild(liveRegion)

      const announcement = announce('test', {from: liveRegion})
      announcement.cancel()
      await announcement

      expect(liveRegion.getMessage('polite')).toBe('')
    })

    test('preserves cancellation callbacks from legacy `announce()` methods', async () => {
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      const cancel = vi.fn()
      Object.defineProperty(liveRegion, 'announce', {configurable: true, value: () => cancel})
      document.body.appendChild(liveRegion)

      const announcement = announce('test', {from: liveRegion})
      expect(cancel).not.toHaveBeenCalled()
      announcement.cancel()
      await announcement

      expect(cancel).toHaveBeenCalledOnce()
    })

    test('announces with an existing live region', () => {
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      document.body.appendChild(liveRegion)

      announce('test')
      expect(liveRegion.getMessage('polite')).toBe('test')
    })

    test('announces without an existing live region', () => {
      announce('test')

      const liveRegion = document.querySelector('live-region') as LiveRegionElement
      expect(liveRegion.getMessage('polite')).toBe('test')
    })

    test('ignores a live region inside a closed dialog', () => {
      document.body.innerHTML = `
        <dialog>
          <live-region id="closed-dialog-live-region"></live-region>
        </dialog>
        <live-region id="global-live-region"></live-region>
      `

      announce('test')

      const closedDialogLiveRegion = document.getElementById('closed-dialog-live-region') as LiveRegionElement
      expect(closedDialogLiveRegion.getMessage('polite')).toBe('')

      const globalLiveRegion = document.getElementById('global-live-region') as LiveRegionElement
      expect(globalLiveRegion.getMessage('polite')).toBe('test')
    })

    test('creates a live region when the only existing region is inside a closed dialog', () => {
      document.body.innerHTML = `
        <dialog>
          <live-region id="closed-dialog-live-region"></live-region>
        </dialog>
      `

      announce('test')

      const closedDialogLiveRegion = document.getElementById('closed-dialog-live-region') as LiveRegionElement
      expect(closedDialogLiveRegion.getMessage('polite')).toBe('')

      const globalLiveRegion = document.querySelector('body > live-region') as LiveRegionElement
      expect(globalLiveRegion.getMessage('polite')).toBe('test')
    })

    test('ignores a live region inside a closed dialog when provided with `from`', () => {
      document.body.innerHTML = `
        <dialog>
          <live-region id="closed-dialog-live-region"></live-region>
        </dialog>
      `

      const closedDialogLiveRegion = document.getElementById('closed-dialog-live-region') as LiveRegionElement
      announce('test', {from: closedDialogLiveRegion})

      expect(closedDialogLiveRegion.getMessage('polite')).toBe('')

      const globalLiveRegion = document.querySelector('body > live-region') as LiveRegionElement
      expect(globalLiveRegion.getMessage('polite')).toBe('test')
    })

    test('announce() uses `polite` as default politeness', () => {
      announce('test')
      const liveRegion = document.querySelector('live-region') as LiveRegionElement
      expect(liveRegion.getMessage('polite')).toBe('test')
    })

    test('announce() with `assertive` politeness', () => {
      announce('test', {
        politeness: 'assertive',
      })
      const liveRegion = document.querySelector('live-region') as LiveRegionElement
      expect(liveRegion.getMessage('polite')).toBe('')
      expect(liveRegion.getMessage('assertive')).toBe('test')
    })

    test('announce() finds closest <live-region> element with `from`', () => {
      document.body.innerHTML = `
        <dialog open>
          <div id="container"></div>
          <live-region id="dialog-live-region"></live-region>
        </dialog>
        <live-region id="global-live-region"></live-region>
      `

      const from = document.getElementById('container')!
      announce('test', {from})

      const dialogLiveRegion = document.getElementById('dialog-live-region') as LiveRegionElement
      expect(dialogLiveRegion.getMessage('polite')).toBe('test')

      const globalLiveRegion = document.getElementById('global-live-region') as LiveRegionElement
      expect(globalLiveRegion.getMessage('polite')).toBe('')
    })

    test('appendTo should contain a live-region if no live-region is available', () => {
      document.body.innerHTML = `
        <div id="container">
        </div>
      `
      const appendTo = document.getElementById('container')!
      announce('test', {appendTo})

      expect(appendTo.querySelector('live-region')).toBeInstanceOf(LiveRegionElement)

      const liveRegion = document.querySelector('live-region') as LiveRegionElement
      expect(liveRegion.getMessage('polite')).toBe('test')
    })

    test('appendTo should not contain a live-region if a live-region is available', () => {
      document.body.innerHTML = `
        <div id="container">
        </div>
        <live-region></live-region>
      `
      const appendTo = document.getElementById('container')!
      announce('test', {appendTo})

      expect(appendTo.querySelector('live-region')).toBe(null)

      const liveRegion = document.querySelector('live-region') as LiveRegionElement
      expect(liveRegion.getMessage('polite')).toBe('test')
    })
  })

  describe('announceFromElement()', () => {
    test('handles the built-in `announceFromElement()` when only `announce()` is missing', async () => {
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      Object.defineProperty(liveRegion, 'announce', {configurable: true, value: undefined})
      document.body.appendChild(liveRegion)
      const element = document.createElement('div')
      element.textContent = 'test'

      const announcement = announceFromElement(element)
      announcement.cancel()
      await announcement

      expect(liveRegion.getMessage('polite')).toBe('')
    })

    test('uses a standalone legacy `announceFromElement()` without `announce()`', async () => {
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      const cancel = vi.fn()
      const legacyAnnounce = vi.fn(() => cancel)
      Object.defineProperties(liveRegion, {
        announce: {configurable: true, value: undefined},
        announceFromElement: {configurable: true, value: legacyAnnounce},
      })
      document.body.appendChild(liveRegion)
      const element = document.createElement('div')
      element.textContent = 'test'

      const announcement = announceFromElement(element)
      expect(legacyAnnounce).toHaveBeenCalledWith(element, {})
      expect(cancel).not.toHaveBeenCalled()
      announcement.cancel()
      await announcement

      expect(cancel).toHaveBeenCalledOnce()
    })

    test('falls back to `announce()` when an existing live region lacks `announceFromElement()`', async () => {
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      Object.defineProperty(liveRegion, 'announceFromElement', {configurable: true, value: undefined})
      document.body.appendChild(liveRegion)

      const element = document.createElement('div')
      element.textContent = 'test'

      const announcement = announceFromElement(element, {from: liveRegion})
      await announcement

      expect(liveRegion.getMessage('polite')).toBe('test')
    })

    test('does not throw when an existing live region lacks both announcement methods', async () => {
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      Object.defineProperties(liveRegion, {
        announce: {configurable: true, value: undefined},
        announceFromElement: {configurable: true, value: undefined},
      })
      document.body.appendChild(liveRegion)

      const element = document.createElement('div')
      element.textContent = 'test'

      const announcement = announceFromElement(element, {from: liveRegion})
      announcement.cancel()
      await announcement

      expect(liveRegion.getMessage('polite')).toBe('')
    })

    test('announceFromElement()', () => {
      const element = document.createElement('div')
      element.textContent = 'test'

      announceFromElement(element)

      const liveRegion = document.querySelector('live-region') as LiveRegionElement
      expect(liveRegion.getMessage('polite')).toBe('test')
    })

    test('announceFromElement() uses `polite` as default politeness', () => {
      const element = document.createElement('div')
      element.textContent = 'test'

      announceFromElement(element)

      const liveRegion = document.querySelector('live-region') as LiveRegionElement
      expect(liveRegion.getMessage('polite')).toBe('test')
    })

    test('announceFromElement() with `assertive` politeness', () => {
      const element = document.createElement('div')
      element.textContent = 'test'

      announceFromElement(element, {
        politeness: 'assertive',
      })

      const liveRegion = document.querySelector('live-region') as LiveRegionElement
      expect(liveRegion.getMessage('polite')).toBe('')
      expect(liveRegion.getMessage('assertive')).toBe('test')
    })

    test('ignores a live region inside a closed dialog', () => {
      document.body.innerHTML = `
        <dialog>
          <live-region id="closed-dialog-live-region"></live-region>
        </dialog>
        <live-region id="global-live-region"></live-region>
      `
      const element = document.createElement('div')
      element.textContent = 'test'

      announceFromElement(element)

      const closedDialogLiveRegion = document.getElementById('closed-dialog-live-region') as LiveRegionElement
      expect(closedDialogLiveRegion.getMessage('polite')).toBe('')

      const globalLiveRegion = document.getElementById('global-live-region') as LiveRegionElement
      expect(globalLiveRegion.getMessage('polite')).toBe('test')
    })
  })

  describe.each(['announce', 'announceFromElement'] as const)('%s completion', method => {
    function startAnnouncement(delayMs?: number) {
      if (method === 'announce') {
        return announce('test', {delayMs})
      }
      const element = document.createElement('div')
      element.textContent = 'test'
      return announceFromElement(element, {delayMs})
    }

    test('waits until a delayed announcement is delivered', async () => {
      vi.useFakeTimers()
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      document.body.appendChild(liveRegion)
      const completed = vi.fn()
      const announcement = startAnnouncement(1000)
      void announcement.then(completed)

      await vi.advanceTimersByTimeAsync(999)
      expect(completed).not.toHaveBeenCalled()
      expect(liveRegion.getMessage()).toBe('')

      await vi.advanceTimersByTimeAsync(1)
      await announcement
      expect(completed).toHaveBeenCalledOnce()
      expect(liveRegion.getMessage()).toBe('test')
    })

    test('waits until a queued announcement is delivered', async () => {
      vi.useFakeTimers()
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      liveRegion.delay = 150
      document.body.appendChild(liveRegion)
      liveRegion.announce('first')
      const completed = vi.fn()
      const announcement = startAnnouncement()
      void announcement.then(completed)

      await vi.advanceTimersByTimeAsync(149)
      expect(completed).not.toHaveBeenCalled()
      expect(liveRegion.getMessage()).toBe('first')

      await vi.advanceTimersByTimeAsync(1)
      await announcement
      expect(completed).toHaveBeenCalledOnce()
      expect(liveRegion.getMessage()).toBe('test')
    })

    test('completes a canceled announcement without delivering it', async () => {
      vi.useFakeTimers()
      const liveRegion = document.createElement('live-region') as LiveRegionElement
      document.body.appendChild(liveRegion)
      const completed = vi.fn()
      const announcement = startAnnouncement(1000)
      void announcement.then(completed)

      await vi.advanceTimersByTimeAsync(500)
      expect(completed).not.toHaveBeenCalled()
      announcement.cancel()
      await announcement
      expect(completed).toHaveBeenCalledOnce()
      await vi.runAllTimersAsync()
      expect(liveRegion.getMessage()).toBe('')
    })
  })

  describe.each(['announce', 'announceFromElement'] as const)('%s with a new live region', method => {
    function startAnnouncement(delayMs?: number) {
      if (method === 'announce') {
        return announce('test', {delayMs})
      }
      const element = document.createElement('div')
      element.textContent = 'test'
      return announceFromElement(element, {delayMs})
    }

    function getLiveRegion() {
      return document.querySelector('live-region') as LiveRegionElement
    }

    beforeEach(() => {
      vi.useFakeTimers()
      vi.stubEnv('NODE_ENV', 'production')
    })

    afterEach(() => {
      vi.unstubAllEnvs()
    })

    test('shares the registration wait with later announcements in call order', async () => {
      const first = startAnnouncement()
      const region = getLiveRegion()
      const deliver = vi.spyOn(region, 'announce')

      await vi.advanceTimersByTimeAsync(100)
      const second = announce('second')
      const element = document.createElement('span')
      element.textContent = 'third'
      const third = announceFromElement(element)

      await vi.advanceTimersByTimeAsync(49)
      expect(deliver).not.toHaveBeenCalled()

      await vi.advanceTimersByTimeAsync(1)
      expect(deliver.mock.calls.map(([message]) => message)).toEqual(['test', 'second', 'third'])
      await vi.runAllTimersAsync()
      await Promise.all([first, second, third])
    })

    test('canceling the first message leaves the registration wait intact', async () => {
      const first = startAnnouncement()
      const second = announce('second')
      first.cancel()

      await vi.advanceTimersByTimeAsync(149)
      expect(getLiveRegion().getMessage()).toBe('')
      await vi.advanceTimersByTimeAsync(1)
      await Promise.all([first, second])
      expect(getLiveRegion().getMessage()).toBe('second')
    })

    test('waits for registration and delivery before completing', async () => {
      const completed = vi.fn()
      const announcement = startAnnouncement()
      void announcement.then(completed)

      await vi.advanceTimersByTimeAsync(149)
      expect(completed).not.toHaveBeenCalled()
      expect(getLiveRegion().getMessage()).toBe('')

      await vi.advanceTimersByTimeAsync(1)
      await announcement
      expect(completed).toHaveBeenCalledOnce()
      expect(getLiveRegion().getMessage()).toBe('test')
    })

    test('completes without delivering when canceled before registration', async () => {
      const completed = vi.fn()
      const announcement = startAnnouncement()
      void announcement.then(completed)

      announcement.cancel()
      await vi.runAllTimersAsync()
      await announcement

      expect(completed).toHaveBeenCalledOnce()
      expect(getLiveRegion().getMessage()).toBe('')
    })

    test('completes without delivering when a delayed message is canceled after registration', async () => {
      const completed = vi.fn()
      const announcement = startAnnouncement(1000)
      void announcement.then(completed)

      await vi.advanceTimersByTimeAsync(500)
      expect(completed).not.toHaveBeenCalled()

      announcement.cancel()
      await announcement
      expect(completed).toHaveBeenCalledOnce()

      await vi.runAllTimersAsync()
      expect(getLiveRegion().getMessage()).toBe('')
    })
  })
})

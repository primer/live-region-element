import {LiveRegionElement, getTextContent, type AnnounceOptions, type Cancelable} from './live-region-element'

type GlobalAnnounceOptions = AnnounceOptions & {
  /**
   * Provide an element into which the <live-region> element is appended
   */
  appendTo?: HTMLElement

  /**
   * Provide an element that is used as the starting point when finding the
   * closest <live-region> element
   */
  from?: HTMLElement
}

/**
 * Announce a message using a live region with a corresponding politeness
 * level
 */
export function announce(message: string, options: GlobalAnnounceOptions = {}): Cancelable<Promise<void>> {
  let liveRegion = findLiveRegion(options.from)
  if (!liveRegion) {
    liveRegion = document.createElement('live-region') as LiveRegionElement
    if (options.appendTo) {
      options.appendTo.appendChild(liveRegion)
    } else {
      const container = getLiveRegionContainer(options.from)
      container.appendChild(liveRegion)
    }

    return process.env.NODE_ENV === 'test'
      ? announceOnLiveRegion(liveRegion, message, options)
      : announceAfterRegistration(() => announceOnLiveRegion(liveRegion!, message, options))
  }

  return announceOnLiveRegion(liveRegion, message, options)
}

/**
 * Announce a message using the text content of an element using a live region
 * with a corresponding politeness level
 */
export function announceFromElement(
  element: HTMLElement,
  options: GlobalAnnounceOptions = {},
): Cancelable<Promise<void>> {
  let liveRegion = findLiveRegion(options.from)
  if (!liveRegion) {
    liveRegion = document.createElement('live-region')
    if (options.appendTo) {
      options.appendTo.appendChild(liveRegion)
    } else {
      const container = getLiveRegionContainer(options.from)
      container.appendChild(liveRegion)
    }

    return process.env.NODE_ENV === 'test'
      ? announceElementOnLiveRegion(liveRegion, element, options)
      : announceAfterRegistration(() => announceElementOnLiveRegion(liveRegion!, element, options))
  }

  return announceElementOnLiveRegion(liveRegion, element, options)
}

function announceOnLiveRegion(
  liveRegion: LiveRegionElement,
  message: string,
  options: GlobalAnnounceOptions,
): Cancelable<Promise<void>> {
  if (typeof liveRegion.announce !== 'function') {
    return createEmptyAnnouncement()
  }

  return normalizeAnnouncement(liveRegion.announce(message, options))
}

function announceElementOnLiveRegion(
  liveRegion: LiveRegionElement,
  element: HTMLElement,
  options: GlobalAnnounceOptions,
): Cancelable<Promise<void>> {
  if (typeof liveRegion.announceFromElement === 'function') {
    return normalizeAnnouncement(liveRegion.announceFromElement(element, options))
  }

  const message = getTextContent(element)
  return message ? announceOnLiveRegion(liveRegion, message, options) : createEmptyAnnouncement()
}

function normalizeAnnouncement(value: unknown): Cancelable<Promise<void>> {
  const cancel =
    typeof value === 'function'
      ? value
      : typeof value === 'object' && value !== null
        ? Reflect.get(value, 'cancel')
        : null
  const cancelThisArg = typeof value === 'object' && value !== null ? value : undefined

  return Object.assign(waitForAnnouncement(value), {
    cancel: () => {
      if (typeof cancel === 'function') {
        Reflect.apply(cancel, cancelThisArg, [])
      }
    },
  })
}

function createEmptyAnnouncement(): Cancelable<Promise<void>> {
  return Object.assign(Promise.resolve(), {cancel: noop})
}

async function waitForAnnouncement(value: unknown): Promise<void> {
  await value
}

function announceAfterRegistration(announce: () => Cancelable<Promise<void>>): Cancelable<Promise<void>> {
  let canceled = false
  let announcement: Cancelable<Promise<void>> | null = null

  const promise = wait(REGISTER_WAIT_MS).then(async () => {
    if (!canceled) {
      announcement = announce()
      await announcement
    }
  })

  return Object.assign(promise, {
    cancel: () => {
      canceled = true
      announcement?.cancel()
    },
  })
}

function findLiveRegion(from?: HTMLElement): LiveRegionElement | null {
  let liveRegion: LiveRegionElement | null = null

  // If `from` is defined, try to find the closest `<live-region>` element
  // relative to the given element
  liveRegion = from && !isInsideClosedDialog(from) ? getClosestLiveRegion(from) : null
  if (liveRegion !== null) {
    return liveRegion
  }

  // Otherwise, try to find any `<live-region>` element in the closest
  // container, either a <dialog> or the document body
  const container = getLiveRegionContainer(from)
  liveRegion =
    Array.from(container.querySelectorAll<LiveRegionElement>('live-region')).find(
      candidate => !isInsideClosedDialog(candidate),
    ) ?? null
  if (liveRegion !== null) {
    return liveRegion
  }

  return null
}

const ariaModalSelector = '[aria-modal="true"][role="dialog"],[aria-modal="true"][role="alertdialog"]'

function getClosestLiveRegion(from: HTMLElement): LiveRegionElement | null {
  const dialog = from.closest('dialog')
  const ariaModal = from.closest(ariaModalSelector)
  let current: HTMLElement | null = from

  while ((current = current.parentElement)) {
    // If the element exists within a <dialog>, we can only use a live region
    // within that element
    if (dialog && !dialog.contains(current)) {
      break
    } else if (ariaModal && !ariaModal.contains(current)) {
      break
    }

    for (const child of current.childNodes) {
      if (child instanceof LiveRegionElement) {
        return child
      }
    }
  }

  return null
}

// Get the containing element for the live region. If we know we are within a
// dialog element, then live regions must live within that element.
function getLiveRegionContainer(from?: HTMLElement): HTMLElement {
  let container = document.body
  if (from) {
    const dialog = from.closest('dialog')
    if (dialog?.open) {
      container = dialog
    }

    const ariaModal = from.closest(ariaModalSelector)
    if (ariaModal) {
      container = ariaModal
    }
  }
  return container
}

function isInsideClosedDialog(element: Element): boolean {
  return element.closest('dialog:not([open])') !== null
}

/**
 * The time to wait after creating a live region before announcing a message.
 * This time is to allow assistive technologies to register the live region
 * before we use it to announce a message.
 */
const REGISTER_WAIT_MS = 150

function wait(ms: number) {
  return new Promise(resolve => {
    setTimeout(resolve, ms)
  })
}

function noop() {}

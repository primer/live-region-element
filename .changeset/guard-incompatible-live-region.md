---
'@primer/live-region-element': patch
---

Avoid runtime errors in `announce()` and `announceFromElement()` when an existing `<live-region>` element, registered by an older or incompatible version, does not support the expected methods.

import { origin } from './site-config.mjs'

if (location.origin === origin) {
  // Use the observer shipped with the SDK that consumes these records.
  require('@xhs/apm-insight/src/monitor/performanceV2/lib/observer/fst.observer.js')

  // A blocked async script never takes ownership of the DOM and image queues.
  window.addEventListener('load', () => {
    const fst = window.__FST__
    if (window.insight || !fst) return
    fst.observer?.disconnect()
    fst.imgObserver?.disconnect()
    fst.mutaRecords.length = 0
    fst.imgRecords.length = 0
    delete window.__FST__
  }, { once: true })
}

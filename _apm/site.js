import { name, version } from './package.json'
import { origin } from './site-config.mjs'
import { localStorage } from './storage.js'
import { v4 as uuidv4, validate as isUuid } from 'uuid'

if (location.origin === origin) {
  // onFST hands off from the pre-collector to an observer on document.body.
  if (document.body) init()
  else document.addEventListener('DOMContentLoaded', init, { once: true })
}

function getVisitorId() {
  const key = 'tinytype_apm_visitor_id'
  const stored = localStorage.getItem(key)
  if (isUuid(stored) && stored[14] === '4') return stored

  const id = uuidv4()
  localStorage.setItem(key, id)
  // A per-load ID would inflate UV when the browser refuses persistence.
  return localStorage.getItem(key) === id ? id : ''
}

function init() {
  const insight = require('@xhs/apm-insight').default
  const path = location.pathname.replace(/\/index\.html$/, '/')
  const section = path.match(/^\/(activate|brief|sms)\//)?.[1] || 'website'
  let initialViewSent = false

  insight.init({
    package: { name, version },
    region: 'cn',
    env: 'production',
    debug: false,
    pageView: { routeMode: 'history' },
    blankScreen: { autoCheckBS: true, domThreshold: 1, screenshot: false, preload: false },
    getUserInfo: async () => ({ user: { type: 'User', value: { userId: getVisitorId() } } }),
    setCustomDimensions: async () => ({ c1: section }),
    beforeSend(metric) {
      const { measurement_name: type, measurement_data: data } = metric
      // Failed HTTP requests include bodies in a separate event even at zero sampling.
      if (type === 'httpReqAndResData') return null
      if (type === 'httpRequestTiming') delete data.errorMsg

      // The homepage uses pushState for anchors within a single document.
      if (type === 'pageView' && data.initiatorType === 1) {
        if (initialViewSent) return null
        initialViewSent = true
      }

      metric.context_matchedPath = path
      metric.context_deviceId = ''
      // Resource names, API URLs, inline script stacks and slow-render logs can
      // all carry query strings. Preserve the file paths for troubleshooting.
      for (const [key, value] of Object.entries(data)) {
        if (typeof value !== 'string' || !/[?#]/.test(value)) continue
        if (/^(url|name|errorFilePath|lcpUrl|spaLoadRefer|key(?:Js|Api|Img)Name)$/.test(key)) {
          data[key] = value.split(/[?#]/, 1)[0]
        } else {
          // Keep CSS selectors such as #home and error messages with literal '?'.
          data[key] = value.replace(/((?:https?:\/\/|\.{0,2}\/)[^\s"?#]*)[?#][^\s"]*/g, '$1')
        }
      }
      return metric
    },
  })

  // 1.4.1 only observes subsequent history/visibility events on non-Launcher pages.
  insight.sendCustomPoint({
    measurement_name: 'pageView',
    measurement_data: { initiatorType: 1, resolution: screen.width + 'x' + screen.height },
  })
}

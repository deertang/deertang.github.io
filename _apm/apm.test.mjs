import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { chromium } from 'playwright-core'
import { origin, pages } from './site-config.mjs'

const root = resolve('..')
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const endpoint = 'https://apm-fe.xiaohongshu.com/api/data'
const marker = 'apm-private-marker'
let browser

before(async () => { browser = await chromium.launch({ channel: 'chrome' }) })
after(async () => { await browser.close() })

// Serve the real static site under its production origin, but never send traffic off-machine.
async function openSite(t, path, { host = origin, sdk = 'async', userAgent } = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', userAgent })
  t.after(() => page.close())
  const metrics = []
  const uba = []
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  await page.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.href === endpoint) {
      metrics.push(...[req.postDataJSON()].flat())
      return route.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    if (url.hostname === 'spider-tracker.xiaohongshu.com') {
      uba.push(req.postData())
      return route.fulfill({ json: {}, headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    if (url.origin !== host) return route.abort()
    if (url.pathname === '/assets/apm.js') {
      if (sdk === 'blocked') return route.abort()
      // Let the static content finish parsing before the SDK can observe it.
      if (sdk === 'late') await page.waitForLoadState('domcontentloaded')
    }
    if (url.pathname === '/failed') return route.fulfill({ status: 500, json: { msg: marker } })
    const file = resolve(root, '.' + decodeURIComponent(url.pathname),
      url.pathname.endsWith('/') ? 'index.html' : '')
    if (!file.startsWith(root + sep) || !existsSync(file)) return route.fulfill({ status: 404 })
    if (sdk === 'early' && req.resourceType() === 'document') {
      // Force a cache hit during head parsing, before document.body exists.
      const body = readFileSync(file, 'utf8').replace('<script async src="/assets/apm.js">', '<script src="/assets/apm.js">')
      return route.fulfill({ body, contentType: 'text/html; charset=utf-8' })
    }
    return route.fulfill({ path: file })
  })
  await page.goto(host + path + '?token=' + marker + '&countryCode=' + marker + '#' + marker)
  return { page, metrics, uba, errors }
}

function checkFirstScreen(metrics) {
  const render = metrics.filter(m => m.measurement_name === 'renderPerf')
  assert.equal(render.length, 1)
  assert.ok(render[0].measurement_data.fmpTime > 0, 'Expected a positive first-screen time')
  assert.equal(metrics.filter(m => m.measurement_name === 'pageView').length, 1)
  assert.ok(!JSON.stringify(metrics).includes(marker))
}

describe('public site', { concurrency: 4 }, () => {
  for (const [path, section] of Object.entries(pages)) {
    test(path, async t => {
      const { page, metrics, errors, uba } = await openSite(t, path)
      assert.equal(await page.locator('script[src="/assets/apm.js"]').count(), 1)
      const prelude = page.locator('head > script[data-apm-fmp-pre-module]')
      assert.equal(await prelude.count(), 1)
      assert.ok(await prelude.evaluate(node => node.nextElementSibling.matches('script[async][src="/assets/apm.js"]')))
      if (path === '/') {
        await page.evaluate(() => history.pushState(null, '', '#about'))
        assert.equal(new URL(page.url()).hash, '#about')
      }
      if (path === '/sms/') {
        await page.locator('[data-letter="Tsuki"]').click()
        assert.ok(await page.locator('#letter-modal.open').isVisible())
      }
      // SDK 1.4.1 flushes smaller batches on a five-second timer.
      await page.waitForTimeout(5500)
      assert.deepEqual(errors, [])
      checkFirstScreen(metrics)
      assert.ok(!metrics.some(m => m.measurement_name === 'blankScreenError'))
      for (const m of metrics) {
        assert.equal(m.context_artifactName, 'tinytype-web')
        assert.equal(m.context_artifactVersion, version)
        assert.equal(m.context_matchedPath, path)
        assert.equal(m.context_route, origin + path)
        assert.equal(m.custom_c1, section)
        assert.equal(m.context_userId, '')
        assert.equal(m.context_deviceId, '')
      }
      if (path === '/sms/') assert.match(uba.join(''), /tinytype-sms/)
    })
  }

  for (const sdk of ['early', 'late']) {
    test(`first screen with ${sdk} SDK execution`, async t => {
      const { page, metrics, errors } = await openSite(t, '/activate/', { sdk })
      await page.locator('.hero h1').click()
      await page.waitForTimeout(5500)
      assert.deepEqual(errors, [])
      checkFirstScreen(metrics)
      assert.equal(metrics.filter(m => m.measurement_name === 'paintTiming').length, 1)
      assert.equal(await page.evaluate(() => window.__FST__.mutaRecords.length), 0)
    })
  }

  for (const [userAgent, platform] of [['Android Chrome', 'AndroidBrowser'], ['iPhone Safari', 'iOSBrowser']]) {
    test(`activate reports each visible button once on ${platform}`, async t => {
      const { page, metrics, errors } = await openSite(t, '/activate/', { userAgent, sdk: 'late' })
      const exposures = () => metrics.filter(m => m.measurement_name === 'tinytypeActivateExposure')
      const buttons = () => exposures().map(m => m.measurement_data.button).sort()
      const initial = ['home-link', 'open-app']
      const all = ['android-download', 'home-link', 'ios-download', 'open-app']
      await t.waitFor(() => assert.deepEqual(buttons(), initial))

      // Scroll while backgrounded, then restore the tab without another scroll.
      await page.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
        document.dispatchEvent(new Event('visibilitychange'))
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' })
      })
      await page.waitForLoadState('networkidle')
      assert.deepEqual(buttons(), initial)
      await page.evaluate(() => {
        delete document.visibilityState
        document.dispatchEvent(new Event('visibilitychange'))
      })
      await t.waitFor(() => assert.deepEqual(buttons(), all))
      await page.locator('#open-app').scrollIntoViewIfNeeded()
      await page.locator('#android-download').scrollIntoViewIfNeeded()
      await page.waitForLoadState('networkidle')
      assert.deepEqual(buttons(), all)
      assert.ok(!metrics.some(m => m.measurement_name === 'tinytypeActivateClick'))
      for (const m of exposures()) {
        assert.equal(m.context_platform, platform)
        assert.equal(m.context_matchedPath, '/activate/')
        assert.deepEqual(Object.keys(m.measurement_data), ['button'])
        assert.ok(m.context_pageSessionId)
      }
      assert.equal(new Set(exposures().map(m => m.context_pageSessionId)).size, 1)
      assert.ok(!JSON.stringify(exposures()).includes(marker))
      assert.deepEqual(errors, [])
    })
  }

  test('activate reports one custom click per link without waiting for the collector', async t => {
    const { page, metrics, errors, uba } = await openSite(t, '/activate/', { userAgent: 'iPhone Safari' })
    await page.waitForFunction(() => window.insight?.isReady)
    const destinations = []
    // The 204 keeps this document active without opening a store or an installed app.
    await page.route('**/*', route => {
      if (!route.request().isNavigationRequest()) return route.fallback()
      destinations.push(route.request().url())
      return route.fulfill({ status: 204 })
    })
    await page.locator('.hero h1').click()
    const point = 'tinytypeActivateClick'
    const targets = ['home-link', 'open-app', 'ios-download', 'android-download']
    for (const selector of ['header a img', '#open-app', '#ios-download svg', '#android-download span']) {
      const [response] = await Promise.all([
        page.waitForResponse(res => res.url() === endpoint &&
          res.request().postData()?.includes(point), { timeout: 2500 }),
        page.locator(selector).click(),
      ])
      assert.equal(response.request().headers().batch, 'false')
    }
    assert.deepEqual(destinations, [
      origin + '/', 'https://t.tinytypecdn.com/app/home',
      'https://apps.apple.com/app/id6749688592', 'https://a.app.qq.com/o/simple.jsp?pkgname=com.tiny.type',
    ])
    const clicks = metrics.filter(m => m.measurement_name === point)
    assert.deepEqual(clicks.map(m => m.measurement_data), targets.map(button => ({ button })))
    const exposures = metrics.filter(m => m.measurement_name === 'tinytypeActivateExposure')
    assert.equal(new Set([...clicks, ...exposures].map(m => m.context_pageSessionId)).size, 1)
    for (const m of clicks) {
      assert.equal(m.context_artifactName, 'tinytype-web')
      assert.equal(m.context_matchedPath, '/activate/')
      assert.equal(m.custom_c1, 'activate')
      assert.equal(m.context_userId, '')
      assert.equal(m.context_deviceId, '')
    }
    assert.ok(!JSON.stringify(clicks).includes(marker))
    assert.deepEqual(uba, [])
    assert.deepEqual(errors, [])
  })

  test('JS, resource and HTTP errors retain diagnostics without URL parameters or bodies', async t => {
    const { page, metrics } = await openSite(t, '/activate/')
    await page.evaluate(async secret => {
      setTimeout(() => { throw new Error('test-error #home ' + location.href) }, 0)
      const image = document.createElement('img')
      image.src = '/missing.png?value=)&token=' + secret
      document.body.append(image)
      await fetch('/failed?key=' + secret, { method: 'POST', body: JSON.stringify({ secret }) })
    }, marker)
    await page.waitForTimeout(5500)
    const types = metrics.map(m => m.measurement_name)
    for (const type of ['infraJsError', 'httpRequestTiming', 'browserResourceError']) {
      assert.ok(types.includes(type), type + ' missing from ' + types.join(', '))
    }
    assert.ok(!types.includes('httpReqAndResData'))
    assert.match(JSON.stringify(metrics), /test-error #home/)
    assert.ok(!JSON.stringify(metrics).includes(marker))
  })

  test('a blank page is reported without a screenshot', async t => {
    const { page } = await openSite(t, '/about.html')
    const blankScreen = page.waitForRequest(req => req.url() === endpoint &&
      req.postData().includes('blankScreenError'), { timeout: 10000 })
    await page.evaluate(() => document.body.replaceChildren())
    const report = (await blankScreen).postDataJSON()
    assert.equal(report.measurement_name, 'blankScreenError')
    assert.equal(report.measurement_data.ratio, 1)
    assert.ok(!('img' in report.measurement_data))
  })

  test('the SMS landing page still works when APM is blocked', async t => {
    const { page, metrics, errors } = await openSite(t, '/sms/', { sdk: 'blocked' })
    await page.locator('[data-letter="Tsuki"]').click()
    assert.ok(await page.locator('#letter-modal.open').isVisible())
    assert.deepEqual(metrics, [])
    assert.deepEqual(errors, [])
    assert.equal(await page.evaluate(() => typeof window.__FST__), 'undefined')
  })

  test('local previews and the internal dashboard are excluded', async t => {
    const { page, metrics } = await openSite(t, '/activate/', { host: 'http://localhost' })
    assert.equal(await page.evaluate(() => typeof window.insight), 'undefined')
    assert.equal(await page.evaluate(() => typeof window.__FST__), 'undefined')
    assert.deepEqual(metrics, [])
    assert.doesNotMatch(readFileSync('../sms-dashboard/static/index.html', 'utf8'), /assets\/apm\.js|data-apm-fmp-pre-module/)
  })
})

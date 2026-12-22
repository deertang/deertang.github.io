import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { after, before, describe, test } from 'node:test'
import { chromium } from 'playwright-core'

const root = resolve('..')
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const origin = 'https://tinytypezoo.com'
const endpoint = 'https://apm-fe.xiaohongshu.com/api/data'
const marker = 'apm-private-marker'
let browser

before(async () => { browser = await chromium.launch({ channel: 'chrome' }) })
after(async () => { await browser.close() })

// Serve the real static site under its production origin, but never send traffic off-machine.
async function openSite(t, path, { host = origin, blockSdk = false } = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  t.after(() => page.close())
  const metrics = []
  const uba = []
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  await page.route('**/*', route => {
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
    if (blockSdk && url.pathname === '/assets/apm.js') return route.abort()
    if (url.pathname === '/failed') return route.fulfill({ status: 500, json: { msg: marker } })
    const file = resolve(root, '.' + decodeURIComponent(url.pathname),
      url.pathname.endsWith('/') ? 'index.html' : '')
    if (!file.startsWith(root + sep) || !existsSync(file)) return route.fulfill({ status: 404 })
    return route.fulfill({ path: file })
  })
  await page.goto(host + path + '?token=' + marker + '&countryCode=' + marker + '#' + marker)
  return { page, metrics, uba, errors }
}

const pages = {
  '/': 'website',
  '/about.html': 'website',
  '/child-policy.html': 'website',
  '/personal-information-list.html': 'website',
  '/privacy-policy.html': 'website',
  '/terms-of-service.html': 'website',
  '/third-party-list.html': 'website',
  '/activate/': 'activate',
  '/brief/': 'brief',
  '/sms/': 'sms',
}

describe('public site', { concurrency: 4 }, () => {
  for (const [path, section] of Object.entries(pages)) {
    test(path, async t => {
      const { page, metrics, errors, uba } = await openSite(t, path)
      assert.equal(await page.locator('script[src="/assets/apm.js"]').count(), 1)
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
      assert.equal(metrics.filter(m => m.measurement_name === 'pageView').length, 1)
      assert.ok(metrics.some(m => /Perf|Timing/.test(m.measurement_name)))
      assert.ok(!metrics.some(m => m.measurement_name === 'blankScreenError'))
      assert.ok(!JSON.stringify(metrics).includes(marker))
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
    const { page, metrics, errors } = await openSite(t, '/sms/', { blockSdk: true })
    await page.locator('[data-letter="Tsuki"]').click()
    assert.ok(await page.locator('#letter-modal.open').isVisible())
    assert.deepEqual(metrics, [])
    assert.deepEqual(errors, [])
  })

  test('local previews and the internal dashboard are excluded', async t => {
    const { page, metrics } = await openSite(t, '/activate/', { host: 'http://localhost' })
    assert.equal(await page.evaluate(() => typeof window.insight), 'undefined')
    assert.deepEqual(metrics, [])
    assert.doesNotMatch(readFileSync('../sms-dashboard/static/index.html', 'utf8'), /assets\/apm\.js/)
  })
})

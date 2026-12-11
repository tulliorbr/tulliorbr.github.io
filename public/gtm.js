// Google tags, loaded from an external file because the CSP forbids inline scripts.
// GTM-W76L6J6B is the Google tag of GA4 (G-KV54NX1PKF); GTM-K42V56Z6 is the Tag Manager container.
// Consent Mode v2: everything starts denied; the cookie notice (src/ui/consent.ts) grants analytics.
// Only on the real site: local builds and previews never send anything.
;(function (w, d) {
  var hosts = ['tulliorauber.com', 'www.tulliorauber.com', 'tulliorbr.github.io']
  if (hosts.indexOf(w.location.hostname) < 0) return
  var granted = false
  try {
    granted = w.localStorage.getItem('consent') === 'granted'
  } catch (e) {
    granted = false
  }
  w.dataLayer = w.dataLayer || []
  function gtag() {
    w.dataLayer.push(arguments)
  }
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: granted ? 'granted' : 'denied',
    wait_for_update: 500,
  })
  gtag('js', new Date())
  w.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' })
  var ids = ['GTM-W76L6J6B', 'GTM-K42V56Z6']
  for (var i = 0; i < ids.length; i++) {
    if (!/^GTM-[A-Z0-9]+$/.test(ids[i])) continue
    var s = d.createElement('script')
    s.async = true
    s.src = 'https://www.googletagmanager.com/gtm.js?id=' + ids[i]
    d.head.appendChild(s)
  }
})(window, document)

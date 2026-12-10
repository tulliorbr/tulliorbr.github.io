// Google Tag Manager, loaded from an external file because the CSP forbids inline scripts.
// Only on the real site: local builds and previews never send analytics.
;(function (w, d) {
  var id = 'GTM-K42V56Z6'
  var hosts = ['tulliorauber.com', 'www.tulliorauber.com', 'tulliorbr.github.io']
  if (hosts.indexOf(w.location.hostname) < 0 || !/^GTM-[A-Z0-9]+$/.test(id)) return
  w.dataLayer = w.dataLayer || []
  w.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' })
  var s = d.createElement('script')
  s.async = true
  s.src = 'https://www.googletagmanager.com/gtm.js?id=' + id
  d.head.appendChild(s)
})(window, document)

// Applies the saved color theme before the first paint, so the page never flashes the
// default colors. Kept tiny and external (the CSP forbids inline scripts).
// Ids and colors must match src/lib/theme.ts (tests check it).
;(function () {
  var bg = { noite: '#0d0b14', dia: '#f6f1e8', oceano: '#07141c', floresta: '#0b130e', sakura: '#160c12', grafite: '#0e0e0f' }
  var ids = ['noite', 'dia', 'oceano', 'floresta', 'sakura', 'grafite']
  var theme = null
  try {
    theme = localStorage.getItem('theme')
  } catch (e) {
    return
  }
  if (ids.indexOf(theme) < 0) theme = matchMedia('(prefers-color-scheme: light)').matches ? 'dia' : null
  if (!theme || theme === 'noite') return
  document.documentElement.setAttribute('data-theme', theme)
  var meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', bg[theme])
})()

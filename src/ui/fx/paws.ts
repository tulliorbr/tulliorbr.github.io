/** Clicking on empty space leaves a little paw print that fades away. */
export function mountPaws(): void {
  let flip = false
  addEventListener('click', (e) => {
    const t = e.target instanceof Element ? e.target : null
    if (t?.closest('a, button, canvas, input, [data-no-paw]')) return
    flip = !flip
    const paw = document.createElement('span')
    paw.className = 'paw'
    paw.setAttribute('aria-hidden', 'true')
    for (let i = 0; i < 4; i++) paw.appendChild(document.createElement('i'))
    paw.style.left = `${e.pageX}px`
    paw.style.top = `${e.pageY}px`
    paw.style.setProperty('--r', `${(flip ? 1 : -1) * (12 + Math.random() * 18)}deg`)
    document.body.appendChild(paw)
    paw.addEventListener('animationend', () => paw.remove())
  })
}

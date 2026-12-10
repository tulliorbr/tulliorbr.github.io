import * as THREE from 'three'
import { initialMood, updateMood, type MoodEvent, type MoodState } from './mood'

/*
  Froid, a procedural Shih Tzu with a fresh puppy cut. The plush look comes from "shell fur":
  every furry part is drawn N times, each shell a bit larger, discarding fragments outside the
  strands. Short shells and high density give the groomed, velvety coat.
*/

const SHELLS = 16
const WHITE = new THREE.Color('#f7f1e8')
const CREAM = new THREE.Color('#efd9b4')
const GOLD = new THREE.Color('#d39a4e')
const BROWN = new THREE.Color('#8a5a2b')

const furVertex = /* glsl */ `
  uniform float uShell;
  uniform float uLen;
  uniform vec3 uGravity;
  uniform float uTime;
  uniform float uWind;
  attribute vec3 color;
  varying vec3 vColor;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vec3 p = position + normal * uLen * uShell;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    float k = uShell * uShell;
    wp.xyz += uGravity * k * uLen * 2.2;
    wp.x += sin(uTime * 1.7 + wp.y * 3.0) * uWind * k * 0.04;
    vN = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - wp.xyz);
    vColor = color;
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const furFragment = /* glsl */ `
  uniform float uShell;
  uniform float uDensity;
  uniform vec3 uLight;
  varying vec3 vColor;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vView;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main() {
    vec2 grid = vUv * vec2(uDensity * 2.0, uDensity);
    vec2 cell = floor(grid);
    vec2 local = fract(grid) - 0.5;
    float h = mix(0.35, 1.0, hash(cell));
    if (uShell > 0.0) {
      float r = (1.0 - uShell / h) * 0.62;
      if (uShell > h || length(local) > r) discard;
    }
    float diff = max(dot(vN, normalize(uLight)), 0.0);
    float wrap = diff * 0.62 + 0.48;
    float ao = mix(0.58, 1.05, uShell);
    float rim = pow(1.0 - max(dot(vN, vView), 0.0), 2.4) * 0.42;
    vec3 col = vColor * wrap * ao + rim * vec3(1.0, 0.86, 0.7);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

type FurUniforms = {
  uShell: { value: number }
  uLen: { value: number }
  uGravity: { value: THREE.Vector3 }
  uTime: { value: number }
  uWind: { value: number }
  uDensity: { value: number }
  uLight: { value: THREE.Vector3 }
}

const shared = { uTime: { value: 0 }, uWind: { value: 0 }, uGravity: { value: new THREE.Vector3(0, -1, 0) } }

function paint(geo: THREE.BufferGeometry, colorAt: (p: THREE.Vector3) => THREE.Color) {
  const pos = geo.attributes.position!
  const colors = new Float32Array(pos.count * 3)
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const c = colorAt(v)
    colors.set([c.r, c.g, c.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

function fur(geo: THREE.BufferGeometry, len: number, density: number): THREE.Group {
  const g = new THREE.Group()
  for (let i = 0; i < SHELLS; i++) {
    const uniforms: FurUniforms = {
      ...shared,
      uShell: { value: i / (SHELLS - 1) },
      uLen: { value: len },
      uDensity: { value: density },
      uLight: { value: new THREE.Vector3(0.5, 1, 0.9) },
    }
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms, vertexShader: furVertex, fragmentShader: furFragment }))
    m.renderOrder = i
    g.add(m)
  }
  return g
}

const sphere = (sx: number, sy: number, sz: number, seg = 48) => {
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.75))
  g.scale(sx, sy, sz)
  return g
}

const mix = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, THREE.MathUtils.clamp(t, 0, 1))
const smooth = (e0: number, e1: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - e0) / (e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

function glossy(color: string) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 })
}

export type Mascot = {
  dispose: () => void
  trigger: (e: MoodEvent) => void
  onMood: (cb: (m: MoodState['mood']) => void) => void
  /** Called on each click or tap that lands on the dog. */
  onPet: (cb: () => void) => void
}

export function createMascot(canvas: HTMLCanvasElement, opts: { reducedMotion: boolean }): Mascot {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NoToneMapping

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100)
  camera.position.set(0, 0.9, 10.5)
  camera.lookAt(0, -0.35, 0)

  scene.add(new THREE.HemisphereLight('#fff4e6', '#3a2a4a', 1.3))
  const key = new THREE.DirectionalLight('#ffffff', 2.2)
  key.position.set(3, 5, 6)
  scene.add(key)
  const rim = new THREE.DirectionalLight('#9be7ff', 1.4)
  rim.position.set(-5, 2, -4)
  scene.add(rim)

  // ---- Build the dog -------------------------------------------------------
  const root = new THREE.Group()
  const dog = new THREE.Group()
  root.add(dog)
  scene.add(root)

  // Soft contact shadow drawn on a canvas texture.
  const sc = document.createElement('canvas')
  sc.width = sc.height = 128
  const sctx = sc.getContext('2d')!
  const grad = sctx.createRadialGradient(64, 64, 4, 64, 64, 64)
  grad.addColorStop(0, 'rgba(0,0,0,0.55)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  sctx.fillStyle = grad
  sctx.fillRect(0, 0, 128, 128)
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -2.05
  root.add(shadow)

  // Body: golden saddle on top, white belly and chest.
  const body = fur(
    paint(sphere(1.05, 0.9, 1.3), (p) => mix(WHITE, GOLD, smooth(-0.1, 0.7, p.y) * smooth(-0.9, 0.2, -p.z * 0.6 + p.y))),
    0.085,
    110,
  )
  body.position.set(0, -1.0, -0.35)
  dog.add(body)

  // With the short coat the little legs finally show.
  const legGeo = paint(sphere(0.27, 0.46, 0.29, 24), () => WHITE)
  for (const [x, z] of [[-0.5, 0.45], [0.5, 0.45], [-0.48, -1.05], [0.48, -1.05]] as const) {
    const leg = fur(legGeo, 0.05, 70)
    leg.position.set(x, -1.74, z)
    dog.add(leg)
  }

  // Head pivot sits on the neck so it can look around.
  const headPivot = new THREE.Group()
  headPivot.position.set(0, -0.15, 0.35)
  dog.add(headPivot)
  const head = new THREE.Group()
  head.position.set(0, 0.55, 0.15)
  headPivot.add(head)

  head.add(
    fur(
      paint(sphere(1.0, 0.92, 0.95), (p) => {
        // Golden crown and cheeks, with the classic white blaze down the middle of the face.
        const crown = smooth(0.0, 0.6, p.y)
        const blaze = (1 - smooth(0.05, 0.3, Math.abs(p.x))) * smooth(0.3, 0.9, p.z)
        const cheeks = smooth(0.3, 0.85, Math.abs(p.x)) * smooth(-0.3, 0.3, p.y)
        return mix(WHITE, GOLD, Math.max(crown * (1 - blaze), cheeks))
      }),
      0.1,
      100,
    ),
  )

  // Round "teddy bear" muzzle, trimmed short, with two small cheek puffs.
  const muzzle = fur(paint(sphere(0.5, 0.36, 0.36), () => WHITE), 0.08, 80)
  muzzle.position.set(0, -0.22, 0.82)
  head.add(muzzle)
  for (const s of [-1, 1]) {
    const puff = fur(paint(sphere(0.2, 0.24, 0.19, 24), () => CREAM), 0.06, 60)
    puff.position.set(0.36 * s, -0.34, 0.8)
    puff.rotation.z = 0.3 * s
    head.add(puff)
  }

  const nose = new THREE.Mesh(sphere(0.17, 0.12, 0.11, 24), glossy('#1b1418'))
  nose.position.set(0, -0.06, 1.2)
  head.add(nose)

  const tongue = new THREE.Mesh(sphere(0.12, 0.16, 0.06, 20), new THREE.MeshStandardMaterial({ color: '#ff7f96', roughness: 0.5 }))
  tongue.position.set(0, -0.5, 1.12)
  tongue.scale.setScalar(0.001)
  head.add(tongue)

  // Big glossy eyes with catchlights, and lids we scale to blink.
  const eyes: THREE.Group[] = []
  for (const s of [-1, 1]) {
    const eye = new THREE.Group()
    eye.position.set(0.4 * s, 0.17, 0.83)
    eye.rotation.y = 0.32 * s
    const ball = new THREE.Mesh(sphere(0.19, 0.2, 0.12, 32), glossy('#140d12'))
    const shine = new THREE.Mesh(sphere(0.05, 0.05, 0.03, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }))
    shine.position.set(0.06, 0.08, 0.1)
    const shine2 = shine.clone()
    shine2.scale.setScalar(0.5)
    shine2.position.set(-0.05, -0.06, 0.11)
    eye.add(ball, shine, shine2)
    head.add(eye)
    eyes.push(eye)
    const patch = fur(paint(sphere(0.32, 0.3, 0.18, 24), () => mix(GOLD, BROWN, 0.25)), 0.04, 70)
    patch.position.set(0.42 * s, 0.24, 0.66)
    head.add(patch)
  }

  // Ears trimmed short and round: a chain of three plush lobes.
  const ears: THREE.Group[] = []
  for (const s of [-1, 1]) {
    const ear = new THREE.Group()
    ear.position.set(0.78 * s, 0.45, 0.05)
    const lobes = [
      [0.3, 0.36, 0.24, 0, 0],
      [0.31, 0.38, 0.24, 0.07, -0.4],
      [0.25, 0.3, 0.2, 0.09, -0.76],
    ] as const
    for (const [sx, sy, sz, dx, dy] of lobes) {
      const lobe = fur(paint(sphere(sx, sy, sz, 24), (p) => mix(GOLD, BROWN, smooth(0.2, -0.4, p.y) * 0.45)), 0.07, 70)
      lobe.position.set(dx * s, dy, 0)
      ear.add(lobe)
    }
    head.add(ear)
    ears.push(ear)
  }

  // A colorful bandana: a patterned band around the neck and a triangle resting on the chest.
  const bandanaTex = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const stripes = ['#ff6f91', '#ffc46b', '#7cf2ff', '#b69bff']
    stripes.forEach((col, i) => {
      g.fillStyle = col
      g.fillRect(0, i * 32, 128, 32)
    })
    g.fillStyle = 'rgba(255,255,255,0.85)'
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        g.beginPath()
        g.arc(16 + x * 32 + (y % 2) * 16, 16 + y * 32, 4.5, 0, Math.PI * 2)
        g.fill()
      }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping
    return tex
  })()
  const clothMat = (repeat: [number, number]) => {
    const map = bandanaTex.clone()
    map.repeat.set(...repeat)
    map.needsUpdate = true
    return new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide })
  }
  const bandana = new THREE.Group()
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.075, 14, 56), clothMat([6, 0.5]))
  band.rotation.x = Math.PI / 2
  const tri = new THREE.Shape()
  tri.moveTo(-0.52, 0)
  tri.quadraticCurveTo(0, 0.06, 0.52, 0)
  tri.quadraticCurveTo(0.1, -0.42, 0, -0.62)
  tri.quadraticCurveTo(-0.1, -0.42, -0.52, 0)
  const flap = new THREE.Mesh(
    new THREE.ExtrudeGeometry(tri, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.015, bevelSegments: 2, curveSegments: 16 }),
    clothMat([1.6, 1.6]),
  )
  flap.position.set(0, 0.02, 0.66)
  flap.rotation.x = -0.72
  bandana.add(band, flap)
  bandana.position.set(0, -0.42, 0.28)
  bandana.rotation.x = 0.32
  dog.add(bandana)

  // Short trimmed tail that curls over the back.
  const tail = new THREE.Group()
  tail.position.set(0, -0.35, -1.45)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.55, -0.2),
    new THREE.Vector3(0, 0.95, 0.15),
    new THREE.Vector3(0.05, 0.9, 0.6),
  ])
  curve.getSpacedPoints(6).forEach((pt, i) => {
    const r = 0.17 + Math.sin((i / 6) * Math.PI) * 0.07
    const puff = fur(paint(sphere(r, r, r, 20), () => mix(GOLD, WHITE, i / 7)), 0.08, 50)
    puff.position.copy(pt)
    tail.add(puff)
  })
  dog.add(tail)

  // ---- Interaction ----------------------------------------------------------
  let state = initialMood(performance.now())
  const moodListeners: ((m: MoodState['mood']) => void)[] = []
  const petListeners: (() => void)[] = []
  const trigger = (e: MoodEvent) => {
    const prev = state.mood
    state = updateMood(state, e, performance.now())
    if (state.mood !== prev) moodListeners.forEach((cb) => cb(state.mood))
  }

  const pointer = new THREE.Vector2(0, 0)
  const target = { x: 0, y: 0 }
  const raycaster = new THREE.Raycaster()
  const hitBox = new THREE.Mesh(sphere(1.7, 2.2, 1.9), new THREE.MeshBasicMaterial({ visible: false }))
  hitBox.position.set(0, -0.6, 0)
  dog.add(hitBox)
  let hovered = false

  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    target.x = THREE.MathUtils.clamp(pointer.x, -1.6, 1.6)
    target.y = THREE.MathUtils.clamp(pointer.y, -1.4, 1.4)
    raycaster.setFromCamera(pointer, camera)
    const over = raycaster.intersectObject(hitBox).length > 0
    if (over !== hovered) {
      hovered = over
      canvas.dataset.hover = over ? 'true' : 'false'
      trigger({ type: 'hover', on: over })
    }
    trigger({ type: 'activity' })
  }
  const hitAt = (clientX: number, clientY: number) => {
    const r = canvas.getBoundingClientRect()
    const p = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(p, camera)
    return raycaster.intersectObject(hitBox).length > 0
  }
  const onClick = (e: MouseEvent) => {
    if (!hovered && !hitAt(e.clientX, e.clientY)) return
    // On touch the head also turns toward the tap, like it follows the mouse on desktop.
    const r = canvas.getBoundingClientRect()
    target.x = THREE.MathUtils.clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1.6, 1.6)
    target.y = THREE.MathUtils.clamp(-((e.clientY - r.top) / r.height) * 2 + 1, -1.4, 1.4)
    trigger({ type: 'activity' })
    trigger({ type: 'pet' })
    petListeners.forEach((cb) => cb())
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  canvas.addEventListener('click', onClick)

  // ---- Animation ------------------------------------------------------------
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  resize()

  let visible = true
  const io = new IntersectionObserver(([e]) => (visible = !!e?.isIntersecting))
  io.observe(canvas)

  const timer = new THREE.Timer()
  let blinkAt = 1.5
  let jump = 0
  let spin = 0
  let earVel = 0
  let earAngle = 0
  let prevHeadY = 0
  let tongueOut = 0
  const motion = opts.reducedMotion ? 0.35 : 1

  let raf = 0
  const tick = (now?: number) => {
    raf = requestAnimationFrame(tick)
    timer.update(now)
    const dt = Math.min(timer.getDelta(), 0.05)
    const t = timer.getElapsed()
    trigger({ type: 'tick' })
    if (!visible) return
    shared.uTime.value = t
    const mood = state.mood
    const since = (performance.now() - state.since) / 1000

    // Look at the cursor (sleepy dogs do not care).
    const look = mood === 'sleepy' ? 0 : 1
    headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, target.x * 0.55 * look, 6, dt)
    headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, (-target.y * 0.3 + (mood === 'sleepy' ? 0.35 : 0)) * 1, 5, dt)
    const tilt = mood === 'curious' ? 0.28 : mood === 'sleepy' ? -0.12 : 0
    headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, tilt + Math.sin(t * 0.7) * 0.03 * motion, 5, dt)
    dog.rotation.y = THREE.MathUtils.damp(dog.rotation.y, target.x * 0.22, 3, dt)

    // Ears swing with secondary motion.
    const headVel = (headPivot.rotation.y - prevHeadY) / Math.max(dt, 1e-3)
    prevHeadY = headPivot.rotation.y
    earVel += (-earAngle * 40 - earVel * 6 - headVel * 2.2) * dt
    earAngle += earVel * dt
    ears.forEach((ear, i) => {
      const s = i === 0 ? -1 : 1
      ear.rotation.z = earAngle * 0.6 + s * (mood === 'happy' || mood === 'zoomies' ? 0.18 : 0.06) + Math.sin(t * 2 + i) * 0.03 * motion
      ear.rotation.x = earAngle * 0.3
    })
    shared.uWind.value = THREE.MathUtils.clamp(Math.abs(headVel) * 0.5 + 0.3, 0, 2)

    // Breathing, tail and jumps.
    const breathe = 1 + Math.sin(t * (mood === 'sleepy' ? 1.4 : 2.4)) * 0.018 * motion
    body.scale.set(1, breathe, 1)
    const wagSpeed = { idle: 7, curious: 11, happy: 22, zoomies: 26, sleepy: 1.5 }[mood]
    const wagAmp = { idle: 0.22, curious: 0.35, happy: 0.55, zoomies: 0.6, sleepy: 0.05 }[mood]
    tail.rotation.z = Math.sin(t * wagSpeed) * wagAmp * motion
    tail.rotation.x = -0.1 + (mood === 'sleepy' ? 0.25 : 0)
    // The bandana flap sways a little with the wagging and flutters on jumps.
    flap.rotation.z = Math.sin(t * wagSpeed * 0.5) * 0.05 * motion
    flap.rotation.x = -0.72 - jump * 0.5

    if (mood === 'happy') jump = Math.max(0, Math.sin(Math.min(since * 6, Math.PI))) * 0.55 * motion
    else if (mood === 'zoomies') jump = Math.abs(Math.sin(since * 9)) * 0.35 * motion
    else jump = THREE.MathUtils.damp(jump, 0, 10, dt)
    dog.position.y = jump
    shadow.scale.setScalar(1 - jump * 0.5)

    spin = mood === 'zoomies' ? spin + dt * 9 * motion : THREE.MathUtils.damp(spin, Math.round(spin / (Math.PI * 2)) * Math.PI * 2, 6, dt)
    root.rotation.y = spin

    tongueOut = THREE.MathUtils.damp(tongueOut, mood === 'happy' || mood === 'zoomies' || mood === 'curious' ? 1 : 0, 10, dt)
    tongue.scale.setScalar(Math.max(0.001, tongueOut))

    // Blink, squint when happy, close when sleepy.
    let lid = 1
    if (t > blinkAt) {
      lid = 0.1
      if (t > blinkAt + 0.12) blinkAt = t + 2 + Math.random() * 3.5
    }
    if (mood === 'happy' || mood === 'zoomies') lid = 0.35
    if (mood === 'sleepy') lid = 0.08
    eyes.forEach((e) => (e.scale.y = THREE.MathUtils.damp(e.scale.y, lid, 30, dt)))

    renderer.render(scene, camera)
  }
  tick()

  return {
    trigger,
    onMood: (cb) => void moodListeners.push(cb),
    onPet: (cb) => void petListeners.push(cb),
    dispose: () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('click', onClick)
      renderer.dispose()
    },
  }
}

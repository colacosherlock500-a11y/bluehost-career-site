import { useEffect, useRef, useState } from 'react'
import belong from '../../../assets/img/evp/belong.jpg'
import grow from '../../../assets/img/evp/grow.jpg'
import oneTeam from '../../../assets/img/evp/one-team.jpg'
import shine from '../../../assets/img/evp/shine.jpg'
import lifeTeam from '../../../assets/img/home/life-team-photo.jpg'
import { useT } from '../../../i18n/I18n'

/*
 * Home hero: the puzzle cube from the reference video ("logo 2", Maria). A 3×3×3 cube whose
 * tiles carry our photos, with the six face centres playing short videos (events and customer
 * stories). It starts so close it fills the screen, pulls back while turning, then keeps
 * tumbling at an easy pace while its outer layers twist like a puzzle cube, the white core
 * showing in the cut. A pause button stops it; reduced motion shows a still cube.
 *
 * Every photo and video stays the right way up: whichever way its tile has turned, the cube
 * keeps track of where "up" is on screen and turns the picture in quarter steps to match
 * (a short eased spin, with a margin so it doesn't flip back and forth on the diagonal).
 *
 * Built for steady rendering (the previous cube flickered): the 26 cubies move only when their
 * layer turns, nothing inside the 3D scene changes opacity, and every tile is a plain image
 * (or one of the six centre videos).
 *
 * Interactive (Maria's idea, ref. a Spline "3D cube"): hovering the cube (or tapping it on a
 * touch screen, or pressing it with the keyboard) assembles it. Every tile also carries a piece of
 * one of six full pictures; the pieces fade in, the cube stops drifting and runs its own twists
 * backwards (a real solve, one layer at a time), until each side shows one whole picture. While
 * assembled it leans towards the pointer so the visitor can look round it. Leaving lets it
 * scramble and drift again. The idle scramble is kept to at most 8 twists so assembling is quick.
 *
 * MEDIA: stills and loops were cut from the Austin recap, the AI Builder Tour (Brazil), the
 * bakery customer story, the AI receptionist and AI Store spots, the AI All-Access post and the
 * event photos HR sent. Add more to src/assets/img/cube and src/assets/video/cube.
 */

const stills = Object.values(import.meta.glob<string>('../../../assets/img/cube/*.jpg', { eager: true, import: 'default' }))
const videoFiles = import.meta.glob<string>('../../../assets/video/cube/*.mp4', { eager: true, import: 'default' })
const webmFiles = import.meta.glob<string>('../../../assets/video/cube/*.webm', { eager: true, import: 'default' })
const posters = import.meta.glob<string>('../../../assets/video/cube/*.jpg', { eager: true, import: 'default' })
const VIDEOS = Object.entries(videoFiles).map(([path, src]) => ({ src, webm: webmFiles[path.replace(/\.mp4$/, '.webm')], poster: posters[path.replace(/\.mp4$/, '.jpg')] }))
const IMAGES = [...stills, lifeTeam, belong, grow, shine, oneTeam]
const faceImages = import.meta.glob<string>('../../../assets/img/cube-faces/*.jpg', { eager: true, import: 'default' })
const faceImage = (name: string) => Object.entries(faceImages).find(([p]) => p.endsWith(`/${name}.jpg`))?.[1] ?? ''
/** The full picture each side forms once the cube is assembled (MEDIA: swap freely, square crops). */
const FACE_PICTURES: Record<string, string> = {
  '0,0,1': faceImage('wordcamp-us'),
  '1,0,0': faceImage('affiliates-brasil'),
  '0,0,-1': faceImage('ia-conference-brasil'),
  '-1,0,0': faceImage('austin-booth'),
  '0,-1,0': faceImage('team'),
  '0,1,0': faceImage('wordcamp-europe'),
}

type Axis = 0 | 1 | 2
type Vec = [number, number, number]
const AXES: Vec[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
]
/** Sticker orientation for each outward direction (a sticker is built facing +z). */
const FACE_T: Record<string, string> = {
  '0,0,1': '',
  '0,0,-1': 'rotateY(180deg)',
  '1,0,0': 'rotateY(90deg)',
  '-1,0,0': 'rotateY(-90deg)',
  '0,1,0': 'rotateX(-90deg)',
  '0,-1,0': 'rotateX(90deg)',
}

interface Cubie {
  pos: Vec
  rot: DOMMatrix
  stickers: string[]
}

function makeCubies(): Cubie[] {
  const list: Cubie[] = []
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        if (!x && !y && !z) continue
        const p: Vec = [x, y, z]
        const stickers = p.flatMap((v, a) => {
          if (!v) return []
          const dir: Vec = [0, 0, 0]
          dir[a] = v
          return [dir.join(',')]
        })
        list.push({ pos: p, rot: new DOMMatrix(), stickers })
      }
  return list
}

const INTRO_MS = 4200
const TWIST_EVERY_MS = 2600
const TWIST_MS = 900
const SOLVE_TWIST_MS = 230
const MAX_SCRAMBLE = 8

type Move = { axis: Axis; layer: number; dir: number }

/** Where a sticker sits in its home face's 3×3 grid (-1…1 each way), in the sticker's own axes. */
function homeCell(pos: Vec, key: string): [number, number] {
  const f = new DOMMatrix(FACE_T[key] || 'none')
  const x = f.transformPoint(new DOMPoint(1, 0, 0, 0))
  const y = f.transformPoint(new DOMPoint(0, 1, 0, 0))
  return [Math.round(pos[0] * x.x + pos[1] * x.y + pos[2] * x.z), Math.round(pos[0] * y.x + pos[1] * y.y + pos[2] * y.z)]
}
const SPIN_DEG_PER_S = 9

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

export function HeroCube() {
  const t = useT()
  const [cubies] = useState(makeCubies)
  const root = useRef<HTMLDivElement>(null)
  const cubieEls = useRef<(HTMLDivElement | null)[]>([])
  const cutMoving = useRef<HTMLDivElement>(null)
  const cutStill = useRef<HTMLDivElement>(null)
  const [paused, setPaused] = useState(false)
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  // assemble on hover (mouse) or tap / keyboard (toggle)
  const engaged = useRef(false)
  const pointer = useRef({ x: 0, y: 0 })
  const [assembled, setAssembled] = useState(false)
  const engage = (on: boolean) => {
    engaged.current = on
    setAssembled(on)
  }
  const [homeCells] = useState(() => cubies.map(c => c.stickers.map(key => homeCell(c.pos, key))))

  // Media for every sticker: videos on the six centres, photos everywhere else.
  const [media] = useState(() => {
    let img = 0
    let vid = 0
    return cubies.map(c =>
      c.stickers.map(() => {
        const isCentre = c.pos.filter(v => v !== 0).length === 1
        if (isCentre && VIDEOS.length) return { video: VIDEOS[vid++ % VIDEOS.length] }
        return { image: IMAGES[(img++ * 7) % IMAGES.length] }
      }),
    )
  })

  useEffect(() => {
    const el = root.current
    const cutM = cutMoving.current
    const cutS = cutStill.current
    if (!el || !cutM || !cutS) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const cell = () => el.offsetWidth / 3
    const place = (i: number, extra = '') => {
      const c = cubies[i]
      const s = cell()
      const node = cubieEls.current[i]
      if (node) node.style.transform = `${extra} translate3d(${c.pos[0] * s}px, ${c.pos[1] * s}px, ${c.pos[2] * s}px) ${c.rot.toString()}`
    }
    const placeAll = () => {
      el.style.setProperty('--cell', `${cell()}px`)
      cubies.forEach((_, i) => place(i))
    }
    placeAll()
    const ro = new ResizeObserver(placeAll)
    ro.observe(el)

    // ---- keep every picture upright on screen ----
    const tiles = cubies.flatMap((c, i) =>
      c.stickers.map((key, k) => ({
        i,
        face: new DOMMatrix(FACE_T[key] || 'none'),
        media: cubieEls.current[i]?.children[k]?.querySelector<HTMLElement>('[data-media]') ?? null,
        slice: cubieEls.current[i]?.children[k]?.querySelector<HTMLElement>('[data-slice]') ?? null,
        cell: homeCells[i][k],
        q: 0, // current quarter turn (0–3)
        angle: 0, // cumulative degrees, so each change spins the short way
      })),
    )
    let view = new DOMMatrix()
    let twistM: DOMMatrix | null = null
    let twistSet = new Set<number>()
    const up = new DOMPoint(0, -1, 0, 0)
    const right = new DOMPoint(1, 0, 0, 0)
    // The piece of the full picture a tile shows: its home cell, turned with the tile so that
    // once assembled the nine pieces (each spun upright the same way) form the picture upright.
    const setSlice = (t: (typeof tiles)[number]) => {
      if (!t.slice) return
      const a = (t.q * Math.PI) / 2
      const [gx, gy] = t.cell
      const sx = Math.round(gx * Math.cos(a) + gy * Math.sin(a))
      const sy = Math.round(-gx * Math.sin(a) + gy * Math.cos(a))
      t.slice.style.backgroundPosition = `${(sx + 1) * 50}% ${(sy + 1) * 50}%`
    }
    tiles.forEach(setSlice)
    const uprightAll = (strict = false) => {
      for (const t of tiles) {
        if (!t.media) continue
        let m = view
        if (twistM && twistSet.has(t.i)) m = m.multiply(twistM)
        m = m.multiply(cubies[t.i].rot).multiply(t.face)
        const u = m.transformPoint(up)
        const r = m.transformPoint(right)
        // how far a picture turned by q quarter turns points up the screen (higher is better)
        const score = (q: number) => -(Math.cos((q * Math.PI) / 2) * u.y + Math.sin((q * Math.PI) / 2) * r.y)
        let best = t.q
        for (let q = 0; q < 4; q++) if (score(q) > score(best)) best = q
        // strict (assembling): no margin, so all nine tiles of a side pick the same turn
        if (best === t.q || score(best) < score(t.q) + (strict ? 1e-6 : 0.3)) continue
        const delta = (best - t.q + 4) % 4
        t.angle += (delta === 3 ? -1 : delta) * 90
        t.q = best
        t.media.style.rotate = `${t.angle}deg`
        setSlice(t)
      }
    }
    const setView = (rx: number, ry: number, rz: number) => {
      view = new DOMMatrix().rotateAxisAngleSelf(1, 0, 0, rx).rotateAxisAngleSelf(0, 1, 0, ry).rotateAxisAngleSelf(0, 0, 1, rz)
    }

    // the face videos play only while the hero is on screen and the cube isn't paused
    const videos = [...el.querySelectorAll('video')]
    let onScreen = true
    const syncVideos = () => videos.forEach(v => (onScreen && !pausedRef.current && !reduce ? v.play().catch(() => {}) : v.pause()))
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting
      syncVideos()
    })
    io.observe(el.parentElement!)

    // the six full pictures load once the intro is over (they are only needed on hover)
    const loadPictures = () => el.querySelectorAll<HTMLElement>('[data-slice]').forEach(n => (n.style.backgroundImage = `url(${n.dataset.src})`))
    const loadTimer = window.setTimeout(loadPictures, reduce ? 0 : INTRO_MS + 1500)

    if (reduce) {
      el.style.transform = 'rotateX(-24deg) rotateY(-35deg)'
      setView(-24, -35, 0)
      tiles.forEach(t => t.media && (t.media.style.transition = 'none'))
      uprightAll()
      return () => {
        ro.disconnect()
        io.disconnect()
        window.clearTimeout(loadTimer)
      }
    }

    // ---- layer twists ----
    let twist: (Move & { start: number; duration: number; members: number[]; base: string }) | null = null
    let lastTwist: Move | null = null
    const history: Move[] = [] // every twist since solved, so assembling can play them back
    const randomMove = (): Move => {
      let m: Move
      do m = { axis: Math.floor(Math.random() * 3) as Axis, layer: Math.random() < 0.5 ? -1 : 1, dir: Math.random() < 0.5 ? -1 : 1 }
      while (lastTwist && lastTwist.axis === m.axis && lastTwist.layer === m.layer && lastTwist.dir === -m.dir)
      return m
    }
    const startTwist = (now: number, move: Move, duration: number) => {
      const { axis, layer, dir } = move
      const members = cubies.map((c, i) => (c.pos[axis] === layer ? i : -1)).filter(i => i >= 0)
      // the white core shows in the cut: one panel turns with the layer, one stays put
      const s = cell()
      const orient = axis === 0 ? 'rotateY(90deg)' : axis === 1 ? 'rotateX(90deg)' : ''
      const at = (d: number) => {
        const v = (layer * s) / 2 + d
        return `translate3d(${axis === 0 ? v : 0}px, ${axis === 1 ? v : 0}px, ${axis === 2 ? v : 0}px) ${orient}`
      }
      cutS.style.transform = at(-layer * 0.6)
      cutS.style.display = 'block'
      cutM.style.display = 'block'
      twist = { axis, layer, dir, start: now, duration, members, base: at(layer * 0.6) }
    }
    const stepTwist = (now: number) => {
      if (!twist) return
      const p = clamp((now - twist.start) / twist.duration)
      const [ax, ay, az] = AXES[twist.axis]
      const deg = 90 * twist.dir * easeInOut(p)
      const r = `rotate3d(${ax}, ${ay}, ${az}, ${deg}deg)`
      twist.members.forEach(i => place(i, r))
      twistM = new DOMMatrix().rotateAxisAngleSelf(ax, ay, az, deg)
      twistSet = new Set(twist.members)
      cutM.style.transform = `${r} ${twist.base}`
      if (p < 1) return
      const m = new DOMMatrix().rotateAxisAngleSelf(ax, ay, az, 90 * twist.dir)
      twist.members.forEach(i => {
        const c = cubies[i]
        const q = m.transformPoint(new DOMPoint(...c.pos))
        c.pos = [Math.round(q.x), Math.round(q.y), Math.round(q.z)]
        c.rot = m.multiply(c.rot)
        place(i)
      })
      cutM.style.display = 'none'
      cutS.style.display = 'none'
      twistM = null
      lastTwist = twist
      twist = null
    }

    // ---- camera: in close, pull back while turning, then tumble gently ----
    let elapsed = 0
    let last = performance.now()
    let nextTwist = 1800
    let ry = 0
    let leanX = 0
    let leanY = 0
    let wasEngaged = false
    let raf = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(50, now - last)
      last = now
      if (pausedRef.current || !onScreen) return
      elapsed += dt
      const ie = easeOut(clamp(elapsed / INTRO_MS))
      const active = engaged.current && ie >= 1
      if (active !== wasEngaged) {
        wasEngaged = active
        if (active) loadPictures()
        if (active) videos.forEach(v => v.pause())
        else syncVideos()
        if (!active) nextTwist = elapsed + 1400
      }
      // assembled: stop drifting and lean towards the pointer; otherwise drift on
      if (!active) ry += (SPIN_DEG_PER_S * dt) / 1000
      leanX += ((active ? -pointer.current.y * 34 : 0) - leanX) * 0.08
      leanY += ((active ? pointer.current.x * 56 : 0) - leanY) * 0.08
      const scale = 5.2 - 4.2 * ie
      const rx = -24 + 34 * (1 - ie) + Math.sin(elapsed / 2600) * 9 + leanX
      const y = Math.sin(elapsed / 2200) * 14 // floating in space
      const yaw = -150 * (1 - ie) - 35 + ry + leanY
      const roll = 8 * (1 - ie)
      el.style.transform = `translateY(${y}px) scale(${scale}) rotateX(${rx}deg) rotateY(${yaw}deg) rotateZ(${roll}deg)`
      setView(rx, yaw, roll)
      if (!twist && active && history.length) {
        // assembling: undo the twists, latest first, quickly
        const m = history.pop()!
        startTwist(now, { ...m, dir: -m.dir }, SOLVE_TWIST_MS)
      } else if (!twist && !active && elapsed >= nextTwist) {
        // drifting: keep the scramble short (undo the last twist once it reaches the cap)
        if (history.length >= MAX_SCRAMBLE) {
          const m = history.pop()!
          startTwist(now, { ...m, dir: -m.dir }, TWIST_MS)
        } else {
          const m = randomMove()
          history.push(m)
          startTwist(now, m, TWIST_MS)
        }
        nextTwist = elapsed + TWIST_EVERY_MS
      }
      stepTwist(now)
      uprightAll(active)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      window.clearTimeout(loadTimer)
    }
  }, [cubies, homeCells])

  // play / pause the videos with the button
  useEffect(() => {
    root.current?.querySelectorAll('video').forEach(v => (paused ? v.pause() : v.play().catch(() => {})))
  }, [paused])

  const cutPanel = 'absolute left-0 top-0 size-full rounded-[4px] bg-[#f4f7fc]'
  return (
    <div className="pointer-events-none absolute inset-0 z-[1] flex items-center justify-center [perspective:1400px]">
      <div ref={root} data-assembled={assembled || undefined} className="group/cube relative aspect-square w-[min(380px,64vw)] will-change-transform [transform-style:preserve-3d]">
        <div ref={cutStill} className={cutPanel} style={{ display: 'none' }} />
        <div ref={cutMoving} className={cutPanel} style={{ display: 'none' }} />
        {cubies.map((c, i) => (
          <div
            key={i}
            ref={el => {
              cubieEls.current[i] = el
            }}
            className="absolute left-1/3 top-1/3 size-1/3 [transform-style:preserve-3d]"
          >
            {c.stickers.map((key, k) => {
              const m = media[i][k]
              return (
                <div key={key} className="absolute inset-0 p-[1.5px] [backface-visibility:hidden]" style={{ transform: `${FACE_T[key]} translateZ(calc(var(--cell, 110px) / 2))` }}>
                  <div className="size-full overflow-hidden rounded-[4px] bg-[#dfe7f3]">
                    <div data-media className="relative size-full transition-[rotate] duration-500 ease-out">
                      {'video' in m && m.video ? (
                        <video poster={m.video.poster} className="size-full object-cover" muted loop playsInline preload="auto">
                          {m.video.webm && <source src={m.video.webm} type="video/webm" />}
                          <source src={m.video.src} type="video/mp4" />
                        </video>
                      ) : (
                        <img src={'image' in m ? m.image : ''} alt="" draggable={false} decoding="async" className="size-full object-cover" />
                      )}
                      {/* this tile's piece of its side's full picture (shown while assembled) */}
                      <div
                        data-slice
                        data-src={FACE_PICTURES[key]}
                        className="absolute inset-0 bg-[#0b3a8c] bg-[length:300%_300%] opacity-0 transition-opacity duration-500 ease-out group-data-[assembled]/cube:opacity-100"
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {/* the cube's hit area: hover with a mouse, tap on touch screens, Enter/Space with a keyboard */}
      <button
        type="button"
        aria-pressed={assembled}
        aria-label={t('Assemble the cube')}
        className="pointer-events-auto absolute left-1/2 top-1/2 aspect-square w-[min(440px,74vw)] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white/70 motion-reduce:cursor-default"
        onPointerEnter={e => e.pointerType === 'mouse' && engage(true)}
        onPointerLeave={e => {
          if (e.pointerType !== 'mouse') return
          engage(false)
          pointer.current = { x: 0, y: 0 }
        }}
        onPointerMove={e => {
          const r = e.currentTarget.getBoundingClientRect()
          pointer.current = { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 }
        }}
        onClick={e => {
          // touch / pen / keyboard toggle (a mouse already assembles on hover)
          if ((e.nativeEvent as PointerEvent).pointerType === 'mouse') return
          engage(!engaged.current)
        }}
      />
      <button
        type="button"
        onClick={() => setPaused(p => !p)}
        className="pointer-events-auto absolute bottom-5 left-5 flex size-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white motion-reduce:hidden"
        aria-label={paused ? t('Play animation') : t('Pause animation')}
      >
        {paused ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M8 5v14l11-7z" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
          </svg>
        )}
      </button>
    </div>
  )
}

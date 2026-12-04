import { useEffect, useRef, useState } from 'react'

/*
 * Home hero background (Maria, Dec 2026: "lighter, closer to the Bluehost blue", then "like the
 * Adobe example: smooth blue gradient animated background, seamless looping; on mouse hover make
 * it move like water").
 *
 * A WebGL shader paints a smooth gradient in the Bluehost blues whose soft waves flow on a
 * 20 s loop (every motion is a whole number of turns per loop, so it repeats seamlessly).
 * Moving the pointer drops ripples into it: rings that spread out, bend the gradient like
 * water and catch a little light, then calm down. Paused off screen; reduced motion shows one
 * still frame and no ripples; without WebGL the CSS gradient (`.hero-flow`) shows instead.
 */
const LOOP_S = 20
const MAX_RIPPLES = 12

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uPhase;          // 0..2π over one loop
uniform float uTime;           // seconds, for ripple ages
uniform vec4 uRip[${MAX_RIPPLES}];  // x, y (0..1, y up), start time, strength
uniform vec2 uPtr;             // pointer (0..1), for a soft glow under it
uniform float uPtrOn;

vec3 palette(float f) {
  vec3 deep = vec3(0.055, 0.337, 0.784);   // #0e56c8
  vec3 bh   = vec3(0.098, 0.424, 0.875);   // #196cdf
  vec3 sky  = vec3(0.290, 0.616, 0.973);   // #4a9df8
  vec3 lite = vec3(0.565, 0.792, 1.000);   // #90caff
  vec3 c = mix(deep, bh, smoothstep(0.0, 0.35, f));
  c = mix(c, sky, smoothstep(0.35, 0.7, f));
  return mix(c, lite, smoothstep(0.72, 1.0, f));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);

  // water: each ripple is a ring that spreads and fades, bending the picture around it
  vec2 disp = vec2(0.0);
  float glint = 0.0;
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    vec4 r = uRip[i];
    if (r.w <= 0.0) continue;
    float age = uTime - r.z;
    if (age < 0.0 || age > 4.0) continue;
    vec2 c = vec2(r.x * asp, r.y);
    vec2 d = p - c;
    float dist = length(d);
    float front = age * 0.32;                        // ring radius grows over time
    float band = exp(-pow((dist - front) * 9.0, 2.0)); // only near the ring
    float fade = exp(-age * 1.1) * r.w;
    float wave = sin((dist - front) * 46.0) * band * fade;
    disp += (dist > 0.0001 ? d / dist : vec2(0.0)) * wave * 0.035;
    glint += wave * 0.5;
  }
  p += disp;

  // the smooth flowing gradient: broad, slow waves (whole turns per loop -> seamless)
  float t = uPhase;
  vec2 q = p;
  q.x += 0.35 * sin(q.y * 2.1 + t) + 0.18 * sin(q.y * 3.7 - 2.0 * t + 1.3);
  q.y += 0.30 * cos(q.x * 1.7 - t + 0.6) + 0.14 * sin(q.x * 3.1 + 2.0 * t);
  float f = 0.5
    + 0.30 * sin(q.x * 1.6 + q.y * 0.9 + t + 0.4)
    + 0.22 * sin(q.y * 2.3 - q.x * 0.7 - t + 2.1)
    + 0.12 * sin((q.x + q.y) * 3.0 + 2.0 * t);
  f = clamp(f * 1.05 - 0.04 + uv.y * 0.12 + (1.0 - uv.x) * 0.06, 0.0, 1.0);
  vec3 col = palette(f);

  // soft sheen band that sweeps across once per loop
  float sheen = exp(-pow((q.x - q.y * 0.6 - 0.9 - 0.6 * sin(t)) * 2.2, 2.0));
  col += vec3(0.75, 0.88, 1.0) * sheen * 0.10;

  // water light: ripple crests brighten, troughs darken a little; soft glow under the pointer
  col += vec3(0.80, 0.92, 1.0) * glint * 0.55;
  float pd = length((uv - uPtr) * vec2(asp, 1.0));
  col += vec3(0.55, 0.80, 1.0) * exp(-pd * pd * 18.0) * 0.10 * uPtrOn;

  gl_FragColor = vec4(col, 1.0);
}`

export function BlueFlowBackground() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [webgl, setWebgl] = useState(true)

  useEffect(() => {
    const cv = canvas.current
    const gl = cv?.getContext('webgl', { antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' })
    if (!cv || !gl) {
      setWebgl(false)
      return
    }
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null
    }
    const vs = compile(gl.VERTEX_SHADER, VERT)
    const fs = compile(gl.FRAGMENT_SHADER, FRAG)
    const prog = gl.createProgram()!
    if (!vs || !fs) return setWebgl(false)
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return setWebgl(false)
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const u = (n: string) => gl.getUniformLocation(prog, n)
    const uRes = u('uRes'), uPhase = u('uPhase'), uTime = u('uTime'), uRip = u('uRip'), uPtr = u('uPtr'), uPtrOn = u('uPtrOn')

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // the canvas is drawn at reduced resolution: the gradient is soft, so it costs little and looks the same
    const resize = () => {
      const scale = Math.min(1, (window.devicePixelRatio || 1) * 0.6)
      cv.width = Math.max(1, Math.round(cv.clientWidth * scale))
      cv.height = Math.max(1, Math.round(cv.clientHeight * scale))
      gl.viewport(0, 0, cv.width, cv.height)
      gl.uniform2f(uRes, cv.width, cv.height)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(cv)

    const t0 = performance.now()
    const now = () => (performance.now() - t0) / 1000
    const ripples = new Float32Array(MAX_RIPPLES * 4)
    let next = 0
    let last = { x: -1, y: -1, t: 0 }
    const ptr = { x: 0.5, y: 0.5, on: 0, target: 0 }
    const host = cv.parentElement?.parentElement ?? cv // the hero section, so moving over the cube counts too
    const onMove = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width
      const y = 1 - (e.clientY - r.top) / r.height
      ptr.x = x
      ptr.y = y
      ptr.target = 1
      const t = now()
      const moved = Math.hypot((x - last.x) * r.width, (y - last.y) * r.height)
      if (moved > 38 || t - last.t > 0.35) {
        const speed = Math.min(1, moved / 120)
        ripples.set([x, y, t, 0.45 + speed * 0.55], next * 4)
        next = (next + 1) % MAX_RIPPLES
        last = { x, y, t }
      }
    }
    const onLeave = () => (ptr.target = 0)
    if (!reduce) {
      host.addEventListener('pointermove', onMove, { passive: true })
      host.addEventListener('pointerdown', onMove, { passive: true })
      host.addEventListener('pointerleave', onLeave)
    }

    const draw = (secs: number) => {
      ptr.on += (ptr.target - ptr.on) * 0.06
      gl.uniform1f(uPhase, ((secs % LOOP_S) / LOOP_S) * Math.PI * 2)
      gl.uniform1f(uTime, secs)
      gl.uniform4fv(uRip, ripples)
      gl.uniform2f(uPtr, ptr.x, ptr.y)
      gl.uniform1f(uPtrOn, ptr.on)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    if (reduce) {
      draw(LOOP_S * 0.15)
      return () => ro.disconnect()
    }
    let visible = true
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    io.observe(cv)
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (visible && !document.hidden) draw(now())
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      io.disconnect()
      host.removeEventListener('pointermove', onMove)
      host.removeEventListener('pointerdown', onMove)
      host.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {webgl ? (
        <canvas ref={canvas} className="size-full" />
      ) : (
        <div className="hero-flow-layers absolute inset-0">
          <span className="hf-blob hf-1" />
          <span className="hf-blob hf-2" />
          <span className="hf-blob hf-3" />
          <span className="hf-blob hf-4" />
          <span className="hf-blob hf-5" />
          <span className="hf-sheen" />
        </div>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'

/*
 * Home hero background (Maria, Dec 2026: "lighter, closer to the Bluehost blue", then "like the
 * Adobe example: smooth blue gradient animated background, seamless looping"). Mouse ripples
 * were tried and removed (too much).
 *
 * A WebGL shader paints a smooth gradient in the Bluehost blues whose soft waves flow on a
 * 20 s loop (every motion is a whole number of turns per loop, so it repeats seamlessly).
 * Paused off screen; reduced motion shows one still frame; without WebGL the CSS gradient (`.hero-flow`) shows instead.
 */
const LOOP_S = 20

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uPhase;          // 0..2π over one loop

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
    const uRes = u('uRes'), uPhase = u('uPhase')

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
    const draw = (secs: number) => {
      gl.uniform1f(uPhase, ((secs % LOOP_S) / LOOP_S) * Math.PI * 2)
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

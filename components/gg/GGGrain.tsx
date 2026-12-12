'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { useReducedMotion } from '@/lib/reducedMotion'

/**
 * The design's animated grainy-gradient backdrop.
 *
 * Ported from the design project's `<grain-bg>` custom element (grain-shader.js)
 * — three drifting colour wells warped by fBm noise, dithered with film grain.
 * It sits behind the auth split, the solo summary, the season pass hero, the
 * queue, the podium and the maintenance screen.
 *
 * Two passes, not one, and the split is the fix for a bug report with a photo:
 * on a desktop monitor the backdrop was a field of crawling static with
 * visible rings around every colour well, and every CSS animation on top of it
 * stuttered.
 *
 *   1. The *wells* pass draws the colour field into a small texture — at most
 *      `WELLS_MAX_SIDE` pixels on the long side. The field is two fBm warps
 *      per pixel, and it is soft by construction, so drawing it at 720 px and
 *      letting the GPU's bilinear upscale do the rest is indistinguishable at
 *      any size. Drawing it at full 4K × 1.75 dpr was a quarter of a billion
 *      noise evaluations a frame, and that was the stutter: the GPU never had
 *      the budget for the float and slam animations on top.
 *   2. The *grain* pass samples that texture at the real canvas size and adds
 *      the grain and a ±½ LSB dither. Grain has to be per-pixel or it reads as
 *      a blurry blotch, so this pass is full resolution; it is also one texture
 *      fetch and one hash, so it is cheap at any size.
 *
 * Two more things changed under the same report. The grain amplitude came
 * down from ±31/255 (the design prototype's value, tuned on a phone) to a
 * film-like ±6/255 at the default setting, and it advances at 24 fps rather
 * than every frame so it grains instead of boils. And the hash lost its
 * `sin()`: `fract(sin(x) * 43758.5453)` breaks down for large `x` on the
 * D3D/ANGLE path Windows browsers use, degenerating into diagonal stripes
 * instead of noise — the cross-hatching in the photo. The replacement is the
 * sine-free hash everybody uses for exactly this reason.
 *
 * Degrades safely: without WebGL, when the context is lost, or when the
 * visitor asks for reduced motion, the CSS gradient underneath is what shows.
 * The panel is never blank.
 */

/** Long side of the wells texture, in pixels. The field is soft; this is plenty. */
const WELLS_MAX_SIDE = 720

/** Full-resolution pass only needs enough dpr for the grain to look like grain. */
const MAX_DPR = 1.5

/** Grain advances at this rate, in frames per second. Film, not television static. */
const GRAIN_FPS = 24

const VERT = 'attribute vec2 aP;void main(){gl_Position=vec4(aP,0.,1.);}'

/* `highp` is optional in WebGL1 fragment shaders; asking for it where the GPU
   has none is a compile error, not a downgrade. */
const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif`

/* Sine-free hash (Dave Hoskins). Stable on ANGLE and on mobile GPUs. */
const HASH = `
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}`

const WELLS_FRAG = `${PRECISION}
uniform vec2 uRes;uniform float uTime;
uniform vec3 uC0,uC1,uC2,uBack;
uniform float uSoft,uIntensity,uScale;
${HASH}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
float a=hash(i),b=hash(i+vec2(1.,0.)),c=hash(i+vec2(0.,1.)),d=hash(i+vec2(1.,1.));
return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}
void main(){
vec2 uv=gl_FragCoord.xy/uRes.xy;
float asp=uRes.x/uRes.y;
vec2 p=vec2(uv.x*asp,uv.y)/max(uScale,.2);
float t=uTime*.25;
vec2 wrp=vec2(fbm(p*1.6+vec2(t*.9,-t*.6)),fbm(p*1.6+vec2(5.2-t*.7,t*.8)));
p+=(wrp-.5)*.9;
vec2 a0=vec2(asp*.14+.12*sin(t*1.3),.18+.14*cos(t*1.1));
vec2 a1=vec2(asp*.86+.14*cos(t*.9+2.),.24+.12*sin(t*1.4+1.));
vec2 a2=vec2(asp*.5+.24*sin(t*.6+4.),1.04+.1*cos(t*.8+3.));
float k=1.+4.*(1.-uSoft);
float w0=pow(smoothstep(1.15,0.,length(p-a0)),k);
float w1=pow(smoothstep(1.15,0.,length(p-a1)),k);
float w2=pow(smoothstep(1.15,0.,length(p-a2)),k);
float s=w0+w1+w2+1e-4;
vec3 col=(uC0*w0+uC1*w1+uC2*w2)/s;
float cov=clamp(s*(.4+1.6*uIntensity),0.,1.);
cov=pow(cov,1.25);
vec3 o=mix(uBack,col,cov);
/* The texture is 8-bit. Half an LSB of noise here is what stops the wells
   from quantising into rings before the grain pass ever sees them. */
o+=(hash(gl_FragCoord.xy+vec2(uTime,0.))-.5)/255.;
gl_FragColor=vec4(o,1.);}`

const GRAIN_FRAG = `${PRECISION}
uniform sampler2D uTex;uniform vec2 uRes;uniform float uFrame,uGrain;
${HASH}
void main(){
vec2 uv=gl_FragCoord.xy/uRes.xy;
vec3 o=texture2D(uTex,uv).rgb;
float g=hash(gl_FragCoord.xy+vec2(uFrame*7.31,uFrame*3.17));
o+=(g-.5)*(.006+uGrain*.032);
gl_FragColor=vec4(o,1.);}`

function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h || '000000', 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

export interface GGGrainProps {
  /** Three well colours, blended by distance. */
  colors?: [string, string, string]
  /** Colour the wells fade out into. */
  back?: string
  speed?: number
  /** 0 = hard-edged wells, 1 = soft wash. */
  softness?: number
  /** How much of the frame the colour covers. */
  intensity?: number
  /** Film grain amount, 0–1. */
  grain?: number
  scale?: number
  className?: string
}

export function GGGrain({
  colors = ['#7B2FF2', '#B18FE0', '#FF3D9A'],
  back = '#140B20',
  speed = 1,
  softness = 0.85,
  intensity = 0.5,
  grain = 0.6,
  scale = 1,
  className,
}: GGGrainProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  // Read through a ref so a colour tweak does not tear down the GL context.
  // Synced in an effect, not during render; the rAF loop reads it next frame.
  const opts = useRef({ colors, back, speed, softness, intensity, grain, scale })
  useEffect(() => {
    opts.current = { colors, back, speed, softness, intensity, grain, scale }
  }, [colors, back, speed, softness, intensity, grain, scale])

  // Subscribed, not read once: the in-app "mniej ruchu" switch can flip while
  // the backdrop is on screen, and the rAF loop below must stop (or start)
  // with it. When reduced, the canvas is not mounted at all and the static CSS
  // gradient on the wrapper is the whole backdrop.
  const reduced = useReducedMotion()

  useEffect(() => {
    if (reduced) return
    const canvas = canvasRef.current
    if (!canvas) return

    const gl = (canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false }) ??
      canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null
    if (!gl) return

    const compile = (type: number, source: string) => {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, source)
      gl.compileShader(sh)
      return sh
    }
    const link = (frag: string): WebGLProgram | null => {
      const program = gl.createProgram()!
      gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT))
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, frag))
      // Pin the one attribute to slot 0 in both programs, so a single
      // vertexAttribPointer below serves both.
      gl.bindAttribLocation(program, 0, 'aP')
      gl.linkProgram(program)
      return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
    }
    const wells = link(WELLS_FRAG)
    const grainProg = link(GRAIN_FRAG)
    if (!wells || !grainProg) return

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    const wu = {
      res: gl.getUniformLocation(wells, 'uRes'),
      time: gl.getUniformLocation(wells, 'uTime'),
      c0: gl.getUniformLocation(wells, 'uC0'),
      c1: gl.getUniformLocation(wells, 'uC1'),
      c2: gl.getUniformLocation(wells, 'uC2'),
      back: gl.getUniformLocation(wells, 'uBack'),
      soft: gl.getUniformLocation(wells, 'uSoft'),
      intensity: gl.getUniformLocation(wells, 'uIntensity'),
      scale: gl.getUniformLocation(wells, 'uScale'),
    }
    const gu = {
      tex: gl.getUniformLocation(grainProg, 'uTex'),
      res: gl.getUniformLocation(grainProg, 'uRes'),
      frame: gl.getUniformLocation(grainProg, 'uFrame'),
      grain: gl.getUniformLocation(grainProg, 'uGrain'),
    }

    // The wells texture and the framebuffer that draws into it.
    const tex = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const fb = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)

    let wellsW = 0
    let wellsH = 0
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      const k = Math.min(1, WELLS_MAX_SIDE / Math.max(w, h))
      const lw = Math.max(1, Math.round(w * k))
      const lh = Math.max(1, Math.round(h * k))
      if (lw !== wellsW || lh !== wellsH) {
        wellsW = lw
        wellsH = lh
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
      }
    }

    let visible = true
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true
    })
    io.observe(canvas)
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)
    resize()

    // A lost context leaves the canvas black. Hide it so the CSS gradient
    // underneath takes over, and stop drawing into a context that is gone.
    let lost = false
    const onLost = (e: Event) => {
      e.preventDefault()
      lost = true
      canvas.style.visibility = 'hidden'
    }
    canvas.addEventListener('webglcontextlost', onLost)

    const start = performance.now()
    let raf = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible || lost) return
      resize()
      const o = opts.current
      const time = ((now - start) / 1000) * o.speed

      // 1. Wells, small.
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.viewport(0, 0, wellsW, wellsH)
      gl.useProgram(wells)
      gl.uniform2f(wu.res, wellsW, wellsH)
      gl.uniform1f(wu.time, time)
      gl.uniform3fv(wu.c0, hexToRgb(o.colors[0]))
      gl.uniform3fv(wu.c1, hexToRgb(o.colors[1]))
      gl.uniform3fv(wu.c2, hexToRgb(o.colors[2]))
      gl.uniform3fv(wu.back, hexToRgb(o.back))
      gl.uniform1f(wu.soft, o.softness)
      gl.uniform1f(wu.intensity, o.intensity)
      gl.uniform1f(wu.scale, o.scale)
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      // 2. Grain over it, full size.
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.useProgram(grainProg)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.uniform1i(gu.tex, 0)
      gl.uniform2f(gu.res, canvas.width, canvas.height)
      gl.uniform1f(gu.frame, Math.floor(((now - start) / 1000) * GRAIN_FPS) % 4096)
      gl.uniform1f(gu.grain, o.grain)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      canvas.removeEventListener('webglcontextlost', onLost)
      gl.deleteFramebuffer(fb)
      gl.deleteTexture(tex)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(wells)
      gl.deleteProgram(grainProg)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [reduced])

  return (
    <div
      aria-hidden
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
      style={{
        background: `radial-gradient(60% 55% at 18% 22%, ${colors[0]}, transparent 70%),
                     radial-gradient(55% 50% at 84% 26%, ${colors[1]}, transparent 70%),
                     radial-gradient(65% 60% at 50% 104%, ${colors[2]}, transparent 70%),
                     ${back}`,
      }}
    >
      {/* Keyed out rather than hidden: a context lost on cleanup cannot be
          reused, so turning motion back on needs a fresh canvas. */}
      {!reduced && <canvas ref={canvasRef} className="block h-full w-full" />}
    </div>
  )
}

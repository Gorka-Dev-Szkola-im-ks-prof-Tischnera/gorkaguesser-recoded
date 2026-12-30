import { prefersReducedMotion } from '@/lib/reducedMotion'

/**
 * The engine of the wall behind every screen: a slow liquid under two fields of halftone dots, one draw call of a full-screen shader.
 *
 * There is ONE canvas for the whole app. A page that comes borrows it, a page that goes gives it back, so moving between pages never
 * compiles the shader again, never starts the picture over and never runs into the browser's limit of WebGL contexts.
 * A second wall on top of the first (a chest over a page) borrows it for as long as it is there.
 */

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 r;uniform float t;uniform vec3 acc;uniform float cell;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return .5*n(p)+.3*n(p*2.03+7.)+.2*n(p*4.01+13.);}
float dots(vec2 fc,float g){vec2 q=mat2(.7071,-.7071,.7071,.7071)*fc/cell;float d=length(fract(q)-.5);float rad=.56*sqrt(clamp(g,0.,1.));return smoothstep(rad+.07,rad-.07,d)*step(.015,g);}
void main(){
vec2 fc=gl_FragCoord.xy;vec2 uv=fc/r;uv.y=1.-uv.y;float asp=r.x/r.y;vec2 p=vec2(uv.x*asp,uv.y);
vec3 a=vec3(.227,.059,.525),b=vec3(.365,.094,.741),c=vec3(.576,.125,.624);
float gy=clamp(uv.y*.85+uv.x*.15,0.,1.);
vec3 col=gy<.46?mix(a,b,gy/.46):mix(b,c,(gy-.46)/.54);
vec2 w=p*1.5+vec2(t*.05,-t*.04);
float f1=fbm(w+2.2*vec2(fbm(w+t*.08),fbm(w+5.2-t*.07)));
col=mix(col,vec3(.93,.25,.78),smoothstep(.46,.82,f1)*.42);
col=mix(col,vec3(.14,.03,.36),smoothstep(.52,.18,f1)*.4);
float g1=smoothstep(1.,.05,distance(p,vec2(asp*.92,.06))/.8);
g1*=.35+.95*fbm(p*2.4+vec2(-t*.16,t*.12));
g1+=.12*sin(distance(p,vec2(asp,0.))*16.-t*2.2)*step(.05,g1);
col=mix(col,vec3(1.,.5,.78),dots(fc,g1)*.92);
float g2=smoothstep(.95,.05,distance(p,vec2(0.,.6))/.62);
g2*=.3+1.*fbm(p*2.8+vec2(t*.14,t*.1)+9.);
col=mix(col,mix(vec3(.8,.66,1.),acc,.4),dots(fc+vec2(cell*.5,0.),g2)*.8);
gl_FragColor=vec4(col,1.);}`

/** The accent each part of the app mixes into the wall. */
export const WALL_TINT = {
  solo: [1, 0.24, 0.6], versus: [0.48, 0.18, 0.95], puzzle: [0.13, 0.79, 0.88], quick: [1, 0.42, 0.1], explore: [0.56, 0.83, 0.12],
  shop: [1, 0.42, 0.1], pass: [1, 0.24, 0.6], rank: [0.13, 0.79, 0.88], friends: [0.56, 0.83, 0.12], me: [0.48, 0.18, 0.95], lobby: [0.48, 0.18, 0.95],
} as const
export type WallTint = keyof typeof WALL_TINT

/** 30 pictures a second: the liquid is slow, and nobody sees the difference except the battery. */
const FRAME = 1000 / 31
/** Sharpness, best first. A device that cannot keep up goes one step down, and after the last one the wall stands still. */
const SHARP = [1.5, 1, 0.7]
const REMEMBER = 'gg-wall'
/** Kept this long without a page, for the moment between two of them. */
const KEEP = 4000
/** The moment of the picture that a still wall shows. */
const STILL_AT = 9.5

interface Engine {
  canvas: HTMLCanvasElement
  draw(seconds: number, tint: readonly number[], dpr: number): void
  drop(): void
}

function build(): Engine | null {
  const canvas = document.createElement('canvas')
  canvas.className = 'fxc'
  canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
  if (!gl) return null
  const shader = (type: number, source: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, source)
    gl.compileShader(s)
    return s
  }
  const program = gl.createProgram()!
  gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'))
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT))
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const at = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(at)
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
  const u = (name: string) => gl.getUniformLocation(program, name)
  const [size, time, accent, cell] = [u('r'), u('t'), u('acc'), u('cell')]
  return {
    canvas,
    draw(seconds, tint, dpr) {
      const w = Math.max(2, Math.round(canvas.clientWidth * dpr))
      const h = Math.max(2, Math.round(canvas.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
      gl.uniform2f(size, w, h)
      gl.uniform1f(time, seconds)
      gl.uniform3f(accent, tint[0], tint[1], tint[2])
      gl.uniform1f(cell, 15 * dpr)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
    drop: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  }
}

interface Host {
  el: HTMLElement
  tint: WallTint
}

let engine: Engine | null = null
/** no WebGL here: the still dots of the stylesheet stay */
let without = false
const hosts: Host[] = []
let colour: number[] | null = null
let began = 0
let frame = 0
let last = 0
let step = 0
let slow = 0
let counted = 0
let leaving = 0
let shown = false

const top = () => hosts[hosts.length - 1]
const calm = () => prefersReducedMotion() || step >= SHARP.length

function sharpness() {
  return Math.min(SHARP[Math.min(step, SHARP.length - 1)], window.devicePixelRatio || 1)
}

function still() {
  const host = top()
  if (!engine || !host) return
  colour = [...WALL_TINT[host.tint]]
  engine.draw(STILL_AT, colour, sharpness())
}

function tick(t: number) {
  frame = 0
  const host = top()
  if (!engine || !host) return
  if (calm()) return still()
  frame = requestAnimationFrame(tick)
  const passed = t - last
  if (passed < FRAME) return
  // A page that gets fewer than 20 pictures a second for a while is a page on a weak device: give it its time back.
  if (last && passed < 1000) {
    counted++
    if (passed > 52) slow++
    if (counted >= 45) {
      if (slow > 28) {
        step++
        try {
          sessionStorage.setItem(REMEMBER, String(step))
        } catch {
          // a private window
        }
      }
      counted = slow = 0
    }
  }
  last = t
  const want = WALL_TINT[host.tint]
  colour ??= [...want]
  for (let k = 0; k < 3; k++) colour[k] += (want[k] - colour[k]) * 0.11
  engine.draw((t - began) / 1000, colour, sharpness())
}

function run() {
  if (!frame && engine && top()) {
    last = 0
    frame = requestAnimationFrame(tick)
  }
}

function settle() {
  const host = top()
  hosts.forEach((h) => h.el.toggleAttribute('data-live', h === host && !!engine))
  if (!host || !engine) return
  if (engine.canvas.parentElement !== host.el) {
    // It fades in once. From the second page on it is simply there.
    if (engine.canvas.parentElement || shown) engine.canvas.style.animation = 'none'
    shown = true
    host.el.appendChild(engine.canvas)
  }
  run()
}

function start() {
  if (engine || without) return
  engine = build()
  if (!engine) {
    without = true
    return
  }
  began ||= performance.now()
  try {
    step = Number(sessionStorage.getItem(REMEMBER)) || 0
  } catch {
    // a private window
  }
  engine.canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    if (engine?.canvas !== e.currentTarget) return
    engine.canvas.remove()
    engine = null
    // Once more after a while: phones take the context away when another app needs the memory.
    window.setTimeout(() => {
      start()
      settle()
    }, 1500)
    settle()
  })
  window.addEventListener('resize', run)
}

/** A page asks for the wall: `el` gets the canvas until the returned function is called. */
export function borrowWall(el: HTMLElement, tint: WallTint) {
  window.clearTimeout(leaving)
  const host: Host = { el, tint }
  hosts.push(host)
  start()
  settle()
  return {
    tint(next: WallTint) {
      host.tint = next
      run()
    },
    giveBack() {
      const k = hosts.indexOf(host)
      if (k >= 0) hosts.splice(k, 1)
      if (hosts.length) return settle()
      cancelAnimationFrame(frame)
      frame = 0
      leaving = window.setTimeout(() => {
        if (hosts.length || !engine) return
        const old = engine
        engine = null
        window.removeEventListener('resize', run)
        old.canvas.remove()
        old.drop()
      }, KEEP)
    },
    /** "Mniej ruchu" was switched on or off. */
    calmChanged: run,
  }
}

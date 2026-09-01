'use client'

import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'
import { prefersReducedMotion } from '@/lib/reducedMotion'

/**
 * The design's animated grainy-gradient backdrop.
 *
 * Ported from the design project's `<grain-bg>` custom element (grain-shader.js)
 * — three drifting colour wells warped by fBm noise, dithered with per-frame
 * grain. It sits behind the solo summary, the season pass hero, the queue, the
 * auth split and the maintenance screen.
 *
 * Degrades safely: without WebGL, or when the visitor asks for reduced motion,
 * the CSS gradient underneath is what shows — so the panel is never blank.
 */

const VERT = 'attribute vec2 aP;void main(){gl_Position=vec4(aP,0.,1.);}'

const FRAG = `
precision highp float;
uniform vec2 uRes;uniform float uTime;
uniform vec3 uC0,uC1,uC2,uBack;
uniform float uSoft,uIntensity,uGrain,uScale;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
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
float g=hash(uv*uRes.xy+vec2(mod(uTime*60.,97.),0.));
o+=(g-.5)*(.06+uGrain*.3);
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
  /** Film grain amount. */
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
  const opts = useRef({ colors, back, speed, softness, intensity, grain, scale })
  opts.current = { colors, back, speed, softness, intensity, grain, scale }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    if (prefersReducedMotion()) return

    const gl = (canvas.getContext('webgl', { antialias: false, alpha: false }) ??
      canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null
    if (!gl) return

    const compile = (type: number, source: string) => {
      const sh = gl.createShader(type)!
      gl.shaderSource(sh, source)
      gl.compileShader(sh)
      return sh
    }
    const program = gl.createProgram()!
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT))
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const aP = gl.getAttribLocation(program, 'aP')
    gl.enableVertexAttribArray(aP)
    gl.vertexAttribPointer(aP, 2, gl.FLOAT, false, 0, 0)

    const u = (name: string) => gl.getUniformLocation(program, name)
    const uRes = u('uRes')
    const uTime = u('uTime')
    const uniforms = {
      uC0: u('uC0'), uC1: u('uC1'), uC2: u('uC2'), uBack: u('uBack'),
      uSoft: u('uSoft'), uIntensity: u('uIntensity'), uGrain: u('uGrain'), uScale: u('uScale'),
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75)
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr))
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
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

    const start = performance.now()
    let raf = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible) return
      resize()
      const o = opts.current
      gl.uniform2f(uRes, canvas.width, canvas.height)
      gl.uniform1f(uTime, ((now - start) / 1000) * o.speed)
      gl.uniform3fv(uniforms.uC0, hexToRgb(o.colors[0]))
      gl.uniform3fv(uniforms.uC1, hexToRgb(o.colors[1]))
      gl.uniform3fv(uniforms.uC2, hexToRgb(o.colors[2]))
      gl.uniform3fv(uniforms.uBack, hexToRgb(o.back))
      gl.uniform1f(uniforms.uSoft, o.softness)
      gl.uniform1f(uniforms.uIntensity, o.intensity)
      gl.uniform1f(uniforms.uGrain, o.grain)
      gl.uniform1f(uniforms.uScale, o.scale)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }, [])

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
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
}

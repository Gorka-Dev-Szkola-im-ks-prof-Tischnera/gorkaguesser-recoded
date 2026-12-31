'use client'

import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '@/lib/reducedMotion'

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
const FRAGMENT = `
precision mediump float;
uniform vec2 r;uniform float t;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/r;float asp=r.x/r.y;vec2 p=vec2(uv.x*asp,uv.y);float s=t*.25;
  vec2 w=vec2(fbm(p*1.6+vec2(s*.9,-s*.6)),fbm(p*1.6+vec2(5.2-s*.7,s*.8)));p+=(w-.5)*.9;
  vec2 a0=vec2(asp*.14+.12*sin(s*1.3),.18+.14*cos(s*1.1));
  vec2 a1=vec2(asp*.86+.14*cos(s*.9+2.),.24+.12*sin(s*1.4+1.));
  vec2 a2=vec2(asp*.5+.24*sin(s*.6+4.),1.04+.1*cos(s*.8+3.));
  float k=1.6;
  float w0=pow(smoothstep(1.15,0.,length(p-a0)),k),w1=pow(smoothstep(1.15,0.,length(p-a1)),k),w2=pow(smoothstep(1.15,0.,length(p-a2)),k);
  float sum=w0+w1+w2+1e-4;
  vec3 col=(vec3(1.,.24,.6)*w0+vec3(.69,.56,.88)*w1+vec3(.48,.18,.95)*w2)/sum;
  float cov=pow(clamp(sum*1.2,0.,1.),1.25);
  vec3 o=mix(vec3(.078,.043,.125),col,cov);
  float f=floor(t*24.);o+=(h(gl_FragCoord.xy+vec2(f*7.31,f*3.17))-.5)*.07;
  gl_FragColor=vec4(o,1.);
}`

/** Draws until the returned function is called. Undefined where there is no WebGL. */
function draw(canvas: HTMLCanvasElement): (() => void) | undefined {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' })
  const program = gl?.createProgram()
  if (!gl || !program) return
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  const [size, time] = [gl.getUniformLocation(program, 'r'), gl.getUniformLocation(program, 't')]
  const began = performance.now()
  let frame = 0
  const paint = (now: number) => {
    // The field is soft, so it is drawn small and scaled up; at this size the noise reads as film.
    const small = Math.min(1, 760 / Math.max(canvas.clientWidth, canvas.clientHeight, 1))
    const [w, h] = [canvas.clientWidth, canvas.clientHeight].map((n) => Math.max(2, Math.round(n * small)))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    gl.uniform2f(size, w, h)
    gl.uniform1f(time, (now - began) / 1000)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    frame = requestAnimationFrame(paint)
    if (prefersReducedMotion()) cancelAnimationFrame(frame)
  }
  const again = () => {
    if (!prefersReducedMotion()) return
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(paint)
  }
  frame = requestAnimationFrame(paint)
  // Standing still, it still has to fit a window that was turned or resized.
  window.addEventListener('resize', again)
  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('resize', again)
  }
}

/** The wall behind a result: three drifting wells of colour under film grain. `.endbg` in CSS is the same picture for a browser that cannot draw this. */
export function Grain({ still }: { /** something covers it */ still: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!still && canvas.current) return draw(canvas.current)
  }, [still])
  return <div aria-hidden className="endbg"><canvas ref={canvas} /></div>
}

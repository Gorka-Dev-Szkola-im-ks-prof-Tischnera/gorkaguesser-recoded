/* eslint-disable */
/*! GG3D: the GorkaGuesser items, live. WebGL2, no libraries.
    GG3D.chest(canvas, options)  a chest you turn, unlock, open and empty
    GG3D.juice(canvas, options)  a carton you drink through the straw
    GG3D.wear(canvas, options)   a frame that lands round the avatar under the canvas
    GG3D.view(canvas, options)   one item on a turntable
    The look is the same as in the still pictures: soft studio light, and ink lines cut from a map of parts. */
let GG3D;
(function (root) {
  const TAU = Math.PI * 2, D2R = Math.PI / 180;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const outBack = (t, s = 1.9) => { t = clamp(t, 0, 1) - 1; return t * t * ((s + 1) * t + s) + 1; };
  const outCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3), inCubic = (t) => Math.pow(clamp(t, 0, 1), 3);
  const rnd = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  /* ---------------------------------------------------------------- maths: vectors, quaternions [x y z w], column matrices; z is up */
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => mul(a, 1 / (len(a) || 1));
  const vmix = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const qa = (ax, a) => { const s = Math.sin(a / 2), n = norm(ax); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(a / 2)]; };
  const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qn = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
  const qr = (q, v) => { const u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); };
  const nlerp = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1; return qn([mix(a[0], b[0] * s, t), mix(a[1], b[1] * s, t), mix(a[2], b[2] * s, t), mix(a[3], b[3] * s, t)]); };
  const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], QI = [0, 0, 0, 1];
  const trs = (t, q, s) => {
    const [x, y, z, w] = q, sx = s.length ? s[0] : s, sy = s.length ? s[1] : s, sz = s.length ? s[2] : s;
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, t[0], t[1], t[2], 1];
  };
  const mm = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const mp = (m, p) => { const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w, w]; };
  const persp = (f, a, n, fr) => { const t = 1 / Math.tan(f / 2); return [t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0]; };
  const look = (e, at) => { const f = norm(sub(at, e)), s = norm(cross(f, Z)), u = cross(s, f); return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, e), -dot(u, e), dot(f, e), 1]; };
  const hex = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); });

  /* ---------------------------------------------------------------- shaders */
  const VS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aA; layout(location=3) in vec2 aU;
  layout(location=4) in mat4 iM; layout(location=8) in vec4 iX; layout(location=9) in vec4 iC;
  uniform mat4 uVP; uniform vec4 uO; uniform vec4 uCrush;
  out vec3 vW, vN, vO; out float vAo; out vec2 vU; flat out float vMat, vPart; flat out vec4 vX, vC;
  void main(){
    vec3 p=aP*uO.w+uO.xyz, n=aN;
    if(uCrush.x>0.||uCrush.y>0.){
      /* carton: first the sides are sucked in, then the whole box folds and twists */
      float h=clamp(p.z/1.5,0.,1.), w=sin(h*3.14159), k=uCrush.x, c=uCrush.y;
      float a=atan(p.y,p.x);
      float f=1.-k*w*(.20+.10*abs(cos(a*2.)))-c*(.10+.14*sin(p.z*13.+a*2.)*step(p.z,1.52));
      float straw=smoothstep(1.52,1.56,p.z);
      p.xy*=mix(f,1.,straw); n.z+=(k*cos(h*3.14159)*.5+c*cos(p.z*13.+a*2.)*.9)*(1.-straw);
      float tw=c*(h*1.1+.25*sin(h*9.)); float cs=cos(tw), sn=sin(tw);
      p.xy=mat2(cs,sn,-sn,cs)*p.xy; n.xy=mat2(cs,sn,-sn,cs)*n.xy;
      p.z=mix(p.z*(1.-c*.42), p.z-1.5*c*.42, straw);
    }
    vO=p; vec4 q=iM*vec4(p,1.); vW=q.xyz; vN=mat3(iM)*n; vAo=aA.z/255.; vMat=aA.x; vPart=aA.y; vU=aU; vX=iX; vC=iC;
    gl_Position=uVP*q;
  }`;
  const FS = `#version 300 es
  precision highp float; precision highp int;
  in vec3 vW, vN, vO; in float vAo; in vec2 vU; flat in float vMat, vPart; flat in vec4 vX, vC;
  layout(location=0) out vec4 oC; layout(location=1) out vec4 oI;
  uniform vec3 uEye, uFloor; uniform float uFront, uTime; uniform vec4 uGlow; uniform sampler2D tMat, tA, tB; uniform int uKind; uniform vec4 uStraw;
  float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
    return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
  /* the room the metal mirrors: floor, lilac wall, white ceiling */
  vec3 room(vec3 d,float r){float t=d.z*.5+.5,w=.02+r*.30;vec3 c=uFloor;
    c=mix(c,mix(uFloor,vec3(.275,.174,.672),.45),smoothstep(0.,.40+w,t));c=mix(c,vec3(.485,.371,.871),smoothstep(.40-w,.50+w,t));
    c=mix(c,vec3(.812,.73,.973),smoothstep(.50-w,.60+w,t));c=mix(c,vec3(1.1,1.05,1.02),smoothstep(.60-w,.72+w,t));return mix(c,vec3(1.5,1.45,1.4),smoothstep(.72,1.,t))*.62;}
  vec3 lamp(vec3 d,float r,vec3 l,float R,vec3 c){float s=R+r*r*1.5+r*.12,a=acos(clamp(dot(d,l),-1.,1.));return c*smoothstep(s,s*.5,a)*(R*R)/(s*s);}
  const vec3 K=vec3(-.459,-.618,.638),F=vec3(.752,-.655,.073),B=vec3(.523,.673,.523),P=vec3(-.751,.639,-.167),G=vec3(.07,-.965,-.25);
  const vec3 cK=vec3(1.,.896,.76),cF=vec3(.584,.468,1.),cP=vec3(1.,.42,.70);
  vec3 lamps(vec3 d,float r){return lamp(d,r,K,.178,cK*26.)+lamp(d,r,F,.35,cF*2.4)+lamp(d,r,B,.198,vec3(24.))+lamp(d,r,P,.22,cP*8.)+lamp(d,r,G,.37,cK*2.9*uFront);}
  float win(vec3 d){float s=sin(atan(d.x,d.y)*3.+.4)*sin(d.z*7.+.3);return smoothstep(.02,.62,s);}
  vec3 enc(vec3 c){c=clamp(c,0.,1.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
  void main(){
    int m=int(vMat+.5); vec4 a=texelFetch(tMat,ivec2(0,m),0),b=texelFetch(tMat,ivec2(1,m),0),w=texelFetch(tMat,ivec2(2,m),0),e=texelFetch(tMat,ivec2(3,m),0);
    vec3 base=a.rgb; float ro=a.a,me=b.x,ct=b.y; vec3 N=normalize(vN),V=normalize(uEye-vW); if(dot(N,V)<0.)N=normalize(N-1.02*dot(N,V)*V);
    if(vC.a>.5)base=vC.rgb;
    if(w.x>.5){ /* wood */
      vec3 q=vO+vPart*vec3(3.1,1.7,2.3)*.37; vec3 s=w.x<1.5?vec3(1.3,13.,13.):vec3(13.,1.3,13.); vec3 z=q*s; float n=vn(z+vn(z*.7)*1.6)*.62+vn(z*2.3)*.38; base=mix(w.yzw,base,smoothstep(.30,.66,n));}
    if(b.w>.5){base=b.w<1.5?texture(tA,vU).rgb:texture(tB,vU).rgb;base=pow(base,vec3(2.2));}
    if(uStraw.x>0.&&b.z<-.5){ /* juice climbing the straw */
      float t=clamp((vO.z-1.45)/.75+max(0.,vO.x-.3)*.9,0.,1.);float s=step(t,uStraw.x)*step(fract(t*3.-uTime*3.2),.86);base=mix(base,uStraw.yzw,s*.82);}
    vec3 R=reflect(-V,N),c; float nv=clamp(dot(N,V),0.,1.),fr=pow(1.-nv,5.),ao=vAo;
    if(b.z>.5){ /* cut stone: light goes in, turns on a facet inside, comes out */
      vec3 T=refract(-V,N,1./1.75);vec3 q=normalize(floor(T*2.4+.5)+N*.45+.001);vec3 U=reflect(T,q);vec3 U2=reflect(U,normalize(floor(U*1.7+.5)+vec3(.2,.1,.6)));
      float s=win(U)*.75+win(U2)*.55; c=base*(.20+1.55*s)+vec3(.30,.02,.62)*s*.35+vec3(.069,.005,.63)*.62;
      c+=(.05+.95*fr)*(vec3(win(R))*1.6+.25)+lamps(R,.04)*.10;
    }else{
      vec3 amb=mix(uFloor*.62,vec3(1.12,1.08,1.1)*.66,smoothstep(-.9,1.,N.z));amb=mix(amb,vec3(.66,.58,.86)*.62,.35*(1.-abs(N.z)));
      vec3 L=cK*1.02*max(dot(N,K)*.88+.12,0.)+cF*.36*max(dot(N,F)*.7+.3,0.)+vec3(1.05)*max(dot(N,B),0.)+cP*.42*max(dot(N,P),0.)+cK*.95*uFront*max(dot(N,G)*.8+.2,0.);
      vec3 g=uGlow.xyz-vW;float gd=dot(g,g);vec3 gl=vec3(1.,.66,.26)*uGlow.w*max(dot(N,normalize(g))*.8+.2,0.)/(.25+gd);
      float o2=mix(ao,1.,.18);vec3 dif=base*((amb+L)*o2+gl);
      vec3 f0=mix(vec3(.04),base,me);vec3 s=(room(R,ro)*mix(.55,1.,o2)+lamps(R,ro)*mix(.35,1.,o2)+gl*.5);
      c=dif*(1.-me)+s*(f0+(1.-f0)*fr*(1.-ro)*.8);
      if(ct>0.){float fc=.04+.96*fr;c=c*(1.-ct*fc)+ct*fc*(room(R,.05)+lamps(R,.10))*mix(.4,1.,o2);}
      c+=e.rgb;
    }
    c+=vX.y*vec3(1.,.93,.70);
    oC=vec4(enc(c),1.);oI=vec4(vX.x/255.,vPart/255.,vX.z,1.);
  }`;
  const QV = `#version 300 es
  layout(location=0) in vec2 p; out vec2 uv; void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  /* ink: a pixel is inked when a different part lies within the line's reach */
  const QF = `#version 300 es
  precision highp float; in vec2 uv; out vec4 o; uniform sampler2D tC,tI; uniform vec2 uR; uniform vec4 uW;
  void main(){
    vec4 i=texture(tI,uv),c=texture(tC,uv);float k=0.;const vec3 ink=vec3(.078,.067,.094);
    if(i.a<.5){float f=0.,g=0.;
      for(int n=0;n<24;n++){float a=float(n)*.2617994;vec2 d=vec2(cos(a),sin(a))*uR;f+=step(.5,texture(tI,uv+d*uW.x).a);if((n&1)==0)g+=step(.5,texture(tI,uv+d*uW.x*.5).a);}
      k=clamp(max(f/24.*5.4,g/12.*3.4),0.,1.);o=vec4(ink*k,k);return;}
    float f=0.,g=0.,h=0.;
    for(int n=0;n<12;n++){float a=float(n)*.5235988+.13;vec2 d=vec2(cos(a),sin(a))*uR;vec4 q=texture(tI,uv+d*uW.z);
      if(q.a>.5&&q.x==i.x&&abs(q.y-i.y)>.002)f+=1.;q=texture(tI,uv+d*uW.y);if(q.a>.5&&q.x!=i.x)g+=1.;if((n&1)==0){q=texture(tI,uv+d*uW.w);if(q.a<.5)h+=1.;}}
    k=max(max(clamp(f/12.*5.2,0.,1.)*(1.-i.z),clamp(g/12.*5.,0.,1.)),clamp(h/6.*4.,0.,1.));
    o=vec4(mix(c.rgb,mix(c.rgb*.55,ink,.86),k),1.);
  }`;
  const LV = `#version 300 es
  layout(location=0) in vec2 p; layout(location=1) in vec4 c; uniform vec2 uR; out vec4 v; void main(){v=c;gl_Position=vec4(p.x*uR.x*2.-1.,1.-p.y*uR.y*2.,0.,1.);}`;
  const LF = `#version 300 es
  precision mediump float; in vec4 v; out vec4 o; void main(){o=vec4(v.rgb*v.a,v.a);}`;

  /* ---------------------------------------------------------------- models */
  const raw = (s) => { const b = atob(s), n = b.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i); return u; };
  const cache = {};
  const load = (src) => typeof src === 'string' ? (cache[src] = cache[src] || fetch(src).then((r) => { if (!r.ok) throw new Error('GG3D: ' + r.status + ' ' + src); return r.json(); })) : Promise.resolve(src);

  class Stage {
    constructor(canvas, o) {
      const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('GG3D: no WebGL2');
      this.c = canvas; this.gl = gl; this.o = o || {};
      this.p3 = this.prog(VS, FS); this.pq = this.prog(QV, QF); this.pl = this.prog(LV, LF);
      this.quad = gl.createVertexArray(); gl.bindVertexArray(this.quad);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.lva = gl.createVertexArray(); this.lb = gl.createBuffer(); gl.bindVertexArray(this.lva); gl.bindBuffer(gl.ARRAY_BUFFER, this.lb); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
      this.ib = gl.createBuffer(); this.white = this.tex(null); this.list = []; this.shapes = [[], [], []];
      this.floor = hex(this.o.floor || '#d9a45a'); this.front = this.o.front == null ? .85 : this.o.front; this.glow = [0, 0, 0, 0]; this.crush = [0, 0, 0, 0]; this.straw = [0, 0, 0, 0]; this.t = 0;
      this.fov = 24 * D2R; this.eye = [0, -10, 3]; this.at = [0, 0, .6]; this.line = this.o.line || 1;
    }
    prog(v, f) {
      const gl = this.gl, p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s.trim()); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error('GG3D shader: ' + gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('GG3D link: ' + gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
      return { p, u };
    }
    tex(img) {
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      if (img) { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
      else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    image(src) { return new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(this.tex(i)); i.onerror = () => no(new Error('GG3D image ' + src)); i.src = src; }); }
    model(j) {
      this.got = this.got || new Map(); if (this.got.has(j)) return this.got.get(j);
      const gl = this.gl, M = { groups: {}, j, parts: j.parts }, lo = [9, 9, 9], hi = [-9, -9, -9], n = j.mats.length, d = new Float32Array(n * 16);
      j.mats.forEach((m, i) => { d.set([...m.c, m.r, m.m, m.k, m.g ? 1 : m.n.indexOf('straw') === 0 ? -1 : 0, m.t == null ? 0 : m.t + 1, ...(m.w ? [m.w[0] + 1, m.w[1], m.w[2], m.w[3]] : [0, 0, 0, 0]), ...(m.e || [0, 0, 0]), 0], i * 16); });
      M.mat = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, M.mat); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 4, n, 0, gl.RGBA, gl.FLOAT, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const g in j.groups) {
        const G = j.groups[g], v = gl.createVertexArray(), buf = (k, u8, size, type, nrm, stride) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, u8, gl.STATIC_DRAW); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, size, type, nrm, stride, 0); };
        gl.bindVertexArray(v);
        buf(0, raw(G.p), 3, gl.SHORT, true, 6); buf(1, raw(G.n), 3, gl.BYTE, true, 3); buf(2, raw(G.a), 4, gl.UNSIGNED_BYTE, false, 4);
        if (G.u) buf(3, raw(G.u), 2, gl.UNSIGNED_SHORT, true, 4);
        const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, raw(G.i), gl.STATIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.ib);
        for (let k = 0; k < 6; k++) { gl.enableVertexAttribArray(4 + k); gl.vertexAttribPointer(4 + k, 4, gl.FLOAT, false, 96, k * 16); gl.vertexAttribDivisor(4 + k, 1); }
        gl.bindVertexArray(null);
        M.groups[g] = { v, n: G.t * 3, type: G.w === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, s: G.s, o: G.o };
        const q = new Int16Array(raw(G.p).buffer); for (let i = 0; i < q.length; i++) { const k = i % 3, x = q[i] / 32767 * G.s + G.o[k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
      }
      M.mid = mul(add(lo, hi), .5); M.rad = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2; this.got.set(j, M);
      return M;
    }
    size() {
      const c = this.c, r = c.getBoundingClientRect(), z = c.clientWidth ? r.width / c.clientWidth : 1, w = c.clientWidth || 1, h = c.clientHeight || 1;
      let k = Math.max(root.devicePixelRatio || 1, this.o.ss || 2) * (z || 1); k = Math.min(k, 3, Math.sqrt((this.o.maxPixels || 2.4e6) / (w * h)));
      const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)); this.w = w; this.h = h; this.k = k;
      if (c.width === W && c.height === H && this.fb) return;
      const gl = this.gl; c.width = W; c.height = H;
      if (this.fb) { gl.deleteFramebuffer(this.fb); gl.deleteTexture(this.tc); gl.deleteTexture(this.ti); gl.deleteRenderbuffer(this.rb); }
      const T = (f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, f); for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE); return t; };
      this.tc = T(gl.LINEAR); this.ti = T(gl.NEAREST); this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
      this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tc, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, this.ti, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rb); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    cam() { this.vp = mm(persp(this.fov, this.w / this.h, .1, 80), look(this.eye, this.at)); }
    /* a point of the scene in canvas pixels (css) */
    px(p) { const q = mp(this.vp, p); return [(q[0] * .5 + .5) * this.w, (.5 - q[1] * .5) * this.h, q[3]]; }
    /* put a model group on the list: every entry is one instance */
    put(M, g, m, id, opt) { const o = opt || {}; let e = this.list.find((q) => q.G === M.groups[g] && q.tex === o.tex); if (!e) this.list.push(e = { M, G: M.groups[g], tex: o.tex, a: [] }); const c = o.tint; e.a.push(...m, id % 255 + 1, o.glow || 0, o.plain ? 1 : 0, 0, ...(c ? [c[0], c[1], c[2], 1] : [0, 0, 0, 0])); }
    /* every group of a model in its own place */
    whole(M, m, id, opt) { let k = 0; for (const g in M.groups) this.put(M, g, mm(m, trs(M.groups[g].o, QI, 1)), id + k++, opt); }
    poly(layer, pts, col, a = 1) { for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) this.shapes[layer].push(p[0], p[1], col[0], col[1], col[2], p[2] == null ? a : p[2] * a); }
    tri(layer, a, b, c, col) { for (const p of [a, b, c]) this.shapes[layer].push(p[0], p[1], col[0], col[1], col[2], p[2]); }
    flat(layer) {
      const s = this.shapes[layer]; if (!s.length) return; const gl = this.gl; gl.useProgram(this.pl.p); gl.uniform2f(this.pl.u.uR, 1 / this.w, 1 / this.h); gl.bindVertexArray(this.lva); gl.bindBuffer(gl.ARRAY_BUFFER, this.lb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s), gl.DYNAMIC_DRAW); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, s.length / 6); s.length = 0;
    }
    draw() {
      const gl = this.gl, W = this.c.width, H = this.c.height, u = this.p3.u;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(this.p3.p);
      gl.uniformMatrix4fv(u.uVP, false, new Float32Array(this.vp)); gl.uniform3fv(u.uEye, this.eye); gl.uniform3fv(u.uFloor, this.floor); gl.uniform1f(u.uFront, this.front); gl.uniform1f(u.uTime, this.t % 1000); gl.uniform4fv(u.uGlow, this.glow);
      gl.uniform1i(u.tMat, 0); gl.uniform1i(u.tA, 1); gl.uniform1i(u.tB, 2);
      for (const e of this.list) {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.M.mat); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, (e.M.tex && e.M.tex[0]) || this.white); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, (e.M.tex && e.M.tex[1]) || this.white);
        gl.uniform4f(u.uO, 0, 0, 0, e.G.s); gl.uniform4fv(u.uCrush, e.M.crushable ? this.crush : [0, 0, 0, 0]); gl.uniform4fv(u.uStraw, e.M.crushable ? this.straw : [0, 0, 0, 0]);
        gl.bindVertexArray(e.G.v); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(e.a), gl.DYNAMIC_DRAW); gl.drawElementsInstanced(gl.TRIANGLES, e.G.n, e.G.type, 0, e.a.length / 24);
      }
      this.list.length = 0; gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      this.flat(0);
      gl.useProgram(this.pq.p); gl.bindVertexArray(this.quad); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tc); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.ti); gl.uniform1i(this.pq.u.tC, 0); gl.uniform1i(this.pq.u.tI, 1); gl.uniform2f(this.pq.u.uR, 1 / W, 1 / H);
      const q = this.k * this.line; gl.uniform4f(this.pq.u.uW, 3.7 * q, 2.0 * q, 1.35 * q, .9 * q); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
      this.flat(1); gl.bindVertexArray(null);
    }
    end() { const x = this.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
  }

  /* ---------------------------------------------------------------- sound: the scene says what has just happened, the page plays the recording: o.sfx(name, { rate, gain, at, loop }) */
  class Sound {
    constructor(on, out) { this.on = on !== false; this.out = out; this.a = false; this.lo = ''; }
    ctx() { this.a = true; }
    play(id, o) { if (this.on && this.out && id) this.out(id, o); }
    /* one lasting sound at a time: the straw */
    hold(id) { if (id === this.lo) return; if (this.lo && this.out) this.out(this.lo, { loop: false }); this.lo = this.on ? id : ''; if (this.lo && this.out) this.out(id, { loop: true }); }
  }

  /* ---------------------------------------------------------------- shared: loop, pointer, bits that fly */
  class Scene {
    constructor(canvas, o) {
      this.o = Object.assign({ calm: false, sound: true, seed: 7 }, o); this.s = new Stage(canvas, this.o); this.c = canvas; this.snd = new Sound(this.o.sound, this.o.sfx);
      this.r = rnd(this.o.seed); this.t = 0; this.shake = 0; this.flash = 0; this.slow = 1; this.bits = []; this.yaw = this.yaw0 = 27 * D2R; this.pit = this.pit0 = 17 * D2R; this.vy = 0; this.vp = 0; this.idleT = 0; this.dead = false; this.ready = false;
      this.fast = 0;
      const on = (t, f, q) => { canvas.addEventListener(t, f, q); (this.off = this.off || []).push(() => canvas.removeEventListener(t, f, q)); };
      on('pointerdown', (e) => this.down(e)); on('pointermove', (e) => this.move(e)); on('pointerup', (e) => this.up(e)); on('pointercancel', (e) => this.up(e, true)); on('pointerleave', () => { this.hover = null; });
      on('webglcontextlost', (e) => { e.preventDefault(); this.dead = true; this.say('lost'); });
      canvas.style.touchAction = this.o.touch || 'pan-y';
      this.vis = true; if (root.IntersectionObserver) { this.io = new IntersectionObserver((q) => { this.vis = q[q.length - 1].isIntersecting; if (this.vis) this.kick(); }); this.io.observe(canvas); }
      this.frame = (n) => { this.raf = 0; if (this.dead) return; if (this.t - (this.seen || 0) > 8 && (this.odd = !this.odd)) { this.kick(); return; } /* nobody has touched it for a while: every second frame is enough */
        const gap = (n - (this.last || n - 16)) / 1000, dt = Math.min(.05, Math.max(.001, gap)); this.last = n; this.pace(Math.min(gap, .5)); this.step(dt); if (this.vis && !root.document.hidden) this.kick(); };
      this.onvis = () => { if (!root.document.hidden) { this.last = 0; this.kick(); } }; root.document.addEventListener('visibilitychange', this.onvis);
    }
    /* a slow machine draws fewer pixels instead of fewer frames */
    pace(dt) { this.fast = mix(this.fast || .016, dt, dt > .08 ? .22 : .04); this.count = this.t - (this.seen || 0) > 8 ? 0 : (this.count || 0) + 1; const bad = this.count > 5 && this.fast > .10; if ((bad || (this.count > 50 && this.fast > .030)) && (this.s.o.maxPixels || 2.4e6) > 3e5) { this.s.o.ss = Math.max(1, (this.s.o.ss || 2) * (bad ? .5 : .72)); this.s.o.maxPixels = Math.max(3e5, (this.s.o.maxPixels || 2.4e6) * (bad ? .2 : .55)); this.count = 0; this.fast = .016; } }
    buzz(ms) { if (this.snd.a && this.snd.on && root.navigator && root.navigator.vibrate) try { root.navigator.vibrate(ms); } catch (e) { /* no motor */ } }
    kick() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(this.frame); }
    say(k, v) { if (this.o.on) this.o.on(k, v); }
    pos(e) { const r = this.c.getBoundingClientRect(); return [(e.clientX - r.left) / (r.width / (this.c.clientWidth || 1)), (e.clientY - r.top) / (r.height / (this.c.clientHeight || 1))]; }
    down(e) { if (e.button > 0) return; const p = this.pos(e); this.seen = this.t; this.drag = { p, q: p, t: this.t, far: 0 }; try { this.c.setPointerCapture(e.pointerId); } catch (x) { /* synthetic events have no pointer to hold */ } this.vy = this.vp = 0; if (this.grab) this.grab(p); this.kick(); }
    move(e) {
      const p = this.pos(e); this.hover = p; this.seen = this.t; const d = this.drag; if (e.pointerType !== 'touch') this.c.style.cursor = this.held ? 'grabbing' : this.over && this.over(p) ? 'pointer' : d ? 'grabbing' : 'grab'; if (!d) return; const dx = p[0] - d.q[0], dy = p[1] - d.q[1]; d.q = p; d.far = Math.max(d.far, Math.hypot(p[0] - d.p[0], p[1] - d.p[1]));
      if (this.held) { this.pull(p); return; }
      if (d.far > 6 && !this.noTurn) { this.yaw += dx * .0095; this.pit = clamp(this.pit + dy * .006, -6 * D2R, 58 * D2R); this.vy = mix(this.vy, dx * .0095 / .016, .4); this.vp = mix(this.vp, dy * .006 / .016, .4); this.idleT = 0; if (!this.turned && Math.abs(p[0] - d.p[0]) > 24) { this.turned = true; this.say('turned'); } }
    }
    up(e, no) { const d = this.drag; this.drag = null; if (!d) return; if (this.held) { this.drop(no); return; } if (!no && d.far <= 8 && this.tap) this.tap(d.q); }
    /* turning on after the finger lets go, and coming back so the front can be seen again */
    turn(dt, back = true) { if (this.drag && !this.held) { return; } this.idleT += dt; this.yaw += this.vy * dt; this.pit = clamp(this.pit + this.vp * dt, -6 * D2R, 58 * D2R); const f = Math.exp(-3.2 * dt); this.vy *= f; this.vp *= f; if (back && this.idleT > 1.6) { const k = 1 - Math.exp(-2.6 * dt), d = Math.atan2(Math.sin(this.yaw0 - this.yaw), Math.cos(this.yaw0 - this.yaw)); this.yaw += d * k; this.pit += (this.pit0 - this.pit) * k; } }
    view(at, size, up = 0) {
      const s = this.s; s.size(); const a = s.w / s.h, hv = Math.tan(s.fov / 2), need = Math.max(size[1] / 2 / hv, size[0] / 2 / (hv * a)); const j = this.shake * .05, d = need * (this.zoom || 1); const p = this.pitCam == null ? this.pit : this.pitCam;
      const o = [(this.r() - .5) * j * 2, 0, (this.r() - .5) * j * 2]; s.at = add([at[0], at[1], at[2] + up], o); s.eye = add(s.at, [0, -Math.cos(p) * d, Math.sin(p) * d]); s.cam(); this.dist = d;
    }
    /* loose pieces: coins, gems, confetti; they fall, bounce on the floor and settle flat */
    toss(b) { this.bits.push(Object.assign({ p: [0, 0, 0], v: [0, 0, 0], q: qn([this.r() - .5, this.r() - .5, this.r() - .5, this.r() - .5]), w: [(this.r() - .5) * 18, (this.r() - .5) * 18, (this.r() - .5) * 18], s: .2, r: .2, life: 9, age: 0, id: 60 + (this.bits.length * 7) % 180, drag: .15 }, b)); }
    fly(dt, floor) {
      for (const b of this.bits) {
        b.age += dt; if (b.age < 0 || b.rest) continue;
        b.v[2] -= 9.6 * dt * (b.g == null ? 1 : b.g); const k = Math.exp(-b.drag * dt); b.v = mul(b.v, k); b.p = add(b.p, mul(b.v, dt)); b.q = qn(add4(b.q, qm([b.w[0], b.w[1], b.w[2], 0], b.q), dt * .5));
        if (b.air) { b.v[0] += Math.sin(b.age * 7 + b.id) * dt * 2.2; b.w = [Math.sin(b.age * 9 + b.id) * 9, Math.cos(b.age * 8) * 9, 4]; }
        const n = b.flat ? qr(b.q, Z) : Z, h = b.flat ? b.r * Math.sqrt(Math.max(0, 1 - n[2] * n[2])) + b.r * .17 : b.r;
        if (b.p[2] < floor + h && b.v[2] < 0) {
          b.p[2] = floor + h; const hit = -b.v[2];
          if (hit > 1.4) { b.v[2] = hit * (b.e || .42); b.v[0] *= .74; b.v[1] *= .74; b.w = mul(b.w, .7); if (b.snd && this.snd) { if (!this.lastCoin || this.t - this.lastCoin > .045) { this.lastCoin = this.t; this.snd.play('coin', { rate: .88 + (b.id % 6) * .07, gain: .42 }); } } }
          else { b.v = [b.v[0] * .86, b.v[1] * .86, 0]; if (b.flat) { const up = n[2] < 0 ? mul(n, -1) : n, ax = cross(up, Z), l = len(ax); if (l > .02) { b.q = qn(qm(qa(ax, Math.asin(clamp(l, 0, 1)) * Math.min(1, dt * 11)), b.q)); b.w = mul(b.w, .8); } else if (Math.hypot(b.v[0], b.v[1]) < .05) b.rest = true; } else { b.w = mul(b.w, .86); if (len(b.w) < .3 && Math.hypot(b.v[0], b.v[1]) < .05) b.rest = true; } }
        }
      }
      this.bits = this.bits.filter((b) => b.age < b.life);
    }
    /* comic burst behind the thing: ink, white, colour */
    star(c, R, n, rot, col, a = 1, inner = .74) { const S = this.s, P = (k, z) => { const o = []; for (let i = 0; i < n * 2; i++) { const r = (i % 2 ? inner : 1) * R * k * (1 + .10 * Math.sin(i * 2.7)), t = rot + i * Math.PI / n; o.push([c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]); } return o; }; const fan = (p, q) => { for (let i = 0; i < p.length; i++) S.tri(0, [c[0], c[1], a], [...p[i], a], [...p[(i + 1) % p.length], a], q); }; fan(P(1.045), [.078, .067, .094]); fan(P(1.0), [1, 1, 1]); fan(P(.94), col); }
    rays(c, R, n, rot, col, a, w = .5) { for (let i = 0; i < n; i++) { const t = rot + i * TAU / n, h = TAU / n * w / 2; this.s.tri(0, [c[0], c[1], a], [c[0] + Math.cos(t - h) * R, c[1] + Math.sin(t - h) * R, 0], [c[0] + Math.cos(t + h) * R, c[1] + Math.sin(t + h) * R, 0], col); } }
    blob(p, rx, ry, a, z) { /* soft shadow on the floor */ const c = this.s.px(p), n = 22, S = this.s; const P = []; for (let i = 0; i < n; i++) { const t = i * TAU / n, q = S.px(add(p, [Math.cos(t) * rx, Math.sin(t) * ry, 0])); P.push(q); } for (let i = 0; i < n; i++) { const u = P[i], v = P[(i + 1) % n], m = (k, q) => [mix(c[0], q[0], k), mix(c[1], q[1], k)]; const col = [.078, .067, .094]; S.tri(0, [c[0], c[1], a], [...m(.72, u), a], [...m(.72, v), a], col); S.tri(0, [...m(.72, u), a], [u[0], u[1], 0], [v[0], v[1], 0], col); S.tri(0, [...m(.72, u), a], [v[0], v[1], 0], [...m(.72, v), a], col); } }
    base(dt) { this.t += dt; this.s.t = this.t; this.shake = Math.max(0, this.shake - dt * 2.6); this.flash = Math.max(0, this.flash - dt * 3.4); }
    lights() { if (this.flash > 0) { const S = this.s, a = Math.min(1, this.flash); S.poly(1, [[0, 0], [S.w, 0], [S.w, S.h], [0, S.h]], [1, .98, .90], a * .92); } }
    sound(on) { this.snd.on = !!on; if (!on) this.snd.hold(''); }
    /* keep: the canvas goes on to another scene */
    destroy(keep) { this.dead = true; this.snd.hold(''); if (this.raf) cancelAnimationFrame(this.raf); (this.off || []).forEach((f) => f()); if (this.io) this.io.disconnect(); root.document.removeEventListener('visibilitychange', this.onvis); if (!keep) this.s.end(); }
  }
  const add4 = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k, a[3] + b[3] * k];
  const TINT = ['#ff3d9a', '#ffd02e', '#7b2ff2', '#8fd41f', '#22c9e0', '#ff6b1a', '#ffffff'].map(hex);
  const BOX = (() => { /* a slip of paper for the confetti */ const P = [], N = [], I = [], f = [[X, Y, Z], [Y, Z, X], [Z, X, Y]]; f.forEach(([a, b, c]) => [1, -1].forEach((s) => { const k = P.length / 3; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => { P.push(...[0, 1, 2].map((i) => (a[i] * u + b[i] * v + c[i] * s) * (i === 2 ? .12 : i === 1 ? .62 : 1) * 32767)); N.push(...c.map((q) => q * s * 127)); }); I.push(k, k + 1, k + 2, k, k + 2, k + 3); })); const b = (t) => { const u = new Uint8Array(t.buffer); let s = ''; u.forEach((q) => { s += String.fromCharCode(q); }); return btoa(s); }; const A = new Uint8Array(P.length / 3 * 4); for (let i = 0; i < A.length; i += 4) { A[i + 1] = 1; A[i + 2] = 255; } return { name: 'box', parts: 1, mats: [{ n: 'paper', c: [1, 1, 1], r: .4, m: 0, k: .6 }], groups: { all: { v: P.length / 3, t: I.length / 3, s: 1, o: [0, 0, 0], p: b(new Int16Array(P)), n: b(new Int8Array(N)), a: b(A), i: b(new Uint16Array(I)), w: 2 } } }; })();

  /* ================================================================ the chest */
  class Chest extends Scene {
    constructor(canvas, o) {
      super(canvas, o); this.use({});
    }
    /* what is on the stage: a different chest, other prizes */
    use(o) {
      Object.assign(this.o, o); this.ready = false; const tag = this.tag = (this.tag || 0) + 1;
      this.need = this.o.hits || 3; this.box = this.o.box !== false; this.bolt = this.box && this.o.lock !== false; this.reset(true);
      const m = this.o.models; const want = [this.box ? load(m.chest) : null, load(m.coin), load(m.gem)].concat((this.o.rewards || []).map((r) => (r.model ? load(m[r.model] || r.model) : null)));
      this.loaded = Promise.all(want).then((q) => { if (this.dead || tag !== this.tag) return; this.M = q[0] ? this.s.model(q[0]) : null; this.coin = this.s.model(q[1]); this.gem = this.s.model(q[2]); this.paper = this.s.model(BOX); this.prizes = (this.o.rewards || []).map((r, i) => (q[3 + i] ? this.s.model(q[3 + i]) : null)); this.J = q[0]; if (this.J) { this.H0 = this.J.groups.hinge.o; this.L0 = this.J.groups.lock ? this.J.groups.lock.o : [0, -.9, 1]; }
        /* a carton among the prizes wears its printed label */
        (this.o.rewards || []).forEach((r, i) => { if (r.tex && this.prizes[i]) Promise.all(r.tex.map((t) => this.s.image(t))).then((t) => { this.prizes[i].tex = t; this.kick(); }); });
        this.ready = true; this.say('ready'); if (!this.box) this.burst(); this.kick(); }).catch((e) => { this.say('error', e); });
    }
    reset(first) {
      this.state = this.bolt ? 'locked' : 'loose'; this.hits = 0; this.bits = []; this.lid = 0; this.lv = 0; this.lidTo = 0; this.lock = { on: this.bolt, th: 0, w: 0, ph: 0, pw: 0, off: [0, 0, 0], sh: 0, sv: 0, tw: 0, q: QI, p: null }; this.sq = 0; this.hop = 0; this.hv = 0; this.st = 0; this.prize = -1; this.zoom = 1; this.pitCam = null; this.fx = null; this.held = false; this.noTurn = false; this.slow = 1; this.heapOn = 1; this.turned = false;
      this.yaw = this.o.calm ? this.yaw0 : this.yaw0 + 1.3; this.pit = this.pit0; this.idleT = 9; if (!first) { this.say('reset'); if (!this.box && this.ready) this.burst(); this.kick(); }
    }
    /* the same thing a tap does, for buttons and keys */
    act() { this.seen = this.t; this.snd.ctx(); this.tap(); this.kick(); }
    /* straight to the end: everything counts as taken out */
    skip() { if (!this.ready || this.state === 'done') return; if (this.lock.on) this.letGo([.4, -1, .4]); this.lidTo = 106; if (this.lid < 40) { this.lv = 900; this.flash = .8; this.fx = { t: 0 }; this.snd.play('burst'); } for (let i = Math.max(0, this.prize); i < (this.o.rewards || []).length; i++) this.say('stow', i); this.prize = (this.o.rewards || []).length; this.state = 'done'; this.st = 0; this.noTurn = false; this.say('done'); this.kick(); }
    /* where something is on the canvas, in css pixels */
    where(k) { if (!this.ready || !this.s.vp) return null; return k === 'lock' ? this.lockPx() || this.s.px(this.toWorld([0, -.8, .7])) : this.s.px(this.toWorld([0, 0, .6])); }
    /* the padlock's middle on the screen, or null when it is round the back */
    lockPx() { if (!this.lock.on || !this.vis3) return null; const p = this.toWorld(add(this.L0, [0, -.05, -.50])), f = qr(this.qBody(), [0, -1, 0]); const e = norm(sub(this.s.eye, p)); return dot(f, e) > .12 ? this.s.px(p) : null; }
    qBody() { return qa(Z, this.yaw); }
    toWorld(p) { return add(qr(this.qBody(), p), [0, 0, this.hop]); }
    grab(p) { if (this.state !== 'locked' || !this.ready) return; const l = this.lockPx(); if (l && Math.hypot(p[0] - l[0], p[1] - l[1]) < Math.max(38, this.s.h * .10)) { this.held = true; this.from = p; this.lock.off = [0, 0, 0]; } }
    pull(p) { const k = this.dist * Math.tan(this.s.fov / 2) * 2 / this.s.h, d = [(p[0] - this.from[0]) * k, 0, -(p[1] - this.from[1]) * k], L = Math.hypot(d[0], d[2]); const give = L < .16 ? L * .5 : .08 + (L - .16) * .22; this.lock.off = mul(norm([d[0], -.35, d[2]]), Math.min(.34, give)); this.lock.th = clamp(-d[0] * 1.1, -.9, .9); if (L > .16) this.shake = Math.max(this.shake, .25); if (L > 1.05) { this.held = false; this.drag = null; this.hits = this.need; this.say('hit', this.hits); this.unlock(norm(qr(qa(Z, -this.yaw), [d[0], -.6, d[2]]))); } }
    drop(no) { this.held = false; const d = Math.hypot(...this.lock.off); this.lock.off = [0, 0, 0]; if (!no && d < .06) this.tap(); else { this.lock.w += 6; this.snd.play('lock', { gain: .6 }); } }
    tap() {
      if (!this.ready) return;
      if (this.state === 'locked') this.hit(); else if (this.state === 'loose') this.open(); else if (this.state === 'prize') this.next();
    }
    hit() {
      this.hits++; this.idleT = 9; const k = this.hits % 2 ? 1 : -1; this.lock.w += k * 11; this.lock.pw += 5; this.sq = -.35; this.shake = .5; this.lv += 90; this.snd.play('lock', { rate: .9 + this.hits * .07 }); this.sparks(this.toWorld([0, -1.06, .66]), 7); this.buzz(18);
      this.say('hit', this.hits); if (this.hits >= this.need) this.unlock([k * .5, -1, .5]);
    }
    unlock(dir) {
      if (!this.lock.on) return; this.state = 'unlocking'; this.st = 0; this.lock.pop = .001; this.lock.dir = dir; this.snd.play('unlock'); this.shake = .8; this.sparks(this.toWorld([0, -1.0, 1.1]), 14); this.say('unlocked'); this.idleT = 9;
    }
    letGo(d) { const L = this.lock, q = this.qBody(); L.on = false; L.p = add(this.toWorld(this.L0), qr(q, [0, -.05, -.42])); L.v = add(qr(q, mul(norm(d), 1.7)), [0, -.35, 1.7]); L.q = qm(q, qm(qa(Y, L.th), qa(X, -L.ph))); L.wv = [4 + this.r() * 3, (d[0] < 0 ? -1 : 1) * 6, (this.r() - .5) * 5]; }
    sparks(p, n) { for (let i = 0; i < n; i++) { const a = this.r() * TAU, z = this.r(); this.toss({ kind: 'paper', p: add(p, [0, 0, 0]), v: [Math.cos(a) * (1 + 2.6 * z), -1.2 - 1.6 * this.r(), 1.2 + Math.sin(a) * 2.4], s: .035 + .03 * this.r(), r: .02, life: .55 + .4 * this.r(), tint: TINT[i % 2 ? 1 : 6], e: .3 }); } }
    open() {
      if (this.state !== 'loose') return; this.state = 'opening'; this.st = 0; this.snd.play(this.o.fill === false ? 'gift' : 'lid'); this.say('opening'); this.noTurn = true; this.idleT = 9;
      if (this.o.calm) { this.lid = this.lidTo = 104; this.state = 'burst'; this.st = 9; }
    }
    burst() {
      this.state = 'burst'; this.st = 0; this.lidTo = 106; this.lv = 1150; this.flash = 1; this.shake = 1.5; this.hv = 2.3; this.snd.play(this.o.open || 'burst'); this.fx = { t: 0 }; this.buzz([30, 40, 70]); this.say('burst'); const r = this.r, full = this.o.fill !== false;
      if (full) for (let i = 0; i < 44; i++) { const a = r() * TAU, k = r(), near = i % 9 === 0; this.toss({ kind: 'coin', flat: true, snd: true, p: this.toWorld([(r() - .5) * 1.3, (r() - .5) * .6, .9]), v: near ? [(r() - .5) * 2.6, -5.2 - r() * 2, 4.4 + r() * 1.6] : [Math.cos(a) * (1.0 + 1.5 * k), Math.sin(a) * (.9 + 1.2 * k) - .8, 5.0 + 3.4 * r()], s: .205, r: .205, life: 30, age: -r() * .45, e: .46 }); }
      if (full) for (let i = 0; i < 9; i++) { const a = r() * TAU; this.toss({ kind: 'gem', p: this.toWorld([(r() - .5), 0, .95]), v: [Math.cos(a) * (1.2 + 2 * r()), Math.sin(a) * 1.6 - .8, 5.6 + 2.6 * r()], s: .20, r: .16, life: 30, age: -r() * .5, e: .4 }); }
      for (let i = 0; i < (full ? 70 : 150); i++) { const a = r() * TAU, k = r(); this.toss({ kind: 'paper', air: true, p: this.toWorld([0, 0, 1]), v: [Math.cos(a) * (1 + 3.6 * k), Math.sin(a) * 2.4 - 1, 5.5 + 4.6 * r()], s: .045 + .035 * r(), r: .02, life: 4.4 + r() * 1.6, g: .34, drag: 1.5, tint: TINT[i % 7] }); }
    }
    next() {
      const n = this.prize + 1, R = this.o.rewards || [];
      if (this.prize >= 0) { this.say('stow', this.prize); this.gone = { i: this.prize, t: 0 }; }
      if (n >= R.length) { this.prize = R.length; this.state = 'done'; this.st = 0; this.say('done'); return; }
      this.prize = n; this.state = 'prize'; this.st = 0; this.snd.play(R[n].snd || 'drop1'); this.say('prize', n); if (n) this.fx = { t: .35, small: true };
    }
    step(dt0) {
      this.base(dt0); if (!this.ready) return; const calm = this.o.calm, L = this.lock;
      if (this.state === 'burst') { this.slow = calm ? 1 : this.st > .16 && this.st < .62 ? .30 : mix(this.slow, 1, 1 - Math.exp(-6 * dt0)); } else this.slow = mix(this.slow, 1, 1 - Math.exp(-6 * dt0));
      const dt = dt0 * this.slow; this.st += dt; this.turn(dt0, this.state !== 'locked' || !this.drag);
      /* lid: a spring with a stop */
      const loose = this.state === 'loose', k = this.state === 'burst' || this.state === 'prize' || this.state === 'done' ? 92 : 420, c = this.state === 'burst' || this.state === 'prize' || this.state === 'done' ? 8.6 : 26;
      if (loose) { const q = (this.st % 1.5) / 1.5, j = q < .34 && !calm ? Math.sin(q / .34 * Math.PI) * (4.6 + 2 * Math.sin(this.t * 41)) : 1.4; this.lidTo = Math.max(1, j); if (q < .02 && this.st > .4 && !calm) { this.shake = Math.max(this.shake, .22); if (this.tick !== Math.floor(this.st / 1.5)) { this.tick = Math.floor(this.st / 1.5); this.snd.play('rival', { rate: .86 }); } } }
      this.lv += ((this.lidTo - this.lid) * k - this.lv * c) * dt; this.lid += this.lv * dt; if (this.lid < 0) { this.lid = 0; this.lv = Math.abs(this.lv) * .25; } if (this.lid > 118) { this.lid = 118; this.lv *= -.3; }
      /* body: squash and hop */
      this.sq += (0 - this.sq) * (1 - Math.exp(-11 * dt)); this.hv -= 13 * dt; this.hop += this.hv * dt; if (this.hop < 0) { if (this.hv < -1.2) { this.sq = -.5; this.shake = Math.max(this.shake, .4); this.snd.play('guess', { rate: .8, gain: .5 }); } this.hop = 0; this.hv = 0; }
      if (this.state === 'opening') { const u = this.st / .34; this.sq = -Math.sin(Math.min(1, u) * Math.PI / 2) * .95; this.lidTo = 0; if (u >= 1) { this.sq = .8; this.burst(); } }
      if (this.state === 'burst' && this.st > (calm ? 0 : this.o.wait || 1.05)) { if ((this.o.rewards || []).length) this.next(); else { this.state = 'done'; this.say('done'); } }
      if (this.state === 'prize' && this.o.auto && this.st > this.o.auto) this.next();
      /* padlock: hangs and swings; once open it drops and stays on the floor */
      if (L.on) {
        const push = this.drag && !this.held ? -this.vy * .9 : 0; L.w += (-Math.sin(L.th) * 60 - L.w * 2.4 + push) * dt; if (!this.held) L.th += L.w * dt; L.pw += (-L.ph * 90 - L.pw * 5) * dt; L.ph += L.pw * dt; if (L.ph < 0) { L.ph = 0; L.pw = Math.abs(L.pw) * .3; }
        if (this.state === 'locked' && !this.held && !this.drag && !calm && this.st > 2.6) { this.st = 0; L.w += 5.5; L.pw += 1.6; }
        if (L.pop) { L.pop += dt; L.sh = outBack(L.pop / .16) * .13; L.tw = smooth((L.pop - .10) / .16) * 1.25; if (L.pop > (calm ? .02 : .30)) { this.letGo(L.dir); this.state = 'loose'; this.st = 0; this.say('loose'); } }
      } else if (L.p && !L.rest) {
        L.v[2] -= 11 * dt; L.p = add(L.p, mul(L.v, dt)); L.q = qn(add4(L.q, qm([...L.wv, 0], L.q), dt * .5)); const n = qr(L.q, Y), h = -.16 + .10 + .38 * Math.sqrt(Math.max(0, 1 - n[2] * n[2]));
        if (L.p[2] < h && L.v[2] < 0) { L.p[2] = h; const hit = -L.v[2]; if (hit > 1) { L.v = [L.v[0] * .6, L.v[1] * .6, hit * .36]; L.wv = mul(L.wv, .6); this.snd.play('lock', { rate: .72, gain: .55 }); this.shake = Math.max(this.shake, .25); } else { L.v = [L.v[0] * .8, L.v[1] * .8, 0]; const up = n[2] < 0 ? mul(n, -1) : n, ax = cross(up, Z), l = len(ax); L.wv = mul(L.wv, .75); if (l > .03) L.q = qn(qm(qa(ax, Math.asin(clamp(l, 0, 1)) * Math.min(1, dt * 9)), L.q)); else if (Math.hypot(L.v[0], L.v[1]) < .05) L.rest = true; } }
        /* it stays in the picture, also on a narrow phone */ const lim = this.s.w < this.s.h ? .95 : 1.9; if (Math.abs(L.p[0]) > lim && L.p[0] * L.v[0] > 0) L.v[0] *= -.4; if (L.p[1] < -1.95 && L.v[1] < 0) L.v[1] *= -.3;
      }
      this.fly(dt, -.16); this.paint(dt0);
    }
    paint(dt) {
      const S = this.s, T = this.t, st = this.state, show = st === 'prize' || st === 'done' || (st === 'burst'), a = this.s.w / this.s.h || 1;
      /* camera: steps back and up a little when the lid is open */
      const open = clamp(this.lid / 100, 0, 1), P = this.o.frame || [3.5, 3.0]; this.lift = mix(this.lift || 0, open, 1 - Math.exp(-4 * dt)); this.view([0, 0, .52], [P[0] * (1 + .10 * this.lift), P[1] * (1 + .30 * this.lift)], .42 * this.lift + (this.o.up || 0));
      const q = this.qBody(), sz = 1 + this.sq * .16, sx = 1 - this.sq * .08, B = trs([0, 0, this.hop], q, [sx, sx, sz]); this.vis3 = true;
      const breath = this.o.calm ? 0 : Math.sin(T * 2.1) * .006;
      const body = mm(B, trs([0, 0, 0], QI, [1, 1, 1 + breath]));
      if (this.box) {
      S.put(this.M, 'chest', body, 1);
      S.put(this.M, 'hinge', mm(body, trs(this.H0, qa(X, -this.lid * D2R), 1)), 2);
      const L = this.lock; if (this.bolt) { const lq = L.on ? qm(qa(Y, L.th), qa(X, -L.ph)) : null; let lm;
      if (L.on) lm = mm(body, trs(add(this.L0, L.off), lq, 1)); else lm = mm(trs(L.p, L.q, 1), trs([0, .05, .42], QI, 1));
      S.put(this.M, 'lock', lm, 3, { glow: st === 'locked' && this.hover && this.over(this.hover) ? .10 : 0 });
      S.put(this.M, 'shackle', mm(lm, mm(trs([.165, 0, L.sh], qa(Z, L.tw), 1), trs([-.165, 0, 0], QI, 1))), 4); }
      /* what lies inside, seen as soon as there is a gap */
      if (this.lid > .5 && this.o.fill !== false) this.J.loot.forEach((o, i) => { S.put(o[0] ? this.gem : this.coin, 'all', mm(body, trs([o[1], o[2], o[3]], [o[4], o[5], o[6], o[7]], o[8])), 8 + i, { plain: true }); });
      const gl = st === 'loose' ? .30 + .5 * clamp(this.lid / 6, 0, 1) : open * (1.1 + .25 * Math.sin(T * 5)); const gp = mp(body, [0, -.1, 1.45]); S.glow = [gp[0], gp[1], gp[2], gl * 1.6];
      }
      for (const b of this.bits) { if (b.age < 0) continue; const f = b.kind === 'paper' ? this.paper : b.kind === 'gem' ? this.gem : this.coin, k = Math.min(1, b.age * 9) * Math.min(1, (b.life - b.age) * 4); S.put(f, 'all', trs(b.p, b.q, b.s * k), b.id, { tint: b.tint, plain: b.kind === 'coin' && b.s < .3 ? 0 : 0 }); }
      /* the floor */
      if (this.box) this.blob([0, 0, -.17], 1.62 - this.hop * .3, 1.18 - this.hop * .2, .34);
      const L = this.lock; if (!L.on && L.p) this.blob([L.p[0], L.p[1], -.17], .42, .34, .28 * clamp(1.2 - L.p[2], 0, 1));
      for (const b of this.bits) if (b.kind !== 'paper' && b.age > 0) this.blob([b.p[0], b.p[1], -.165], b.r * 1.1, b.r * 1.0, .30 * clamp(1 - b.p[2] * .8, 0, 1));
      /* light out of the gap, then the comic burst */
      const c = S.px(mp(body, [0, -.2, 1.02])), H = S.h, W = Math.max(S.w, S.h);
      if (st === 'loose' && !this.o.calm) { const g = clamp(this.lid / 6, 0, 1); this.rays(c, H * .62, 14, T * .25, [1, .86, .32], .30 + .45 * g, .42); this.rays(c, H * .5, 9, -T * .18, [1, 1, .86], .22 + .3 * g, .34); }
      if (this.fx) { const f = this.fx; f.t += dt * this.slow; const u = f.t; if (!f.small && u < .9) this.star([c[0], c[1] - H * .10], Math.min(H * .52, S.w * .64) * outBack(u / .26, 1.4) * (1 + u * .10), 13, .2 + u * .3, u < .12 ? [1, 1, .92] : [1, .816, .18], clamp((.9 - u) * 5, 0, 1)); if (u > 3) this.fx = null; }
      if (open > .3) { const k = clamp((open - .3) * 2, 0, 1), y = st === 'prize' ? 1 : .7; this.rays([c[0], c[1] - 4], W * .95, 16, T * .16, [1, .88, .36], .42 * k * y, .5); this.rays([c[0], c[1] - 4], W * .75, 10, -T * .11, [1, 1, .9], .26 * k * y, .38); }
      /* the prize comes up, turns, waits; the last one leaves for its card */
      const R = this.o.rewards || []; if (st === 'prize' && this.prizes[this.prize]) this.present(this.prize, this.st, 0); if (this.gone) { this.gone.t += dt; if (this.gone.t > .5) { this.say('landed', this.gone.i); this.gone = null; } else if (this.prizes[this.gone.i]) this.present(this.gone.i, 9, this.gone.t / .5); }
      this.lights(); S.draw();
    }
    over(p) { const l = this.lockPx(); return l && Math.hypot(p[0] - l[0], p[1] - l[1]) < Math.max(38, this.s.h * .10); }
    present(i, t, out) {
      const S = this.s, M = this.prizes[i], R = this.o.rewards[i], f = norm(sub(S.at, S.eye)), rt = norm(cross(f, Z)), up = cross(rt, f), d = this.dist * .52, per = d * Math.tan(S.fov / 2) * 2 / S.h, ref = Math.min(S.h * .62, S.w * .86);
      /* a point of the screen, on a plane in front of the chest */
      const at = (x, y) => add(add(S.eye, mul(f, d)), add(mul(rt, (x - S.w / 2) * per), mul(up, (S.h / 2 - y) * per)));
      const y = S.h * (this.o.prizeY == null ? .40 : this.o.prizeY), mid = at(S.w / 2, y), from = this.toWorld([0, 0, 1.0]), u = this.o.calm ? 1 : outBack(t / .62, 1.5), e = smooth(out);
      let p = vmix(from, mid, clamp(u, 0, 1.12)); p = add(p, mul(up, (Math.sin(clamp(t / .62, 0, 1) * Math.PI) * ref * .22 + Math.sin(this.t * 2.4) * ref * .014) * per));
      if (out) { const q = this.o.slot ? this.o.slot(i) : null, z = q ? at(q[0], q[1]) : add(mid, mul(up, -S.h * .6 * per)); p = add(vmix(p, z, e), mul(up, Math.sin(e * Math.PI) * ref * .16 * per)); }
      const s = ref * .27 * (R.size || 1) * per * mix(.15, 1, clamp(u, 0, 1.15)) * (1 - e * .84) / M.rad;
      const spin = (R.turn || 0) * D2R + (this.o.calm ? -.35 : (1 - outCubic(t / 1.1)) * -7.5 + Math.sin(this.t * 1.5) * .42 - .25 + e * 5), face = R.up ? qm(qa(Z, spin), qa(X, R.up * D2R)) : qa(Z, spin), cam = qa(rt, Math.asin(clamp(-f[2], -1, 1)) * .55);
      S.whole(M, mm(trs(p, qm(cam, face), s), trs(mul(M.mid, -1), QI, 1)), 40 + i * 6);
      const c = S.px(p), r = ref * .47 * clamp(u, 0, 1.1) * (1 - smooth(out * 1.6)); if (r > 2) this.star(c, r, 11, this.t * .22, R.rgb ? hex(R.rgb).map((x) => Math.pow(x, 1 / 2.2)) : [1, .24, .60], 1, .80);
    }
  }

  /* ================================================================ the carton */
  class Juice extends Scene {
    constructor(canvas, o) {
      super(canvas, o); this.yaw0 = this.yaw = -24 * D2R; this.pit0 = this.pit = 9 * D2R; this.reset(true);
      this.keyHold = false; this.use({});
    }
    use(o) {
      Object.assign(this.o, o); this.ready = false; this.reset(true); const tag = this.tag = (this.tag || 0) + 1, m = this.o.models;
      this.loaded = Promise.all([load(m.juice), this.s.image(m.front), this.s.image(m.side), m.hero ? load(m.hero) : null]).then(([j, a, b, h]) => { if (this.dead || tag !== this.tag) return; this.H = h ? this.s.model(h) : null; this.M = this.s.model(j); this.M.tex = [a, b]; this.M.crushable = true; this.paper = this.s.model(BOX); this.ready = true; this.say('ready'); this.kick(); }).catch((e) => { this.say('error', e); });
    }
    reset(first) { this.state = 'full'; this.all = false; this.keyHold = false; this.level = 0; this.st = 0; this.press = 0; this.suck = 0; this.tilt = 0; this.crumple = 0; this.bits = []; this.pos3 = [0, 0, 0]; this.v3 = [0, 0, 0]; this.q3 = QI; this.fx = null; this.gulp = 0; this.sipped = false; this.pop = this.o.calm ? 1 : 0; this.turned = false; this.idleT = 9; this.yaw = this.yaw0; if (!first) { this.say('reset'); this.kick(); } }
    grab() { this.keyHold = true; this.noTurn = true; }
    hold(on) { this.seen = this.t; this.keyHold = !!on; this.snd.ctx(); this.kick(); }
    /* for anyone who cannot hold: one press drinks it all */
    drink() { if (!this.ready || this.state !== 'full') return; this.all = true; this.snd.ctx(); this.kick(); }
    up(e, no) { this.keyHold = false; this.noTurn = false; super.up(e, no); }
    tap() { /* a tap is a short sip: handled by the press itself */ }
    step(dt) {
      this.base(dt); if (!this.ready) return; this.st += dt; const calm = this.o.calm, on = (this.keyHold || this.all) && this.state === 'full'; this.pop = Math.min(1, this.pop + dt * 2.2); this.turn(dt, true);
      this.press = mix(this.press, on ? 1 : 0, 1 - Math.exp(-(on ? 9 : 6) * dt)); this.suck = clamp(this.suck + (on ? dt * 3.2 : -dt * 4.5), 0, 1); if (on && !this.sipped) { this.sipped = true; this.snd.play('straw'); } this.snd.hold(on && this.suck > .7 ? 'slurp' : '');
      if (on && this.suck > .82) {
        const was = this.level; this.level = Math.min(1, this.level + dt / ((this.o.seconds || 2.6) * (this.o.calm ? .3 : 1))); this.gulp += dt * (4 + 3 * this.level); if (Math.floor(was * 20) !== Math.floor(this.level * 20)) this.say('level', this.level);
        if (this.level >= 1) { this.state = 'empty'; this.st = 0; this.snd.hold(''); this.snd.play('empty'); this.snd.play('gift', { at: .2, rate: 1.3, gain: .6 }); this.shake = .6; this.say('empty'); }
      }
      if (this.state === 'empty') { this.crumple = smooth((this.st - .18) / .34); this.shake = Math.max(this.shake, this.st < .5 ? .5 : 0); if (this.st > .72) { this.state = 'power'; this.st = 0; this.flash = .85; this.shake = 1.2; this.snd.play(this.o.done || 'xp'); this.fx = { t: 0 }; this.v3 = [1.5, 1.6, 6.2]; this.w3 = [-7, 3, 5]; this.say('power'); const r = this.r; for (let i = 0; i < 54; i++) { const a = r() * TAU, k = r(); this.toss({ kind: 'paper', air: true, p: [0, 0, .9], v: [Math.cos(a) * (1.4 + 3.4 * k), Math.sin(a) * 2 - 1, 4.2 + 4 * r()], s: .05 + .035 * r(), r: .02, life: 3.4 + r(), g: .34, drag: 1.5, tint: TINT[i % 7] }); } } }
      if (this.state === 'power') { if (calm) { if (this.st > .3) this.finish(); } else { this.v3[2] -= 11 * dt; this.pos3 = add(this.pos3, mul(this.v3, dt)); this.q3 = qn(add4(this.q3, qm([...this.w3, 0], this.q3), dt * .5)); if (this.st > 1.35) this.finish(); } }
      this.fly(dt, -.02); this.paint(dt);
    }
    finish() { if (this.state === 'done') return; this.state = 'done'; this.say('done'); }
    paint(dt) {
      const S = this.s, T = this.t, P = this.o.frame || [2.5, 3.2], calm = this.o.calm; this.view([0, 0, 1.02], P, this.o.up || 0);
      const p = this.press, w = calm ? 0 : Math.sin(T * 1.7) * .05 * (1 - p), j = p * this.suck, sh = calm ? 0 : j * .018;
      const q = qm(this.q3, qm(qa(Y, .10 * p + w * .6), qm(qa(X, -.20 * p), qa(Z, this.yaw + w)))); const k = outBack(this.pop, 1.6) * (1 + .10 * p), at = [(this.r() - .5) * sh, -.5 * p, (this.r() - .5) * sh + (calm ? 0 : Math.sin(T * 2.1) * .02)];
      S.crush = [clamp(j * .55 + this.level * .75 + (this.state === 'full' ? Math.sin(this.gulp * 6.3) * .05 * j : 0), 0, 1.2) * (1 - this.crumple * .5), this.crumple, 0, 0];
      const c = this.o.liquid ? hex(this.o.liquid) : [.40, .05, .95]; S.straw = [this.state === 'full' ? this.suck * 1.02 : 0, c[0], c[1], c[2]];
      if (this.state !== 'done') S.put(this.M, 'all', mm(trs(add(this.pos3, at), QI, k), mm(trs([0, 0, .75], q, 1), trs([0, 0, -.75], QI, 1))), 1);
      const won = this.state === 'done' ? 9 : this.state === 'power' ? this.st - (calm ? 0 : .42) : -1;
      if (this.H && won > 0) { const u = calm ? 1 : outBack(won / .5, 2), sp = calm ? -.3 : (1 - outCubic(won / 1.3)) * -9 + Math.sin(T * 1.5) * .5, z = 1.08 + (calm ? 0 : Math.sin(T * 2.2) * .04); S.put(this.H, 'all', trs([0, 0, z], this.o.heroUp ? qm(qa(Z, sp), qa(X, this.o.heroUp * D2R)) : qa(Z, sp), .74 * u / this.H.rad), 9); const c = S.px([0, 0, z]); if (!calm) { this.rays(c, S.h * .75, 16, T * .16, [1, .88, .36], .42, .5); this.rays(c, S.h * .55, 10, -T * .11, [1, 1, .9], .26, .38); } this.star(c, Math.min(S.h * .30, S.w * .42) * u, 13, T * .10, this.o.rgb || [.56, .83, .12], 1, .8); }
      for (const b of this.bits) { const f = Math.min(1, b.age * 9) * Math.min(1, (b.life - b.age) * 4); S.put(this.paper, 'all', trs(b.p, b.q, b.s * f), b.id, { tint: b.tint }); }
      if (this.state === 'full' || this.state === 'empty') this.blob([0, 0, -.02], .86, .62, .32);
      const m = S.px([0, 0, 1.0]), H = S.h, g = this.level; if (g > 0 && this.state !== 'done' && !calm) this.rays(m, H * (.5 + .35 * g), 14, T * .4, [1, .88, .36], .55 * g, .46);
      if (this.fx) { const u = (this.fx.t += dt); if (u < 1.1) this.star(m, Math.min(H * .5, S.w * .72) * outBack(u / .26, 1.5) * (1 + .08 * u), 13, .2 + u * .3, this.o.rgb || [.56, .83, .12], clamp((1.1 - u) * 5, 0, 1)); if (u > 2) this.fx = null; }
      this.lights(); S.draw();
    }
  }

  /* ================================================================ putting a frame on: it spins up, comes close and lands round the avatar under the canvas */
  class Wear extends Scene {
    constructor(canvas, o) { super(canvas, o); this.yaw0 = this.yaw = 0; this.pit0 = this.pit = 0; this.pitCam = 0; this.reset(true); const m = this.o.models; this.loaded = load(m.model).then((j) => { if (this.dead) return; this.M = this.s.model(j); this.paper = this.s.model(BOX); this.ready = true; this.say('ready'); this.kick(); }).catch((e) => { this.say('error', e); }); }
    reset(first) { this.state = 'offer'; this.st = 0; this.bits = []; this.fx = null; this.pop = this.o.calm ? 1 : 0; this.land = 0; this.yaw = 0; this.pit = 0; this.vy = 0; if (!first) { this.say('reset'); this.kick(); } }
    act() { if (this.ready && this.state === 'offer') { this.snd.ctx(); this.state = 'flight'; this.st = 0; this.from = this.yaw; this.snd.play('pplane', { rate: 1.25 }); this.say('flight'); this.kick(); } }
    tap() { this.act(); }
    step(dt) {
      this.base(dt); if (!this.ready) return; const o = this.o, S = this.s; this.st += dt; this.pop = Math.min(1, this.pop + dt * 1.8); this.turn(dt, true);
      const T = o.calm ? .05 : .78; let x = 0, y, z, yaw = this.yaw, tip = this.pit, big = 1; const F = o.offer || [0, 1.5, 1];
      if (this.state === 'offer') { const w = o.calm ? 0 : 1; x = F[0]; y = F[1] + Math.sin(this.t * 2) * .04 * w; big = F[2]; z = 0; yaw += Math.sin(this.t * 1.1) * .55 * w; tip -= .12; }
      if (this.state === 'flight') {
        const u = clamp(this.st / T, 0, 1), a = clamp(u / .62, 0, 1), b = clamp((u - .62) / .38, 0, 1); z = outCubic(a) * 2.6 * (1 - inCubic(b)); x = mix(F[0], 0, smooth(u * 1.15)); y = mix(F[1], 0, smooth(u * 1.15)); big = mix(F[2], 1, smooth(u * 1.6)); yaw = this.from + (1 - Math.pow(1 - u, 2)) * TAU * 2; tip = mix(tip - .12, 0, u);
        if (u >= 1) { this.state = 'on'; this.st = 0; this.shake = 1.1; this.flash = .55; this.fx = { t: 0 }; this.snd.play('stick'); this.snd.play(this.o.done || 'drop2', { at: .06 }); this.buzz([40, 30, 60]); this.say('on'); const r = this.r; for (let i = 0; i < 60; i++) { const q = r() * TAU; this.toss({ kind: 'paper', air: true, p: [Math.cos(q) * .9, -.2, Math.sin(q) * .9], v: [Math.cos(q) * (2 + 3 * r()), -1.5 * r(), Math.sin(q) * (2 + 3 * r()) + 2.2], s: .05 + .035 * r(), r: .02, life: 3 + r(), g: .34, drag: 1.5, tint: TINT[i % 7] }); } }
      }
      if (this.state === 'on') { y = 0; z = 0; const w = o.calm ? 0 : Math.exp(-this.st * 5) * Math.sin(this.st * 26) * .16; tip = w; yaw = this.yaw * .25 + (o.calm ? 0 : Math.sin(this.t * 1.2) * .10); this.sq = 1 + (o.calm ? 0 : Math.exp(-this.st * 7) * Math.cos(this.st * 30) * .16); } else this.sq = 1;
      this.fly(dt, -6); S.size(); const hv = Math.tan(S.fov / 2), k = o.px ? S.h / o.px : 3.2; /* o.px: how many css pixels one unit of the model takes */
      const D = k / 2 / hv, /* the avatar may move while the frame is on its way */ g = this.state === 'offer' ? 0 : this.state === 'flight' ? smooth(this.st / T) : 1, A = o.at ? (o.to ? [mix(o.at[0], o.to[0], g), mix(o.at[1], o.to[1], g)] : o.at) : null, off = A ? [(S.w / 2 - A[0]) / S.h * k, (A[1] - S.h / 2) / S.h * k] : [0, 0], j = this.shake * .04; S.at = [off[0] + (this.r() - .5) * j, 0, off[1] + (this.r() - .5) * j]; S.eye = add(S.at, [0, -D, 0]); S.cam(); this.dist = D;
      const C = S.px([0, 0, 0]), H = Math.min(S.h, S.w * 1.3);
      if (this.state === 'on' && !o.calm) { this.rays(C, H * .8, 16, this.t * .16, [1, .88, .36], .42, .5); this.rays(C, H * .6, 10, -this.t * .11, [1, 1, .9], .26, .38); }
      if (this.fx) { const u = (this.fx.t += dt); this.star(C, H * .40 * outBack(u / .24, 1.6), 13, .2 + u * .12, o.rgb || [1, .24, .6], 1); }
      S.put(this.M, 'all', trs([x, -z, y], qm(qa(Z, yaw), qa(X, tip)), outBack(this.pop, 1.6) * this.sq * big), 1);
      for (const b of this.bits) { const f = Math.min(1, b.age * 9) * Math.min(1, (b.life - b.age) * 4); S.put(this.paper, 'all', trs(b.p, b.q, b.s * f), b.id, { tint: b.tint }); }
      this.lights(); S.draw();
    }
  }

  /* ================================================================ one thing on a turntable */
  class View extends Scene {
    constructor(canvas, o) {
      super(canvas, o); this.yaw0 = this.yaw = (this.o.yaw == null ? -27 : this.o.yaw) * D2R; this.pit0 = this.pit = (this.o.pitch == null ? 14 : this.o.pitch) * D2R; const m = this.o.models;
      this.loaded = Promise.all([load(m.model), m.front ? this.s.image(m.front) : null, m.side ? this.s.image(m.side) : null]).then(([j, a, b]) => { if (this.dead) return; this.M = this.s.model(j); if (a) this.M.tex = [a, b]; this.ready = true; this.say('ready'); this.kick(); });
    }
    step(dt) {
      this.base(dt); if (!this.ready) return; const S = this.s, o = this.o; this.turn(dt, !o.spin); if (o.spin && !this.drag && !o.calm && this.idleT > .6) this.yaw += dt * o.spin; this.view(o.at || [0, 0, .5], o.frame || [3, 3], o.up || 0); const q = qa(Z, this.yaw), up = o.stand ? qm(q, qa(X, o.stand * D2R)) : q, B = trs(o.offset || [0, 0, 0], up, o.scale || 1);
      S.whole(this.M, B, 1);
      if (o.shadow) this.blob([0, 0, o.shadow[2]], o.shadow[0], o.shadow[1], .32); S.draw();
    }
  }

  const make = (K) => (canvas, o) => { try { return new K(canvas, o || {}); } catch (e) { if (o && o.on) o.on('error', e); return null; } };
  GG3D = { chest: make(Chest), juice: make(Juice), wear: make(Wear), view: make(View), version: 1 };
})(typeof window !== 'undefined' ? window : globalThis);

export { GG3D };
export default GG3D;

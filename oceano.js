/* Oceano 3D do Mundo da Bê: céu, ondas, luz, recifes, cardumes e gigantes em WebGL.
   A câmera fica na linha da água e desce conforme a página rola. */
import * as THREE from 'three';

const NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+17.;a*=.5;}return v;}
float caustic(vec2 p,float t){float v=0.;for(int i=0;i<3;i++){float k=float(i);p+=vec2(sin(p.y*1.3+t*.7+k),cos(p.x*1.2-t*.6+k*2.))*.62;v+=abs(sin(p.x+t*.3)*cos(p.y-t*.2));p*=1.37;}return pow(clamp(1.-v/2.1,0.,1.),2.6)*2.4;}`;
const WAVES = `
vec3 wave(vec2 p,float t,vec4 w){float k=6.2831/w.w,c=sqrt(9.8/k),a=w.z/k;vec2 d=normalize(w.xy);float f=k*(dot(d,p)-c*t);return vec3(d.x*a*cos(f),a*sin(f),d.y*a*cos(f));}
vec3 waves(vec2 p,float t){return wave(p,t,vec4(1.,.35,.11,17.))+wave(p,t,vec4(-.4,1.,.1,9.5))+wave(p,t,vec4(.7,-.6,.09,5.3))+wave(p,t,vec4(-.9,-.2,.07,2.9));}`;

const SKIES = {
  amanhecer: {top: '#6f69a8', low: '#ffcdb2', sun: '#fff0d8', sea: '#4d8b9c', deep: '#1d5f74', at: [.31, .1], stars: .12},
  tarde: {top: '#2f8fb8', low: '#d3f0e6', sun: '#fffbe8', sea: '#23a5a6', deep: '#0f7480', at: [.33, .5], stars: 0},
  'por-do-sol': {top: '#432f69', low: '#ff9760', sun: '#ffe0a6', sea: '#8f5a78', deep: '#3f4a70', at: [.31, .07], stars: .3},
  noite: {top: '#050b1d', low: '#2a5878', sun: '#f0f4ff', sea: '#1c6a7a', deep: '#0f4b5e', at: [.33, .5], stars: 1}
};
const DEPTHS = ['#0d6475', '#0a4a66', '#0c2f58', '#13204c', '#150f35', '#0b0a24'].map(c => new THREE.Color(c));
const rnd = seed => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };

/* Corpo feito de anéis ao longo do eixo x: serve para peixe, baleia e tartaruga. */
function lathe(rings, sides, paint) {
  const pos = [], col = [], index = [];
  rings.forEach(([x, up, down, side, cy = 0], i) => { for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2, s = Math.sin(a), y = cy + s * (s > 0 ? up : down); pos.push(x, y, Math.cos(a) * side); col.push(...paint(x, s, j)); if (i && j) { const p = i * (sides + 1) + j, q = p - sides - 1; index.push(q - 1, p - 1, q, p - 1, p, q); } } });
  return {pos, col, index};
}
function fin(body, points, color, two = false) { const start = body.pos.length / 3; points.forEach(p => { body.pos.push(...p); body.col.push(...color); }); for (let i = 1; i < points.length - 1; i++) { body.index.push(start, start + i, start + i + 1); if (two) body.index.push(start, start + i + 1, start + i); } return body; }
function solid({pos, col, index}) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(index); g.computeVertexNormals(); return g; }
const rgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

export class Oceano {
  constructor(canvas, {mobile = false} = {}) {
    this.mobile = mobile; this.renderer = new THREE.WebGLRenderer({canvas, antialias: !mobile, powerPreference: 'high-performance'});
    this.renderer.autoClear = false; this.renderer.toneMapping = THREE.NoToneMapping; this.quality = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5);
    this.u = {t: {value: 0}, sunDir: {value: new THREE.Vector3()}, sunCol: {value: new THREE.Color()}, top: {value: new THREE.Color()}, low: {value: new THREE.Color()}, sea: {value: new THREE.Color()}, deep: {value: new THREE.Color()}, stars: {value: 0}, fog: {value: new THREE.Color()}, light: {value: 1}, size: {value: new THREE.Vector2(1, 1)}, line: {value: 1}, horizon: {value: .5}, depth: {value: 0}, ray: {value: 1}, tan: {value: .5}};
    this.goal = null; this.pointer = new THREE.Vector2(9, 9); this.slow = 0;
    this.camera = new THREE.PerspectiveCamera(48, 1, .1, 260); this.above = new THREE.Scene(); this.below = new THREE.Scene(); this.below.fog = new THREE.FogExp2(0, .034);
    this.floor = -48; this.sky(); this.water(); this.backdrop(); this.lights(); this.reef(); this.school(); this.jellies(); this.giants(); this.motes(); this.hora('tarde', true);
  }

  /* ---------- Acima da água ---------- */
  sky() {
    const m = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,low,sunCol,sunDir;uniform float t,stars;${NOISE}
      void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(low,top,pow(smoothstep(0.,.62,h),.62));float s=max(dot(v,sunDir),0.);
      c+=sunCol*(pow(s,22.)*mix(.17,.07,stars)+pow(s,90.)*.3);
      vec2 q=v.xz/(v.y+.16);float cl=fbm(q*1.15+vec2(t*.012,t*.004));cl=smoothstep(.5,.86,cl)*smoothstep(.015,.2,v.y);float lit=fbm(q*1.15+sunDir.xz*.13+vec2(t*.012,t*.004));vec3 cc=mix(sunCol,mix(top,low,.45),smoothstep(.35,.8,lit));c=mix(c,cc,cl*mix(.78,.34,stars));
      float disk=smoothstep(.9972,.9979,s);vec3 side=normalize(cross(vec3(0,1,0),sunDir)),up=cross(sunDir,side);vec2 mp=vec2(dot(v,side),dot(v,up))*21.;float crater=mix(1.,.5+.62*fbm(mp*1.7+4.),step(.6,stars));c=mix(c,sunCol*crater*1.04,disk*(1.-cl*.55));
      vec2 g=vec2(atan(v.x,-v.z),v.y)*72.;vec2 id=floor(g);float r=hash(id);vec2 o=fract(g)-.5-(vec2(hash(id+3.),hash(id+7.))-.5)*.7;c+=stars*step(.86,r)*smoothstep(.13*r,.0,length(o))*(.55+.45*sin(t*(1.+r*3.)+r*40.))*(1.-cl)*smoothstep(.02,.2,v.y);
      gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`});
    this.above.add(new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), m));
    // Farol numa ilha pequena.
    const isle = new THREE.Group(), land = new THREE.IcosahedronGeometry(1, 4), p = land.attributes.position, r = rnd(5); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + .16 * Math.sin(x * 5 + z * 3) + .1 * Math.sin(y * 9 + x * 7); p.setXYZ(i, x * 7.4 * n, Math.max(-1, y * 2 * n), z * 4 * n); } land.computeVertexNormals();
    this.landMat = new THREE.MeshStandardMaterial({color: '#4d6a5a', roughness: 1, flatShading: true}); isle.add(new THREE.Mesh(land, this.landMat));
    const white = new THREE.MeshStandardMaterial({color: '#fff1de', roughness: .7}), red = new THREE.MeshStandardMaterial({color: '#c9504c', roughness: .7});
    for (let i = 0; i < 5; i++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(.62 - i * .065, .685 - i * .065, 1.12, 20), i % 2 ? red : white); seg.position.set(-1.4, 2.2 + i * 1.1, 0); isle.add(seg); }
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(.62, .5, .16, 20), red), roof = new THREE.Mesh(new THREE.ConeGeometry(.52, .66, 20), red); deck.position.set(-1.4, 7.25, 0); roof.position.set(-1.4, 8.3, 0); this.lamp = new THREE.Mesh(new THREE.CylinderGeometry(.33, .33, .7, 14), new THREE.MeshBasicMaterial({color: '#fff0b8'})); this.lamp.position.set(-1.4, 7.65, 0); isle.add(deck, roof, this.lamp);
    for (let i = 0; i < 9; i++) { const tree = new THREE.Mesh(new THREE.ConeGeometry(.42 + r() * .3, 1.2 + r(), 7), new THREE.MeshStandardMaterial({color: '#2f5d4d', roughness: 1, flatShading: true})); tree.position.set(.6 + r() * 4.6, 2 + r() * .3 - .1, (r() - .5) * 3); isle.add(tree); }
    const beam = new THREE.ConeGeometry(3.4, 46, 28, 1, true); beam.translate(0, -23, 0); beam.rotateZ(Math.PI / 2);
    this.beamMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {k: {value: 0}}, vertexShader: 'varying float x;void main(){x=abs(position.x)/46.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float x;uniform float k;void main(){gl_FragColor=vec4(1.,.93,.7,pow(max(1.-x,0.),2.2)*.24*k);}'});
    this.beam = new THREE.Mesh(beam, this.beamMat); this.beam.position.set(-1.4, 7.65, 0); isle.add(this.beam); this.isle = isle; this.above.add(isle);
    this.aboveSun = new THREE.DirectionalLight('#fff', 2.4); this.aboveSky = new THREE.HemisphereLight('#fff', '#345', 1.2); this.above.add(this.aboveSun, this.aboveSky);
  }
  water() {
    const g = new THREE.PlaneGeometry(1, 1, this.mobile ? 110 : 190, this.mobile ? 130 : 230); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    // Malha mais densa perto da câmera, aberta até o horizonte.
    for (let i = 0; i < p.count; i++) { const v = p.getZ(i) + .5, z = 7 - Math.pow(Math.max(0, 1 - v), 3.1) * 190; p.setXYZ(i, p.getX(i) * (26 + (7 - z) * 2.4), 0, z); }
    const vertex = `varying vec3 w;varying float crest;uniform float t;${WAVES}void main(){vec3 p=position;float far=smoothstep(90.,14.,-p.z);vec3 o=waves(p.xz,t);p+=o*vec3(1.,mix(.25,1.,far),1.);crest=o.y;w=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
    const normal = `vec3 ripple(vec2 p,float t,float far){float e=.05;vec2 q=p*.55;float a=fbm(q+vec2(t*.23,t*.16))+.55*fbm(q*2.6-vec2(t*.31,t*.2)),b=fbm(q+vec2(e,0)+vec2(t*.23,t*.16))+.55*fbm((q+vec2(e,0))*2.6-vec2(t*.31,t*.2)),c=fbm(q+vec2(0,e)+vec2(t*.23,t*.16))+.55*fbm((q+vec2(0,e))*2.6-vec2(t*.31,t*.2));return normalize(vec3((a-b)/e*.17*far,1.,(a-c)/e*.17*far));}`;
    const top = new THREE.ShaderMaterial({uniforms: this.u, vertexShader: vertex, fragmentShader: `varying vec3 w;varying float crest;uniform vec3 top,low,sunCol,sunDir,sea,deep;uniform float t;${NOISE}${normal}
      void main(){float dist=length(w-cameraPosition);float far=clamp(16./dist,.16,1.);vec3 base=normalize(cross(dFdx(w),dFdy(w)));if(base.y<0.)base=-base;vec3 r=ripple(w.xz,t,far);vec3 n=normalize(mix(vec3(0,1,0),base,.75)+vec3(r.x,0.,r.z));
      vec3 v=normalize(cameraPosition-w);float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);f=min(f,.86);vec3 rd=reflect(-v,n);rd.y=abs(rd.y);vec3 sky=mix(low,top,pow(smoothstep(0.,.62,rd.y),.62));
      float sss=pow(max(dot(v,-sunDir)*.5+.5,0.),2.)*max(crest+.1,0.);vec3 body=mix(deep,sea,.45+crest*.9)+sea*sss*1.6;vec3 c=mix(body,sky,f);
      vec3 h=normalize(sunDir+v);float s=max(dot(n,h),0.);c+=sunCol*(pow(s,420.)*2.6+pow(s,60.)*.22);
      float foam=smoothstep(.3,.52,crest+fbm(w.xz*2.4+t*.2)*.26-.06)*smoothstep(.42,.7,fbm(w.xz*5.+t*.12));c=mix(c,vec3(1.)*mix(.7,1.,low.r),foam*.75*far);
      c=mix(c,low,smoothstep(45.,175.,dist)*.8);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`});
    this.above.add(new THREE.Mesh(g, top));
    // A mesma superfície vista de dentro da água: o céu cabe num círculo de luz.
    const under = new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms: this.u, vertexShader: vertex, fragmentShader: `varying vec3 w;varying float crest;uniform vec3 low,sunCol,fog,sea;uniform float t,light;${NOISE}${normal}
      void main(){vec3 v=normalize(w-cameraPosition);vec3 n=ripple(w.xz*1.3,t,1.);float up=dot(v,normalize(vec3(n.x*1.5,1.,n.z*1.5)));float win=smoothstep(.5,.78,up);float net=caustic(w.xz*.42,t);vec3 c=mix(fog*1.25+sea*.16,mix(low,sunCol,.35),win)+sunCol*net*.34*(.35+up);
      float d=length(w-cameraPosition);c=mix(c,fog,1.-exp(-d*d*.0011));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`});
    this.ceiling = new THREE.Mesh(g, under); this.below.add(this.ceiling);
  }

  /* ---------- Dentro da água ---------- */
  backdrop() {
    const quad = new THREE.PlaneGeometry(2, 2), vertexShader = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,1.,1.);}';
    this.bg = new THREE.Mesh(quad, new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: this.u, vertexShader, fragmentShader: `varying vec2 v;uniform vec3 fog,sea,sunCol;uniform vec2 size;uniform float t,light,ray,horizon;${NOISE}
      void main(){float a=size.x/size.y;vec2 p=vec2((v.x-.5)*a,v.y-horizon);vec3 c=mix(fog*.62,fog,smoothstep(-.62,.12,p.y));c+=mix(fog,sea,.6)*light*.5*smoothstep(-.1,.95,p.y+.12*fbm(p*2.+t*.04));
      gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}`})); this.bg.frustumCulled = false; this.bg.renderOrder = -10; this.below.add(this.bg);
    // Raios de sol, por cima de tudo que está no fundo.
    this.rays = new THREE.Mesh(quad, new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u, vertexShader, fragmentShader: `varying vec2 v;uniform vec3 sunCol,sea;uniform vec2 size;uniform float t,ray,depth;${NOISE}
      void main(){float a=size.x/size.y;vec2 o=vec2(a*.27,1.32+depth*.04);vec2 p=vec2((v.x-.5)*a,v.y)-o;float g=atan(p.x,-p.y);float r=noise(vec2(g*13.+t*.09,t*.07))*noise(vec2(g*31.-t*.13,t*.1+4.));r=smoothstep(.2,.78,r);float fall=smoothstep(1.75,.25,length(p));gl_FragColor=vec4(mix(sea,sunCol,.6)*r*fall*fall*ray,1.);\n#include <colorspace_fragment>\n}`})); this.rays.frustumCulled = false; this.rays.renderOrder = 20; this.below.add(this.rays);
    // A lente meio dentro, meio fora da água: o corte segue uma onda, com a linha clara do menisco.
    this.target = new THREE.WebGLRenderTarget(2, 2, {samples: this.mobile ? 0 : 4, type: THREE.HalfFloatType}); this.split = new THREE.Scene();
    this.split.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({transparent: true, depthTest: false, uniforms: {...this.u, map: {value: this.target.texture}}, vertexShader, fragmentShader: `varying vec2 v;uniform sampler2D map;uniform vec2 size;uniform float t,line;uniform vec3 sunCol;
      void main(){float x=v.x*size.x/size.y;float y=line+(sin(x*5.2+t*.95)*.011+sin(x*11.7-t*1.4)*.005+sin(x*2.1-t*.5)*.012);float d=v.y-y;float px=1./size.y;float bend=exp(-max(d,0.)*70.);vec4 c=texture2D(map,vec2(v.x,v.y+bend*.02));float edge=smoothstep(-px,px,d);float rim=smoothstep(.0075,.0,abs(d-.003));vec3 k=mix(c.rgb,sunCol,rim*.42);if(edge<=0.)discard;gl_FragColor=vec4(k,edge);\n#include <colorspace_fragment>\n}`})));
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  lights() { this.sunLight = new THREE.DirectionalLight('#fff', 2.2); this.sunLight.position.set(5, 18, 6); this.hemi = new THREE.HemisphereLight('#bff', '#123', 1.5); this.headLight = new THREE.PointLight('#ffe9c4', 0, 26, 1.4); this.below.add(this.sunLight, this.hemi, this.headLight); }
  // Material comum com cáusticas projetadas de cima e, se for o caso, movimento no próprio vértice.
  wet(options, move = '') {
    const m = new THREE.MeshStandardMaterial({roughness: .82, metalness: 0, ...options}), u = this.u;
    m.onBeforeCompile = s => { s.uniforms.t = u.t; s.uniforms.light = u.light; s.uniforms.sunCol = u.sunCol;
      s.vertexShader = 'uniform float t;varying vec3 vw;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + move).replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvw=(modelMatrix*wp).xyz;');
      s.fragmentShader = `uniform float t,light;uniform vec3 sunCol;varying vec3 vw;${NOISE}\n` + s.fragmentShader.replace('#include <opaque_fragment>', 'vec3 wn=inverseTransformDirection(normal,viewMatrix);outgoingLight+=diffuseColor.rgb*sunCol*caustic(vw.xz*.62+vw.y*.12,t)*light*1.15*smoothstep(-.15,.8,wn.y);\n#include <opaque_fragment>'); };
    m.customProgramCacheKey = () => move; return m;
  }
  reef() {
    const r = rnd(42), dummy = new THREE.Object3D(), ledges = [];
    const bump = (x, y, z) => Math.sin(x * 1.7 + z) * .5 + Math.sin(y * 1.1 + x * .6) * .6 + Math.sin(z * 2.3 - y * .7) * .4 + Math.sin(x * 4.1 + y * 3.3) * .18;
    const stone = this.wet({vertexColors: true, flatShading: false, roughness: .96}), c = new THREE.Color();
    // Paredões e colunas de recife, dos dois lados, até o fundo.
    for (let i = 0; i < (this.mobile ? 12 : 20); i++) {
      const side = i % 2 ? 1 : -1, z = -9 - r() * 27, y = -5 - (i / 20) * 42 * (this.mobile ? 1.6 : 1), h = 7 + r() * 11, rad = 2 + r() * 2.7, x = side * ((this.mobile ? 3.6 : 8.6) + r() * 4 + (-z - 9) * (this.mobile ? .22 : .43)), g = new THREE.CylinderGeometry(rad * .72, rad * .5, h, 30, 34), p = g.attributes.position, col = [];
      for (let k = 0; k < p.count; k++) { const px = p.getX(k), py = p.getY(k), pz = p.getZ(k), n = bump(px * .9 + i * 7, py * .75, pz * .9), v = py / h + .5, shelf = 1 + .26 * Math.sin(v * 15 + i) + n * .25; p.setXYZ(k, px * shelf * (.75 + v * .5), py + n * .3, pz * shelf * (.75 + v * .5)); const moss = Math.max(0, Math.sin(px * 2.2 + py * 1.4 + i) * .5 + .3 + (v > .95 ? .5 : 0)); c.set('#5a6f78').lerp(new THREE.Color(i % 3 ? '#4f8f7c' : '#9c6f80'), Math.min(1, moss)).multiplyScalar(.72 + n * .22); col.push(c.r, c.g, c.b); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, stone); m.position.set(x, y - h / 2, z); m.rotation.y = r() * 6; this.below.add(m); ledges.push([x, y, z, rad]);
    }
    const bed = new THREE.PlaneGeometry(150, 90, 110, 70); bed.rotateX(-Math.PI / 2); const b = bed.attributes.position, bc = [];
    for (let k = 0; k < b.count; k++) { const x = b.getX(k), z = b.getZ(k), n = Math.sin(x * .23 + z * .1) * .7 + Math.sin(x * .09 - z * .3) * .8 + Math.sin(x * 1.9 + z * .8 + Math.sin(z * .5)) * .07; b.setY(k, n); c.set('#c9b48f').multiplyScalar(.8 + n * .13); bc.push(c.r, c.g, c.b); } bed.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); bed.computeVertexNormals(); const sand = new THREE.Mesh(bed, stone); sand.position.set(0, this.floor, -26); this.below.add(sand);
    // Algas gigantes: fitas com folhas, enraizadas nas pedras e na areia.
    const blade = new THREE.PlaneGeometry(1, 1, 2, 26); blade.translate(0, .5, 0); const bp = blade.attributes.position; for (let k = 0; k < bp.count; k++) { const v = bp.getY(k), e = bp.getX(k); bp.setX(k, e * (.55 + .45 * Math.abs(Math.sin(v * 24))) * (1 - v * .7)); bp.setZ(k, Math.abs(e) * .3); } blade.computeVertexNormals();
    const n = this.mobile ? 130 : 330, kelp = new THREE.InstancedMesh(blade, this.wet({color: '#fff', side: THREE.DoubleSide, roughness: .6}, 'float ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z;float q=uv.y*uv.y;transformed.x+=(sin(t*.9+ph+uv.y*3.2)*.9+sin(t*.37+ph)*.7)*q*2.2;transformed.z+=cos(t*.7+ph+uv.y*2.6)*q*1.6;'), n);
    for (let i = 0; i < n; i++) { const onLedge = i % 5 < 3, l = ledges[Math.floor(r() * ledges.length)], a = r() * 6.3, x = onLedge ? l[0] + Math.cos(a) * l[3] * .75 : (r() - .5) * 60, z = onLedge ? l[2] + Math.sin(a) * l[3] * .75 : -10 - r() * 34, y = onLedge ? l[1] - .4 : this.floor - .3; dummy.position.set(x, y, z); dummy.rotation.set(0, r() * 6, 0); const h = (onLedge ? 2 : 4) + r() * (onLedge ? 4.4 : 9); dummy.scale.set(.3 + r() * .42, h, 1); dummy.updateMatrix(); kelp.setMatrixAt(i, dummy.matrix); kelp.setColorAt(i, c.set(['#3f9a74', '#5fae6a', '#2d7f78', '#8aa65a', '#7d5fa8'][Math.floor(r() * 5)]).multiplyScalar(.7 + r() * .5)); } kelp.frustumCulled = false; this.below.add(kelp);
    // Corais ramificados.
    const branch = {pos: [], col: [], index: []}, grow = (o, d, len, rad, level) => { const e = o.clone().addScaledVector(d, len), seg = new THREE.CylinderGeometry(rad * .72, rad, len, 7, 1); seg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); seg.translate((o.x + e.x) / 2, (o.y + e.y) / 2, (o.z + e.z) / 2); const s = branch.pos.length / 3; branch.pos.push(...seg.attributes.position.array); for (let k = 0; k < seg.attributes.position.count; k++) { const w = .62 + (4 - level) * .13; branch.col.push(w, w, w); } branch.index.push(...[...seg.index.array].map(q => q + s)); if (level) for (let k = 0; k < 3; k++) grow(e, d.clone().add(new THREE.Vector3((r() - .5) * 1.5, .25, (r() - .5) * 1.5)).normalize(), len * .76, rad * .7, level - 1); };
    grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), .5, .11, 3); const cn = this.mobile ? 50 : 120, coral = new THREE.InstancedMesh(solid(branch), this.wet({vertexColors: true, roughness: .75}), cn);
    for (let i = 0; i < cn; i++) { const l = ledges[i % ledges.length], a = r() * 6.3, onLedge = i % 3, d = onLedge ? l[3] * (.3 + r() * .5) : 0; dummy.position.set(onLedge ? l[0] + Math.cos(a) * d : (r() - .5) * 44, onLedge ? l[1] - .2 : this.floor, onLedge ? l[2] + Math.sin(a) * d : -9 - r() * 22); dummy.rotation.set((r() - .5) * .4, r() * 6, (r() - .5) * .4); dummy.scale.setScalar(.6 + r() * 1.1); dummy.updateMatrix(); coral.setMatrixAt(i, dummy.matrix); coral.setColorAt(i, c.set(['#ff7f7a', '#ffb067', '#e58bd0', '#ffd36e', '#7ad7d0'][Math.floor(r() * 5)])); } coral.frustumCulled = false; this.below.add(coral);
  }
  school() {
    const back = rgb('#ffffff'), belly = [1.25, 1.2, 1.1], dark = [.55, .55, .6], profile = [[1, .02], [.88, .16], [.62, .33], [.3, .43], [-.05, .42], [-.42, .28], [-.76, .11], [-.95, .09]];
    const body = lathe(profile.map(([x, s]) => [x, s, s * .92, s * .42]), 10, (x, s) => s < -.35 ? belly : Math.abs(x - .28) < .09 || Math.abs(x + .28) < .09 ? dark : back);
    fin(body, [[-.9, 0, 0], [-1.5, .46, 0], [-1.32, 0, 0], [-1.5, -.46, 0]], [.9, .9, .9]); fin(body, [[.35, .4, 0], [-.05, .74, 0], [-.42, .52, 0], [-.45, .26, 0]], [.8, .8, .8]); fin(body, [[.2, -.12, .15], [-.22, -.4, .42], [-.18, -.06, .18]], [.9, .9, .9]); fin(body, [[.2, -.12, -.15], [-.22, -.4, -.42], [-.18, -.06, -.18]], [.9, .9, .9]);
    for (const z of [.145, -.145]) fin(body, Array.from({length: 7}, (_, i) => [.68 + Math.cos(i / 7 * 6.28) * .055, .07 + Math.sin(i / 7 * 6.28) * .055, z]), [.02, .03, .06]);
    this.schools = Array.from({length: 11}, (_, i) => ({n: this.mobile ? 9 : 17, seed: i * 1.7, y: -1.6 - i * 4.3, z: -7 - (i % 4) * 2.6, r: 7 + (i % 3) * 2.6, v: (i % 2 ? 1 : -1) * (.1 + (i % 3) * .022), color: ['#ffa84d', '#ffd76a', '#7fe0d6', '#ff7d70', '#d8a0ff', '#8fc2ff'][i % 6], size: .17 + (i % 3) * .055}));
    const total = this.schools.reduce((a, s) => a + s.n, 0), r = rnd(9); this.fish = new THREE.InstancedMesh(solid(body), this.wet({vertexColors: true, roughness: .38, metalness: .12, side: THREE.DoubleSide}, 'float fp=instanceMatrix[3].y*9.+instanceMatrix[3].z*5.;float k=smoothstep(.55,-1.4,position.x);transformed.z+=sin(t*11.+fp+position.x*2.7)*.27*k;'), total); this.fish.frustumCulled = false; this.fishes = []; const c = new THREE.Color();
    this.schools.forEach(s => { for (let i = 0; i < s.n; i++) { this.fish.setColorAt(this.fishes.length, c.set(s.color).offsetHSL((r() - .5) * .03, 0, (r() - .5) * .1)); this.fishes.push({s, o: new THREE.Vector3((r() - .5) * 3.2, (r() - .5) * 1.7, (r() - .5) * 2.2), p: r() * 6, push: new THREE.Vector3(), at: new THREE.Vector3(), k: .8 + r() * .5}); } }); this.below.add(this.fish);
  }
  jellies() {
    const bell = new THREE.SphereGeometry(1, 34, 18, 0, 6.2832, 0, 1.75), n = this.mobile ? 6 : 12, r = rnd(77), arms = {pos: [], col: [], index: []};
    for (let a = 0; a < 14; a++) { const q = a / 14 * 6.28, rad = a % 2 ? .82 : .34, w = a % 2 ? .016 : .07, len = a % 2 ? 4.4 : 2.7; for (let k = 0; k <= 22; k++) { const s = arms.pos.length / 3, y = -.1 - k / 22 * len; for (const e of [-1, 1]) { arms.pos.push(Math.cos(q) * rad - Math.sin(q) * w * e, y, Math.sin(q) * rad + Math.cos(q) * w * e); arms.col.push(1, 1, 1); } if (k) arms.index.push(s - 2, s - 1, s, s - 1, s + 1, s); } }
    const move = `vec3 p=position;float ph=instanceMatrix[3].x*2.+instanceMatrix[3].y;float beat=sin(t*2.1+ph);`, frag = (body) => `varying vec3 n,vv,tint;varying float yy;uniform float t;uniform vec3 fog;varying float fd;void main(){${body}float f=1.-exp(-fd*fd*.0009);gl_FragColor=vec4(mix(c,fog,f),a*(1.-f*.8));\n#include <colorspace_fragment>\n}`;
    const mk = (extra, body) => new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `varying vec3 n,vv,tint;varying float yy,fd;uniform float t;void main(){${move}${extra}yy=position.y;tint=instanceColor;vec4 m=modelViewMatrix*instanceMatrix*vec4(p,1.);n=normalize(normalMatrix*mat3(instanceMatrix)*normal);vv=normalize(-m.xyz);fd=-m.z;gl_Position=projectionMatrix*m;}`, fragmentShader: frag(body)});
    const top = new THREE.InstancedMesh(bell, mk('float rim=smoothstep(.6,-.2,p.y);p.xz*=1.+beat*.15*rim;p.y=p.y*(.82-beat*.09)+rim*beat*.05;p.y+=rim*sin(atan(position.z,position.x)*12.)*.035;', 'float e=1.-abs(dot(n,vv));vec3 c=tint*(.42+e*1.15)+vec3(1.)*pow(e,4.)*.5;float a=.24+pow(e,1.6)*.66;'), n);
    const low = new THREE.InstancedMesh(solid(arms), mk('float q=-p.y;p.x+=sin(t*1.7+q*1.5+ph+p.z*2.)*.13*q;p.z+=cos(t*1.4+q*1.3+ph)*.12*q;p.xz*=1.-beat*.07;', 'vec3 c=tint*1.05;float a=.62*smoothstep(-4.4,-.4,yy);'), n);
    this.jelly = Array.from({length: n}, (_, i) => ({x: (r() - .5) * (this.mobile ? 9 : 21), y: -17 - i / n * 29, z: -6 - r() * 9, s: .45 + r() * .6, p: r() * 6})); const c = new THREE.Color(); this.jelly.forEach((j, i) => { for (const m of [top, low]) m.setColorAt(i, c.set(['#e49bff', '#7ff0ea', '#ffa3cf', '#8fb0ff'][i % 4])); }); for (const m of [top, low]) { m.frustumCulled = false; m.renderOrder = 6; this.below.add(m); } this.jellyMeshes = [top, low];
  }
  giants() {
    const W = [[4.9, .05, .05, .05, -.05], [4.6, .5, .55, .6], [3.9, .92, 1.1, 1.12], [2.7, 1.2, 1.4, 1.42], [1.2, 1.25, 1.42, 1.45], [-.5, 1.05, 1.12, 1.15, .06], [-2.2, .74, .7, .72, .16], [-3.7, .42, .36, .36, .25], [-4.7, .2, .16, .17, .3], [-5.1, .1, .06, .1, .3]], blue = rgb('#3f7391'), pale = rgb('#cfe3e2');
    const body = lathe(W, 30, (x, s, j) => s < -.2 && x > -1.6 ? (j % 2 ? pale : pale.map(v => v * .82)) : blue.map(v => v * (1 + s * .12)));
    fin(body, [[-4.9, .3, 0], [-5.5, .34, 1], [-6.5, .4, 1.9], [-6, .3, .5], [-6, .3, -.5], [-6.5, .4, -1.9], [-5.5, .34, -1]], blue); for (const z of [1, -1]) { fin(body, [[2.3, -.75, z * 1.1], [1.2, -1.5, z * 2.3], [-.1, -2, z * 3], [.2, -1.4, z * 2.1], [1.1, -.85, z * 1.2]], blue.map(v => v * .85)); fin(body, Array.from({length: 9}, (_, i) => [3.75 + Math.cos(i / 9 * 6.28) * .09, -.12 + Math.sin(i / 9 * 6.28) * .09, z * 1.17]), [.01, .02, .04]); } fin(body, [[-2, .85, 0], [-2.8, 1.32, 0], [-3, .7, 0]], blue);
    this.whale = new THREE.Mesh(solid(body), this.wet({vertexColors: true, roughness: .55, side: THREE.DoubleSide}, 'float k=smoothstep(2.,-6.,position.x);transformed.y+=sin(t*1.25+position.x*.42)*.85*k*k;'));
    const wing = new THREE.PlaneGeometry(2.2, 4.4, 16, 30); wing.rotateX(-Math.PI / 2); const p = wing.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 1.1, z = p.getZ(i) / 2.2, a = Math.abs(z), w = Math.pow(Math.max(0, 1 - a), .8); p.setXYZ(i, x * w * 1.05 - a * a * .75 + .2, (1 - Math.abs(x)) * w * .2 * Math.pow(Math.max(0, 1 - a), 1.5), z * 2.4); } wing.computeVertexNormals(); this.manta = new THREE.Group(); this.manta.add(new THREE.Mesh(wing, this.wet({color: '#51639f', roughness: .5, side: THREE.DoubleSide}, 'float a=abs(position.z);transformed.y+=sin(t*1.7-a*.9)*a*a*.17;'))); const tail = new THREE.Mesh(new THREE.CylinderGeometry(.035, .008, 2.6, 6), this.wet({color: '#51639f'})); tail.rotation.z = Math.PI / 2; tail.position.x = -2; tail.rotation.x = Math.PI; this.manta.add(tail);
    const green = rgb('#8cc791'), t = new THREE.Group(), shell = new THREE.SphereGeometry(1, 28, 14, 0, 6.2832, 0, 1.62), sp = shell.attributes.position, sc = []; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), z = sp.getZ(i), y = sp.getY(i), q = Math.max(Math.abs(Math.sin(x * 4.6)), Math.abs(Math.sin(z * 4.6 + x * 1.2))) > .94 ? .5 : 1, base = rgb('#5f8f5a'); sc.push(...base.map(v => v * q * (.8 + y * .5))); sp.setXYZ(i, x * 1.12, y * .5, z * .86); } shell.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); shell.computeVertexNormals(); t.add(new THREE.Mesh(shell, this.wet({vertexColors: true, roughness: .5, side: THREE.DoubleSide})));
    const head = new THREE.Mesh(new THREE.SphereGeometry(.27, 16, 12), this.wet({color: '#9ccf9a'})); for (const z of [.2, -.2]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), new THREE.MeshBasicMaterial({color: '#0a1c1c'})); eye.position.set(.14, .07, z); head.add(eye); } head.scale.set(1.3, .9, .9); head.position.set(1.36, .02, 0); t.add(head); this.flippers = []; for (const [x, z, s] of [[.65, .6, 1], [.65, -.6, 1], [-.8, .5, .5], [-.8, -.5, .5]]) { const pivot = new THREE.Group(), f = fin({pos: [], col: [], index: []}, [[.22, 0, 0], [.1, 0, .6], [-.5, 0, 1.4], [-.62, 0, 1.3], [-.28, 0, .5], [-.2, 0, 0]], green); f.pos = f.pos.map((v, i) => i % 3 === 2 && z < 0 ? -v : v); const m = new THREE.Mesh(solid(f), this.wet({vertexColors: true, side: THREE.DoubleSide})); m.scale.setScalar(s); pivot.position.set(x, 0, z); pivot.add(m); pivot.side = Math.sign(z) * (s === 1 ? 1 : -.6); this.flippers.push(pivot); t.add(pivot); } this.turtle = t;
    this.big = [{o: this.turtle, y: -4.2, z: -8.5, s: .62, pace: 44, dir: 1, off: .3, wide: 11}, {o: this.whale, y: -14.5, z: -21, s: 1.5, pace: 66, dir: -1, off: .3, wide: 25}, {o: this.manta, y: -25, z: -10, s: .95, pace: 36, dir: 1, off: .55, wide: 13}]; this.big.forEach(g => { g.o.scale.setScalar(g.s); this.below.add(g.o); });
  }
  motes() {
    const n = this.mobile ? 340 : 900, r = rnd(3), a = new Float32Array(n * 3), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a.set([(r() - .5) * 34, r() * 22, -1.5 - r() * 20], i * 3); k.set([r(), i % 9 ? 0 : 1], i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 2));
    // Um único bloco de partículas acompanha a câmera e se repete: plâncton descendo, bolhas subindo.
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {...this.u, px: {value: 1}}, vertexShader: 'attribute vec2 k;varying float b,a;uniform float t,px;void main(){vec3 p=position;p.y+=t*(k.y>.5?1.1+k.x:-.12);p.y=mod(p.y-cameraPosition.y+11.,22.)-11.+cameraPosition.y;p.x+=sin(t*(.5+k.x)+k.x*40.)*.32;vec4 m=viewMatrix*vec4(p,1.);b=k.y;a=smoothstep(22.,4.,-m.z)*step(p.y,-.15)*(.55+.45*sin(t*1.7+k.x*60.));gl_Position=projectionMatrix*m;gl_PointSize=px*(b>.5?.06+k.x*.1:.02+k.x*.03)/-m.z;}', fragmentShader: 'varying float b,a;uniform vec3 sunCol;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;float s=b>.5?smoothstep(.62,.95,d)*smoothstep(1.,.93,d)*.9+.08+smoothstep(.24,.0,length(q+vec2(.17,.17)))*.9:pow(1.-d,2.)*.75;gl_FragColor=vec4(mix(vec3(.85,1.,.98),sunCol,.3),s*(b>.5?1.:a)*max(a,.5*b));}'})); this.dust.frustumCulled = false; this.dust.renderOrder = 10; this.below.add(this.dust);
  }

  /* ---------- Controle ---------- */
  hora(name, now) { const s = SKIES[name] || SKIES.tarde; this.goal = {top: new THREE.Color(s.top), low: new THREE.Color(s.low), sunCol: new THREE.Color(s.sun), sea: new THREE.Color(s.sea), deep: new THREE.Color(s.deep), stars: s.stars, at: s.at}; if (now) this.blend(1); }
  blend(k) { const g = this.goal, u = this.u; for (const n of ['top', 'low', 'sunCol', 'sea', 'deep']) u[n].value.lerp(g[n], k); u.stars.value += (g.stars - u.stars.value) * k; this.at ||= [...g.at]; this.at = this.at.map((v, i) => v + (g.at[i] - v) * k); }
  resize(w, h) { this.w = w; this.h = h; this.renderer.setPixelRatio(this.quality); this.renderer.setSize(w, h, false); this.u.size.value.set(w, h); this.camera.aspect = w / h; this.target.setSize(w * this.quality, h * this.quality); }
  /* line: posição da linha da água na tela, em px; progress: 0 na superfície, 1 no fundo. */
  render(time, dt, line, progress, scrolled) {
    const {u, camera, h, w} = this, cam = camera; u.t.value = time; this.blend(Math.min(1, dt * 2.4));
    const y = 1 - line / h, dive = Math.min(1, scrolled / (h * .7)), smooth = dive * dive * (3 - 2 * dive); u.line.value = y; u.depth.value = scrolled / h; u.light.value = Math.exp(-progress * 4.6); u.ray.value = Math.max(0, (1 - progress * 1.75)) * .85 * (1 - u.stars.value * .45);
    const step = progress * (DEPTHS.length - 1), i = Math.min(DEPTHS.length - 2, Math.floor(step)); u.fog.value.copy(DEPTHS[i]).lerp(DEPTHS[i + 1], step - i); u.fog.value.lerp(u.deep.value, Math.max(0, 1 - progress * 5) * .85); this.below.fog.color.copy(u.fog.value);
    // A projeção é deslocada para o horizonte ficar onde a página espera.
    const aim = at => { cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] = -(at * 2 - 1); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); };
    const sway = Math.sin(time * .23) * .3, horizon = Math.min(y, .98) * (1 - smooth) + .5 * smooth; u.horizon.value = horizon;
    cam.fov = 48; cam.position.set(sway + (this.pointer.x > 2 ? 0 : this.pointer.x * .35), -.55 - progress * (-this.floor - 4.2), 7); cam.rotation.set(0, 0, 0); aim(horizon); cam.updateMatrixWorld();
    this.ceiling.visible = progress < .3; this.move(time, dt, cam);
    const r = this.renderer; r.setRenderTarget(null); r.clear(); r.render(this.below, cam);
    if (y < 1.05 && y > 0) {
      cam.fov = w < 760 ? 50 : 30; const lift = y + .05, tan = Math.tan(cam.fov * Math.PI / 360), sx = (this.at[0] * (w < 760 ? .82 : 1)) * 2 * tan * cam.aspect, sy = this.at[1] * (w < 760 ? .74 : 1) * (1 - lift) * 2 * tan * 1.3; u.sunDir.value.set(sx, Math.max(.02, sy), -1).normalize();
      cam.position.set(sway, 1.9, 7); aim(lift); cam.updateMatrixWorld(); this.isle.position.set(w < 760 ? 9 : 20, -.7, w < 760 ? -58 : -94); this.beam.rotation.y = time * .42; this.beamMat.uniforms.k.value = Math.min(1, u.stars.value * 1.8); this.aboveSun.position.copy(u.sunDir.value).multiplyScalar(40).setZ(12); this.aboveSun.color.copy(u.sunCol.value); this.aboveSun.intensity = 2.3 - u.stars.value * 1.5; this.aboveSky.color.copy(u.low.value); this.aboveSky.groundColor.copy(u.deep.value);
      r.setRenderTarget(this.target); r.clear(); r.render(this.above, cam); r.setRenderTarget(null); r.render(this.split, this.flat);
    }
    // Se o aparelho não acompanha, a nitidez baixa antes da animação travar.
    this.slow = this.slow * .97 + (dt > .027 ? .03 : 0); this.age = (this.age || 0) + dt; if (this.age < 4) this.slow = 0; if (this.slow > .6 && this.quality > (this.mobile ? .65 : .9)) { this.quality *= .8; this.slow = 0; this.resize(w, h); }
  }
  move(t, dt, cam) {
    const u = this.u, light = u.light.value; this.sunLight.intensity = .5 + light * 2.4; this.sunLight.color.copy(u.sunCol.value); this.hemi.intensity = 1 + light * 1.2; this.hemi.color.copy(u.fog.value).lerp(new THREE.Color('#c8fff6'), .55); this.hemi.groundColor.copy(u.fog.value); this.headLight.position.set(cam.position.x, cam.position.y + .6, 2.4); this.headLight.intensity = (1 - light) * 34;
    const d = this.dummy ||= new THREE.Object3D(), next = this.next ||= new THREE.Vector3(), mouse = this.mouse ||= new THREE.Vector3(), tan = Math.tan(cam.fov * Math.PI / 360);
    this.fishes.forEach((f, i) => { const {s} = f, q = t * s.v + s.seed, path = (a, o) => o.set(Math.sin(a) * s.r * (this.mobile ? .6 : 1) + Math.sin(a * 2.3) * 1.6, s.y + Math.sin(a * 1.7 + s.seed) * 1.1, s.z + Math.cos(a) * 3.4); path(q, next); const w = Math.sin(t * 1.1 + f.p) * .22; next.addScaledVector(f.o, 1 + Math.sin(t * .3 + s.seed) * .25); next.x += w; next.y += Math.cos(t * .9 + f.p) * .15;
      const z = cam.position.z - next.z; if (this.pointer.x < 2) { mouse.set(cam.position.x + this.pointer.x * tan * cam.aspect * z, cam.position.y + (this.pointer.y - (u.horizon.value * 2 - 1)) * tan * z, next.z); const dx = next.x + f.push.x - mouse.x, dy = next.y + f.push.y - mouse.y, l = Math.hypot(dx, dy) || 1; if (l < 2.6) { f.push.x += dx / l * (2.6 - l) * dt * 5; f.push.y += dy / l * (2.6 - l) * dt * 4; } } f.push.multiplyScalar(1 - Math.min(1, dt * 1.3)); next.add(f.push); next.y = Math.min(next.y, -.5);
      const vx = (next.x - f.at.x) / (dt || .016), vy = (next.y - f.at.y) / (dt || .016), vz = (next.z - f.at.z) / (dt || .016); f.at.copy(next); d.position.copy(next); const yaw = Math.atan2(-vz, vx); if (f.yaw === undefined) f.yaw = yaw; f.yaw += Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) * Math.min(1, dt * 5); d.rotation.set(0, f.yaw, Math.max(-.5, Math.min(.5, Math.atan2(vy, Math.hypot(vx, vz) + .3)))); d.scale.setScalar(s.size * f.k * (this.mobile ? .85 : 1)); d.updateMatrix(); this.fish.setMatrixAt(i, d.matrix); }); this.fish.instanceMatrix.needsUpdate = true;
    this.jelly.forEach((j, i) => { d.position.set(j.x + Math.sin(t * .17 + j.p) * 1.2, j.y + Math.sin(t * .33 + j.p) * 1.3 + Math.sin(t * 2.1 + j.p) * .06, j.z); d.rotation.set(Math.sin(t * .4 + j.p) * .2, t * .1 + j.p, Math.cos(t * .33 + j.p) * .22); d.scale.setScalar(j.s); d.updateMatrix(); this.jellyMeshes.forEach(m => { m.setMatrixAt(i, d.matrix); m.instanceMatrix.needsUpdate = true; }); });
    for (const g of this.big) { const q = (t / g.pace + g.off) % 1; g.o.visible = Math.abs(cam.position.y - g.y) < 15; g.o.position.set((q * 2 - 1) * g.wide * g.dir, g.y + Math.sin(t * .4 + g.off * 9) * .7, g.z + Math.sin(q * Math.PI) * 2); g.o.rotation.set(Math.sin(t * .5) * .08, (g.dir > 0 ? 0 : Math.PI) - Math.cos(q * Math.PI) * .35 * g.dir, Math.cos(t * .4 + g.off * 9) * .08); }
    this.flippers.forEach(f => { f.rotation.x = Math.sin(t * 1.8) * .55 * f.side; f.rotation.y = Math.cos(t * 1.8) * .25 * f.side; }); this.dust.material.uniforms.px.value = this.h * this.quality * 1.1;
  }
}

/* ---------- A sereia em relevo ----------
   A arte original ganha volume: a espessura nasce da silhueta, e frente e verso formam um corpo que gira. */
export class Sereia {
  constructor(canvas, image) {
    this.renderer = new THREE.WebGLRenderer({canvas, alpha: true, antialias: true, premultipliedAlpha: true}); this.renderer.setClearColor(0, 0); this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(30, 1, 10, 6000);
    const iw = image.naturalWidth, ih = image.naturalHeight, w = 384, h = Math.round(w * ih / iw), c = document.createElement('canvas'); this.ratio = ih / iw; c.width = w; c.height = h; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(image, 0, 0, w, h); const src = x.getImageData(0, 0, w, h).data;
    // Distância até a borda, suavizada: miolo alto, contorno baixo. Um pouco do claro-escuro vira detalhe.
    let d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = src[i * 4 + 3] > 120 ? 99 : 0; for (let y = 1; y < h; y++) for (let q = 1; q < w; q++) { const i = y * w + q; d[i] = Math.min(d[i], d[i - 1] + 1, d[i - w] + 1); } for (let y = h - 2; y >= 0; y--) for (let q = w - 2; q >= 0; q--) { const i = y * w + q; d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1); }
    for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(Math.min(1, d[i] / 17)); const blur = (a, rad) => { for (const [sx, sy] of [[1, 0], [0, 1]]) { const o = new Float32Array(a.length); for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) { let s = 0, n = 0; for (let k = -rad; k <= rad; k++) { const X = q + k * sx, Y = y + k * sy; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += a[Y * w + X]; n++; } } o[y * w + q] = s / n; } a = o; } return a; }; d = blur(blur(d, 4), 3);
    let lum = new Float32Array(w * h); for (let i = 0; i < lum.length; i++) lum[i] = src[i * 4 + 3] > 120 ? (src[i * 4] * .3 + src[i * 4 + 1] * .59 + src[i * 4 + 2] * .11) / 255 : .5; const soft = blur(lum, 5); lum = blur(lum, 1); const data = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) { const i = y * w + q, o = ((h - 1 - y) * w + q) * 4; data[o] = d[i] * 255; data[o + 1] = Math.max(0, Math.min(255, 128 + (lum[i] - soft[i]) * 260)); data[o + 3] = 255; }
    const depth = new THREE.DataTexture(data, w, h); depth.minFilter = depth.magFilter = THREE.LinearFilter; depth.needsUpdate = true; const map = new THREE.Texture(image); map.colorSpace = THREE.NoColorSpace; map.anisotropy = 8; map.needsUpdate = true;
    this.u = {t: {value: 0}, map: {value: map}, depth: {value: depth}, power: {value: 1}, size: {value: new THREE.Vector2()}, flip: {value: 1}, water: {value: new THREE.Color('#1c6a7a')}, sun: {value: new THREE.Color('#fff')}, wet: {value: 1}, light: {value: 1}, turn: {value: 0}, px: {value: new THREE.Vector2(1.6 / w, 1.6 / h)}};
    const vertexShader = `varying vec2 v;varying vec3 vp;uniform float t,power,flip;uniform vec2 size;uniform sampler2D depth;
      void main(){v=uv;float tail=1.-uv.x;float k=pow(tail,1.55);vec3 p=vec3((uv.x-.5)*size.x,(uv.y-.5)*size.y,0.);float d=texture2D(depth,uv).r;p.z=d*size.y*.23*flip;
      float a=t*4.6-tail*4.2;float lift=sin(a)*size.y*.25*power*k;float bend=cos(a)*.5*power*k;p.y+=lift;p.x+=bend*(uv.y-.5)*size.y*.42;
      p.z+=sin(a-.7)*size.x*.05*power*k+sin(t*2.6+uv.x*11.+uv.y*5.)*size.y*.035*smoothstep(.55,.95,uv.y)*smoothstep(.35,.5,uv.x);
      float arm=smoothstep(.8,1.,uv.x)*smoothstep(.62,.2,uv.y);p.y+=sin(t*2.3)*size.y*.05*arm;vec4 m=modelViewMatrix*vec4(p,1.);vp=m.xyz;gl_Position=projectionMatrix*m;}`;
    const fragmentShader = `varying vec2 v;varying vec3 vp;uniform sampler2D map,depth;uniform float t,flip,wet,light,turn;uniform vec3 water,sun;uniform vec2 px;${NOISE}
      float hgt(vec2 q){vec4 d=texture2D(depth,q);return d.r*1.5+(d.g-.5)*.8;}
      void main(){vec4 c=texture2D(map,v);if(c.a<.02)discard;vec3 n=normalize(vec3(hgt(v-vec2(px.x,0.))-hgt(v+vec2(px.x,0.)),hgt(v-vec2(0.,px.y))-hgt(v+vec2(0.,px.y)),.34));float s=sin(turn),k=cos(turn);n=vec3(n.x*k+n.z*flip*s,n.y,-n.x*s+n.z*flip*k);if(n.z<0.)n.z=-n.z*.3;
      vec3 l=normalize(vec3(.35,.85,.55));float dif=max(dot(n,l),0.),rim=pow(1.-clamp(n.z,0.,1.),2.4);vec3 h=normalize(l+vec3(0,0,1));float sp=pow(max(dot(n,h),0.),42.);float tail=smoothstep(.62,.4,v.x);
      vec3 o=c.rgb*(.62+dif*.62)+sun*sp*(.16+tail*.5)*(.4+c.g);o+=mix(sun,water,.35)*rim*.36;
      float cau=caustic(vec2(vp.x,vp.y)*.0125+vec2(0.,t*.25),t*1.3);o+=c.rgb*sun*cau*.62*wet*light*smoothstep(-.1,.7,n.y);
      float glow=tail*(1.-light)*wet;o+=vec3(.35,1.,.88)*glow*pow(max(0.,sin(v.x*70.+t*3.)*sin(v.y*60.-t*2.)),3.)*.75;o=mix(o,o*mix(vec3(1.),water*2.3+.28,.5),wet*.5);gl_FragColor=vec4(o*c.a,c.a);}`;
    this.body = new THREE.Group(); for (const flip of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 150, 56), new THREE.ShaderMaterial({uniforms: {...this.u, flip: {value: flip}}, vertexShader, fragmentShader, transparent: true, side: flip > 0 ? THREE.FrontSide : THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor})); m.frustumCulled = false; this.body.add(m); } this.scene.add(this.body); this.yaw = 0;
  }
  resize(w, h) { this.w = w; this.h = h; this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 760 ? 1.25 : 1.75)); this.renderer.setSize(w, h, false); const dist = 1300; this.camera.fov = Math.atan(h / 2 / dist) * 360 / Math.PI; this.camera.aspect = w / h; this.camera.position.z = dist; this.camera.updateProjectionMatrix(); }
  /* face vai de 1 (direita) a -1 (esquerda) passando pela volta completa; cut limita a altura visível no salto. */
  render({x, y, angle, face, t, power, width, cut = null, wet = 1, light = 1, water, sun, roll = 0}) {
    const u = this.u; u.t.value = t; u.power.value = power; u.size.value.set(width, width * this.ratio); u.wet.value = wet; u.light.value = light; if (water) u.water.value.copy(water); if (sun) u.sun.value.copy(sun);
    const yaw = Math.acos(Math.max(-1, Math.min(1, face))) + Math.sin(t * .7) * .16; u.turn.value = yaw; this.body.position.set(x - this.w / 2, this.h / 2 - y, 0); this.body.rotation.set(0, 0, 0); this.body.rotation.order = 'ZYX'; this.body.rotation.z = -angle * (Math.cos(yaw) >= 0 ? 1 : -1); this.body.rotation.y = yaw; this.body.rotation.x = roll + Math.sin(t * .9) * .1;
    const r = this.renderer; r.setScissorTest(false); r.clear(); if (cut !== null) { r.setScissor(0, Math.max(0, this.h - cut), this.w, Math.max(0, cut)); r.setScissorTest(cut > 0); if (cut <= 0) return; } r.render(this.scene, this.camera);
  }
}
window.BeOceano = {Oceano, Sereia};

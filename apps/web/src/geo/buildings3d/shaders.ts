/** GLSL für Gebäude (prozedurale Fassaden/Dächer), Schatten, Umgebung. Koordinaten: lokale Meter (x Ost, y Nord, z oben). */
export const WALL_VERT = /* glsl */`
attribute vec4 aWall; attribute vec4 aInfo; attribute vec4 aMat; attribute vec3 aColor;
varying vec3 vN; varying vec4 vWall; varying vec4 vInfo; varying vec4 vMat; varying vec3 vCol; varying vec3 vPos;
void main(){ vN = normal; vWall = aWall; vInfo = aInfo; vMat = aMat; vCol = aColor; vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

export const WALL_FRAG = /* glsl */`
precision highp float;
varying vec3 vN; varying vec4 vWall; varying vec4 vInfo; varying vec4 vMat; varying vec3 vCol; varying vec3 vPos;
uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunStrength; uniform vec3 uSky; uniform vec3 uGround;
uniform float uNight; uniform float uForceLit; uniform vec3 uTint; uniform float uSat; uniform float uPoster; uniform float uAmbientScale;
uniform vec3 uGlassDay; uniform vec3 uLitA; uniform vec3 uLitB; uniform float uDetail; uniform float uBright; uniform float uMatRemap[6];

float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float rect(vec2 p, vec2 lo, vec2 hi, vec2 aa){ vec2 a = smoothstep(lo - aa, lo + aa, p) * (1.0 - smoothstep(hi - aa, hi + aa, p)); return a.x * a.y; }

// Fensteröffnung (Anteil an Achse/Geschoss) je Stil: x0,x1,y0,y1
vec4 windowRect(float style, float fl, bool shopFloor, bool balconyBay){
  if (shopFloor) return vec4(0.06, 0.94, 0.12, 0.8);
  if (style > 3.5) return vec4(0.38, 0.62, 0.2, 0.88);
  if (style > 2.5) return vec4(0.1, 0.9, 0.62, 0.88);
  if (balconyBay) return vec4(0.28, 0.72, 0.04, 0.84);
  if (style > 1.5) return vec4(0.05, 0.95, 0.3, 0.76);
  if (style > 0.5) return vec4(0.18, 0.82, 0.3, 0.82);
  return vec4(0.3, 0.7, 0.3, 0.82);
}

vec3 wallSurface(out vec3 emis){
  emis = vec3(0.0);
  float floors = vInfo.x, floorH = vInfo.y, bayW = vInfo.z, seed = vInfo.w;
  float u = vWall.x, v = vWall.y, len = max(vWall.z, 0.2), doorU = vWall.w;
  int mat = int(vMat.y + 0.5); mat = int(uMatRemap[mat] + 0.5);
  float flags = vMat.w; bool shop = mod(flags, 2.0) >= 1.0; bool balc = mod(floor(flags / 2.0), 2.0) >= 1.0; bool blank = mod(floor(flags / 4.0), 2.0) >= 1.0;
  float style = vMat.z;
  float nb = max(1.0, floor(len / bayW + 0.5)); float bw = len / nb;
  float bu = u / bw; float bay = floor(bu); float fu = bu - bay;
  float fl = floor(v / floorH + 0.0001); float fv = v / floorH - fl;
  float pxU = fwidth(u), pxV = fwidth(v);
  float aa = clamp(pxU / bw, 0.004, 0.25), aav = clamp(pxV / floorH, 0.004, 0.25);
  vec3 base = vCol; bool detail = uDetail > 0.5;

  // Materialstruktur
  if (detail){
    if (mat == 1){ float row = v / 0.12; float ri = floor(row); float cu = u / 0.26 + 0.5 * mod(ri, 2.0);
      float mort = max(step(fract(row), 0.14), step(fract(cu), 0.06)); float tone = h21(vec2(floor(cu), ri));
      vec3 b = base * (0.8 + 0.32 * tone); b = mix(b, vec3(0.74, 0.7, 0.64), mort * 0.85);
      base = mix(base * 0.92, b, 1.0 - smoothstep(0.08, 0.4, pxV / 0.12)); }
    else if (mat == 0){ base *= 0.95 + 0.08 * h21(floor(vec2(u, v) * 5.0)); }
    else if (mat == 2){ float jx = step(fract(u / 3.0), 0.012); float jy = step(fract(v / 3.0), 0.012); base *= (0.93 + 0.1 * h21(floor(vec2(u, v) * 3.0))) * (1.0 - 0.18 * max(jx, jy)); }
    else if (mat == 4){ float pl = fract(u / 0.16); base *= (0.86 + 0.22 * h21(vec2(floor(u / 0.16), floor(v * 1.5)))) * (1.0 - 0.3 * step(pl, 0.07)); }
    else if (mat == 5){ base *= 0.88 + 0.14 * sin(u * 26.0) * (1.0 - smoothstep(0.1, 0.5, pxU * 10.0)); }
  }
  // Sockel und Geschossbänder
  float plinth = 1.0 - smoothstep(0.55, 0.75, v); base = mix(base, base * 0.68, plinth * (mat == 1 || mat == 0 ? 1.0 : 0.4));
  float slab = (1.0 - smoothstep(0.0, 0.05 + aav, fv)) * step(0.5, fl);
  base *= 1.0 - 0.14 * slab * (mat == 3 ? 0.4 : 1.0);

  if (blank) return base;

  // Fenster
  bool shopFloor = shop && fl < 0.5; bool balcBay = balc && fl > 0.5 && mod(bay, 2.0) > 0.5;
  vec4 wr = windowRect(style, fl, shopFloor, balcBay);
  float inDoorBay = doorU >= 0.0 ? step(abs(u - doorU), 1.25) : 0.0;
  float winOn = 1.0 - (fl < 0.5 && inDoorBay > 0.5 ? 1.0 : 0.0);
  float sillT = 0.045;
  float outer = rect(vec2(fu, fv), vec2(wr.x - 0.04, wr.z - 0.02), vec2(wr.y + 0.04, wr.w + 0.02), vec2(aa, aav) * 1.0);
  float inner = rect(vec2(fu, fv), vec2(wr.x, wr.z), vec2(wr.y, wr.w), vec2(aa, aav));
  if (style > 3.5){ // Spitzbogen
    float cx = abs(fu - 0.5); float top = wr.w - 0.18; float arch = step(fv, top) + step(top, fv) * step(cx, 0.12 * sqrt(max(0.0, 1.0 - pow((fv - top) / 0.18, 2.0))));
    inner *= clamp(arch, 0.0, 1.0); }
  if (mat == 3 && !shopFloor){ // Vorhangfassade: Brüstung und Pfosten
    inner = rect(vec2(fu, fv), vec2(0.02, 0.2), vec2(0.98, 0.96), vec2(aa, aav)); outer = rect(vec2(fu, fv), vec2(0.0, 0.17), vec2(1.0, 0.98), vec2(aa, aav)); }
  inner *= winOn; outer *= winOn;
  float mid = (style > 0.5 && style < 1.5 && !shopFloor) ? (1.0 - smoothstep(0.0, 0.03 + aa, abs(fu - 0.5) - 0.012)) : 0.0; // Sprosse
  if (mat == 3) mid = 1.0 - smoothstep(0.0, 0.03 + aa, abs(fu - 0.5) - 0.01);

  // Glas: Himmelsspiegelung, Vorhänge, nachts beleuchtete Fenster
  float rnd = h21(vec2(bay * 7.13 + seed * 131.0, fl * 3.71 + seed * 17.0));
  float rnd2 = h21(vec2(bay * 1.31 + seed * 9.0, fl * 5.2 + 2.0));
  float nightEff = max(uNight, uForceLit);
  float pLit = 0.28 + 0.4 * fract(seed * 7.3);
  float lit = step(rnd, pLit) * nightEff;
  vec3 glass = mix(uGlassDay * 0.5, uSky * 0.95, 0.3 + 0.45 * fv + 0.1 * rnd2);
  glass = mix(glass, vec3(0.72, 0.68, 0.6), 0.45 * step(0.78, rnd2) * (1.0 - nightEff));
  float glint = clamp(dot(normalize(vN), uSunDir), 0.0, 1.0); glass += uSunColor * 0.18 * pow(glint, 3.0) * uSunStrength;
  vec3 litCol = mix(uLitA, uLitB, rnd2) * (0.85 + 0.5 * rnd);
  glass = mix(glass, litCol, lit);
  vec3 frameCol = (mat == 1 || mat == 4) ? vec3(0.9, 0.88, 0.82) : (mat == 3 || mat == 5 ? vec3(0.22, 0.24, 0.27) : vec3(0.95, 0.94, 0.9));
  if (!detail) { frameCol = base * 0.9; }
  vec3 col = base;
  col = mix(col, frameCol, clamp(outer - inner, 0.0, 1.0));
  // Fensterbank
  float sill = rect(vec2(fu, fv), vec2(wr.x - 0.08, wr.z - 0.07), vec2(wr.y + 0.08, wr.z - 0.01), vec2(aa, aav)) * winOn * (detail && !shopFloor ? 1.0 : 0.0);
  col = mix(col, base * 1.25 + 0.05, sill * 0.8);
  col = mix(col, glass, inner);
  col = mix(col, frameCol, inner * mid * (detail ? 1.0 : 0.0));
  emis += litCol * lit * inner * 0.9;

  // Balkon (Andeutung ohne Geometrie ab LOD 1; echte Platten bei LOD 0)
  if (balcBay && uDetail < 0.9){ float s = rect(vec2(fu, fv), vec2(0.12, 0.0), vec2(0.88, 0.07), vec2(aa, aav)); col = mix(col, vec3(0.55, 0.55, 0.53), s);
    float rail = rect(vec2(fu, fv), vec2(0.12, 0.07), vec2(0.88, 0.32), vec2(aa, aav)) * step(0.5, fract(fu * 9.0)); col = mix(col, vec3(0.2, 0.22, 0.24), rail * 0.8); }

  // Eingang
  if (doorU >= 0.0 && v < 2.5){
    float du = abs(u - doorU);
    float frameM = step(du, 0.72) * step(v, 2.3); float doorM = step(du, 0.56) * step(v, 2.12);
    vec3 doorCol = (mat == 3 || shop) ? vec3(0.18, 0.2, 0.22) : (mat == 5 ? vec3(0.3, 0.32, 0.34) : vec3(0.36, 0.22, 0.12));
    float pane = doorM * step(1.1, v) * step(v, 2.0) * step(du, 0.4);
    vec3 paneCol = mix(uGlassDay * 0.45, litCol, nightEff * 0.8);
    col = mix(col, vec3(0.9, 0.88, 0.82), frameM); col = mix(col, doorCol, doorM); col = mix(col, paneCol, pane);
    emis += litCol * pane * nightEff * 0.8;
    col = mix(col, vec3(0.6, 0.58, 0.55), step(v, 0.2) * step(du, 0.9)); // Schwelle
  }
  return col;
}

vec3 roofSurface(out vec3 emis){
  emis = vec3(0.0); vec3 n = normalize(vN); vec2 p = vWall.xy; int rm = int(vMat.y + 0.5); vec3 base = vCol;
  float fw = fwidth(p.x) + fwidth(p.y);
  float flatness = smoothstep(0.96, 0.99, n.z);
  vec3 pat = base * (0.97 + 0.06 * h21(floor(p * 0.9))) * (1.0 - 0.08 * step(0.94, h21(floor(p * 0.35))));
  if (flatness < 0.99 && uDetail > 0.1){
    vec2 dir = normalize(n.xy + vec2(1e-5)); float s = dot(p, dir); float t = dot(p, vec2(-dir.y, dir.x));
    float rowH = rm == 1 ? 0.2 : 0.34; float row = s / rowH; float ri = floor(row);
    vec3 r;
    if (rm == 2){ r = base * (0.85 + 0.18 * (1.0 - smoothstep(0.0, 0.1, abs(fract(t / 0.55) - 0.5) - 0.44))); }
    else { float cu = t / (rm == 1 ? 0.18 : 0.22) + 0.5 * mod(ri, 2.0); float tone = h21(vec2(floor(cu), ri)); r = base * (0.78 + 0.36 * tone) * (0.82 + 0.18 * smoothstep(0.0, 0.2, fract(row))); }
    float fade = 1.0 - smoothstep(0.05, 0.3, fw / rowH);
    pat = mix(mix(pat, base, flatness), mix(base * 0.95, r, fade), 1.0 - flatness);
  }
  return pat;
}

void main(){
  vec3 emis; float surf = vMat.x; vec3 alb;
  if (surf < 0.5) alb = wallSurface(emis); else if (surf < 1.5) alb = roofSurface(emis); else { alb = vCol * (0.9 + 0.1 * h21(floor(vPos.xy * 4.0))); emis = vec3(0.0); }
  vec3 n = normalize(vN);
  float ndl = max(dot(n, uSunDir), 0.0);
  vec3 amb = mix(uGround, uSky, n.z * 0.5 + 0.5) * uAmbientScale;
  vec3 light = amb + uSunColor * ndl * uSunStrength;
  float ao = surf < 0.5 ? mix(0.72, 1.0, smoothstep(0.0, 2.5, vWall.y)) : 1.0;
  vec3 col = alb * light * ao * uBright + emis;
  float lum = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(lum), col, uSat); col *= uTint;
  if (uPoster > 0.5) col = floor(col * uPoster + 0.5) / uPoster;
  gl_FragColor = vec4(col, 1.0);
}`;

export const SHADOW_VERT = /* glsl */`
attribute float aH; uniform vec2 uShadowVec;
void main(){ vec3 p = position; p.xy += uShadowVec * aH; p.z = 0.04; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`;
export const SHADOW_FRAG = /* glsl */`
precision highp float; uniform float uShadowAlpha;
void main(){ gl_FragColor = vec4(0.02, 0.03, 0.07, uShadowAlpha); }`;

export const ENV_VERT = /* glsl */`
attribute vec3 aColor; attribute float aEmit;
varying vec3 vN; varying vec3 vCol; varying float vEmit;
void main(){
  #ifdef USE_INSTANCING
  mat4 im = instanceMatrix;
  #else
  mat4 im = mat4(1.0);
  #endif
  vec3 c = aColor;
  #ifdef USE_INSTANCING_COLOR
  c *= instanceColor;
  #endif
  vCol = c; vEmit = aEmit; vN = normalize(mat3(im) * normal);
  gl_Position = projectionMatrix * modelViewMatrix * im * vec4(position, 1.0); }`;
export const ENV_FRAG = /* glsl */`
precision highp float;
varying vec3 vN; varying vec3 vCol; varying float vEmit;
uniform vec3 uSunDir; uniform vec3 uSunColor; uniform float uSunStrength; uniform vec3 uSky; uniform vec3 uGround; uniform float uNight; uniform float uForceLit;
uniform vec3 uTint; uniform float uSat; uniform float uPoster; uniform float uAmbientScale; uniform float uBright; uniform vec3 uLampColor; uniform vec3 uFoliage;
void main(){
  vec3 n = normalize(vN); float ndl = max(dot(n, uSunDir), 0.0);
  vec3 light = mix(uGround, uSky, n.z * 0.5 + 0.5) * uAmbientScale + uSunColor * ndl * uSunStrength;
  vec3 alb = vCol;
  vec3 col = alb * light * uBright + uLampColor * max(vEmit, 0.0) * max(uNight, uForceLit);
  float lum = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(lum), col, uSat); col *= uTint;
  if (uPoster > 0.5) col = floor(col * uPoster + 0.5) / uPoster;
  gl_FragColor = vec4(col, 1.0);
}`;
export const GLOW_VERT = /* glsl */`
varying vec2 vUv;
void main(){ vUv = uv;
  #ifdef USE_INSTANCING
  mat4 im = instanceMatrix;
  #else
  mat4 im = mat4(1.0);
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * im * vec4(position, 1.0); }`;
export const GLOW_FRAG = /* glsl */`
precision highp float; varying vec2 vUv; uniform float uNight; uniform float uForceLit; uniform vec3 uLampColor;
void main(){ float r = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.0) * 0.5 * max(uNight, uForceLit); gl_FragColor = vec4(uLampColor * a, a); }`;

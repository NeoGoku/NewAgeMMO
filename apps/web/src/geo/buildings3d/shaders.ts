/** GLSL für Gebäude (prozedurale Fassaden/Dächer), Schatten, Umgebung. Koordinaten: lokale Meter (x Ost, y Nord, z oben). */

/** Gemeinsame Lichtberechnung: Albedo sRGB → linear, Sonne + Hemisphärenlicht + Mondlicht, Filmic-Tonemapping, zurück nach sRGB. */
const LIGHT = /* glsl */`
vec3 toLin(vec3 c){ return pow(max(c, vec3(0.0)), vec3(2.2)); }
vec3 toSrgb(vec3 c){ return pow(max(c, vec3(0.0)), vec3(1.0 / 2.2)); }
vec3 filmic(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 lightLin(vec3 n, float ao, float sunVis){
  float ndl = dot(n, uSunDir);
  float wrap = max((ndl + 0.18) / 1.18, 0.0);
  vec3 sky = toLin(uSky), gnd = toLin(uGround);
  float hemi = n.z * 0.5 + 0.5;
  vec3 amb = mix(gnd, sky, hemi) * 1.25 * uAmbientScale + vec3(0.075, 0.088, 0.13) * uNight; // Mondlicht: nie schwarz
  amb += toLin(uSunColor) * uSunStrength * 0.16 * (1.0 - hemi) ; // Bodenreflexion/Streulicht auf Schattenseiten
  vec3 sun = toLin(uSunColor) * uSunStrength * 1.85 * wrap * sunVis;
  return amb * ao + sun * (0.55 + 0.45 * ao);
}
`;
const ATLAS = /* glsl */`
uniform sampler2D uAtlas; uniform sampler2D uRough; uniform float uTex;
// Zelle 0..7 des 4x2-Atlas; kachelnd per fract + textureGrad (keine Nähte, Mipmaps bleiben intakt)
vec3 atlasTex(int cell, vec2 p, float scale, out float rough){
  vec2 q = p / scale, f = fract(q); vec2 dx = dFdx(q), dy = dFdy(q);
  vec2 o = vec2(float(cell - (cell / 4) * 4), float(cell / 4)) * vec2(0.25, 0.5);
  vec2 uv = o + (vec2(0.004) + f * 0.992) * vec2(0.25, 0.5);
  vec3 c = textureGrad(uAtlas, uv, dx * vec2(0.25, 0.5), dy * vec2(0.25, 0.5)).rgb;
  rough = textureGrad(uRough, uv, dx * vec2(0.25, 0.5), dy * vec2(0.25, 0.5)).r;
  return c;
}
`;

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
uniform vec3 uGlassDay; uniform vec3 uLitA; uniform vec3 uLitB; uniform float uDetail; uniform float uBright; uniform float uMatRemap[6]; uniform vec3 uViewDir;
${ATLAS}${LIGHT}
float gRough = 0.8;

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
  int mat = int(vMat.y + 0.5);
  float flags = vMat.w; bool shop = mod(flags, 2.0) >= 1.0; bool balc = mod(floor(flags / 2.0), 2.0) >= 1.0; bool blank = mod(floor(flags / 4.0), 2.0) >= 1.0;
  float style = vMat.z;
  float nb = max(1.0, floor(len / bayW + 0.5)); float bw = len / nb;
  float bu = u / bw; float bay = floor(bu); float fu = bu - bay;
  float fl = floor(v / floorH + 0.0001); float fv = v / floorH - fl;
  float pxU = fwidth(u), pxV = fwidth(v);
  float aa = clamp(pxU / bw, 0.004, 0.25), aav = clamp(pxV / floorH, 0.004, 0.25);
  vec3 base = vCol; bool detail = uDetail > 0.5;

  // Materialstruktur
  gRough = 0.8;
  if (uTex > 0.5){
    float r; vec3 t;
    if (mat == 0){ t = atlasTex(0, vec2(u, v), 2.4, r); base *= mix(vec3(1.0), clamp(t * 2.0, 0.0, 1.6), 0.55); }
    else if (mat == 1){ t = atlasTex(1, vec2(u, v), 1.8, r); base *= clamp(t * 2.0, 0.0, 1.8); }
    else if (mat == 2){ t = atlasTex(2, vec2(u, v), 3.2, r); base *= clamp(t * 2.0, 0.0, 1.5); }
    else if (mat == 4){ t = atlasTex(3, vec2(u, v), 1.6, r); base *= clamp(t * 2.0, 0.0, 1.6); }
    else if (mat == 5){ t = atlasTex(4, vec2(u, v), 1.5, r); base *= clamp(t * 2.0, 0.0, 1.5); }
    else { t = atlasTex(7, vec2(u, v), 1.5, r); base *= mix(vec3(1.0), clamp(t * 2.0, 0.0, 1.4), 0.25); r = 0.12; }
    gRough = r;
    if (mat == 1) { float row = v / 0.12; base *= 0.94 + 0.12 * h21(vec2(floor(u / 1.8 * 7.0), floor(row * 0.25))); } // Steinfarbvariation
    else if (mat == 0) base *= 0.96 + 0.08 * h21(floor(vec2(u, v) / 3.0)); // Fleckigkeit
  } else if (detail){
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
  float plinth = 1.0 - smoothstep(0.55, 0.75, v); base = mix(base, base * 0.8, plinth * (mat == 1 || mat == 0 ? 1.0 : 0.4));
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
  float nightEff = smoothstep(0.62, 0.95, uNight); // beleuchtete Fenster nur nachts
  float pLit = 0.28 + 0.4 * fract(seed * 7.3);
  float lit = step(rnd, pLit) * nightEff;
  vec3 glass = mix(vec3(0.16, 0.22, 0.28), uSky * 0.95, 0.3 + 0.45 * fv + 0.1 * rnd2);
  glass *= 1.0 - 0.38 * (1.0 - smoothstep(0.0, 0.1, wr.w - fv)); // Laibungsschatten oben
  glass = mix(glass, vec3(0.72, 0.68, 0.6), 0.45 * step(0.78, rnd2) * (1.0 - nightEff));
  float ndv = clamp(dot(normalize(vN), uViewDir), 0.0, 1.0); float fres = 0.05 + 0.95 * pow(1.0 - ndv, 5.0); glass = mix(glass, uSky * 1.1 + 0.05, fres * 0.6 * (1.0 - nightEff));
  float glint = clamp(dot(reflect(-uViewDir, normalize(vN)), uSunDir), 0.0, 1.0); glass += uSunColor * 0.5 * pow(glint, 24.0) * uSunStrength;
  vec3 litCol = mix(vec3(1.0, 0.8, 0.48), vec3(1.0, 0.91, 0.68), rnd2) * (0.85 + 0.5 * rnd);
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
    vec3 doorCol = (mat == 3 || shop) ? vec3(0.16, 0.19, 0.22) : (mat == 5 ? vec3(0.3, 0.32, 0.34) : vec3(0.36, 0.22, 0.12));
    float pane = doorM * step(1.1, v) * step(v, 2.0) * step(du, 0.4);
    vec3 paneCol = mix(vec3(0.15, 0.2, 0.25), litCol, nightEff * 0.8);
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
  gRough = 0.85;
  if (uTex > 0.5){
    float r; vec3 t;
    if (flatness > 0.99){ t = atlasTex(2, p, 3.0, r); pat = base * clamp(t * 2.0, 0.0, 1.5) * (0.92 + 0.12 * h21(floor(p * 0.35))); gRough = 0.9; }
    else {
      vec2 dir = normalize(n.xy + vec2(1e-5)); float s = dot(p, dir) / max(0.35, length(n.xy)); float tt = dot(p, vec2(-dir.y, dir.x));
      vec2 q = vec2(tt, s);
      if (rm == 0) { t = atlasTex(5, q, 1.5, r); pat = base * clamp(t * 2.0, 0.0, 1.8); gRough = r; }
      else if (rm == 1) { t = atlasTex(6, q, 1.3, r); pat = base * clamp(t * 2.0, 0.0, 1.7); gRough = r; }
      else { t = atlasTex(4, q, 1.4, r); pat = base * clamp(t * 2.0, 0.0, 1.4) * (0.88 + 0.16 * (1.0 - smoothstep(0.0, 0.1, abs(fract(tt / 0.55) - 0.5) - 0.44))); gRough = 0.35; }
      pat *= 0.94 + 0.12 * h21(floor(p * 0.6)); // Ziegelfeld-Variation
    }
    return pat;
  }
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
  gRough = 0.8;
  if (surf < 0.5) alb = wallSurface(emis); else if (surf < 1.5) alb = roofSurface(emis); else { alb = vCol * (0.9 + 0.1 * h21(floor(vPos.xy * 4.0))); emis = vec3(0.0); }
  vec3 n = normalize(vN);
  // Ambient Occlusion: Bodenkontakt, Gebäudeecken, Traufe; Dachflächen zu den Kanten hin leicht verschattet
  float ao = 1.0;
  if (surf < 0.5) {
    float top = vInfo.x * vInfo.y;
    ao = mix(0.74, 1.0, smoothstep(0.0, 3.0, vWall.y)) * mix(0.9, 1.0, smoothstep(0.0, 1.0, min(vWall.x, max(vWall.z, 0.2) - vWall.x))) * mix(0.9, 1.0, smoothstep(0.0, 0.7, top - vWall.y));
  }
  vec3 a = toLin(alb);
  vec3 col = a * lightLin(n, ao, 1.0);
  // Spiegelung (PBR-Näherung): Fresnel-Himmelsreflexion + Sonnenglanz nach Rauheit
  float ndv = clamp(dot(n, uViewDir), 0.0, 1.0); float fres = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);
  float shin = mix(180.0, 8.0, clamp(gRough, 0.0, 1.0)); vec3 hv = normalize(uSunDir + uViewDir);
  float spec = pow(max(dot(n, hv), 0.0), shin) * (1.0 - gRough) * (shin + 8.0) / 25.0 * uSunStrength * step(0.0, dot(n, uSunDir));
  col += (toLin(uSky) * fres * (1.0 - gRough) * 0.5 + toLin(uSunColor) * spec * 0.25) * ao;
  col *= uBright;
  col += toLin(emis);
  gl_FragColor = vec4(toSrgb(filmic(col)), 1.0);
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
${LIGHT}
void main(){
  vec3 n = normalize(vN);
  vec3 col = toLin(vCol) * lightLin(n, 1.0, 1.0) * uBright + toLin(uLampColor) * max(vEmit, 0.0) * smoothstep(0.3, 0.8, uNight);
  vec3 c = toSrgb(filmic(col));
  float lum = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(lum), c, uSat) * uTint;
  if (uPoster > 0.5) c = floor(c * uPoster + 0.5) / uPoster;
  gl_FragColor = vec4(c, 1.0);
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
void main(){ float r = length(vUv - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.0) * 0.5 * smoothstep(0.3, 0.8, uNight); gl_FragColor = vec4(uLampColor * a, a); }`;

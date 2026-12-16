(() => {
  // vendor/cloth.js
  function clothRole(layer) {
    if (layer.rigidity === "rigid" || layer.surface) return 0;
    if (/^(lower_garment_base|下装)$/.test(layer.name)) return 1;
    if (/^(sleeve_outer_viewer_(left|right)|outerwear_back|outerwear_front_plackets)$/.test(layer.name)) return 2;
    if (/^(topwear_base|topwear_front_detail(_bow)?)$/.test(layer.name)) return 3;
    return /^(腕2?[RL]|上衣2?)$/.test(layer.name) ? 4 : 0;
  }

  // vendor/layer_ir.js?v=10.3.20
  var domains = ["skin", "hair", "fabric", "metal", "dielectric", "eye"];
  var frames = /* @__PURE__ */ new Set(["head", "neck", "body", "arm_l", "arm_r", "leg_l", "leg_r", "prop"]);
  var unit = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
  var vector = (v, n) => Array.isArray(v) && v.length === n && v.every(unit);
  var edge = (e) => e && typeof e.neighbor === "string" && e.neighbor && ["sliding", "fixed"].includes(e.kind) && Number.isSafeInteger(e.underlap_px) && e.underlap_px >= 0;
  function validIR(ir) {
    const a = ir?.attach;
    return !!a && frames.has(a.frame) && domains.includes(ir.domain) && vector(ir.mat, 4) && (ir.amodal === void 0 || ["seam", "continue", "absent"].includes(ir.amodal)) && (a.mode === void 0 || ["rigid", "hinged", "fitted", "free"].includes(a.mode)) && unit(ir.rigidity) && unit(ir.weight) && Number.isInteger(ir.seamGroup) && ir.seamGroup >= 0 && ir.seamGroup <= 255 && typeof ir.occluder === "boolean" && (a.anchor === void 0 || vector(a.anchor, 2)) && (a.occluded === void 0 || typeof a.occluded === "boolean") && (a.parent == null || typeof a.parent === "string") && (a.edges === void 0 || Array.isArray(a.edges) && a.edges.every(edge));
  }
  function legacy(layer, surface) {
    const { name, path = "" } = layer;
    if (/^(後ろ髪|結び髪|頭\/(中髪|前髪))/.test(path) || /^(前髪|中髪|後ろ髪|結び髪|後頭部|頭頂発冠|左横髪|右横髪|横前髪|中央前髪|後髪)/.test(name))
      return ["hair", [0.38, 0, 0.7, 0]];
    if (/^(輪郭ベース|顎裏|首|forearm_hand_|hand_|arm_upper_|leg_)/.test(name) || path === "\u982D/\u8033")
      return ["skin", [0.55, 0, 0, 0.45]];
    if (/^(瞳|白目|ハイライト)/.test(name)) return ["eye", [0.1, 0, 0, 0.2]];
    if (/^(上まぶた肌|頬|鼻|眉|口|上まつ毛|下まつ毛|閉じ目)/.test(name))
      return ["skin", [0.55, 0, 0, 0.45]];
    if (surface === "wax") return ["dielectric", [0.76, 0, 0.05, 0.25]];
    if (["gem", "pearl", "glass"].includes(surface)) return ["dielectric", [0.19, 0, 0.15, 0.65]];
    if (surface === "silk" || surface === "satin") return ["fabric", [0.32, 0, 0.82, 0.06]];
    if (surface === "silver" || surface === "gold") return ["metal", [0.2, 0.92, 0, 0]];
    if (surface === "matte") return ["fabric", [0.8, 0, 0.12, 0]];
    if (/^(sleeve_outer_|outerwear_)/.test(name)) return ["fabric", [0.89, 0, 0.45, 0.02]];
    if (/^(lower_garment_base|下装)$/.test(name)) return ["fabric", [0.76, 0, 0.24, 0]];
    if (/^topwear_(base|front_detail(_bow)?)$/.test(name)) return ["fabric", [0.32, 0, 0.82, 0.06]];
    if (/headwear|accessory|jewel|gem|pendant|earring|hairpin|necklace|bracelet|brooch|crown|tiara|ring|choker|buckle|耳飾|ピン留め|アクセ|首飾|腕輪|宝石/i.test(path + name))
      return ["dielectric", [0.19, 0, 0.15, 0.65]];
    return ["fabric", [0.65, 0, 0.55, 0]];
  }
  function runtimeIR(layer, height) {
    const authored = validIR(layer.ir);
    const finish = typeof layer.surface === "string" ? layer.surface : layer.surface?.finish;
    const ir = authored ? layer.ir : null;
    const [domain, mat] = ir ? [ir.domain, ir.mat] : legacy(layer, finish);
    const silk = !authored && (finish === "silk" || finish === "satin");
    const role = domain === "fabric" ? clothRole(ir ? { name: layer.name } : { name: layer.name, rigidity: layer.rigidity, surface: finish }) : 0;
    const attach = ir?.attach ?? { frame: domain === "hair" ? "head" : "body" };
    const root = attach.anchor && Number.isFinite(layer.y + layer.h + height) ? Math.max(0, Math.min(1, (attach.anchor[1] * height - layer.y) / Math.max(1, layer.h))) : 0;
    return {
      authored,
      domain,
      mat,
      attach,
      root,
      finish,
      amodal: ir?.amodal ?? null,
      overrideMaterial: authored || silk || finish === "matte",
      fixedGroup: ir?.seamGroup && attach.edges?.some((e) => e.kind === "fixed") ? ir.seamGroup : 0,
      seamGroup: ir?.seamGroup ?? 0,
      occluder: ir?.occluder ?? true,
      weight: ir?.weight ?? (role === 1 ? 0.52 : domain === "hair" ? 0.35 : 0.75),
      rigidity: ir?.rigidity ?? (layer.rigidity === "rigid" ? 1 : role === 2 ? 0.31 : 0.18),
      role: role || ((authored || silk) && domain === "fabric" ? 4 : 0)
    };
  }

  // vendor/head3d_k2d.js?v=10.3.20
  var DEG = Math.PI / 180;
  var TAU = Math.PI * 2;

  // vendor/wgsl_surface.js?v=10.3.13
  var MEDIUM = { CLASSIC: 0, OPTICS: 1, GOLD: 2, COMIC: 3, ACRYLIC: 4, HOLO: 5, CEL: 6, WASH: 7 };
  var SURFACE_WGSL = `
${Object.entries(MEDIUM).map(([name, id2]) => `const ${name}: i32 = ${id2};`).join("\n")}

fn vHash(p: vec2f) -> f32 {
  let q = fract(p * vec2f(0.1031, 0.1030));
  let h = q + dot(q, q.yx + 33.33);
  return fract((h.x + h.y) * h.x);
}

fn vNoise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(vHash(i), vHash(i + vec2f(1.0, 0.0)), u.x),
    mix(vHash(i + vec2f(0.0, 1.0)), vHash(i + vec2f(1.0, 1.0)), u.x),
    u.y
  );
}
`;

  // vendor/wgsl_gbuffer.js?v=10.3.18
  var GBUF_WGSL = `
struct GbufUniforms {
  view: vec4f,
  sel1: vec4f,
  sel2: vec4f,
  rect: vec4f,
  rotAlpha: vec4f,
  faceCenter: vec4f,
  cuvRoll: vec4f,
  reserved: vec4f,
  extra: vec4f,
  layer: vec4f, // x = ordered surface, y = live draw opacity, z = torso or neck
  look: vec4f, // mode, eye midpoint in canvas UV, face height
  material: vec4f, // roughness, metalness, sheen, transmission
  info: vec4f, // authored IR, conductor, casts
};

@group(0) @binding(0) var<uniform> u: GbufUniforms;
@group(0) @binding(1) var uSampler: sampler;
@group(0) @binding(2) var uMaskTex: texture_2d<f32>;
@group(0) @binding(3) var uForm: texture_2d<f32>;
@group(1) @binding(0) var uTex: texture_2d<f32>;
@group(2) @binding(0) var uStrand: texture_2d<f32>;
@group(3) @binding(0) var uPigment: texture_2d<f32>;

struct VSOut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) scr: vec2f,
  @location(2) cuv: vec2f,
  @location(3) flex: vec2f,
};

struct GbufOut {
  @location(0) norm: vec4f,
  @location(1) depth: vec4f,
  @location(2) mat: vec4f,
  @location(3) aux: vec4f,
  @location(4) fx: vec4f,
  @location(5) textile: vec4f,
};

@vertex
fn vs_gbuf(@location(0) aPos: vec2f, @location(1) aUV: vec2f, @location(2) flex: vec2f) -> VSOut {
  let p = vec2f((aPos.x - u.view.x) * u.view.z, -(aPos.y - u.view.y) * u.view.w);
  var out: VSOut;
  out.pos = vec4f(p, 0.0, 1.0);
  out.uv = aUV;
  out.flex = flex;
  out.scr = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  var cuv = u.rect.xy + aUV * u.rect.zw;
  if (abs(u.cuvRoll.w) > 1e-4) {
    let asp = select(1.0, u.faceCenter.w, u.faceCenter.w > 0.1);
    let d = vec2f((cuv.x - u.cuvRoll.x) * asp, cuv.y - u.cuvRoll.y);
    cuv = vec2f(
      u.cuvRoll.x + (d.x * u.cuvRoll.z - d.y * u.cuvRoll.w) / asp,
      u.cuvRoll.y + (d.x * u.cuvRoll.w + d.y * u.cuvRoll.z),
    );
  }
  out.cuv = cuv;
  return out;
}

${SURFACE_WGSL}

fn layerColor(uv: vec2f, level: f32, fallback: vec3f) -> vec3f {
  let s = textureSampleLevel(uTex, uSampler, uv, level);
  return mix(fallback, s.rgb / max(0.02, s.a), smoothstep(0.35, 0.95, s.a));
}

const LUMA = vec3f(0.299, 0.587, 0.114);

// All marks use undeformed layer coordinates. Filter by the projected pixel
// footprint before writing to the existing multisampled material attachment.
fn media(uv: vec2f, coord: vec2f, src: vec3f, id: i32, hair: bool, px: f32, lod: f32) -> vec3f {
  let p = coord * vec2f(u.faceCenter.w, 1.0) * 2048.0;
  if (id == HOLO) {
    let phase = p.x * 0.0072 + p.y * 0.0046 + 0.21 * sin(p.y * 0.012);
    let prism = p * 0.008;
    let cut = abs(fract(vec2f(prism.x + prism.y, prism.y - prism.x)) - 0.5);
    let aa = clamp(px * 0.008, 0.008, 0.08);
    let engraving = 1.0 - smoothstep(0.0, 0.019 + aa, min(cut.x, cut.y));
    let sparkle = vNoise(p * 0.15) * (1.0 - smoothstep(3.0, 8.0, px));
    return vec3f(0.5 + 0.5 * sin(phase), engraving, sparkle);
  }

  if (id == ACRYLIC) {
    let raw = textureSampleLevel(uPigment, uSampler, uv, lod);
    let y = raw.r / max(raw.a, 0.02);
    let du = exp2(lod) / vec2f(textureDimensions(uPigment));
    let dx = vec2f(du.x, 0.0);
    let dy = vec2f(0.0, du.y);
    let l = textureSampleLevel(uPigment, uSampler, uv - dx, lod);
    let r = textureSampleLevel(uPigment, uSampler, uv + dx, lod);
    let t = textureSampleLevel(uPigment, uSampler, uv - dy, lod);
    let b = textureSampleLevel(uPigment, uSampler, uv + dy, lod);
    let valid = smoothstep(0.60, 0.98, min(min(l.a,r.a),min(t.a,b.a)));
    let relief = vec2f(l.g-r.g, b.g-t.g) * valid;
    return vec3f(y, 0.5 + relief);
  }

  let blur = textureSampleLevel(uTex, uSampler, uv, 2.55);
  let contrast = dot(blur.rgb / max(0.04, blur.a) - src, LUMA);
  let edge = max(smoothstep(0.038, 0.19, contrast), 1.0 - smoothstep(0.39, 0.94, blur.a));
  if (id == CEL) {
    let local = (coord - u.look.yz) * vec2f(u.faceCenter.w, 1.0) / max(0.001, u.look.w);
    let arc = local.y + 0.38 - 0.32*local.x*local.x + 0.029*(vNoise(p*vec2f(0.095,0.009)) - 0.5);
    let shine = 1.0 - smoothstep(0.024, 0.042, abs(arc));
    let l = dot(src, LUMA);
    let broken = smoothstep(0.13, 0.39, l - contrast*0.82);
    return vec3f(edge, shine*broken, clamp(l+contrast,0.0,1.0));
  }
  if (id == WASH) {
    let tide = vNoise(p * 0.018 + vNoise(p * 0.063)*0.57);
    let grain = (vNoise(p * vec2f(0.32,0.53))-0.5) * (1.0 - smoothstep(1.3, 3.6, px));
    let drift = (vec2f(tide, vNoise(p*0.034)) - 0.5) * 14.0 / vec2f(textureDimensions(uTex));
    let wet = layerColor(uv + drift, 3.45, src);
    let bank = exp(-abs(tide - 0.56)*29.0) * smoothstep(0.022, 0.16, length(src-wet));
    let stain = mix(src, wet, 0.16 + 0.47*tide);
    let mineral = vec3f(0.21,0.055,-0.16)*(tide-0.5)*(0.55+0.45*smoothstep(0.15,0.6,dot(src,LUMA))) + grain*0.078;
    return stain + mineral - (0.17*edge + bank*0.156)*(0.24 + stain);
  }
  if (id == COMIC) {
    let q = vec2f(p.x*0.866 + p.y*0.5, p.y*0.866 - p.x*0.5) / 14.0;
    let fade = smoothstep(3.4, 7.0, px);
    let dots = mix(length(fract(q) - 0.5), 0.38, fade);
    let hatch = (0.5 + 0.5 * cos((q.x + q.y) * 6.283)) * (1.0 - fade);
    let shift = vec2f(2.1, -0.6) / vec2f(textureDimensions(uTex));
    let offset = dot(layerColor(uv + shift, 0.8, src) - layerColor(uv - shift, 0.8, src), LUMA);
    return vec3f(dots, hatch, 0.5 + 0.5 * clamp(offset * 1.7, -1.0, 1.0) * edge);
  }

  // Seigaiha. Each nearer staggered fan occludes the rings behind it.
  let q = p / 128.0;
  let row = floor(q.y * 4.0);
  let dx = abs(fract(q.x + 0.5 * row) - 0.5);
  let dy = fract(q.y * 4.0) * 0.25;
  let back = length(vec2f(dx, dy - 0.25));
  let front = length(vec2f(0.5 - dx, dy - 0.5));
  let prev = length(vec2f(0.5 - dx, dy));
  let radius = select(select(prev, back, back < 0.5), front, front < 0.5);
  let dist = abs(fract(radius * 8.0 + 0.5) - 0.5);
  let aa = clamp(px / 32.0, 0.02, 0.16);
  let arcs = 1.0 - smoothstep(0.071 - aa, 0.071 + aa, dist);
  let cloud = vNoise(p * 0.006 + vNoise(p * 0.027) * 0.52);
  let grain = mix(0.5, vNoise(p * 0.17), 1.0 - smoothstep(2.2, 7.0, px));
  let leaf = arcs * smoothstep(0.25, 0.72, cloud) * select(1.0, 0.0, hair);
  return vec3f(max(edge, smoothstep(0.075, 0.21, -contrast)), grain, leaf);
}

@fragment
fn fs_gbuf(in: VSOut) -> GbufOut {
  let footprint = fwidth(in.cuv * vec2f(u.faceCenter.w, 1.0) * 2048.0);
  let dux = dpdx(in.uv.x);
  let duy = dpdy(in.uv.x);
  let dvx = dpdx(in.uv.y);
  let dvy = dpdy(in.uv.y);
  let dim = vec2f(textureDimensions(uTex));
  let scale = max(length(vec2f(dux, dvx)*dim), length(vec2f(duy, dvy)*dim));
  let lod = clamp(log2(max(scale, 1.0)), 0.0, 3.0);
  let c = textureSampleLevel(uTex, uSampler, in.uv, 0.0);
  var f = 1.0;
  let s1 = dot(u.sel1, vec4f(1.0));
  let s2 = dot(u.sel2, vec4f(1.0));
  let matType = floor(u.rotAlpha.w * 0.5 + 0.01);
  let invFace = u.rotAlpha.w - matType * 2.0;
  if (s1 > 0.5 || s2 > 0.5 || invFace > 0.5) {
    let m = textureSampleLevel(uMaskTex, uSampler, clamp(in.scr, vec2f(0.0), vec2f(1.0)), 0.0);
    if (s1 > 0.5) { f *= dot(m, u.sel1); }
    if (s2 > 0.5) { f *= dot(m, u.sel2); }
    if (invFace > 0.5) { f *= (1.0 - m.r); }
  }
  let a = c.a * f * u.layer.y;
  if (a < 0.004) {
    discard;
  }
  let cuv = clamp(in.cuv, vec2f(0.001), vec2f(0.999));
  let isSkinOut = select(0.0, 1.0, matType > 1.5 && matType < 4.5);
  let isHairLayer = matType > 0.5 && matType < 1.5;
  let isAcc = min(1.0, u.extra.x);
  let layerAspect = max(0.05, u.extra.w);
  let ms = u.material.y * u.info.y;
  let roughOut = u.material.x;
  var sheenOut = u.material.z;
  let local = (in.uv - 0.5)*vec2f(0.42,-0.42);
  var form = vec4f(0.5 + local, 0.5-dot(local,local), 1.0);
  if (u.faceCenter.z > 0.5) {
    form = textureSampleLevel(uForm, uSampler, in.uv, 0.0);
    if (isAcc > 0.5) {
      let depthSize = ceil(dim * 0.25);
      let formSize = vec2f(textureDimensions(uForm));
      if (any(formSize > depthSize)) {
        // Preserve the original 8-bit bilinear weights across the UV rescale.
        let depthTexel = round(in.uv * depthSize * 256.0) / 256.0;
        form.b = textureSampleLevel(uForm, uSampler, depthTexel / formSize, 0.0).b;
      }
    }
  }
  let ds = form.b;
  let aoOut = form.a;
  let xy = form.rg*2.0-1.0;
  var n = normalize(vec3f(xy, sqrt(max(0.025,1.0-dot(xy,xy)))));
  let yaw = u.rotAlpha.x;
  let pitch = u.rotAlpha.y;
  let roll = u.rotAlpha.z;
  if (abs(yaw) + abs(pitch) + abs(roll) > 0.001) {
    let cy = cos(yaw); let sy = sin(yaw);
    let nx1 = n.x * cy + n.z * sy;
    let nz1 = -n.x * sy + n.z * cy;
    let cp = cos(pitch); let sp = sin(pitch);
    let ny2 = n.y * cp - nz1 * sp;
    let nz2 = n.y * sp + nz1 * cp;
    let cr = cos(roll); let sr = sin(roll);
    n = normalize(vec3f(nx1 * cr - ny2 * sr, nx1 * sr + ny2 * cr, nz2));
  }
  var t2 = vec2f(0.0, -1.0);
  var flowCurv = 0.5;
  if (isHairLayer) {
    var axis = normalize(vec2f((in.uv.x - 0.5)*0.85, max(0.35,in.uv.y)));
    if (u.extra.z > 0.5) {
      let strand = textureSampleLevel(uStrand, uSampler, in.uv, 0.0);
      let tangent = strand.rg*2.0-1.0;
      if (dot(tangent,tangent) > 0.01) { axis = normalize(tangent); }
      flowCurv = strand.b;
      sheenOut *= strand.a;
    }
    let txImg = axis.x;
    let tyImg = axis.y;
    let dUV = vec2f(txImg / layerAspect, tyImg);
    let det = dux * dvy - duy * dvx;
    if (abs(det) > 1e-9) {
      let sx = (dvy * dUV.x - duy * dUV.y) / det;
      let sy = (-dvx * dUV.x + dux * dUV.y) / det;
      let sl = length(vec2f(sx, sy));
      if (sl > 1e-5) {
        t2 = vec2f(sx / sl, -sy / sl);
      }
    } else {
      let cr = cos(roll); let sr = sin(roll);
      let tyUp = -tyImg;
      t2 = normalize(vec2f(txImg * cr - tyUp * sr, txImg * sr + tyUp * cr));
    }
    let rest = vec2f(txImg,-tyImg);
    let rot = vec2f(dot(rest,t2),rest.x*t2.y-rest.y*t2.x);
    n = vec3f(mat2x2f(rot,vec2f(-rot.y,rot.x))*n.xy,n.z);
    let t3Raw = vec3f(t2.x, t2.y, 0.0);
    let t3Proj = t3Raw - n * dot(t3Raw, n);
    let t3L = length(t3Proj);
    if (t3L > 0.05) {
      t2 = (t3Proj / t3L).xy;
    }
  } else if (isAcc > 0.5) {
    flowCurv = u.material.w;
    let nxyL = length(n.xy);
    if (nxyL > 0.06) {
      t2 = vec2f(-n.y / nxyL, n.x / nxyL);
    } else {
      t2 = vec2f(0.866, 0.5);
    }
  }
  let dVal = clamp(ds + yaw * (cuv.x - 0.5) * 0.14 - pitch * (cuv.y - 0.5) * 0.10, 0.0, 1.0);
  var out: GbufOut;
  let nEnc = n * 0.5 + vec3f(0.5);
  out.textile = vec4f(0.0);
  if (u.layer.w > 0.5 && isSkinOut < 0.02 && ms < 0.16 && a > 0.985) {
    let velvet = roughOut >= 0.72 && sheenOut >= 0.72;
    let knit = !velvet && roughOut >= 0.82;
    let satin = roughOut < 0.64;
    let pleat = u.layer.w == 1.0 && !knit && !satin;
    let kind = select(select(select(0.0,3.0,pleat),1.0,knit),2.0,satin);
    let cavity = clamp(5.0*(1.0-aoOut),0.0,1.0);
    let flex = in.flex * (1.0 + 0.60*cavity) + vec2f(n.y,-n.x)*in.flex.x;
    var tilt = xy*0.72 + flex*select(1.14,3.25,satin);
    if (pleat) {
      let turn = flex.x + 0.52*flex.y;
      tilt = vec2f(xy.x*1.3 + turn*(1.35+2.5*cavity+2.0*xy.x), xy.y*0.72 + flex.y*1.2);
    }
    let slope = tilt / sqrt(1.0 + dot(tilt,tilt));
    let finish = (kind + 0.5 + cavity*0.46)*0.25;
    out.textile = vec4f(0.5 + 0.5*slope, finish, 1.0);
  }
  let tEnc = clamp(t2 * 0.5 + vec2f(0.5), vec2f(0.0), vec2f(1.0));
  let hairOut = select(0.0, 1.0, isHairLayer);
  out.norm = vec4f(nEnc * a, a);
  out.depth = vec4f(dVal * a, ms * a, isSkinOut * a, a);
  out.mat = vec4f(roughOut * a, sheenOut * a, aoOut * a, a);
  // The art modes use the material target for layer-local marks. The original
  // and optical modes keep the authored roughness, sheen and occlusion.
  if (i32(u.look.x) >= GOLD) {
    let dye = media(in.uv, cuv, c.rgb / max(c.a,0.012), i32(u.look.x), isHairLayer, max(footprint.x, footprint.y), lod);
    out.mat = vec4f(clamp(dye,vec3f(0.0),vec3f(1.0))*a, a);
  }
  // Keep receiver order even when an IR layer cannot cast. Hair has no
  // metalness and other materials do not need a strand tangent.
  if (isHairLayer && u.info.z < 0.5) { out.depth.g = u.layer.x * a; }
  let auxiliary = select(tEnc, vec2f(u.layer.x, 0.5), !isHairLayer && u.info.z < 0.5);
  out.aux = vec4f(auxiliary * a, hairOut * a, a);
  // FX.b holds tangent shift on hair and transmission on accessories. On the torso
  // the same slot marks continuity across the neck / painted chest split.
  let fxB = select(flowCurv, 1.0, u.layer.z > 0.5);
  out.fx = vec4f(isAcc * a, u.layer.x * u.info.z * a, fxB * a, a);
  return out;
}
`;

  // vendor/wgsl_brdf.js?v=10.3.13
  var BRDF_WGSL = `
fn ggxIso(N: vec3f, V: vec3f, L: vec3f, rough: f32) -> f32 {
  let ndotl = max(dot(N, L), 0.0);
  let ndotv = max(dot(N, V), 0.001);
  if (ndotl <= 0.0001) { return 0.0; }
  let H = normalize(L + V);
  let ndoth = max(dot(N, H), 0.0);
  let a = max(0.04, rough * rough);
  let a2 = a * a;
  let d = ndoth * ndoth * (a2 - 1.0) + 1.0;
  let D = a2 / (3.14159265 * max(0.0002, d * d));
  let k = (rough + 1.0) * (rough + 1.0) * 0.125;
  let gV = ndotv / (ndotv * (1.0 - k) + k);
  let gL = ndotl / (ndotl * (1.0 - k) + k);
  return min(D * gV * gL / max(0.04, 4.0 * ndotv * ndotl), 10.0);
}

fn ggxAniso(N: vec3f, V: vec3f, L: vec3f, T: vec3f, B: vec3f, alphaT: f32, alphaB: f32) -> f32 {
  let ndotl = max(dot(N, L), 0.0);
  let ndotv = max(dot(N, V), 0.001);
  if (ndotl <= 0.0001) { return 0.0; }
  let H = normalize(L + V);
  let ndoth = max(dot(N, H), 0.0);
  let tdoth = dot(T, H);
  let bdoth = dot(B, H);
  let a2 = max(0.0004, alphaT * alphaB);
  let dDenom = (tdoth * tdoth) / (alphaT * alphaT) + (bdoth * bdoth) / (alphaB * alphaB) + ndoth * ndoth;
  let D = 1.0 / (3.14159265 * a2 * max(0.0004, dDenom * dDenom));
  let k = 0.5 * (alphaT + alphaB);
  let gV = ndotv / (ndotv * (1.0 - k) + k);
  let gL = ndotl / (ndotl * (1.0 - k) + k);
  return min(D * gV * gL / max(0.05, 4.0 * ndotv * ndotl), 12.0);
}

fn kajiyaKay(T: vec3f, H: vec3f, expPow: f32) -> f32 {
  let tdoth = clamp(dot(T, H), -1.0, 1.0);
  let sinTH = sqrt(max(0.0, 1.0 - tdoth * tdoth));
  let dirAtten = smoothstep(-0.92, 0.08, tdoth);
  return dirAtten * pow(sinTH, expPow);
}

fn schlickFresnel(f0: vec3f, cosTheta: f32) -> vec3f {
  let x = clamp(1.0 - cosTheta, 0.0, 1.0);
  let x2 = x * x;
  return f0 + (vec3f(1.0) - f0) * (x2 * x2 * x);
}

fn evalCharlieSheen(roughness: f32, ndoth: f32) -> f32 {
  let r = clamp(roughness, 0.12, 1.0);
  let invR = 1.0 / (r * r);
  let cos2h = ndoth * ndoth;
  let sin2h = max(1.0 - cos2h, 0.0078125);
  return min((2.0 + invR) * pow(sin2h, invR * 0.5) / 6.2831853, 4.5);
}

fn evalIridescence(cosTheta: f32, thicknessNm: f32) -> vec3f {
  let opd = 2.0 * 1.33 * thicknessNm * sqrt(max(0.05, 1.0 - (1.0 - cosTheta * cosTheta) / 1.7689));
  let phase = opd * vec3f(0.0101, 0.0116, 0.0136);
  return clamp(vec3f(0.5) + vec3f(0.5) * cos(phase + vec3f(0.15, 0.45, 0.85)), vec3f(0.0), vec3f(1.0));
}

fn sampleEnvIBL(R: vec3f, rough: f32, bgMode: f32, L_key: vec3f, keyCol: vec3f, rimCol: vec3f) -> vec3f {
  let rDir = normalize(R);
  let sharp = clamp(1.0 - rough, 0.0, 1.0);
  let pKey = mix(3.5, 44.0, sharp * sharp);
  let pSoft = mix(2.0, 14.0, sharp);
  let up = clamp(rDir.y * 0.5 + 0.5, 0.0, 1.0);
  var dome = vec3f(0.0);
  if (bgMode < 1.5) {
    let skyCol = vec3f(0.58, 0.68, 0.82);
    let gndCol = vec3f(0.28, 0.19, 0.12);
    let wallCol = vec3f(0.14, 0.19, 0.18);
    dome = mix(gndCol, mix(wallCol, skyCol, smoothstep(0.35, 0.92, up)), smoothstep(0.12, 0.62, up));
    let winDir = normalize(vec3f(-0.74, 0.46, 0.48));
    let winDot = max(dot(rDir, winDir), 0.0);
    let winPane = pow(winDot, pSoft) * 1.35 + pow(winDot, pKey) * 1.85;
    let sunHot = pow(max(dot(rDir, normalize(L_key)), 0.0), pKey * 1.4) * 2.4;
    let fillDir = normalize(vec3f(0.62, 0.18, 0.76));
    let fillGlow = pow(max(dot(rDir, fillDir), 0.0), 4.0) * vec3f(0.22, 0.28, 0.30);
    dome += keyCol * (winPane * 0.65 + sunHot * 0.45) + rimCol * pow(winDot, pSoft * 0.7) * 0.35 + fillGlow;
  } else if (bgMode >= 1.5 && bgMode < 2.5) {
    let ceilCol = vec3f(0.11, 0.08, 0.12);
    let floorCol = vec3f(0.18, 0.09, 0.045);
    dome = mix(floorCol, ceilCol, smoothstep(0.18, 0.82, up));
    let kDot = max(dot(rDir, normalize(L_key)), 0.0);
    let hearth = pow(kDot, pSoft) * 1.25 + pow(kDot, pKey * 1.2) * 2.6;
    let secDir = normalize(vec3f(-L_key.x * 0.65, 0.25, 0.70));
    let secGlow = pow(max(dot(rDir, secDir), 0.0), mix(3.0, 18.0, sharp)) * vec3f(0.55, 0.30, 0.14);
    let coolBack = pow(max(dot(rDir, normalize(vec3f(0.55, 0.58, -0.58))), 0.0), 6.0) * vec3f(0.22, 0.26, 0.40);
    dome += keyCol * hearth * 0.72 + secGlow * 0.45 + coolBack * 0.35;
  } else {
    let zenCol = vec3f(0.16, 0.22, 0.38);
    let horCol = vec3f(0.08, 0.10, 0.18);
    dome = mix(horCol, zenCol, smoothstep(0.15, 0.88, up));
    let mDot = max(dot(rDir, normalize(L_key)), 0.0);
    let moonDisk = pow(mDot, pKey * 1.5) * 2.8 + pow(mDot, pSoft) * 1.05;
    let silverRim = pow(max(dot(rDir, normalize(vec3f(-0.45, 0.68, 0.56))), 0.0), mix(4.0, 22.0, sharp)) * vec3f(0.32, 0.40, 0.58);
    dome += mix(vec3f(0.86, 0.91, 1.04), rimCol, 0.50) * moonDisk * 0.75 + silverRim * 0.42;
  }
  return max(dome, vec3f(0.0));
}
`;

  // vendor/wgsl_shadows.js?v=10.3.14
  var SHADOWS_WGSL = `
fn marchSelfShadow(uv: vec2f, D: f32, L3: vec3f, aspect: f32) -> f32 {
  let dirUV = vec2f(L3.x / max(0.5, aspect), -L3.y);
  let zSlope = max(L3.z, 0.16) * 1.32;
  let dists = array<f32, 6>(0.0050, 0.0110, 0.0195, 0.0305, 0.0440, 0.0620);
  let wts   = array<f32, 6>(0.24,   0.22,   0.19,   0.15,   0.12,   0.08);
  var occSum = 0.0;
  for (var s: i32 = 0; s < 6; s = s + 1) {
    let d = dists[s];
    let p = uv + dirUV * d;
    if (p.x >= 0.002 && p.x <= 0.998 && p.y >= 0.002 && p.y <= 0.998) {
      let gd = textureSampleLevel(uGbufDepth, rSampler, p, 0.0);
      if (gd.a > 0.45) {
        let dHit = gd.r / gd.a;
        let rayD = D + zSlope * d;
        let dz = dHit - rayD;
        let hitW = smoothstep(0.032, 0.120, dz) * smoothstep(0.32, 0.16, dz);
        occSum += hitW * wts[s];
      }
    }
  }
  return 1.0 - clamp(occSum * 1.65, 0.0, 0.86);
}

fn torsoSkin(skin: f32) -> f32 {
  return smoothstep(0.02, 0.30, skin);
}

// FX.g contains premultiplied order. Test each filtered tap independently;
// comparing the mean of several ranks lets a lower layer cast across a seam.
fn castTap(p: vec2f, receiver: f32, depth: f32, body: vec3f, t: f32) -> f32 {
  let fx = textureSampleLevel(uGbufFx, rSampler, p, 0.0);
  let delta = fx.g / max(fx.a, 0.01) - receiver;
  if (delta <= 0.006 || fx.a <= 0.28) { return 0.0; }
  let nearer = smoothstep(0.006, 0.040, delta);
  let z = textureSampleLevel(uGbufDepth, rSampler, p, 0.0);
  // A collar rests close to the neck. Keep its contact, but do not
  // project through a cutout onto exposed skin far inside the shirt.
  // Jaw and arm skin move independently and retain their full reach.
  let torso = body.x * smoothstep(0.59, 0.83, fx.b / fx.a) * (1.0 - fx.r / fx.a);
  // The extra shirt patch over a sleeve is a copy of the same fabric.
  var continuity = 0.0;
  if (torso > 0.0 && body.y > 0.0) {
    let src = textureSampleLevel(uSceneColor, rSampler, p, 0.0);
    let contrast = abs(dot(src.rgb / max(src.a, 0.01), vec3f(0.299,0.587,0.114)) - body.z);
    continuity = 1.0 - smoothstep(0.035, 0.11, contrast);
  }
  let contact = body.y * (1.0 - continuity) * (1.0 - torsoSkin(z.b / max(z.a, 0.01))) * (1.0 - smoothstep(0.07, 0.32, t));
  let seam = torso * (1.0 - contact);
  // Depth maps describe the rest pose. Reject large depth reversals but
  // allow a moved detail to sit on its own backing at equal depth.
  let valid = (1.0 - seam) * smoothstep(-0.32, -0.06, z.r / max(z.a, 0.01) - depth);
  let inside = all(p >= vec2f(0.0)) && all(p <= vec2f(1.0));
  return select(0.0, nearer * valid * smoothstep(0.28, 0.86, fx.a), inside);
}

fn layerShadow(uv: vec2f, order: f32, depth: f32, body: vec3f, L: vec3f, aspect: f32, zoom: f32, jitter: vec2f) -> vec2f {
  let axis = vec2f(L.x, -L.y);
  let scale = vec2f(1.0 / aspect, 1.0) * clamp(zoom, 0.5, 5.0);
  let ray = axis * scale;
  let side = vec2f(-axis.y, axis.x) * scale;
  // Keep contact resolved when the full ray spans less than one pixel per tap.
  let contactScale = min(1.0, scale.y * 0.020 * f32(textureDimensions(uGbufFx).y) / 24.0);
  // Stagger radial and lateral distances. Repeated distances produce
  // visible bands on flat cloth, while per-frame noise shimmers in motion.
  var edge = 0.0;
  var soft = 0.0;
  for (var i = 0; i < 24; i++) {
    let t = (f32(i) + jitter.x) / 24.0;
    let spread = fract(f32(i) * 0.618034 + jitter.y) - 0.5;
    let p = uv + (ray + side * (0.42 * spread)) * (0.00035 + t * 0.020);
    let hit = castTap(p, order, depth, body, t * contactScale);
    let midpoint = (f32(i) + 0.5) / 24.0;
    edge += hit * max(0.0, 1.0 - midpoint * 4.0) / 3.0;
    soft += hit * (1.0 - midpoint) / 12.0;
  }
  return vec2f(edge, soft);
}

fn lidShadow(uv: vec2f, L: vec3f, aspect: f32, zoom: f32) -> f32 {
  let ray = vec2f(L.x / aspect, -L.y) * min(zoom, 3.5);
  var shadow = 0.0;
  for (var i = 1; i <= 3; i++) {
    let opening = textureSampleLevel(uMaskTex, rSampler, uv + ray * (0.0022 * f32(i)), 0.0).gb;
    shadow += 1.0 - max(opening.x, opening.y);
  }
  return shadow * smoothstep(0.0, 0.42, L.y) / 3.0;
}
`;

  // vendor/wgsl_materials.js?v=10.3.20
  var MATERIALS_WGSL = `
// The stage backdrop is a single plate. Use it as a filtered reflection probe,
// falling back to the procedural dome for scenes without an image.
fn studioReflection(R: vec3f, rough: f32, L: vec3f, rim: vec3f) -> vec3f {
  if (r.flags.w != 1.0) {
    return sampleEnvIBL(R, rough, r.flags.w, L, r.keyCol.rgb, rim) * 0.28;
  }
  let p = vec2f(0.5) + R.xy * vec2f(0.47, -0.47);
  let dx = vec2f(0.07 * rough, 0.0);
  let dy = vec2f(0.0, 0.07 * rough);
  let env = (textureSampleLevel(uBgTex, rSampler, p + dx, 0.0).rgb
           + textureSampleLevel(uBgTex, rSampler, p - dx, 0.0).rgb
           + textureSampleLevel(uBgTex, rSampler, p + dy, 0.0).rgb
           + textureSampleLevel(uBgTex, rSampler, p - dy, 0.0).rgb) * 0.25;
  return toLinear(env) * r.matCfg.w * 1.9;
}

fn conductorLight(N: vec3f, V: vec3f, L: vec3f, T: vec3f, f0: vec3f) -> vec3f {
  let H = normalize(L + V);
  let nh = clamp(dot(N, H), 0.0, 1.0);
  let nl = max(0.0, dot(N, L));
  let fresnel = schlickFresnel(f0, clamp(dot(V, H), 0.0, 1.0));
  // Finite emitter footprint, separate from the much wider brushed lobe.
  let mirror = exp((nh * nh - 1.0) / (0.09 * 0.09));
  let brushed = ggxAniso(N, V, L, T, cross(N, T), 0.38, 0.079);
  return fresnel * nl * (mirror * 2.4 + brushed * 0.32);
}

fn conductorProbe(N: vec3f, V: vec3f, L: vec3f, f0: vec3f, silver: f32) -> vec3f {
  let R = reflect(-V, N);
  let env = studioReflection(R, 0.18, L, r.rimCol.rgb);
  let y = dot(env, vec3f(0.2126, 0.7152, 0.0722));
  let radiance = mix(env, vec3f(y), 0.60 + silver * 0.34);
  return schlickFresnel(f0, clamp(dot(N, V), 0.0, 1.0)) * radiance * (0.12 + 0.68 * smoothstep(0.32, 1.02, y));
}

fn strandLight(T: vec3f, N: vec3f, V: vec3f, L: vec3f, light: vec3f, base: vec3f, shift: f32, gloss: f32) -> vec3f {
  let H = normalize(L + V);
  let reflection = normalize(T + N * (shift - 0.085));
  let transmission = normalize(T + N * (0.155 + 0.72*shift));
  let h1 = dot(reflection,H);
  let h2 = dot(transmission,H);
  let band = pow(max(0.0,1.0-h1*h1), 590.0);
  let echo = pow(max(0.0,1.0-h2*h2), 148.0);
  let visible = smoothstep(0.04,0.54,dot(N,L)) * smoothstep(0.23,0.78,dot(N,H));
  let dye = sqrt(base) * mix(vec3f(1.0), light, 0.64);
  return (gloss * dye * band * 0.86 + base * light * echo * 0.66) * visible;
}

fn pavilion(N: vec3f, V: vec3f, L: vec3f, back: vec3f, ior: f32) -> f32 {
  let incoming = refract(-L, N, 1.0/ior);
  let outgoing = -refract(-V, N, 1.0/ior);
  let focus = dot(reflect(incoming, back), outgoing);
  return exp(46.0 * (min(1.0, focus) - 1.0));
}

fn paintedJewel(N: vec3f, V: vec3f, L: vec3f, base: vec3f, f0: vec3f, rough: f32, clarity: f32, curvature: f32) -> vec3f {
  let spec = ggxIso(N, V, L, rough);
  let H = normalize(V + L);
  let align = clamp(dot(N, H), 0.0, 1.0);
  let peak = exp(520.0 * (align - 1.0)) * max(dot(N, L), 0.0);
  let shell = f0 * (spec / (1.0 + 0.76 * spec) + (1.4 + 4.0 * curvature) * peak);
  if (clarity <= 0.0) { return shell; }
  let back = normalize(vec3f(-N.xy, 0.92));
  let bounce = vec3f(pavilion(N,V,L,back,1.74), pavilion(N,V,L,back,1.77), pavilion(N,V,L,back,1.82));
  let nv = clamp(dot(N, V), 0.0, 1.0);
  let farSide = smoothstep(0.02, 0.34, -dot(N.xy, L.xy));
  let offset = nv - (0.84 + 0.08 * L.z);
  let arc = farSide * exp(-190.0 * offset * offset);
  let hue = base / max(0.02, max(base.r, max(base.g, base.b)));
  let absorption = -log(max(hue, vec3f(0.014)));
  let transmission = exp(-absorption * (0.24 + 0.55 * nv - 0.44 * arc));
  let internal = transmission * (0.068 + 1.02 * bounce + 2.22 * arc);
  let fresnel = schlickFresnel(f0, nv);
  return mix(shell, internal * (1.0 - fresnel) + fresnel * (peak * 17.0 + spec * 0.34), clarity);
}

fn glint(N: vec3f, V: vec3f, L: vec3f, energy: vec3f, width: f32) -> f32 {
  let align = dot(N, normalize(V + L));
  return smoothstep(1.0 - width, 0.99995, align) * max(0.0, dot(N, L)) * dot(energy, vec3f(0.213, 0.715, 0.072));
}

fn portraitLight(nl: f32, shadow: f32, sss: f32) -> vec3f {
  // Red scatters farther across the light terminator. Keep the drawn features sharp.
  let wrap = vec3f(0.29) + vec3f(0.26, 0.08, 0.03) * sss;
  return smoothstep(-wrap, vec3f(0.87), vec3f(nl)) * (0.30 + 0.70 * shadow);
}

fn satinLobe(n: vec3f, v: vec3f, l: vec3f, axis: vec3f, warp: f32, weft: f32) -> f32 {
  let weight = smoothstep(0.0, warp * warp, dot(n.xy, n.xy));
  let widthT = mix(sqrt(warp * weft), warp, weight);
  let widthB = warp * weft / widthT;
  return ggxAniso(n, v, l, axis, normalize(cross(n, axis)), widthT, widthB);
}

// x is the change in diffuse exposure, y is the directional fiber lobe.
fn textileLight(rest: vec3f, n: vec3f, l: vec3f, v: vec3f, kind: i32, cavity: f32, slope: vec2f, rough: f32, sheen: f32) -> vec2f {
  let h = normalize(v+l);
  let nl = dot(n,l);
  let nh = clamp(dot(n,h),0.0,1.0);
  let grazing = 1.0 - clamp(dot(n,v),0.0,1.0);
  let facing = smoothstep(-0.39,0.55,nl);
  let change = nl - dot(rest,l);
  if (kind == 1) {
    let wrap = smoothstep(-0.91,0.91,nl);
    let restWrap = smoothstep(-0.91,0.91,dot(rest,l));
    let pile = 1.0-smoothstep(-0.36,0.22,cavity);
    let nap = evalCharlieSheen(0.94,nh)*(0.20+1.10*grazing+0.40*pile);
    let velvet = smoothstep(-0.78,0.30,nl)*(nap + 0.27*grazing + 0.06*pile);
    return vec2f(1.23*(wrap-restWrap) - 0.40*cavity - 0.09, velvet*(1.0-smoothstep(0.02,0.55,cavity)));
  }
  if (kind == 2) {
    let warp = vec3f(1.0,-slope.x*0.7,0.0);
    let axis = normalize(warp - n*dot(n,warp));
    let silk = satinLobe(n, v, l, axis, 0.15, 0.52);
    let along = dot(h,axis);
    let ribbon = exp(-31.0*along*along) * nh*nh;
    return vec2f(1.68*change - 0.55*cavity - 0.36, facing*(ribbon + 0.46*silk/(0.66+silk)));
  }
  let nap = evalCharlieSheen(rough,nh);
  // The material buffer stores 8-bit UNORM. Compare the rounded bin.
  let pile = select(0.0, 0.76 + 0.24*sheen, min(rough,sheen) >= 184.0/255.0);
  let rim = grazing*grazing * smoothstep(-0.74,0.36,nl);
  let fuzz = nap * (0.14 + 0.86*sheen) * (0.10*facing + 0.62*rim);
  let side = smoothstep(0.04,0.58,grazing) * smoothstep(-0.56,0.42,nl);
  let velvet = (nap + 0.19)*side*4.4;
  let fiber = mix(fuzz, velvet, pile) * (1.0-smoothstep(0.05,0.64,cavity));
  if (kind == 3) {
    let face = dot(n.xy,l.xy);
    return vec2f(change*1.86 + 1.14*face - 1.20*cavity - 0.06 - 0.32*pile, fiber);
  }
  return vec2f(change*1.25 - 0.48*cavity - 0.32*pile, fiber);
}

fn crystalEyeLight(p: vec2f, N: vec3f, L: vec3f, color: vec3f, pigment: vec3f) -> vec3f {
  // The transmitted ray reaches the far wall of the iris bowl.
  let ray = refract(-L, N, 1.0 / 1.38);
  let radius = length(p);
  let facing = dot(p, ray.xy) / max(0.001, radius * length(ray.xy));
  let arc = exp(-180.0 * pow(abs(radius - 0.53), 2.0)) * smoothstep(0.18, 0.96, facing);
  let core = exp(-240.0 * pow(abs(radius - 0.34), 2.0)) * smoothstep(0.58, 1.0, facing);
  let transmission = pigment * (0.68 * arc + 0.20 * core) * smoothstep(0.05, 0.48, length(ray.xy));
  return transmission * mix(vec3f(1.0), color, 0.28);
}
`;

  // vendor/wgsl_relight.js?v=10.3.20
  var RELIGHT_POST_WGSL = `
struct RelightUniforms {
  flags: vec4f,      // x=timeSec, y=hasMaps, z=aspect, w=bgMode(0=trans,1=img,2=candle,3=moon)
  skyAmb: vec4f,     // rgb=sky/upper ambient, w=aoStrength
  gndAmb: vec4f,     // rgb=ground/bounce ambient, w=sssStrength
  keyDir: vec4f,     // xyz=3D key dir (or 3D candle pos when bgMode==2), w=selfShadowStrength
  keyCol: vec4f,     // rgb=3D key HDR color, w=keyWrap
  rimDir: vec4f,     // xyz=3D backlit rim & sunUV dir, w=rimStrength
  rimCol: vec4f,     // rgb=rim & volumetric ray color, w=rimPower
  volCfg: vec4f,     // x=rayStrength, y=rayShadow, z=parallaxX, w=parallaxY
  matCfg: vec4f,     // x=metalGain, y=hairGain, z=bgAspect, w=bgExposure
  lanternPos: vec4f, // x=u, y=v, z=depthZ, w=strength
  lanternCol: vec4f, // rgb=lantern HDR color, w=falloffK
  matFx1: vec4f,     // x=masterOn, y=jewelGain, z=hairShadowGain, w=hairAnisoGain
  matFx2: vec4f,     // x=eyeGain, y=impastoGain, z=bloomGain, w=particlesGain
  headState: vec4f,  // x=sinY, y=sinP, z=sinR, w=eyeOpenAvg
  lanVel: vec4f,     // x=lanVx, y=lanVy, z=dtSec, w=zoomScale
  styleCfg: vec4f,   // x=medium, y=window light, z=iris depth, w=hair response
  eyeCenters: vec4f, // xy=rightEyeUV, zw=leftEyeUV
  eyeRadii: vec4f,   // xy=rightEyeRadUV, zw=leftEyeRadUV
  materialCfg: vec4f, // x = authored material map, yz = left slope, w = layered eye bits
  irisLens: vec4f,   // xy = right slope, zw = right and left aperture gates
  cloth: vec4f,
};

@group(0) @binding(0) var<uniform> r: RelightUniforms;
@group(0) @binding(1) var rSampler: sampler;
@group(0) @binding(2) var uSceneColor: texture_2d<f32>;
@group(0) @binding(3) var uGbufNorm: texture_2d<f32>;
@group(0) @binding(4) var uGbufDepth: texture_2d<f32>;
@group(0) @binding(5) var uBgTex: texture_2d<f32>;
@group(0) @binding(6) var uMaskTex: texture_2d<f32>;
@group(0) @binding(7) var uGbufMat: texture_2d<f32>;
@group(0) @binding(8) var uGbufAux: texture_2d<f32>;
@group(0) @binding(9) var uGbufFx: texture_2d<f32>;

@group(0) @binding(10) var uTextile: texture_multisampled_2d<f32>;

struct POut {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
};

struct PostResult {
  @location(0) baseOut: vec4f,
  @location(1) bloomSeed: vec4f,
};

@vertex
fn vs_post(@builtin(vertex_index) vi: u32) -> POut {
  var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
  var u = array<vec2f, 3>(vec2f(0.0, 1.0), vec2f(2.0, 1.0), vec2f(0.0, -1.0));
  var o: POut;
  o.pos = vec4f(p[vi], 0.0, 1.0);
  o.uv = u[vi];
  return o;
}

fn coverUV(uv: vec2f, scrAspect: f32, texAspect: f32, px: f32, py: f32) -> vec2f {
  var c = uv - vec2f(0.5);
  if (scrAspect > texAspect) {
    c.y *= texAspect / max(0.01, scrAspect);
  } else {
    c.x *= scrAspect / max(0.01, texAspect);
  }
  c = c * 0.94 + vec2f(0.5) + vec2f(px, py);
  return clamp(c, vec2f(0.002), vec2f(0.998));
}

${SURFACE_WGSL}

fn fbm3(p: vec2f) -> f32 {
  var v = 0.0;
  var amp = 0.54;
  var q = p;
  for (var i: i32 = 0; i < 3; i = i + 1) {
    v += amp * vNoise(q);
    q = q * 2.04 + vec2f(13.7, 7.3);
    amp *= 0.48;
  }
  return v;
}

fn screenBlend(base: vec3f, addCol: vec3f) -> vec3f {
  let b = clamp(base, vec3f(0.0), vec3f(1.0));
  let c = clamp(addCol, vec3f(0.0), vec3f(1.0));
  return vec3f(1.0) - (vec3f(1.0) - b) * (vec3f(1.0) - c);
}

fn toLinear(c: vec3f) -> vec3f {
  return pow(max(c, vec3f(0.0)), vec3f(2.2));
}

fn toSrgb(c: vec3f) -> vec3f {
  return pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.2));
}

fn filmicShoulderLin(c: vec3f) -> vec3f {
  let x = max(c, vec3f(0.0));
  let peak = max(x.r, max(x.g, x.b));
  if (peak <= 0.56) {
    return x;
  }
  let hlW = smoothstep(0.56, 1.45, peak);
  let agxInset = vec3f(
    dot(x, vec3f(0.842479, 0.078433, 0.079223)),
    dot(x, vec3f(0.042328, 0.878468, 0.079166)),
    dot(x, vec3f(0.042375, 0.078433, 0.879142)),
  );
  let y = mix(x, agxInset, hlW * 0.55);
  let pY = max(y.r, max(y.g, y.b));
  let excess = max(pY - 0.56, 0.0);
  let pOut = 0.56 + (excess * 0.44) / (0.44 + excess * 1.15);
  let comp = y * (pOut / max(pY, 0.0001));
  let agxOut = vec3f(
    dot(comp, vec3f(1.196879, -0.098020, -0.099029)),
    dot(comp, vec3f(-0.052896, 1.151903, -0.098961)),
    dot(comp, vec3f(-0.052971, -0.098043, 1.151073)),
  );
  let res = mix(comp, agxOut, hlW * 0.42);
  let lum = dot(res, vec3f(0.2126, 0.7152, 0.0722));
  return clamp(mix(res, vec3f(lum), smoothstep(0.86, 1.06, pOut) * 0.22), vec3f(0.0), vec3f(1.0));
}

fn decodeNorm(gn: vec4f) -> vec3f {
  if (gn.a <= 0.01) {
    return vec3f(0.0, 0.0, 1.0);
  }
  let nDec = (gn.rgb / gn.a) * 2.0 - vec3f(1.0);
  let nl = length(nDec);
  return select(vec3f(0.0, 0.0, 1.0), nDec / nl, nl > 0.05);
}
${BRDF_WGSL}${SHADOWS_WGSL}${MATERIALS_WGSL}
fn computePost(uv: vec2f) -> PostResult {
  let tSec = r.flags.x;
  let hasMaps = r.flags.y > 0.5;
  let aspect = r.flags.z;
  let bgMode = r.flags.w;
  let mode = i32(r.styleCfg.x);
  let art = mode >= GOLD;
  let afternoon = r.styleCfg.y > 0.5;
  let inkLum = vec3f(0.299,0.587,0.114);
  var paint = vec3f(0.0);
  let fxOn = r.matFx1.x > 0.5;
  let fxJewel = select(0.0, r.matFx1.y, fxOn);
  let fxHairShad = select(0.0, r.matFx1.z, fxOn);
  let fxHairAniso = select(0.0, r.matFx1.w, fxOn);
  let fxEye = select(0.0, r.matFx2.x, fxOn);
  let fxImpasto = select(0.0, r.matFx2.y, fxOn && !art);
  let fxBloom = select(0.0, r.matFx2.z, fxOn);
  let dimsPost = vec2f(textureDimensions(uSceneColor, 0));
  let dpiK = clamp(dimsPost.y / 900.0, 0.85, 2.4);

  let sc = textureSampleLevel(uSceneColor, rSampler, uv, 0.0);
  let a = clamp(sc.a, 0.0, 1.0);

  var N_sharp = vec3f(0.0, 0.0, 1.0);
  var D = 0.55;
  var metalRaw = 0.0;
  var matEnc = 0.0;
  var roughVal = 0.65;
  var sheenVal = 0.55;
  var bakedAO = 1.0;
  var tang2 = vec2f(0.0, -1.0);
  var hairMask = 0.0;
  var accMask = 0.0;
  var surfaceOrder = 0.0;
  var flowCurv = 0.5;

  if (hasMaps || mode != CLASSIC) {
    let gn = textureSampleLevel(uGbufNorm, rSampler, uv, 0.0);
    let gd = textureSampleLevel(uGbufDepth, rSampler, uv, 0.0);
    let gm = textureSampleLevel(uGbufMat, rSampler, uv, 0.0);
    let ga = textureSampleLevel(uGbufAux, rSampler, uv, 0.0);
    let gf = textureSampleLevel(uGbufFx, rSampler, uv, 0.0);
    N_sharp = decodeNorm(gn);
    if (gd.a > 0.01) {
      D = clamp(gd.r / gd.a, 0.0, 1.0);
      metalRaw = clamp(gd.g / gd.a, 0.0, 1.0);
      matEnc = clamp(gd.b / gd.a, 0.0, 1.0);
    }
    if (art) {
      paint = gm.rgb / max(gm.a,0.012);
    } else if (gm.a > 0.01) {
      roughVal = clamp(gm.r / gm.a, 0.05, 1.0);
      sheenVal = clamp(gm.g / gm.a, 0.0, 1.0);
      bakedAO = clamp(gm.b / gm.a, 0.45, 1.0);
    }
    if (ga.a > 0.01) {
      tang2 = (ga.rg / ga.a) * 2.0 - vec2f(1.0);
      hairMask = clamp(ga.b / ga.a, 0.0, 1.0);
    }
    if (gf.a > 0.01) {
      accMask = clamp(gf.r / gf.a, 0.0, 1.0);
      surfaceOrder = clamp(gf.g / gf.a, 0.0, 1.0);
      if (surfaceOrder == 0.0) {
        surfaceOrder = select(ga.r / max(ga.a, 0.01), metalRaw, hairMask > 0.5);
      }
      if (hairMask > 0.5) { metalRaw = 0.0; }
      flowCurv = clamp(gf.b / gf.a, 0.0, 1.0);
    }
  } else if (a > 0.01) {
    let eps = vec2f(0.0042 / max(0.5, aspect), 0.0042);
    let aR = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(eps.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aL = textureSampleLevel(uSceneColor, rSampler, clamp(uv - vec2f(eps.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aU = textureSampleLevel(uSceneColor, rSampler, clamp(uv - vec2f(0.0, eps.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aD = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(0.0, eps.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
    N_sharp = normalize(vec3f((aL - aR) * 1.4, (aD - aU) * 1.4, 0.85));
    D = clamp(0.48 + 0.35 * (1.0 - length(uv - vec2f(0.5, 0.44))), 0.15, 0.90);
  }

  let hasBgOpaque = bgMode > 0.5;
  var bgRgb = vec3f(0.0);
  var bloomEmit = vec3f(0.0);
  var starEmit = 0.0;
  let bgUV = coverUV(uv, aspect, r.matCfg.z, r.volCfg.z, r.volCfg.w);
  let vig = 1.0 - 0.34 * smoothstep(0.32, 0.98, length((uv - vec2f(0.5, 0.45)) * vec2f(aspect * 0.72, 1.0)));
  let lanOn = r.lanternPos.w > 0.005;

  let rayOrigin = select(vec2f(-0.34, -0.36), vec2f(1.36, -0.42), bgMode >= 2.5);
  let toLightUV = rayOrigin - uv;
  let lightDirUV = toLightUV / max(0.001, length(toLightUV));

  if (bgMode < 1.5) {
    let rawBg = textureSampleLevel(uBgTex, rSampler, bgUV, 0.0).rgb;
    bgRgb = pow(clamp(rawBg, vec3f(0.0), vec3f(1.0)), vec3f(1.12)) * r.matCfg.w * vig;
  } else if (bgMode >= 1.5 && bgMode < 2.5) {
    let cPos = select(r.keyDir.xy, r.lanternPos.xy, lanOn);
    let dGlow = length((uv - cPos) * vec2f(aspect * 0.78, 1.0));
    bgRgb = mix(vec3f(0.16, 0.125, 0.105), vec3f(0.016, 0.016, 0.026), smoothstep(0.04, 0.86, dGlow));
    bgRgb = screenBlend(bgRgb, vec3f(1.0, 0.88, 0.70) * exp(-dGlow * 6.0) * 0.24);
  } else if (bgMode >= 2.5) {
    let skyGrad = smoothstep(0.0, 1.25, length((uv - vec2f(0.92, 0.06)) * vec2f(aspect * 0.65, 1.0)));
    let skyCloud = fbm3(vec2f(uv.x * aspect * 1.8 - tSec * 0.018, uv.y * 2.6 + 1.4));
    bgRgb = mix(vec3f(0.072, 0.102, 0.182), vec3f(0.016, 0.023, 0.048), skyGrad);
    let cloudMist = smoothstep(0.36, 0.78, skyCloud) * (1.0 - skyGrad * 0.65) * 0.12;
    bgRgb = screenBlend(bgRgb, vec3f(0.76, 0.86, 1.0) * cloudMist);
  }

  let rayStr = r.volCfg.x;
  let rayShad = r.volCfg.y;
  let rimColor = r.rimCol.rgb;
  let L_rim = normalize(r.rimDir.xyz);

  var volBeam = 0.0;
  var volShadow = 0.0;
  var volWrap = 0.0;
  if (rayStr > 0.005 || rayShad > 0.005) {
    let perp = vec2f(-lightDirUV.y / max(0.5, aspect), lightDirUV.x);
    if (bgMode < 1.5) {
      let stepLen = 0.0115;
      var scatter = 0.0;
      var od = 0.0;
      var odSoft = 0.0;
      var decay = 1.0;
      var wNorm = 0.0;
      for (var s: i32 = 1; s <= 56; s = s + 1) {
        let fi = f32(s) - 0.5;
        let p = uv + lightDirUV * (stepLen * fi);
        if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) {
          break;
        }
        let aC = textureSampleLevel(uSceneColor, rSampler, p, 0.0).a;
        let aL = textureSampleLevel(uSceneColor, rSampler, clamp(p - perp * 0.018, vec2f(0.0), vec2f(1.0)), 0.0).a;
        let aR = textureSampleLevel(uSceneColor, rSampler, clamp(p + perp * 0.018, vec2f(0.0), vec2f(1.0)), 0.0).a;
        let occ = smoothstep(0.20, 0.85, aC * 0.50 + (aL + aR) * 0.25);
        od += occ * 0.105;
        odSoft += occ * 0.048;

        let pBgUV = coverUV(p, aspect, r.matCfg.z, r.volCfg.z, r.volCfg.w);
        let bl = dot(textureSampleLevel(uBgTex, rSampler, pBgUV, 0.0).rgb, vec3f(0.299, 0.587, 0.114));
        let winEmit = smoothstep(0.46, 0.84, bl) * smoothstep(0.68, 0.42, p.y);
        scatter += decay * winEmit * exp(-od);
        wNorm += decay;
        decay *= 0.980;
      }
      let normS = scatter / max(0.001, wNorm);
      let diagReach = smoothstep(1.30, 0.18, uv.x * 0.92 + uv.y * 0.32);
      volBeam = normS * 1.45 * diagReach;
      volShadow = (1.0 - exp(-od * 0.65)) * diagReach * smoothstep(0.18, 0.55, uv.x);
      volWrap = clamp(exp(-odSoft) * diagReach, 0.0, 1.0);
    } else if (bgMode >= 2.5) {
      let stepLen = 0.0115;
      var od = 0.0;
      var odSoft = 0.0;
      for (var s: i32 = 1; s <= 56; s = s + 1) {
        let fi = f32(s) - 0.5;
        let p = uv + lightDirUV * (stepLen * fi);
        if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) {
          break;
        }
        let aC = textureSampleLevel(uSceneColor, rSampler, p, 0.0).a;
        let aL = textureSampleLevel(uSceneColor, rSampler, clamp(p - perp * 0.026, vec2f(0.0), vec2f(1.0)), 0.0).a;
        let aR = textureSampleLevel(uSceneColor, rSampler, clamp(p + perp * 0.026, vec2f(0.0), vec2f(1.0)), 0.0).a;
        let occ = smoothstep(0.20, 0.85, aC * 0.44 + (aL + aR) * 0.28);
        od += occ * 0.070;
        odSoft += occ * 0.0325;
      }
      let shaftCoord = dot(uv * vec2f(aspect, 1.0), vec2f(0.62, 0.78));
      let cBand1 = fbm3(vec2f(shaftCoord * 3.2 - tSec * 0.028, 1.7));
      let cBand2 = fbm3(vec2f(shaftCoord * 6.4 - tSec * 0.020, 5.3));
      let cloudShaft = smoothstep(0.28, 0.74, cBand1 * 0.65 + cBand2 * 0.35);
      let topFalloff = smoothstep(1.25, -0.05, uv.y * 0.85 + (1.0 - uv.x) * 0.55);
      let softVis = mix(0.28, 1.0, exp(-od));
      volBeam = cloudShaft * topFalloff * softVis * 0.62;
      volShadow = (1.0 - exp(-od * 0.55)) * topFalloff * 0.42;
      volWrap = clamp(exp(-odSoft) * topFalloff, 0.0, 1.0);
    }
  }

  if (hasBgOpaque) {
    let bgLuma = dot(bgRgb, vec3f(0.299, 0.587, 0.114));
    bgRgb *= (1.0 - clamp(volShadow * rayShad * 0.46, 0.0, 0.40));
    let beamGain = volBeam * rayStr * 0.72 * (1.0 - bgLuma * 0.52);
    bgRgb = screenBlend(bgRgb, rimColor * beamGain);
  }

  if (hasBgOpaque && lanOn && !(bgMode >= 1.5 && bgMode < 2.5)) {
    let ld = length((r.lanternPos.xy - uv) * vec2f(aspect, 1.0));
    bgRgb = screenBlend(bgRgb, r.lanternCol.rgb * exp(-ld * 4.6) * r.lanternPos.w * 0.16);
  }
  if (afternoon) {
    // Conservatory plate. The existing upper rail runs into the back wall
    // at about (0.37,0.30). Stop its penumbra before the shelving.
    let wall = smoothstep(0.38, 0.46, bgUV.x) * (1.0 - smoothstep(0.57, 0.74, bgUV.x));
    let crossbar = bgUV.y - 0.30 - (bgUV.x - 0.37) * 0.85;
    let shade = 1.0 - smoothstep(0.0, 0.052, abs(crossbar));
    let recess = smoothstep(0.34, 0.70, bgUV.x);
    bgRgb *= vec3f(1.0) - vec3f(0.182, 0.161, 0.121) * recess - 0.28 * wall * shade;
  }

  if (hasBgOpaque && art) {
    let y = dot(bgRgb,inkLum);
    if (mode == COMIC) {
      let dotGrid = length(fract(bgUV*vec2f(130.0,97.5))-0.5);
      bgRgb = mix(vec3f(0.044,0.036,0.155),vec3f(0.95,0.19,0.32),smoothstep(0.05,0.54,y));
      bgRgb *= 0.78+0.22*smoothstep(0.14,0.27,dotGrid);
    }
    if (mode == HOLO) { bgRgb = bgRgb*vec3f(0.71,0.78,1.08) + vec3f(0.029,0.020,0.062); }
    if (mode == CEL) { bgRgb = mix(vec3f(y),bgRgb,1.14) * vec3f(0.86,0.92,1.10); }
    if (mode == WASH) { bgRgb = mix(bgRgb, vec3f(0.67,0.78,0.86), 0.067 + 0.43*y); }
    if (mode == GOLD) { bgRgb = mix(vec3f(0.014,0.054,0.088),vec3f(0.93,0.56,0.17),smoothstep(0.01,0.60,y)); }
    if (mode == ACRYLIC) { bgRgb = mix(bgRgb, vec3f(y) * vec3f(0.91, 0.83, 1.1), 0.36) + vec3f(0.034, 0.018, 0.051); }
  }
  let zoomScale = max(0.5, r.lanVel.w);

  let invPost = (vec2f(1.0) / max(dimsPost, vec2f(64.0))) * clamp(dpiK * 0.9, 0.85, 1.6);
  let footprint = length(fwidth(N_sharp.xy));
  var charRgb = vec3f(0.0);
  var edgeDeHaloAlpha = a;
  if (a > 0.002) {
    var baseRgb = clamp(sc.rgb / max(a, 0.012), vec3f(0.0), vec3f(1.0));
    if (a < 0.92) {
      let s1 = invPost;
      let s2 = invPost * 2.4;
      let nN = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(0.0, -s1.y), vec2f(0.0), vec2f(1.0)), 0.0);
      let nS = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(0.0, s1.y), vec2f(0.0), vec2f(1.0)), 0.0);
      let nW = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(-s1.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0);
      let nE = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(s1.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0);
      let fN = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(0.0, -s2.y), vec2f(0.0), vec2f(1.0)), 0.0);
      let fS = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(0.0, s2.y), vec2f(0.0), vec2f(1.0)), 0.0);
      let fW = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(-s2.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0);
      let fE = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(s2.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0);
      let fNW = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(-s2.x, -s2.y), vec2f(0.0), vec2f(1.0)), 0.0);
      let fNE = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(s2.x, -s2.y), vec2f(0.0), vec2f(1.0)), 0.0);
      let fSW = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(-s2.x, s2.y), vec2f(0.0), vec2f(1.0)), 0.0);
      let fSE = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(s2.x, s2.y), vec2f(0.0), vec2f(1.0)), 0.0);
      var best = sc;
      if (nN.a > best.a) { best = nN; }
      if (nS.a > best.a) { best = nS; }
      if (nW.a > best.a) { best = nW; }
      if (nE.a > best.a) { best = nE; }
      if (fN.a > best.a) { best = fN; }
      if (fS.a > best.a) { best = fS; }
      if (fW.a > best.a) { best = fW; }
      if (fE.a > best.a) { best = fE; }
      if (fNW.a > best.a) { best = fNW; }
      if (fNE.a > best.a) { best = fNE; }
      if (fSW.a > best.a) { best = fSW; }
      if (fSE.a > best.a) { best = fSE; }
      if (best.a > a + 0.05 && best.a > 0.25) {
        let bestRgb = clamp(best.rgb / max(best.a, 0.012), vec3f(0.0), vec3f(1.0));
        let curL = dot(baseRgb, inkLum);
        let bestL = dot(bestRgb, inkLum);
        let brightDiff = smoothstep(0.025, 0.14, curL - bestL);
        let haloW = brightDiff * (1.0 - smoothstep(0.18, 0.90, a));
        baseRgb = mix(baseRgb, bestRgb, haloW * 0.96);
        edgeDeHaloAlpha = a * (1.0 - brightDiff * (1.0 - smoothstep(0.06, 0.42, a)) * 0.68);
      }
    }
    let solidAlpha = smoothstep(0.12, 0.72, a);

    let maskVal = textureSampleLevel(uMaskTex, rSampler, uv, 0.0);
    let skinLayer = clamp(matEnc, 0.0, 1.0);
    let faceLayer = clamp(maskVal.r * skinLayer, 0.0, 1.0);
    let eyeLayer = clamp(max(maskVal.g, maskVal.b), 0.0, 1.0) * smoothstep(0.35, 0.85, skinLayer);
    let irisMask = clamp(maskVal.a, 0.0, 1.0) * eyeLayer;

    let useR = maskVal.g >= maskVal.b;
    let layered = (u32(r.materialCfg.w) & select(2u, 1u, useR)) != 0u;
    let depthEyes = layered && r.styleCfg.z > 0.5 && mode == OPTICS;
    var eyeGate = 0.0;
    var eyeLocal = vec2f(0.0);
    var hasEyeDome = false;
    var lidOcc = 0.0;
    var lowerTear = 0.0;
    if (fxEye > 0.01 && eyeLayer > 0.05) {
      let zEye = clamp(zoomScale, 0.65, 3.5);
      let dR = (uv - r.eyeCenters.xy) / max(r.eyeRadii.xy, vec2f(0.002));
      let dL = (uv - r.eyeCenters.zw) / max(r.eyeRadii.zw, vec2f(0.002));
      let eRad = select(r.eyeRadii.zw, r.eyeRadii.xy, useR);
      let pRaw = select(dL, dR, useR);
      if (eRad.x > 0.0035 && length(pRaw) < 2.2) {
        eyeLocal = clamp(pRaw, vec2f(-1.2), vec2f(1.2));
        hasEyeDome = true;
      }

      eyeGate = select(r.irisLens.w, r.irisLens.z, useR);
      if (!layered && hasEyeDome && irisMask > 0.25) {
        let r2 = clamp(dot(eyeLocal, eyeLocal), 0.0, 1.0);
        let depthK = (1.0 - r2 * 0.78);
        let refractShift = (vec2f(r.headState.x * 0.16 - r.volCfg.z * 2.8, -r.headState.y * 0.14 + r.volCfg.w * 2.4) - eyeLocal * 0.08) * eRad * depthK;
        let ruv = clamp(uv + refractShift * select(1.0,1.22,mode == OPTICS), vec2f(0.002), vec2f(0.998));
        let rMask = textureSampleLevel(uMaskTex, rSampler, ruv, 0.0);
        let rValid = smoothstep(0.35, 0.85, rMask.a * max(rMask.g, rMask.b));
        let rSc = textureSampleLevel(uSceneColor, rSampler, ruv, 0.0);
        if (rSc.a > 0.45 && rValid > 0.05) {
          let rRgb = clamp(rSc.rgb / max(rSc.a, 0.012), vec3f(0.0), vec3f(1.0));
          baseRgb = mix(baseRgb, rRgb, rValid * smoothstep(0.30, 0.80, irisMask) * 0.72 * fxEye);
        }
      }

      let lidDists = array<f32, 5>(0.0012, 0.0025, 0.0042, 0.0062, 0.0086);
      let lidWts   = array<f32, 5>(0.34,   0.26,   0.19,   0.13,   0.08);
      var aboveMissing = 0.0;
      for (var s: i32 = 0; s < 5; s = s + 1) {
        let pUp = clamp(uv - vec2f(0.0, lidDists[s] * zEye), vec2f(0.001), vec2f(0.999));
        let mUp = textureSampleLevel(uMaskTex, rSampler, pUp, 0.0);
        let openUp = max(mUp.g, mUp.b);
        aboveMissing += (1.0 - openUp) * lidWts[s];
      }
      let pDn = clamp(uv + vec2f(0.0, 0.0024 * zEye), vec2f(0.001), vec2f(0.999));
      let mDn = textureSampleLevel(uMaskTex, rSampler, pDn, 0.0);
      lowerTear = (1.0 - max(mDn.g, mDn.b)) * eyeLayer * fxEye;
      let blinkDeepen = 1.0 + (1.0 - clamp(r.headState.w, 0.0, 1.0)) * 0.72 + clamp(-r.headState.y, 0.0, 0.5) * 0.85;
      lidOcc = clamp(aboveMissing * 1.32 * blinkDeepen, 0.0, 0.82) * eyeLayer * fxEye;
    }

    let baseLin = toLinear(baseRgb);
    let luma = dot(baseRgb, vec3f(0.299, 0.587, 0.114));
    let lineProtect = smoothstep(0.07, 0.24, luma);

    let skinMask = skinLayer * (1.0 - accMask);
    let optics = mode == OPTICS && fxOn;
    let adaptWhite = optics;

    var N_use = N_sharp;
    let matteW = smoothstep(0.68, 0.90, roughVal);
    let clothBase = (1.0 - skinMask) * (1.0 - eyeLayer) * (1.0 - hairMask) * (1.0 - accMask) * (1.0 - smoothstep(0.55, 0.82, metalRaw)) * solidAlpha;
    var weave = vec4f(0.0);
    if (r.cloth.x + r.cloth.y > 0.0 && clothBase > 0.985 && metalRaw < 0.16 &&
        max(max(eyeLayer,skinLayer),max(hairMask,accMask)) < 0.002 && fxImpasto > 0.01) {
      weave = textureLoad(uTextile, vec2i(uv*dimsPost), 0);
    }
    let woven = weave.a > 0.0;
    let weaveGain = r.cloth.x * weave.a;
    let slope = weave.rg * 2.0 - 1.0;
    let kind = i32(weave.b * 4.0);
    let satin = select(roughVal < 0.63, kind == 2, woven);
    let silkCloth = select(0.0, clothBase * smoothstep(0.18, 0.44, sheenVal), satin);
    let cavity = (fract(weave.b*4.0)-0.5)/0.46;
    let yarnNormal = normalize(vec3f(N_use.xy + slope*1.28, max(0.34, N_use.z)));

    var ao = 1.0;
    if (hasMaps && r.skyAmb.w > 0.01) {
      let aoDirs = array<vec2f, 8>(
        vec2f(1.0, 0.0), vec2f(-1.0, 0.0), vec2f(0.0, 1.0), vec2f(0.0, -1.0),
        vec2f(0.707, 0.707), vec2f(-0.707, 0.707), vec2f(0.707, -0.707), vec2f(-0.707, -0.707)
      );
      var aoOcc = 0.0;
      for (var k: i32 = 0; k < 8; k = k + 1) {
        let rad = select(0.015, 0.008, (k & 1) == 0);
        let p = clamp(uv + vec2f(aoDirs[k].x / max(0.5, aspect), aoDirs[k].y) * rad, vec2f(0.001), vec2f(0.999));
        let gdk = textureSampleLevel(uGbufDepth, rSampler, p, 0.0);
        if (gdk.a > 0.55) {
          let dz = (gdk.r / gdk.a) - D;
          aoOcc += smoothstep(0.048, 0.145, dz) * smoothstep(0.30, 0.16, dz);
        }
      }
      let aoScale = (1.0 - eyeLayer * 0.90) * (1.0 - skinMask * 0.28) * solidAlpha;
      ao = 1.0 - clamp((aoOcc * 0.125) * r.skyAmb.w * aoScale, 0.0, 0.30);
    }
    ao *= mix(1.0, bakedAO, 0.75 * solidAlpha * (1.0 - eyeLayer));

    let isCandlePoint = bgMode >= 1.5 && bgMode < 2.5;
    var L_key = vec3f(-0.7, 0.5, 0.5);
    var keyAtt = 1.0;
    if (isCandlePoint) {
      let cPos = select(r.keyDir.xyz, r.lanternPos.xyz, lanOn);
      let dxy = (cPos.xy - uv) * vec2f(aspect, 1.0);
      let dz = clamp((cPos.z - D) * 0.28, 0.16, 0.28);
      let toC = vec3f(dxy.x, -dxy.y, dz);
      let d2 = dot(toC, toC);
      L_key = toC / sqrt(max(d2, 0.0008));
      keyAtt = 1.0 / (1.0 + d2 * 3.4);
    } else {
      L_key = normalize(r.keyDir.xyz);
      if (lanOn) {
        keyAtt = mix(1.0, 0.40, clamp(r.lanternPos.w, 0.0, 1.0));
      }
    }

    var selfShad = 1.0;
    if (hasMaps && r.keyDir.w > 0.01) {
      let rawShad = marchSelfShadow(uv, D, L_key, aspect);
      let faceSoftShad = mix(1.0, 0.56, faceLayer);
      let shadGain = r.keyDir.w * mix(mix(0.90, 0.74, matteW), 0.62 * faceSoftShad, skinMask) * solidAlpha;
      selfShad = mix(1.0, rawShad, shadGain);
    }

    let receive = solidAlpha * (1.0 - eyeLayer * 0.84) * fxHairShad;
    let canCast = (hasMaps || mode != CLASSIC) && receive > 0.01 && surfaceOrder < 0.999;
    let torso = smoothstep(0.59, 0.83, flowCurv) * (1.0 - max(hairMask, accMask));
    let body = vec3f(torso, torsoSkin(skinLayer), luma);
    // Interleaved gradient noise indexes the pixel, never the frame. Only
    // move the samples within their strata so the weight sum stays fixed.
    let pixel = floor(uv * dimsPost);
    let seed = vec2f(0.06711056, 0.00583715);
    let jitter = fract(52.9829189 * fract(vec2f(dot(pixel, seed), dot(pixel.yx, seed))));
    var castKey = vec2f(0.0);
    if (canCast) {
      castKey = layerShadow(uv, surfaceOrder, D, body, L_key, aspect, zoomScale, jitter) * receive;
    }
    let lanActive = lanOn && !isCandlePoint;
    var Ll_save = vec3f(0.0, 0.0, 1.0);
    var lAtt_save = 0.0;
    var castLamp = vec2f(0.0);
    if (lanActive) {
      let dxy = (r.lanternPos.xy - uv) * vec2f(aspect, 1.0);
      let dz = clamp((r.lanternPos.z - D) * 0.22, 0.11, 0.24);
      let toL = vec3f(dxy.x, -dxy.y, dz);
      let d2 = dot(toL, toL);
      let Ll = toL / sqrt(max(d2, 0.0008));
      let lAtt = r.lanternPos.w / (1.0 + d2 * 4.2);
      Ll_save = Ll;
      lAtt_save = lAtt;
      if (canCast) {
        castLamp = layerShadow(uv, surfaceOrder, D, body, Ll, aspect, zoomScale, jitter) * receive;
      }
    }

    let lampShare = lAtt_save / (keyAtt + lAtt_save);
    let cool = smoothstep(0.86, 1.19, r.keyCol.b / max(0.01, r.keyCol.r));
    let skinWrap = vec3f(0.095, 0.034, 0.032) * skinMask;
    let warmTint = vec3f(0.42, 0.29, 0.37) + skinWrap;
    let castTint = mix(warmTint, vec3f(0.32, 0.36, 0.55) + skinWrap, cool);
    let keyCastCol = mix(vec3f(1.0), castTint, min(1.0, dot(castKey, vec2f(0.35, 1.13))));
    let lCast_save = mix(vec3f(1.0), warmTint, min(1.0, dot(castLamp, vec2f(0.35, 1.13))));
    let contact = min(0.86, dot(mix(castKey, castLamp, lampShare), vec2f(0.53, 0.47)));
    let ambContact = mix(vec3f(1.0), mix(castTint, warmTint, lampShare), contact);

    let hemi = N_use.y * 0.5 + 0.5;
    let oppBounce = max(dot(N_use, -L_key), 0.0) * 0.16;
    let isMoon = bgMode >= 2.5;
    var ambLin = (mix(r.gndAmb.rgb, r.skyAmb.rgb, hemi) + r.gndAmb.rgb * oppBounce) * ao * ambContact;
    if (isMoon && faceLayer > 0.1) {
      let moonFaceWarm = mix(vec3f(1.0), vec3f(1.09, 1.01, 0.90), faceLayer * 0.72);
      ambLin *= moonFaceWarm;
    }
    ambLin = mix(ambLin, max(ambLin, vec3f(0.32, 0.34, 0.42)), eyeLayer * 0.72);

    let ndotl = dot(N_use, L_key);
    let nEye = normalize(vec3f(N_use.x * 0.45, N_use.y * 0.55, max(N_use.z, 0.68)));
    let kwEff = r.keyCol.w * 0.62;
    let clothDiff = smoothstep(-kwEff - 0.04 - matteW * 0.08, 0.74 + matteW * 0.08, ndotl) * mix(mix(0.18, 0.30, matteW), 1.0, selfShad);
    let skinFloor = mix(0.32, 0.44, faceLayer);
    let skinDiff = smoothstep(-kwEff - 0.08, 0.68, ndotl) * mix(skinFloor, 1.0, selfShad);
    let eyeBaseDiff = smoothstep(-kwEff - 0.04, 0.58, dot(nEye, L_key)) * mix(0.68, 1.0, selfShad);
    let eyeDiff = mix(0.72, 1.0, eyeBaseDiff);
    var diff = mix(clothDiff, skinDiff, skinMask);
    diff = mix(diff, eyeDiff, eyeLayer);

    let termVal = ndotl * mix(0.62, 1.0, selfShad);
    let sssTerm = exp(-pow((termVal - 0.06) / 0.26, 2.0));
    let sssFill = smoothstep(-0.42, 0.28, termVal) * (1.0 - smoothstep(0.24, 0.72, termVal)) * 0.38;

    let sssBand = (sssTerm * 0.72 + sssFill) * skinMask * (1.0 - eyeLayer) * lineProtect * solidAlpha;
    let sssHue = select(vec3f(0.24, 0.115, 0.115), vec3f(0.22, 0.125, 0.155), isMoon);
    let sssLin = sssHue * sssBand * r.gndAmb.w * keyAtt * keyCastCol;

    var keySkinCol = r.keyCol.rgb;
    if (isMoon && faceLayer > 0.1) {
      keySkinCol *= mix(vec3f(1.0), vec3f(1.07, 1.00, 0.90), faceLayer * 0.70);
    }
    var totalIrrad = ambLin + keySkinCol * (diff * keyAtt) * keyCastCol + sssLin;

    // Live view vector (gently shifted by head yaw/pitch & pointer parallax for gem/pearl/eye optical shift)
    let V_live = normalize(vec3f(r.headState.x * 0.36 - r.volCfg.z * 3.2, -r.headState.y * 0.30 + r.volCfg.w * 2.8, 1.0));
    let V_base = vec3f(0.0, 0.0, 1.0);

    let metalMask = metalRaw * accMask * solidAlpha;
    var T_surf = vec3f(0.0, -1.0, 0.0);
    if (fxHairAniso > 0.01 && hairMask > 0.02) {
      let tRaw = vec3f(tang2.x, tang2.y, -(tang2.x * N_use.x + tang2.y * N_use.y) / max(abs(N_use.z), 0.22));
      let tProj = tRaw - N_use * dot(tRaw, N_use);
      let tL = length(tProj);
      T_surf = select(vec3f(0.0, -1.0, 0.0), tProj / tL, tL > 0.04);
    }

    var lanSpecLin = vec3f(0.0);
    var lShad_save = 1.0;
    if (lanActive) {
      let Ll = Ll_save;
      let lAtt = lAtt_save;
      var lShad = 1.0;
      if (hasMaps) {
        lShad = mix(1.0, marchSelfShadow(uv, D, Ll, aspect), 0.82 * mix(mix(0.92, 0.74, matteW), 0.72, skinMask) * solidAlpha);
      }
      let lCastCol = lCast_save;
      lShad_save = lShad;

      let lNdotL = dot(N_use, Ll);
      let lCloth = smoothstep(-0.10 - matteW * 0.08, 0.74 + matteW * 0.08, lNdotL) * mix(mix(0.16, 0.28, matteW), 1.0, lShad);
      let lSkin = smoothstep(-0.10, 0.72, lNdotL) * mix(0.26, 1.0, lShad);
      let lEye = mix(0.62, 1.0, smoothstep(-0.10, 0.64, dot(nEye, Ll)) * mix(0.56, 1.0, lShad));
      let lDiff = mix(mix(lCloth, lSkin, skinMask), lEye, eyeLayer);
      let lSss = exp(-pow((lNdotL * mix(0.65, 1.0, lShad) - 0.06) / 0.24, 2.0)) * skinMask * (1.0 - eyeLayer) * lineProtect * solidAlpha;
      totalIrrad += r.lanternCol.rgb * (lDiff * lAtt) * lCastCol + vec3f(0.20, 0.095, 0.095) * lSss * lAtt * 0.55 * lCastCol;

      let Hl = normalize(Ll + V_base);
      let mMaskL = metalMask;
      if (fxJewel <= 0.01) {
        let spL = (pow(max(dot(N_sharp, Hl), 0.0), 48.0) * 1.40 + pow(max(dot(N_sharp, Hl), 0.0), 14.0) * 0.22) * mMaskL * lAtt * lShad * r.matCfg.x;
        lanSpecLin = mix(baseLin, r.lanternCol.rgb, 0.45) * spL;
      }
    }

    if (optics && skinMask > 0.01) {
      var skinLight = ambLin * vec3f(1.16, 1.07, 1.01) + keySkinCol * keyAtt * keyCastCol * portraitLight(ndotl, selfShad, r.gndAmb.w);
      if (lanActive) {
        skinLight += r.lanternCol.rgb * lAtt_save * lCast_save * portraitLight(dot(N_use, Ll_save), lShad_save, r.gndAmb.w);
      }
      let bounce = vec3f(0.19, 0.15, 0.13) * ao * ambContact * (1.0 - 0.46 * contact);
      let response = skinLight * 0.80 + bounce;
      totalIrrad = mix(totalIrrad, response, skinMask * (1.0 - eyeLayer));
    }
    if (optics && clothBase > 0.01) {
      let scatter = mix(0.23, 0.43, silkCloth);
      let response = mix(totalIrrad, vec3f(1.06, 1.01, 0.94) * mix(1.0, ao, 0.55) * ambContact, scatter);
      totalIrrad = mix(totalIrrad, response, clothBase);
    }
    if (adaptWhite) {
      // The source already contains diffuse shading. Preserve the directional
      // contrast of the incident light with a partially adapted white point.
      let irradiance = max(0.001, dot(totalIrrad, vec3f(0.2126, 0.7152, 0.0722)));
      let adapted = mix(vec3f(irradiance), totalIrrad, 0.27) * pow(irradiance, -0.32);
      totalIrrad = mix(totalIrrad, adapted, max(max(clothBase, hairMask), accMask));
    }
    var litLin = baseLin * totalIrrad;

    if (fxEye > 0.01 && eyeLayer > 0.05) {
      let lidTint = select(vec3f(0.56, 0.52, 0.68), vec3f(0.46, 0.50, 0.70), bgMode >= 2.5);
      // Trace the moving upper aperture before adding corneal highlights.
      var lid = lidShadow(uv, L_key, aspect, zoomScale);
      if (lanActive) {
        let lampLid = lidShadow(uv, Ll_save, aspect, zoomScale);
        lid = mix(lid, lampLid, lampShare);
      }
      let occlusion = 0.54 * lidOcc + 0.58 * lid * eyeLayer * fxEye;
      litLin *= mix(vec3f(1.0), lidTint, min(0.84, occlusion));
    }
    if (depthEyes && hasEyeDome && irisMask > 0.02 && eyeGate > 0.0) {
      let slope = select(r.materialCfg.yz, r.irisLens.xy, useR);
      let V = normalize(vec3f(slope * vec2f(1.0, -1.0), 1.0));
      let p = eyeLocal * vec2f(1.0, -1.0);
      let N = normalize(vec3f(p * vec2f(0.95, 1.16), sqrt(max(0.14, 1.0 - dot(p, p)))));
      let pigment = baseLin / max(0.075, max(baseLin.r, max(baseLin.g, baseLin.b)));
      let coverage = smoothstep(0.12, 0.94, irisMask) * eyeGate * (1.0 - lidOcc) * min(1.0, fxEye);
      let wall = p + V.xy * (0.20 * eyeGate);
      var shine = crystalEyeLight(wall, N, L_key, r.keyCol.rgb, pigment) * keyAtt;
      if (lanActive) {
        shine += crystalEyeLight(wall, N, Ll_save, r.lanternCol.rgb, pigment) * lAtt_save;
      }
      let env = studioReflection(reflect(-V, N), 0.14, L_key, rimColor);
      let NoV = clamp(dot(N, V), 0.0, 1.0);
      let F = schlickFresnel(vec3f(0.0255), NoV) * smoothstep(0.23, 0.58, NoV) * (1.0 - smoothstep(0.42, 0.64, dot(p, p)));
      litLin += (shine + F * env - 0.12 * litLin) * coverage;
    }
    if (!layered && fxEye > 0.01 && eyeLayer > 0.05) {
      let pE = select(vec2f(0.0, 0.45), eyeLocal, hasEyeDome);
      let rE = length(pE);
      let outDir = select(vec2f(0.0, 1.0), pE / max(rE, 0.001), rE > 0.05);
      let nCornea = normalize(vec3f(pE.x * 0.78, -pE.y * 0.78, sqrt(max(0.28, 1.0 - min(rE * rE, 0.92) * 0.58))));
      let irisRing = irisMask * smoothstep(0.10, 0.42, luma) * smoothstep(0.90, 0.58, luma) * smoothstep(0.16, 0.74, rE) * smoothstep(1.12, 0.84, rE);
      let openGate = smoothstep(0.18, 0.52, r.headState.w) * (1.0 - lidOcc * 0.72)
                   * select(0.31, 1.0, mode == CLASSIC);

      let cDirK = normalize(vec2f(-L_key.x, L_key.y) + vec2f(0.0, 0.30));
      let caustK = pow(clamp(dot(outDir, cDirK), 0.0, 1.0), 2.1) * irisRing * openGate * keyAtt;
      let irisGlowCol = pow(max(baseLin, vec3f(0.06, 0.09, 0.20)), vec3f(0.76)) * mix(vec3f(0.92, 0.98, 1.22), r.keyCol.rgb, 0.36);
      litLin += irisGlowCol * caustK * 1.65 * fxEye;

      let hEyeK = normalize(L_key + V_live);
      let catchK = (pow(max(dot(nCornea, hEyeK), 0.0), 105.0) * 1.55 + pow(max(dot(nCornea, hEyeK), 0.0), 26.0) * 0.24) * irisMask * openGate * keyAtt * fxEye;
      let catchColK = mix(vec3f(1.0, 0.99, 1.0), r.keyCol.rgb, 0.32) * catchK;
      litLin += catchColK;
      if (fxBloom > 0.01) {
        bloomEmit += max(catchColK - vec3f(0.50), vec3f(0.0)) * 0.42;
      }

      if (lowerTear > 0.05) {
        let tearGlint = lowerTear * smoothstep(-0.15, 0.55, dot(nCornea, L_key)) * openGate * keyAtt * 0.42;
        litLin += mix(vec3f(0.92, 0.96, 1.05), r.keyCol.rgb, 0.35) * tearGlint;
      }

      if (lanActive) {
        let cDirL = normalize(vec2f(-Ll_save.x, Ll_save.y) + vec2f(0.0, 0.24));
        let caustL = pow(clamp(dot(outDir, cDirL), 0.0, 1.0), 2.0) * irisRing * openGate * lAtt_save;
        litLin += pow(max(baseLin, vec3f(0.06, 0.09, 0.20)), vec3f(0.76)) * mix(vec3f(1.0), r.lanternCol.rgb, 0.62) * caustL * 1.45 * fxEye;
        let hEyeL = normalize(Ll_save + V_live);
        let catchL = (pow(max(dot(nCornea, hEyeL), 0.0), 125.0) * 1.35 + pow(max(dot(nCornea, hEyeL), 0.0), 32.0) * 0.22) * irisMask * openGate * lAtt_save * fxEye;
        let catchColL = mix(vec3f(1.0), r.lanternCol.rgb, 0.42) * catchL;
        litLin += catchColL;
        if (fxBloom > 0.01) {
          bloomEmit += max(catchColL - vec3f(0.50), vec3f(0.0)) * 0.52;
        }
        if (lowerTear > 0.05) {
          litLin += mix(vec3f(0.96, 0.98, 1.04), r.lanternCol.rgb, 0.50) * lowerTear * openGate * lAtt_save * 0.50;
        }
      }
    }

    var specLin = lanSpecLin;

    let conductor = metalMask * (1.0 - hairMask);
    let dielectric = accMask * (1.0 - metalMask);
    var polish = 0.0;
    var tolerance = 0.0014;
    if (conductor > 0.01 && fxJewel > 0.01) {
      let coverage = min(1.0, conductor * fxJewel) * solidAlpha;
      let cool = 1.0 - smoothstep(0.0,0.08,flowCurv);
      let N = N_sharp;
      let axis = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(N.y) > 0.98);
      let T = normalize(axis - N * dot(axis, N));
      let tint = baseLin / max(0.04, max(baseLin.r, max(baseLin.g, baseLin.b)));
      let f0 = mix(mix(vec3f(0.92), tint, 0.52), vec3f(0.88, 0.94, 0.99), cool);
      let env = conductorProbe(N, V_live, L_key, f0, cool);
      var direct = conductorLight(N, V_live, L_key, T, f0) * r.keyCol.rgb * keyAtt * selfShad;
      if (lanActive) {
        direct += conductorLight(N, V_live, Ll_save, T, f0) * r.lanternCol.rgb * lAtt_save * lShad_save;
      }
      let level = smoothstep(0.13, 0.59, luma);
      let diffuse = mix(litLin, vec3f(dot(litLin, vec3f(0.28, 0.56, 0.16))) * f0, cool);
      litLin = mix(litLin, diffuse * 0.29, coverage);
      let shine = (env + direct * r.matCfg.x) * coverage * level;
      specLin += shine;
      polish = coverage * level * smoothstep(0.14, 0.46, length(N.xy));
    }
    if (dielectric > 0.01 && fxJewel > 0.01) {
      let gem = smoothstep(0.28,0.65,flowCurv) * (1.0 - smoothstep(0.32,0.70,roughVal));
      let N = N_sharp;
      let cosV = clamp(dot(N, V_live), 0.0, 1.0);
      let cMax = max(baseLin.r, max(baseLin.g, baseLin.b));
      let chroma = cMax - min(baseLin.r, min(baseLin.g, baseLin.b));
      let purity = chroma / max(0.02, cMax);
      let clarity = gem * smoothstep(0.64, 0.92, purity) * smoothstep(0.022, 0.12, chroma);
      let curvature = smoothstep(0.07, 0.24, footprint);
      let rough = max(0.12, roughVal);
      let env = studioReflection(reflect(-V_live, N), rough, L_key, rimColor);
      let f0 = vec3f(mix(0.041, 0.078, clarity));
      let reflection = env * schlickFresnel(f0, cosV) * smoothstep(0.08, 0.68, luma);
      var direct = paintedJewel(N, V_live, L_key, baseLin, f0, rough, clarity, curvature) * r.keyCol.rgb * keyCastCol * keyAtt * selfShad;
      if (lanActive) {
        direct += paintedJewel(N, V_live, Ll_save, baseLin, f0, rough, clarity, curvature) * r.lanternCol.rgb * lCast_save * lAtt_save * lShad_save;
      }
      let coverage = dielectric * solidAlpha * fxJewel * mix(0.06, 1.0, gem);
      litLin *= 1.0 - 0.69 * clarity * min(1.0, coverage) * cosV;
      specLin += (reflection + direct) * coverage;
      if (fxBloom > 0.01 && gem > 0.0) {
        // A painted white glint inherits the surrounding stone's transmission.
        let radius = max(1.5, zoomScale * dimsPost.y * 0.0019) / dimsPost;
        let diagonal = radius * vec2f(1.0, -1.0);
        let bodyColor = 0.25 * (textureSampleLevel(uSceneColor, rSampler, uv + radius, 0.0).rgb
                              + textureSampleLevel(uSceneColor, rSampler, uv - radius, 0.0).rgb
                              + textureSampleLevel(uSceneColor, rSampler, uv + diagonal, 0.0).rgb
                              + textureSampleLevel(uSceneColor, rSampler, uv - diagonal, 0.0).rgb);
        let value = max(bodyColor.r, max(bodyColor.g, bodyColor.b));
        let saturation = 1.0 - min(bodyColor.r, min(bodyColor.g, bodyColor.b)) / max(value, 0.01);
        let vivid = smoothstep(0.22, 0.38, saturation * value);
        let crystal = vivid * smoothstep(0.41, 0.62, saturation);
        polish += coverage * gem * mix(0.035 * curvature, 1.0, crystal);
        tolerance += min(0.009, 0.023 * footprint) * crystal;
      }
    }
    if (polish > 0.0 && fxBloom > 0.01) {
      var pin = glint(N_sharp, V_live, L_key, r.keyCol.rgb * keyCastCol * keyAtt * selfShad, tolerance);
      if (lanActive) {
        pin = max(pin, glint(N_sharp, V_live, Ll_save, r.lanternCol.rgb * lCast_save * lAtt_save * lShad_save, tolerance));
      }
      starEmit = 5.6 * polish * lineProtect * pin * smoothstep(0.65, 0.96, accMask);
      bloomEmit += vec3f(0.30 * starEmit);
    }

    if (fxHairAniso > 0.01 && hairMask > 0.02) {
      let edgeWeight = mix(0.54, 1.0, smoothstep(0.26, 0.94, hairMask * solidAlpha));
      let pigment = smoothstep(0.04,0.25,luma) * (1.0-smoothstep(0.52,0.95,luma));
      let shift = (flowCurv-0.5)*0.32;
      let finish = select(1.0, 1.22, r.styleCfg.w > 1.5) * r.matCfg.y / 0.72;
      let filament = smoothstep(0.0, 0.59, sheenVal);
      let gloss = (0.14+0.18*pigment) * (0.64 + 0.60*sheenVal) * finish;
      var sheen = strandLight(T_surf,N_use,V_live,L_key,r.keyCol.rgb,baseLin,shift,gloss)*keyAtt*keyCastCol*selfShad;
      if (lanActive) {
        sheen += strandLight(T_surf,N_use,V_live,Ll_save,r.lanternCol.rgb,baseLin,shift,gloss)*lAtt_save*lCast_save*lShad_save;
      }
      let across = 1.0-clamp(dot(N_use,V_live),0.0,1.0);
      let edge = across*across*max(0.0,dot(N_use,L_rim))*rimColor;
      specLin += (sheen + edge*0.026*sqrt(baseLin))*hairMask*solidAlpha*(1.0-accMask)*fxHairAniso*pigment*edgeWeight*filament;
    }
    if (woven && fxImpasto > 0.01) {
      let direct = textileLight(N_use, yarnNormal, L_key, V_live, kind, cavity, slope, roughVal, sheenVal);
      let keyPower = keyCastCol.g * keyAtt * selfShad;
      var response = direct * keyPower;
      var spec = direct.y * keyPower * mix(vec3f(1.0),r.keyCol.rgb,0.36);
      if (lanActive) {
        let lamp = textileLight(N_use, yarnNormal, Ll_save, V_live, kind, cavity, slope, roughVal, sheenVal);
        let power = lCast_save.g * lAtt_save * lShad_save;
        response += lamp * power;
        spec += lamp.y * power * mix(vec3f(1.0),r.lanternCol.rgb,0.48);
      }
      let weight = weaveGain * fxImpasto;
      let relief = response.x * weight;
      let foldLight = 1.0 + relief / (1.0 + abs(relief)*1.25);
      let lum = dot(baseLin,vec3f(0.2126,0.7152,0.0722));
      let dyed = baseLin / (lum+0.035);
      let fiber = select(dyed, mix(vec3f(1.0),dyed,select(0.58,0.84,kind == 1)), kind == 1 || kind == 2);
      var reflectance = 0.025 + 0.55*lum;
      if (kind == 1) {
        reflectance = 0.11 + 0.42*lum;
        spec *= vec3f(1.06,0.98,0.90);
      }
      if (kind == 2) { reflectance = 0.082 + 0.59*sqrt(lum); }
      litLin = litLin * foldLight + fiber * spec * (reflectance * weight);
    }
    let lampMix = select(0.0, clamp(lAtt_save * 1.35,0.0,0.93),lanActive);
    if (mode == OPTICS && fxOn) {
      let key = normalize(mix(L_key,Ll_save,lampMix) + vec3f(0.0,0.0,0.01));
      let halfway = normalize(key+V_live);
      let power = mix(keyAtt,lAtt_save,lampMix);
      let visibleLight = mix(keyCastCol, lCast_save, lampMix);
      let nl = dot(N_use,key);
      let nh = clamp(dot(N_use,halfway),0.0,1.0);
      let facing = clamp(dot(N_use,V_live),0.0,1.0);
      if (skinLayer > 0.02 && eyeLayer < 0.95) {
        let transmission = exp(-abs(nl+0.08)*3.5) + 0.67 * pow(1.0-facing,1.4);
        let warmth = vec3f(0.21,0.074,0.045)*transmission*power*(1.0-0.44*luma);
        let wrap = mix(vec3f(0.082,0.096,0.129),vec3f(0.040,0.028,0.027),smoothstep(-0.42,0.60,nl));
        litLin += baseLin*(warmth+wrap) * visibleLight * skinLayer*(1.0-eyeLayer)*lineProtect;
      }
      if (silkCloth > 0.01) {
        let darkCloth = smoothstep(0.08, 0.46, luma);
        let fold = smoothstep(0.42, 0.90, nh);
        let silkShade = mix(vec3f(0.63, 0.70, 0.92), vec3f(1.04, 0.995, 0.96), fold);
        litLin *= mix(vec3f(1.0), silkShade, silkCloth * mix(0.35, 1.0, darkCloth));
      }
    }

    litLin += specLin * lineProtect * select(1.0, 0.21 + 0.79*max(eyeLayer,accMask), art);

    let rimStr = r.rimDir.w;
    if (rimStr > 0.005) {
      let fres = pow(1.0 - clamp(N_use.z, 0.0, 1.0), r.rimCol.w + 0.5);
      let nxyL = length(N_use.xy);
      let lxyL = length(L_rim.xy);
      var rimAlign = 0.0;
      if (nxyL > 0.08 && lxyL > 0.04) {
        rimAlign = smoothstep(0.12, 0.84, dot(N_use.xy / nxyL, L_rim.xy / lxyL));
      }
      let matRimScale = mix(1.0, 0.34, matteW);
      var rimBand = fres * mix(0.85 * matRimScale, 0.38, skinMask) * (1.0 - eyeLayer * 0.90) * solidAlpha;
      let rimTintLin = mix(vec3f(1.0), toLinear(rimColor), 0.60);
      if (fxHairAniso > 0.01) { rimBand *= mix(1.0, 0.095*smoothstep(0.0,0.59,sheenVal), hairMask*(1.0-accMask)); }
      let rimLin = rimTintLin * rimBand * rimAlign * rimStr * lineProtect * mix(0.45, 1.0, volWrap);
      litLin += rimLin * (0.28 + 0.72 * baseLin);
    }

    if (rayStr > 0.005) {
      let depthFog = mix(1.0, 0.0, smoothstep(0.24, 0.62, D));
      let airTint = mix(vec3f(1.0), toLinear(rimColor), 0.55);
      let airLin = airTint * volWrap * rayStr * depthFog * (1.0 - skinMask * 0.90) * solidAlpha * 0.10;
      litLin += airLin * select(vec3f(1.0), mix(vec3f(1.0), baseLin, max(hairMask, clothBase)), adaptWhite);
    }

    if (afternoon) {
      // The greenhouse's left transom ends at (0.36,0.565) in the plate.
      // Project only that rail onto fabric, separated in depth from the wall.
      let x = bgUV.x;
      let y = bgUV.y;
      let oblique = y - 0.85 * (x - 0.36);
      let railOffset = oblique - 0.565 - 0.132 - 0.067 * (D - 0.5) + 0.005 * N_use.y;
      let hem = smoothstep(0.48, 0.64, y) * (1.0 - smoothstep(0.51, 0.65, x));
      let rail = (1.0 - smoothstep(0.008, 0.048, abs(railOffset))) * hem * clothBase;
      let field = smoothstep(0.04, 0.41, oblique) * (1.0 - smoothstep(0.827, 1.0, oblique));
      let left = 1.0 - smoothstep(0.355, 0.572, x + (0.52 - D) * 0.043);
      let normalLight = smoothstep(-0.14, 0.71, dot(N_use, L_key));
      let occlusion = clamp(0.78 * castKey.x + 0.62 * castKey.y, 0.0, 1.0);
      let incident = (0.53 + 0.47 * normalLight) * (0.46 + 0.54 * selfShad) * (1.0 - occlusion * 0.81);
      let shaft = field * left * incident;
      let sun = vec3f(1.0, 0.83, 0.61);
      let room = vec3f(0.54, 0.60, 0.73);
      let lit = litLin;
      let openLight = shaft * (1.0 - 0.81 * rail);
      let textile = lit * mix(room, vec3f(1.72, 1.64, 1.47), openLight)
                    + sun * openLight * (0.052 + 0.144 * luma) * (0.41 + 0.59 * normalLight);
      let sky = 1.0 - smoothstep(0.32, 0.64, x);
      let hairLight = sky * incident * lineProtect * smoothstep(0.0,0.59,sheenVal);
      let toward = vec2f(-0.006 / aspect, -0.0038) * zoomScale;
      let outer = 1.0 - textureSampleLevel(uSceneColor, rSampler, uv + toward, 0.0).a;
      let outsideHair = 1.0 - textureSampleLevel(uGbufAux, rSampler, uv + toward * 1.8, 0.0).b;
      let edge = (0.174 * outer + 0.091 * outsideHair) * hairLight;
      let locks = lit * mix(vec3f(0.75, 0.79, 0.88), vec3f(1.68, 1.43, 1.19), hairLight)
                + sun * (edge + 0.063 * hairLight * luma);
      let cheek = smoothstep(0.26, 0.65, x);
      let skin = lit * (vec3f(1.0) + vec3f(0.12, 0.074, 0.024) * sky * incident
                - vec3f(0.18, 0.17, 0.124) * cheek - vec3f(0.34, 0.38, 0.38) * occlusion);
      var targetColor = mix(textile, locks, hairMask);
      targetColor = mix(targetColor, skin, skinMask);
      let protect = max(max(eyeLayer, faceLayer * maskVal.a), accMask);
      let coverage = (1.0 - protect) * solidAlpha * lineProtect * (1.0 - lampMix);
      litLin = mix(lit, targetColor, coverage);
    }

    charRgb = toSrgb(filmicShoulderLin(litLin));
    if (r.cloth.y > 0.5 && hairMask > 0.5) { charRgb = N_use*0.5+0.5; }
    if (r.cloth.y > 0.5 && woven) {
      let viewNormal = normalize(mix(N_use,yarnNormal,min(1.0,r.cloth.x)));
      charRgb = mix(charRgb, viewNormal*0.5 + 0.5, weave.a);
    }

    if (art) {
      let lit = dot(charRgb, inkLum);
      let light = normalize(mix(L_key, Ll_save, lampMix) + vec3f(0.0,0.0,0.01));
      let diffuse = dot(N_use,light) * mix(0.55,1.0,selfShad) - castKey.y*0.28;
      let value = mix(luma,lit,0.62);
      let protect = max(eyeLayer, maskVal.a * faceLayer);
      let halfway = normalize(light + V_live);
      let ang = clamp(dot(N_use, halfway), 0.0, 1.0);
      var result = charRgb;
      if (mode == COMIC) {
        let shadow = 1.0 - smoothstep(0.13, 0.83, value*0.82 + diffuse*0.22);
        let radius = shadow*0.38 + 0.032;
        let dots = 1.0 - smoothstep(radius-0.082, radius+0.082, paint.r);
        let hatch = smoothstep(0.62, 0.96, paint.g) * smoothstep(0.59, 0.92, shadow);
        let cyan = vec3f(0.055, 0.76, 0.86);
        let red = vec3f(0.98, 0.15, 0.26);
        let navy = vec3f(0.039, 0.031, 0.135);
        let cream = vec3f(1.0, 0.962, 0.811);
        let tint = mix(cyan, red, smoothstep(-0.022, 0.085, baseRgb.r-baseRgb.b));
        let poster = mix(navy, tint, smoothstep(0.073, 0.32, value));
        let paper = mix(vec3f(1.0, 0.69, 0.52), cream, smoothstep(0.51, 0.83, value + diffuse*0.046));
        let print = mix(poster, paper, smoothstep(0.47, 0.62, value));
        let offset = 2.0 * paint.b - 1.0;
        let ink = max(dots, hatch)*0.94;
        let keyline = smoothstep(0.14, 0.56, abs(offset));
        result = mix(print, navy, max(ink, keyline));
        result = mix(result, select(red, cyan, offset > 0.0), 0.39 * abs(offset));
        let blush = mix(vec3f(0.94, 0.49, 0.44), cream, smoothstep(0.51, 0.76, value + diffuse*0.085));
        result = mix(result, mix(charRgb, blush, 0.38*lineProtect), skinLayer);
      } else if (mode == HOLO) {
        let slide = dot(light.xy + V_live.xy, vec2f(0.52, 0.22));
        let thickness = 307.0 + 148.0*paint.r + 56.0*slide;
        let path = 2.0 * thickness * sqrt(1.19 + ang*ang);
        let spectrum = 0.5 + 0.5*cos(6.28318*path/vec3f(650.0, 535.0, 450.0));
        let band = abs(paint.r - 0.49 - 0.58*slide + 0.12*N_use.x);
        let blaze = exp(-band*5.8);
        let etch = paint.g * (0.015 + 0.19*blaze);
        let sparks = smoothstep(0.78, 0.96, paint.b)*blaze;
        let foil = (0.041 + 0.118*ang + 0.49*blaze + etch) * (1.0 - 0.51*hairMask);
        let metal = charRgb * vec3f(0.71, 0.77, 0.91) + vec3f(0.014, 0.018, 0.073);
        let chroma = spectrum * vec3f(1.08, 1.0, 1.27);
        let caustic = exp(-band*22.0) * (1.0 - 0.64*hairMask);
        let headroom = 1.0 - 0.47*smoothstep(0.50, 0.92, value);
        let shine = (chroma*foil*(0.79 + 0.27*value) + sparks*0.42 + etch*0.22 + caustic*0.16)*headroom;
        result = metal + (1.0-metal) * (1.0-exp(-shine*1.49));
        result = mix(result, charRgb, skinLayer);
      } else if (mode == CEL) {
        let object = (1.0-skinLayer)*(1.0-accMask);
        let tone = smoothstep(0.225, 0.33, diffuse*0.72 + value*0.34);
        let bound = mix(value, paint.b, 0.21*object);
        let q = floor(bound*5.0) + smoothstep(0.32,0.68,fract(bound*5.0));
        let block = mix(value, q/5.0, 0.61*object);
        let flat = vec3f(block) + (baseRgb-luma)*1.29;
        let cool = vec3f(0.09,0.09,0.20);
        let shade = flat*vec3f(0.65,0.69,0.89) + vec3f(0.074,0.046,0.126);
        let sun = flat*vec3f(1.09,1.06,1.02) + vec3f(0.032,0.017,0.03);
        let band = hairMask * paint.g * (0.45 + 0.55*tone);
        let keyline = paint.r * object;
        result = mix(shade,sun,tone) + smoothstep(0.73,0.82,diffuse)*vec3f(0.038,0.035,0.024);
        result = mix(result,charRgb,0.14+0.53*skinLayer+0.37*accMask);
        result += mix(vec3f(0.28,0.31,0.56),vec3f(0.57,0.50,0.67),ang)*band;
        result = mix(result,cool*0.52 + baseRgb*0.15,keyline*0.76);
      } else if (mode == WASH) {
        let stroke = mix(baseRgb,paint,0.92);
        let y = dot(stroke,inkLum);
        let lift = smoothstep(0.16,0.93,y);
        let paper = vec3f(0.998,0.988,0.965);
        let glaze = mix(vec3f(y),stroke,1.42) * vec3f(0.89,0.991,1.08);
        let tint = mix(vec3f(0.023,0.25,0.40),vec3f(1.0,0.55,0.47),lift);
        let lightWash = mix(glaze,tint,0.30) + (lit-luma)*0.57;
        let reserve = 0.073 + 0.25*lift + 0.56*smoothstep(0.79,0.998,y);
        let portrait = mix(charRgb,paper,0.17*lineProtect);
        result = mix(lightWash,paper,reserve);
        result = mix(result,portrait,skinLayer);
        result = mix(result,charRgb,accMask*0.77);
      } else if (mode == GOLD) {
        let paper = vec3f(1.0, 0.935, 0.79);
        let azurite = mix(vec3f(0.024, 0.041, 0.081), vec3f(0.035, 0.40, 0.38), smoothstep(0.12, 0.53, value));
        let clay = mix(vec3f(0.61, 0.148, 0.13), paper, smoothstep(0.49, 0.88, value));
        let mineral = mix(azurite, clay, smoothstep(0.43, 0.67, value));
        let slope = dot(N_sharp.xy - halfway.xy, vec2f(0.81, -0.59));
        let sweep = exp(-abs(slope + (paint.g-0.5)*0.24)*6.5);
        let dust = smoothstep(0.79, 0.96, paint.g) * smoothstep(0.18, 0.65, value);
        let gild = max(paint.r * mix(0.82, 0.36, hairMask), max(dust, paint.b));
        let leaf = mix(vec3f(0.48, 0.19, 0.07), vec3f(0.99, 0.76, 0.37), 0.22 + 0.39*paint.g + 0.38*ang);
        let flash = smoothstep(0.19, 0.97, sweep*0.86 + pow(ang, 24.0)*0.25 + dust*0.48);
        let gold = mix(leaf, vec3f(1.0, 0.963, 0.78), flash);
        result = mix(mineral + (paint.g-0.5)*0.072, gold, max(accMask, gild));
        result = mix(result, mix(charRgb, paper, 0.15*lineProtect), skinLayer);
      } else if (mode == ACRYLIC) {
        let relief = paint.gb - 0.5;
        let stroke = mix(luma, paint.r, mix(0.93, 0.75, hairMask));
        let v = clamp(stroke + (lit-luma)*0.46, 0.0, 1.0);
        let x = v*7.0;
        let planes = (floor(x) + smoothstep(0.31, 0.69, fract(x))) / 7.0;
        let form = mix(v, planes, 0.48);
        let plum = vec3f(0.128, 0.095, 0.175);
        let violet = vec3f(0.466, 0.408, 0.506);
        let lilac = vec3f(0.778, 0.735, 0.834);
        let ivory = vec3f(1.0, 0.949, 0.88);
        let shadow = mix(plum, violet, smoothstep(0.0, 0.39, form));
        let body = mix(shadow, lilac, smoothstep(0.30, 0.69, form));
        let gouache = mix(body, ivory, smoothstep(0.60, 0.92, form));
        let chroma = baseRgb - vec3f(luma);
        let chestnut = mix(vec3f(0.134, 0.089, 0.124), vec3f(0.57, 0.392, 0.404), smoothstep(0.01, 0.58, form));
        let strand = mix(chestnut, ivory, smoothstep(0.40, 0.80, form));
        let pigment = mix(gouache, strand, hairMask*0.65) + chroma * (0.95 - 0.52*smoothstep(0.58,0.97,form));
        let raking = normalize(vec2f(-0.31, 0.55) + light.xy*1.53 + V_live.xy*0.7);
        let side = dot(relief, raking);
        let shine = smoothstep(0.095, 0.34, side) * (0.31 + 0.69*ang);
        let ridge = side*0.30 + shine*0.114;
        let brushed = pigment + ridge * (0.42 + 0.58*lineProtect)*(1.0-0.22*hairMask);
        let ink = smoothstep(0.03, 0.19, luma);
        result = mix(plum * 0.62 + baseRgb*0.36, brushed, ink);
        let portrait = mix(charRgb, baseRgb, 0.29) * vec3f(1.02, 0.99, 1.018);
        let blush = mix(portrait, vec3f(1.0,0.87,0.82), 0.23*lineProtect);
        result = mix(result, blush, skinLayer);
        result = mix(result, charRgb, accMask*0.94);
      }
      charRgb = mix(charRgb,clamp(result,vec3f(0.0),vec3f(1.0)), (1.0-protect) * smoothstep(0.06,0.60,a));
    }
  }

  var aOut = edgeDeHaloAlpha;
  if (a > 0.002) {
    let step1 = invPost * 1.15;
    let step2 = invPost * 2.15;
    let aN = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(0.0, -step1.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aS = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(0.0, step1.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aW = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(-step1.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aE = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(step1.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aN2 = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(0.0, -step2.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aS2 = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(0.0, step2.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aW2 = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(-step2.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aE2 = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(step2.x, 0.0), vec2f(0.0), vec2f(1.0)), 0.0).a;
    let aMin4 = min(min(aN, aS), min(aW, aE));
    let aMin8 = min(aMin4, min(min(aN2, aS2), min(aW2, aE2)));
    if (aMin8 < 0.97) {
      let aNW = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(-step1.x, -step1.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
      let aNE = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(step1.x, -step1.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
      let aSW = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(-step1.x, step1.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
      let aSE = textureSampleLevel(uSceneColor, rSampler, clamp(uv + vec2f(step1.x, step1.y), vec2f(0.0), vec2f(1.0)), 0.0).a;
      let aRing1 = (edgeDeHaloAlpha * 4.0 + (aN + aS + aW + aE) * 2.0 + (aNW + aNE + aSW + aSE)) * 0.0625;
      let aRing2 = (aN2 + aS2 + aW2 + aE2) * 0.25;
      let aBlur = mix(aRing1, aRing2, mix(0.28, 0.14, hairMask));
      let edgeSoftW = mix(0.80, 0.56, hairMask) * (1.0 - smoothstep(0.76, 0.97, aMin8));
      aOut = mix(edgeDeHaloAlpha, aBlur, edgeSoftW);
      if (hasBgOpaque) {
        let outerWrap = (1.0 - smoothstep(0.14, 0.94, aOut)) * (1.0 - smoothstep(0.40, 0.94, aMin8));
        charRgb = mix(charRgb, mix(charRgb, bgRgb, 0.34), outerWrap);
      }
    }
  }

  var out: PostResult;
  out.bloomSeed = vec4f(clamp(bloomEmit * fxBloom, vec3f(0.0), vec3f(6.0)), clamp(starEmit * fxBloom, 0.0, 4.0));
  if (hasBgOpaque) {
    let outRgb = mix(bgRgb, charRgb, aOut);
    out.baseOut = vec4f(clamp(outRgb, vec3f(0.0), vec3f(1.0)), 1.0);
  } else {
    let premul = charRgb * aOut;
    if (rayStr > 0.005) {
      let addR = rimColor * volBeam * rayStr * (1.0 - aOut * 0.72) * 0.65;
      let ra = clamp(max(addR.r, max(addR.g, addR.b)), 0.0, 1.0);
      out.baseOut = vec4f(clamp(premul + addR, vec3f(0.0), vec3f(1.0)), clamp(aOut + ra * (1.0 - aOut), 0.0, 1.0));
    } else {
      out.baseOut = vec4f(premul, aOut);
    }
  }
  return out;
}

@fragment
fn fs_post(in: POut) -> @location(0) vec4f {
  return computePost(in.uv).baseOut;
}

@fragment
fn fs_post_hdr(in: POut) -> PostResult {
  return computePost(in.uv);
}
`;

  // vendor/webgpu_renderer.js?v=10.3.20
  var DYN_VB_BYTES = 16 * 1024 * 1024;

  // vendor/hair_inertia_k2d.js?v=10.3.20
  var FIXED_DT = 1 / 240;

  // vendor/limb_physics_k2d.js?v=10.3.20
  var LIMB_FIXED_DT = 1 / 240;

  // vendor/painted_expression.js?v=10.3.20
  var aliases = new Map(Object.entries({
    amused: "smile",
    surprised: "curious",
    teasing: "wink",
    curious_tilt: "curious",
    serene_sigh: "sigh",
    glance_return: "wink",
    pat: "smile",
    cheek: "shy",
    shoulder: "curious"
  }));

  // vendor/skeleton.js?v=10.3.20
  var SKELETON_JSON_LIMITS = Object.freeze({
    maxBytes: 4194304,
    maxDepth: 64,
    maxStringBytes: 1048576,
    maxElements: 2e5,
    maxObjectKeys: 1e4
  });
  var encoder = new TextEncoder();
  var decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  var SKELETON_MESH_LAYOUT = Object.freeze({ version: 1, order: "row-major", diagonal: "original" });
  var h = 1 / 120;

  // vendor/engine.js
  function parseK2DBundle(rawBytes) {
    const bytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes);
    if (bytes.length < 8 || bytes[0] !== 75 || bytes[1] !== 50 || bytes[2] !== 68 || bytes[3] !== 49) {
      throw new Error("Invalid K2D1 bundle header");
    }
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const jsonLen = dv.getUint32(4, true);
    if (!jsonLen || jsonLen > bytes.length - 8) throw new Error("Invalid K2D1 metadata length");
    const model = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + jsonLen)));
    if (model && typeof model === "object" && Object.hasOwn(model, "skeleton")) throw new Error("K2D1 bundle cannot carry skeleton");
    const payloadBase = 8 + jsonLen;
    const payloadSize = bytes.length - payloadBase;
    if (!Array.isArray(model?.layers)) throw new Error("Missing K2D1 layers");
    for (const { off, len } of model.layers) {
      if (!Number.isSafeInteger(off) || !Number.isSafeInteger(len) || off < 0 || len <= 0 || len > payloadSize - off) {
        throw new Error("Invalid K2D1 texture range");
      }
    }
    if (model.surfaceVersion !== void 0) {
      if (model.surfaceVersion !== 1) throw new Error("Unsupported K2D surface version");
      const ranges = [];
      for (const layer of model.layers) {
        const { form, strand } = layer.surface ?? {};
        const hair = runtimeIR(layer, model.size?.[1] || 2048).domain === "hair";
        if (!form || hair !== !!strand) throw new Error("Missing or mismatched K2D surface");
        for (const { off, len } of strand ? [layer, form, strand] : [layer, form]) {
          if (!Number.isSafeInteger(off) || !Number.isSafeInteger(len) || off < 0 || len <= 0 || len > payloadSize - off)
            throw new Error("Invalid K2D surface range");
          ranges.push([off, off + len]);
        }
      }
      ranges.sort((a, b) => a[0] - b[0]);
      if (ranges.some(([off], i) => i && off < ranges[i - 1][1])) throw new Error("Overlapping K2D surface blocks");
    }
    return { model, bytes, payloadBase };
  }

  // vendor/skeleton.js
  var SKELETON_JSON_LIMITS2 = Object.freeze({
    maxBytes: 4194304,
    maxDepth: 64,
    maxStringBytes: 1048576,
    maxElements: 2e5,
    maxObjectKeys: 1e4
  });
  var encoder2 = new TextEncoder();
  var decoder2 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  function reject(code) {
    throw Object.assign(new SyntaxError("Invalid K2D2: " + code), { code });
  }
  function array(value) {
    if (!Array.isArray(value)) reject("array");
    return value;
  }
  function id(value) {
    if (typeof value !== "string" || !/^[!-~]+$/.test(value)) reject("id");
    return value;
  }
  function ids(values) {
    const keys = /* @__PURE__ */ new Set();
    for (const key of array(values)) {
      if (keys.has(id(key))) reject("duplicate");
      keys.add(key);
    }
    return [...keys];
  }
  function validateWeights(data2, palette) {
    for (let i = 0; i < data2.length; i += 8) {
      let sum = 0, prev = 256, last;
      for (let k = 0; k < 4; k++) {
        const index = data2[i + k], w = data2[i + k + 4];
        if (!w && index) reject("padding");
        if (index >= palette.length) reject("index");
        if (w > prev || w && w === prev && palette[index] <= last) reject("weight_order");
        if (w) {
          for (let j = 0; j < k; j++) if (data2[i + j] === index) reject("weight_duplicate");
        }
        prev = w;
        last = palette[index];
        sum += w;
      }
      if (sum !== 255) reject("weight_sum");
    }
  }
  var SKELETON_MESH_LAYOUT2 = Object.freeze({ version: 1, order: "row-major", diagonal: "original" });
  function skinMeshVertices2(rest, weights, palette, bones, out = new Float32Array(rest.length), cache) {
    if (!(weights instanceof Uint8Array) || rest.length % 2 || weights.length !== 4 * rest.length || out.length !== rest.length) reject("length");
    if (!cache) {
      ids(palette);
      validateWeights(weights, palette);
      cache = new Float64Array(8 * palette.length);
    }
    for (let k = 0; k < palette.length; k++) {
      const { p, rest: r, angle, stretch, axis } = bones.get(palette[k]) ?? reject("bone");
      const c2 = Math.cos(angle), s = Math.sin(angle), a = axis?.[0] ?? 0, b = axis?.[1] ?? 0;
      const t = stretch ?? 0, u = (c2 * a - s * b) * t, v = (s * a + c2 * b) * t, j = k * 8;
      cache[j] = p[0];
      cache[j + 1] = p[1];
      cache[j + 2] = r[0];
      cache[j + 3] = r[1];
      cache[j + 4] = c2 + u * a;
      cache[j + 5] = u * b - s;
      cache[j + 6] = s + v * a;
      cache[j + 7] = c2 + v * b;
    }
    for (let i = 0; i < rest.length; i += 2) {
      let x2 = 0, y2 = 0;
      for (let j = i * 4; j < i * 4 + 4 && weights[j + 4]; j++) {
        const k = weights[j] * 8, u = rest[i] - cache[k + 2], v = rest[i + 1] - cache[k + 3], w = weights[j + 4];
        x2 += w * (cache[k] + cache[k + 4] * u + cache[k + 5] * v);
        y2 += w * (cache[k + 1] + cache[k + 6] * u + cache[k + 7] * v);
      }
      out[i] = x2 / 255;
      out[i + 1] = y2 / 255;
    }
    return out;
  }
  var h2 = 1 / 120;

  // main.js
  var $ = (s) => document.querySelector(s);
  var c = $("canvas");
  var gl = c.getContext("webgl", { alpha: true, antialias: true });
  var sin = Math.sin;
  var cos = Math.cos;
  var clamp2 = (x2) => Math.max(0, Math.min(x2, 1));
  var mix = (a, b, t) => a + (b - a) * t;
  var face = 0;
  var pose = 0;
  var start = 0;
  var x = 0;
  var y = 0;
  var X = 0;
  var Y = 0;
  var wire = false;
  var stream;
  var ctx;
  var an;
  var data;
  var demo = 0;
  var mouth = 0;
  var press = (b, v) => b.setAttribute("aria-pressed", String(v));
  function buttons(id2, items, change) {
    const row = $(id2);
    items.forEach((label, i) => {
      let b = document.createElement("button");
      let d = ["M7 14Q12 19 17 14", "M5 10q2 -4 5 0M14 10q2 -4 5 0M7 14Q12 23 17 14Z", "M6 14L17 14M5 6L10 8M14 8L19 6", "M10 16a2 2 0 1 0 4 0a2 2 0 1 0 -4 0", "M5 10q2 3 5 0M14 10q2 3 5 0M9 16h6", "M5 10L10 9M8 15q5 3 8 -1"][i];
      b.innerHTML = (id2 === "#faces" ? '<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><path d="' + d + (![1, 4, 5].includes(i) ? "M8 10v1" : "") + (![1, 4].includes(i) ? "M16 10v1" : "") + '"/></svg>' : "") + label;
      b.onclick = () => {
        for (const el of row.children) press(el, el === b);
        change(i);
      };
      row.append(b);
      press(b, !i);
    });
  }
  buttons("#faces", ["\u5FAE\u7B11", "\u5927\u7B11", "\u8A8D\u771F", "\u9A5A\u8A1D", "\u9589\u773C", "\u7728\u55AE\u773C"], (i) => face = i);
  buttons("#poses", ["\u81EA\u7136", "\u9EDE\u982D", "\u63EE\u624B", "\u6BD4 YA"], (i) => {
    pose = i;
    start = performance.now() / 1e3;
  });
  $("#wire").onclick = (e) => press(e.target, wire = !wire);
  c.onpointermove = c.onpointerdown = (e) => {
    let r = c.getBoundingClientRect();
    X = 2 * (e.clientX - r.left) / r.width - 1;
    Y = 2 * (e.clientY - r.top) / r.height - 1;
  };
  c.onpointerleave = () => X = Y = 0;
  function stop() {
    stream?.getTracks().forEach((t) => t.stop());
    stream = an = null;
    ctx?.close();
    ctx = null;
    $("#mic").textContent = "\u958B\u555F\u9EA5\u514B\u98A8";
    press($("#mic"), false);
    $("#note").textContent = "\u8072\u97F3\u53EA\u5728\u88DD\u7F6E\u4E0A\u5206\u6790\uFF0C\u4E0D\u6703\u4E0A\u50B3\u3002";
  }
  $("#mic").onclick = async () => {
    if (stream) return stop();
    $("#mic").disabled = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      ctx = new AudioContext();
      await ctx.resume();
      an = ctx.createAnalyser();
      an.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(an);
      data = new Float32Array(an.fftSize);
      $("#mic").textContent = "\u95DC\u9589\u9EA5\u514B\u98A8";
      press($("#mic"), true);
      $("#note").textContent = "\u6B63\u5728\u8046\u807D\uFF0C\u8AAA\u8A71\u5373\u53EF\u5E36\u52D5\u5634\u578B\u3002";
      demo = 0;
    } catch {
      stop();
      $("#note").textContent = "\u7121\u6CD5\u4F7F\u7528\u9EA5\u514B\u98A8\uFF0C\u8ACB\u6AA2\u67E5 HTTPS \u548C\u6B0A\u9650\u3002";
    }
    $("#mic").disabled = false;
  };
  window.addEventListener("pagehide", stop);
  $("#voice").onclick = () => {
    stop();
    demo = demo ? 0 : performance.now() + 4200;
  };
  $("#reset").onclick = () => {
    stop();
    demo = X = Y = 0;
    $("#faces button").click();
    $("#poses button").click();
    if (wire) $("#wire").click();
    $("#track").checked = $("#physics").checked = true;
  };
  for (let k = 0; k < 2; k++) for (let i = 0; i < 12; i++) $("#leaves").insertAdjacentHTML("beforeend", '<ellipse opacity=".6" transform="translate(' + (k ? 600 - i * 8 : i * 7) + " " + (450 + 12 * i) + ") rotate(" + (k ? 45 : -45) + ')" rx="15" ry="' + (70 - 3 * i) + '"/>');
  var decode = (s, T) => new T(Uint8Array.from(atob(s), (c2) => c2.charCodeAt(0)).buffer);
  function interp(keys, v, f) {
    let i = 1;
    while (i < keys.length - 1 && keys[i] < v) i++;
    return mix(f(i - 1), f(i), clamp2((v - keys[i - 1]) / (keys[i] - keys[i - 1])));
  }
  async function run() {
    if (!gl) throw Error("\u8ACB\u555F\u7528 WebGL");
    let { model: m, bytes, payloadBase } = parseK2DBundle(await (await fetch("Ren.k2d?v=3")).arrayBuffer()), r = m.sahua, palette = Object.keys(r.bones);
    const prog = gl.createProgram();
    for (let [type, src] of [[gl.VERTEX_SHADER, "attribute vec2 pos,uv; varying vec2 v; void main(){v=uv;gl_Position=vec4((pos-vec2(775.,798.))/vec2(724.,-724.),0.,1.);}"], [gl.FRAGMENT_SHADER, "precision mediump float;varying vec2 v; uniform sampler2D tex;uniform float alpha;void main(){vec4 col=texture2D(tex,v);gl_FragColor=alpha<0.?vec4(0.04,0.5,0.4,0.6):col*alpha;}"]]) {
      let s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    const loc = gl.getUniformLocation(prog, "alpha");
    let parts = m.layers.concat(r.parts);
    const resize = () => {
      let res = Math.min(2048, Math.max(1152, Math.ceil(c.clientWidth * devicePixelRatio * 1.12)));
      if (res !== c.width) c.width = c.height = res;
      gl.viewport(0, 0, res, res);
    };
    new ResizeObserver(resize).observe(c);
    resize();
    await Promise.all(parts.map(async (l) => {
      let im = await createImageBitmap(new Blob([bytes.slice(payloadBase + l.off, payloadBase + l.off + l.len)]), { premultiplyAlpha: "premultiply" });
      let tex = l.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      im.close();
      for (let p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      let a = r.meshes[l.name], b = m.p2lMouth.meshes.find((b2) => b2.tex === l.name);
      if (b) {
        l.v = decode(b.rest, Float32Array);
        l.uv = decode(b.uv, Float32Array);
        l.idx = decode(b.idx, Uint16Array);
        l.weights = new Uint8Array(b.nv * 8);
        for (let i = 0; i < b.nv; i++) {
          l.weights[i * 8] = 3;
          l.weights[i * 8 + 4] = 255;
        }
        l.round = decode(b.bindings.find((b2) => b2.p === "ParamO").d[1], Int16Array);
        l.grid = { axes: b.grid.axes, cells: new Map(b.grid.cells.map((z) => [z.c.join(), decode(z.d, Int16Array)])), opacity: b.opCh };
      } else {
        l.v = new Float32Array(a.v);
        l.uv = l.v.map((v, i) => i % 2 ? (v - l.y) / l.h : (v - l.x) / l.w);
        l.idx = new Uint16Array(a.idx);
        l.weights = decode(a.weights, Uint8Array);
      }
      l.work = l.v.slice();
      l.out = l.v.slice();
      l.cache = new Float64Array(palette.length * 8);
      l.ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, l.ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l.idx, gl.STATIC_DRAW);
      l.ub = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, l.ub);
      gl.bufferData(gl.ARRAY_BUFFER, l.uv, gl.STATIC_DRAW);
      l.pb = gl.createBuffer();
    }));
    const pos = gl.getAttribLocation(prog, "pos"), uv = gl.getAttribLocation(prog, "uv");
    function bind(key, buf) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(key);
      gl.vertexAttribPointer(key, 2, gl.FLOAT, false, 0, 0);
    }
    let last = 0, tilt = 0, velocity = 0, arm = 0, surprise = 0, gesture = 2, open = 0, brow = 0, form = 0, blink = 0, wink = 0;
    function frame(ms) {
      let t = ms / 1e3, dt = Math.min(0.04, t - last), ease = 1 - Math.exp(-dt * 12), age = t - start;
      last = t;
      if (demo < ms) demo = 0;
      let audio = demo ? clamp2(0.34 + 0.3 * sin(t * 15) + 0.24 * sin(t * 23)) : 0;
      if (an) {
        an.getFloatTimeDomainData(data);
        let sum = 0;
        for (let v of data) sum += v * v;
        audio = clamp2((Math.sqrt(sum / data.length) - 8e-3) * 10);
      }
      if ($("#voice").textContent !== (demo ? "\u505C\u6B62\u8A66\u64AD" : "\u8A66\u64AD\u5634\u578B")) $("#voice").textContent = demo ? "\u505C\u6B62\u8A66\u64AD" : "\u8A66\u64AD\u5634\u578B";
      x = mix(x, $("#track").checked ? X : 0, ease);
      y = mix(y, $("#track").checked ? Y : 0, ease);
      open = mix(open, [0, 0.78, 0, 0.55, 0, 0.07][face], ease);
      mouth = mix(mouth, audio, ease);
      form = mix(form, [0, 1, -1, -0.7, -0.3, 0.9][face], ease);
      brow = mix(brow, [0, -9, 8, -22, 4, -4][face], ease);
      blink = mix(blink, face === 1 || face === 4 ? 1 : 0, ease);
      wink = mix(wink, face === 5 ? 1 : 0, ease);
      let a = demo || an ? mouth : open, shut = Math.max(blink, clamp2(1 - Math.abs(t % 3.85 - 2.2) / 0.12)), nod = pose === 1 && age < 1.18 ? sin(Math.PI * Math.pow(age / 1.18, 0.84)) ** 2 : 0;
      surprise = mix(surprise, face === 3 ? 1 : 0, ease);
      if (pose > 1 && arm < 0.03) gesture = pose;
      let target = pose === gesture ? 1 : 0;
      arm += Math.sign(target - arm) * Math.min(Math.abs(target - arm), dt * 2.15);
      let raise = arm * arm * (3 - 2 * arm);
      let breath = sin(t * 1.65), dx = 7 * sin(t * 0.83) + x * 10, dy = -10 * breath, roll = m.headRestRoll * Math.PI / 180 + 0.023 * sin(t * 1.1) + 0.065 * x + 0.055 * arm;
      let hx = dx + 13 * x, hy = dy + 12 * y;
      velocity += ((roll + 0.29 - tilt) * 95 - velocity * 11) * dt;
      tilt += velocity * dt;
      let wind = $("#physics").checked ? (tilt - roll - 0.29) * 0.65 + 0.012 * sin(t * 2.5) : 0;
      let bones = /* @__PURE__ */ new Map();
      function bone(n, u = 0, v = 0, angle = 0) {
        let rest = r.bones[n];
        bones.set(n, { rest, p: [rest[0] + u, rest[1] + v], angle });
      }
      bone("root");
      bone("chest", dx, dy);
      bone("neck", dx, dy);
      bone("head", hx, hy, roll);
      let [cx, cy] = r.bones.head, [rx, ry] = r.bones.hair;
      bone("hair", hx + (rx - cx) * (cos(roll) - 1) - (ry - cy) * sin(roll), hy + (rx - cx) * sin(roll) + (ry - cy) * (cos(roll) - 1), roll + wind);
      bone("shoulder", dx - 14 * arm, dy - 12 * arm, arm * 0.026);
      bone("left", dx, dy, wind * 0.35);
      let wave = gesture === 2 ? sin(age * 5.1) * raise * clamp2((age - 0.42) * 3) : 0;
      let theta = 1.54 * (1 - raise) + raise * (gesture === 2 ? 0.065 : 0.116) + wave * 0.048;
      let [ex, ey] = r.bones.elbow, [wx, wy] = r.bones.wrist;
      let lift = dy * 0.65 + 205 * (1 - raise);
      bone("elbow", dx, lift, theta);
      const rotatePoint = (x2, y2) => [dx + (x2 - ex) * (cos(theta) - 1) - (y2 - ey) * sin(theta), lift + (x2 - ex) * sin(theta) + (y2 - ey) * (cos(theta) - 1)];
      bone("wrist", ...rotatePoint(wx, wy), theta);
      bone("palm", ...rotatePoint(...r.bones.palm), theta - 0.15 + 0.168 * wave);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (let l of parts) {
        let n = l.name, alpha = 1, work = l.work;
        if ((n === "wave" || n === "peace") && n !== (gesture === 2 ? "wave" : "peace")) continue;
        if (arm < 1e-3 && ["sleeve", "wave", "peace"].includes(n)) continue;
        if (/白目|瞳|まつ毛|まぶた/.test(n)) continue;
        let closed = Math.max(shut, n.endsWith("R") ? wink : 0);
        if (l.grid) {
          let { axes, cells, opacity: o } = l.grid;
          alpha = (1 - surprise) * interp(o.k, a, (i) => o.v[i]);
          if (!alpha) continue;
          for (let i = 0; i < work.length; i++) work[i] = l.v[i] + surprise * l.round[i] * 0.05 + m.p2lMouth.qScale * interp(axes[0].k, a, (j) => interp(axes[1].k, form, (k) => cells.get(j + "," + k)[i]));
          for (let i = 0; i < work.length; i += 2) {
            work[i] = 830 + (work[i] - 830) * (1.06 + 0.16 * surprise);
            work[i + 1] = 720 + (work[i + 1] - 720) * (1.04 + 0.19 * surprise) + 10 + surprise * (6 + 18 * Math.min(1, ((work[i] - 830) / 70) ** 2));
          }
        } else for (let i = 0; i < work.length; i += 2) {
          let u = l.v[i], v = l.v[i + 1], side = n.endsWith("R") ? -1 : 1;
          if (n === "gasp") {
            alpha = surprise;
            v = 733 + (v - 733) * (an || demo ? 0.18 + 1.22 * a : 1);
          }
          if (n.startsWith("ink") || n.startsWith("wide")) {
            let f = Math.exp(-(((u - l.x - 90) / 34) ** 2 + ((v - 541) / 15) ** 2));
            u += x * 12 * f;
            v += y * 5 * f;
            v = mix(v, 546, closed);
            alpha = (1 - closed * closed) * (n.startsWith("wide") ? surprise : 1 - surprise);
          }
          if (n.startsWith("lid")) {
            alpha = closed;
            v -= blink * form * 32 * Math.sin(Math.PI * (u - l.x) / l.w);
          }
          if (n.startsWith("\u7709")) v += brow * 0.86 + side * (u - l.x - l.w / 2) * Math.min(0, form) * 0.13 + surprise * side * (u - l.x - l.w / 2) * 0.31;
          if (n === "\u8155R") u += 14 + raise * clamp2((v - 1090) / 390) * Math.max(0, 365 - u) * 0.42;
          if (n === "\u4E0A\u8863" && u < 480) u -= 16 * (480 - u) / 100;
          if (n === "\u524D\u9AEA") u += wind * 95 * sin(u * 0.035) * clamp2((v - 310) / 140);
          if (n === "\u8155R" || n === "\u4E0A\u8863" || n === "\u81552L") v += Math.max(0, v - 1440) * 0.29;
          work[i] = u;
          work[i + 1] = v;
        }
        if (nod > 0 && !/^(首|上衣|腕|wave|peace|sleeve)/.test(n)) {
          const pitch = nod * 0.38, anchor = 532, ear = n.includes("\u8033");
          for (let i = 0; i < work.length; i += 2) {
            let u = work[i], v = work[i + 1], z = ear ? 0 : Math.max(0, 1 - ((u - 838) / 320) ** 2 - ((v - 495) / 455) ** 2);
            let depth = 208 * z + 55 * clamp2((v - 535) / 300) + (n === "\u9F3B" ? 12 : 0);
            work[i + 1] = anchor + (v - anchor) * cos(pitch) + depth * sin(pitch);
            work[i] = u - 15 * nod * z;
          }
        }
        skinMeshVertices2(work, l.weights, palette, bones, l.out, l.cache);
        gl.bindTexture(gl.TEXTURE_2D, l.tex);
        bind(uv, l.ub);
        bind(pos, l.pb);
        gl.bufferData(gl.ARRAY_BUFFER, l.out, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, l.ib);
        gl.uniform1f(loc, alpha);
        gl.drawElements(gl.TRIANGLES, l.idx.length, gl.UNSIGNED_SHORT, 0);
        if (wire) {
          gl.uniform1f(loc, -1);
          gl.drawElements(gl.LINE_STRIP, l.idx.length, gl.UNSIGNED_SHORT, 0);
        }
      }
      c.dataset.frame = JSON.stringify([face, pose, a, x, y, arm, wind, shut, dy, nod]);
      requestAnimationFrame(frame);
    }
    frame(performance.now());
    $("#status").textContent = "\u25CF\u3000Ren\u3000/\u3000K2D";
  }
  run().catch((e) => {
    $("#status").textContent = e.message;
    console.error(e);
  });
})();

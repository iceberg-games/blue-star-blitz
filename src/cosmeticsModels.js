// 3D/texture builders for avatar cosmetics and gun charms.
// Hat/accessory builders are ported from Iceberg (blockworld/src/game/avatar.js BUILDERS: cap, beanie, partyhat,
// tophat, crown, shades, scarf, backpack) — same head-bone coordinates (head cube 0.62, top at y=0.62).
import * as THREE from 'three';

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
function mesh(geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m; }

export const HATS = {
  hat_cap() { const g = new THREE.Group(), m = std('#d83a3f');
    g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 20), m, 0, 0.72, 0));
    g.add(mesh(new THREE.SphereGeometry(0.34, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), m, 0, 0.8, 0));
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.04, 0.35), m, 0, 0.64, 0.42)); return g; },
  hat_beanie() { const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.36, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), std('#3f8fd0', { roughness: 1 }), 0, 0.62, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.14, 20), std('#ffffff', { roughness: 1 }), 0, 0.64, 0));
    g.add(mesh(new THREE.SphereGeometry(0.11, 12, 8), std('#ffffff', { roughness: 1 }), 0, 1.0, 0)); return g; },
  hat_party() { const g = new THREE.Group();
    g.add(mesh(new THREE.ConeGeometry(0.26, 0.6, 20), std('#e04fd0'), 0, 0.92, 0));
    const r = mesh(new THREE.TorusGeometry(0.2, 0.03, 6, 20), std('#f5c542'), 0, 0.78, 0); r.rotation.x = Math.PI / 2; g.add(r);
    g.add(mesh(new THREE.SphereGeometry(0.07, 10, 8), std('#f5c542'), 0, 1.24, 0)); return g; },
  hat_tophat() { const g = new THREE.Group(), m = std('#1d1d22', { roughness: 0.4 });
    g.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 24), m, 0, 0.64, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.55, 24), m, 0, 0.92, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.08, 24), std('#c0392b'), 0, 0.72, 0)); return g; },
  hat_crown() { const g = new THREE.Group(), gold = std('#f2c230', { metalness: 0.9, roughness: 0.25 });
    g.add(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 16, 1, true), gold, 0, 0.7, 0));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2;
      g.add(mesh(new THREE.ConeGeometry(0.07, 0.2, 4), gold, Math.sin(a) * 0.34, 0.86, Math.cos(a) * 0.34));
      g.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), std(i % 2 ? '#e74c3c' : '#3498db', { metalness: 0.3, roughness: 0.1 }), Math.sin(a) * 0.37, 0.7, Math.cos(a) * 0.37)); }
    return g; },
  hat_headset() { const g = new THREE.Group(), m = std('#222', { roughness: 0.4 }), glow = std('#33e0ff', { emissive: '#33e0ff', emissiveIntensity: 0.8 });
    const band = mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 24, Math.PI), m, 0, 0.36, 0); band.rotation.z = 0; g.add(band);
    for (const s of [-1, 1]) { g.add(mesh(new THREE.BoxGeometry(0.08, 0.24, 0.22), m, s * 0.35, 0.34, 0)); g.add(mesh(new THREE.BoxGeometry(0.02, 0.14, 0.14), glow, s * 0.395, 0.34, 0)); }
    const mic = mesh(new THREE.BoxGeometry(0.03, 0.03, 0.28), m, -0.36, 0.22, 0.18); mic.rotation.y = 0.3; g.add(mic); return g; },
};
export const ACCS = {
  acc_shades() { const g = new THREE.Group(), m = std('#111', { roughness: 0.1, metalness: 0.5 });
    g.add(mesh(new THREE.BoxGeometry(0.22, 0.12, 0.04), m, -0.14, 0.36, 0.33)); g.add(mesh(new THREE.BoxGeometry(0.22, 0.12, 0.04), m, 0.14, 0.36, 0.33));
    g.add(mesh(new THREE.BoxGeometry(0.64, 0.03, 0.03), m, 0, 0.4, 0.33)); return { bone: 'head', object: g }; },
  acc_visor() { const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(0.66, 0.16, 0.06), std('#ff7a1a', { metalness: 0.6, roughness: 0.15, emissive: '#7a2a00', emissiveIntensity: 0.5, transparent: true, opacity: 0.85 }), 0, 0.38, 0.33));
    g.add(mesh(new THREE.BoxGeometry(0.66, 0.05, 0.66), std('#2b2b2b'), 0, 0.38, 0)); return { bone: 'head', object: g }; },
  acc_scarf() { const g = new THREE.Group(), red = std('#d83a3f', { roughness: 1 }), white = std('#fff', { roughness: 1 });
    const ring = mesh(new THREE.TorusGeometry(0.33, 0.1, 8, 20), red, 0, 0.5, 0); ring.rotation.x = Math.PI / 2; ring.scale.set(1.3, 0.9, 1); g.add(ring);
    g.add(mesh(new THREE.BoxGeometry(0.2, 0.55, 0.07), red, 0.22, 0.2, 0.3)); g.add(mesh(new THREE.BoxGeometry(0.205, 0.08, 0.075), white, 0.22, 0.1, 0.3));
    return { bone: 'torso', object: g }; },
  acc_backpack() { const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(0.7, 0.75, 0.3), std('#c96a2b'), 0, 0, -0.4)); g.add(mesh(new THREE.BoxGeometry(0.5, 0.3, 0.12), std('#a85620'), 0, -0.15, -0.6));
    return { bone: 'torso', object: g }; },
};

// ---------- clothing textures ----------
const texCache = new Map();
function shade(hex, f) { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); }
function star(g, cx, cy, r1, r2, fill) { g.beginPath(); for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? r2 : r1; i ? g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r) : g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.fillStyle = fill; g.fill(); }
function camo(g, base, s) { g.fillStyle = base; g.fillRect(0, 0, 128, 128); let r = s; const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
  for (const c of [shade(base, 0.6), shade(base, 1.35), '#3b3b2a']) { g.fillStyle = c; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(rnd() * 128, rnd() * 128, 10 + rnd() * 14, 6 + rnd() * 10, rnd() * 3, 0, Math.PI * 2); g.fill(); } } }
/** Texture for a torso (part='front'|'side') or legs (part='leg') with an item pattern and base color. */
export function clothTexture(item, color, part, skin = '#f5cd30') {
  const key = [item, color, part, skin].join('|'); if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 128, 128);
  switch (item) {
    case 'shirt_stripe': g.fillStyle = shade(color, 0.6); for (let y = 8; y < 128; y += 26) g.fillRect(0, y, 128, 11); break;
    case 'shirt_star': if (part === 'front') star(g, 64, 62, 38, 16, '#ffffff'); break;
    case 'shirt_hoodie': if (part === 'front') { g.fillStyle = shade(color, 0.75); g.fillRect(30, 78, 68, 34); g.fillStyle = '#fff'; g.fillRect(52, 6, 4, 34); g.fillRect(72, 6, 4, 34); } g.fillStyle = shade(color, 0.8); g.fillRect(0, 120, 128, 8); break;
    case 'shirt_camo': case 'pants_camo': camo(g, color, item.length * 7 + (part === 'leg' ? 3 : 0)); break;
    case 'shirt_suit': g.fillStyle = '#1e1e24'; g.fillRect(0, 0, 128, 128); if (part === 'front') { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(40, 0); g.lineTo(88, 0); g.lineTo(64, 70); g.fill(); g.fillStyle = color; g.beginPath(); g.moveTo(58, 8); g.lineTo(70, 8); g.lineTo(68, 70); g.lineTo(64, 80); g.lineTo(60, 70); g.fill(); } break;
    case 'pants_jeans': g.fillStyle = shade(color, 0.8); g.fillRect(60, 0, 3, 128); g.fillStyle = shade(color, 1.2); for (let y = 0; y < 128; y += 6) g.fillRect(4, y, 2, 3); break;
    case 'pants_shorts': g.fillStyle = skin; g.fillRect(0, 64, 128, 64); break;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t); return t;
}
export const LONG_SLEEVES = new Set(['shirt_hoodie', 'shirt_camo', 'shirt_suit']);

// ---------- gun charms ----------
export function buildCharm(id) {
  const g = new THREE.Group(); g.name = 'charm:' + id;
  const metal = std('#cfd6de', { metalness: 0.9, roughness: 0.25 });
  const ring = mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 14), metal); ring.rotation.y = Math.PI / 2; g.add(ring);
  const chain = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 5), metal, 0, -0.07, 0); g.add(chain);
  const body = new THREE.Group(); body.position.y = -0.16; g.add(body);
  const s = 0.11;
  if (id === 'charm_star') { const sh = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? s * 0.42 : s; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }), std('#ffd23f', { metalness: 0.6, roughness: 0.3, emissive: '#5a4000', emissiveIntensity: 0.4 })); m.rotation.y = Math.PI / 2; m.position.x = 0.015; body.add(m); }
  else if (id === 'charm_coin') { const m = mesh(new THREE.CylinderGeometry(s * 0.8, s * 0.8, 0.025, 20), std('#ffc81a', { metalness: 0.95, roughness: 0.2 })); m.rotation.z = Math.PI / 2; body.add(m); }
  else if (id === 'charm_duck') { const y = std('#ffd400'); body.add(mesh(new THREE.SphereGeometry(s * 0.7, 14, 10), y)); body.add(mesh(new THREE.SphereGeometry(s * 0.45, 12, 10), y, 0, s * 0.75, s * 0.25)); body.add(mesh(new THREE.ConeGeometry(s * 0.18, s * 0.35, 8), std('#ff8a00'), 0, s * 0.7, s * 0.7).rotateX(Math.PI / 2)); }
  else if (id === 'charm_dice') { const m = mesh(new THREE.BoxGeometry(s * 1.1, s * 1.1, s * 1.1), std('#ffffff', { roughness: 0.3 })); body.add(m); for (const [x, y] of [[-1, 1], [1, -1], [0, 0]]) body.add(mesh(new THREE.SphereGeometry(s * 0.12, 6, 6), std('#d62828'), s * 0.56, y * s * 0.3, x * s * 0.3)); }
  else if (id === 'charm_skull') { const w = std('#f2f0e6', { roughness: 0.5 }); body.add(mesh(new THREE.SphereGeometry(s * 0.7, 14, 12), w)); body.add(mesh(new THREE.BoxGeometry(s * 0.8, s * 0.4, s * 0.8), w, 0, -s * 0.5, 0)); for (const z of [-1, 1]) body.add(mesh(new THREE.SphereGeometry(s * 0.17, 8, 6), std('#111'), s * 0.55, 0, z * s * 0.25)); }
  else if (id === 'charm_heart') { const sh = new THREE.Shape(); sh.moveTo(0, -s); sh.bezierCurveTo(s * 1.4, -s * 0.2, s * 0.8, s * 1.1, 0, s * 0.4); sh.bezierCurveTo(-s * 0.8, s * 1.1, -s * 1.4, -s * 0.2, 0, -s);
    const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: false }), std('#ff3b6b', { roughness: 0.3 })); m.rotation.y = Math.PI / 2; body.add(m); }
  else if (id === 'charm_peanut') { const f = std('#d9a066', { roughness: 0.9 }); body.add(mesh(new THREE.SphereGeometry(s * 0.75, 14, 10), f)); for (const z of [-1, 1]) { body.add(mesh(new THREE.SphereGeometry(s * 0.22, 8, 6), f, 0, s * 0.65, z * s * 0.4)); body.add(mesh(new THREE.SphereGeometry(s * 0.1, 6, 6), std('#111'), s * 0.65, s * 0.2, z * s * 0.25)); }
    body.add(mesh(new THREE.SphereGeometry(s * 0.35, 10, 8), std('#fff1dc'), s * 0.45, -s * 0.15, 0)); }
  g.userData.body = body;
  return g;
}

import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodFloorMap: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  woodFloorRough: THREE.CanvasTexture;
  persianRugMap: THREE.CanvasTexture;
  wallPanelMap: THREE.CanvasTexture;
  wallPanelBump: THREE.CanvasTexture;
  baubleRedMap: THREE.CanvasTexture;
  baubleGoldMap: THREE.CanvasTexture;
  clockDialMap: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  windowSkyMap: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  socketPlateRubyMap: THREE.CanvasTexture;
  socketPlateTealMap: THREE.CanvasTexture;
  giftPlaidRedMap: THREE.CanvasTexture;
  giftStarGoldMap: THREE.CanvasTexture;
  giftStripeGreenMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, anisotropy));
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function createHerringboneWood(anisotropy: number) {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cBump, ctxBump] = makeCanvas(size, size);
  const [cRough, ctxRough] = makeCanvas(size, size);
  const rand = seededRand(101);

  ctxCol.fillStyle = '#3b2416';
  ctxCol.fillRect(0, 0, size, size);
  ctxBump.fillStyle = '#404040';
  ctxBump.fillRect(0, 0, size, size);
  ctxRough.fillStyle = '#8a8a8a';
  ctxRough.fillRect(0, 0, size, size);

  const plankW = 64;
  const plankH = 16;
  for (let row = -2; row < size / plankH + 4; row++) {
    for (let col = -2; col < size / (plankW * 0.5) + 4; col++) {
      const x = col * (plankW * 0.5);
      const y = row * plankH;
      const even = (row + col) % 2 === 0;
      const tone = 0.8 + rand() * 0.36;
      const r = Math.min(255, Math.round(92 * tone));
      const g = Math.min(255, Math.round(56 * tone));
      const b = Math.min(255, Math.round(32 * tone));

      const roughVal = Math.round(98 + rand() * 44);
      const bumpVal = Math.round(145 + rand() * 65);

      const drawPlank = (ctx: CanvasRenderingContext2D, fill: string, stroke: string) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(even ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, plankW, plankH);
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(0, 0, plankW, plankH);
        ctx.restore();
      };

      drawPlank(ctxCol, `rgb(${r},${g},${b})`, '#23130b');
      drawPlank(ctxBump, `rgb(${bumpVal},${bumpVal},${bumpVal})`, '#222222');
      drawPlank(ctxRough, `rgb(${roughVal},${roughVal},${roughVal})`, '#c8c8c8');

      // Subtle wood grain fibers
      ctxCol.save();
      ctxCol.translate(x, y);
      ctxCol.rotate(even ? Math.PI / 4 : -Math.PI / 4);
      ctxCol.globalAlpha = 0.16;
      ctxCol.strokeStyle = rand() > 0.5 ? '#c48f5a' : '#1e1008';
      ctxCol.lineWidth = 0.8;
      for (let gLine = 0; gLine < 3; gLine++) {
        const gy = 3 + gLine * 4.5 + rand() * 1.5;
        ctxCol.beginPath();
        ctxCol.moveTo(2, gy);
        ctxCol.lineTo(plankW - 2, gy + (rand() - 0.5) * 1.2);
        ctxCol.stroke();
      }
      ctxCol.restore();
    }
  }

  return {
    map: finalizeTexture(cCol, true, anisotropy, 6, 5),
    bump: finalizeTexture(cBump, false, anisotropy, 6, 5),
    rough: finalizeTexture(cRough, false, anisotropy, 6, 5),
  };
}

function createPersianRug(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const rand = seededRand(202);

  // Outer burgundy field
  ctx.fillStyle = '#53131b';
  ctx.fillRect(0, 0, size, size);

  // Gold & pine ornamental border frames
  const borders = [
    { inset: 14, width: 10, color: '#c49642' },
    { inset: 32, width: 22, color: '#1b352a' },
    { inset: 58, width: 6, color: '#d7b060' },
    { inset: 70, width: 10, color: '#781d25' },
  ];
  for (const b of borders) {
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.width;
    ctx.strokeRect(b.inset, b.inset, size - b.inset * 2, size - b.inset * 2);
  }

  // Border diamond motif
  ctx.fillStyle = '#d7b060';
  for (let i = 48; i <= size - 48; i += 32) {
    for (const [dx, dy] of [
      [i, 32],
      [i, size - 32],
      [32, i],
      [size - 32, i],
    ]) {
      ctx.beginPath();
      ctx.moveTo(dx, dy - 7);
      ctx.lineTo(dx + 7, dy);
      ctx.lineTo(dx, dy + 7);
      ctx.lineTo(dx - 7, dy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Central octagonal medallion
  ctx.save();
  ctx.translate(size / 2, size / 2);
  const drawStar = (radius: number, points: number, fill: string, stroke: string) => {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (i * Math.PI) / points;
      const r = i % 2 === 0 ? radius : radius * 0.72;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.stroke();
  };
  drawStar(165, 12, '#691922', '#c89e4b');
  drawStar(124, 12, '#173026', '#dfc074');
  drawStar(82, 8, '#7a2029', '#e8ca7e');
  drawStar(40, 8, '#c89b44', '#3d1016');

  // Corner floral arabesques
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.save();
      ctx.scale(sx, sy);
      ctx.strokeStyle = '#c89e4b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(165, 165, 28, Math.PI, Math.PI * 1.5);
      ctx.stroke();
      ctx.fillStyle = '#dfc074';
      ctx.beginPath();
      ctx.arc(146, 146, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  // Woven fiber grain
  ctx.globalAlpha = 0.08;
  for (let y = 0; y < size; y += 3) {
    ctx.fillStyle = rand() > 0.5 ? '#ffffff' : '#000000';
    ctx.fillRect(0, y, size, 1);
  }
  ctx.globalAlpha = 1;

  return finalizeTexture(c, true, anisotropy, 1, 1, false);
}

function createWallPanel(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [cb, ctxb] = makeCanvas(size, size);
  const rand = seededRand(303);

  // Upper sage-pine wallpaper + lower walnut wainscoting
  const splitY = Math.round(size * 0.54);
  ctx.fillStyle = '#122721';
  ctx.fillRect(0, 0, size, splitY);

  // Subtle damask stripes on wallpaper
  for (let x = 0; x < size; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? 'rgba(220, 185, 110, 0.045)' : 'rgba(12, 22, 19, 0.14)';
    ctx.fillRect(x, 0, 16, splitY);
    for (let y = 24; y < splitY - 12; y += 52) {
      ctx.fillStyle = 'rgba(215, 178, 98, 0.06)';
      ctx.beginPath();
      ctx.moveTo(x + 16, y - 9);
      ctx.lineTo(x + 22, y);
      ctx.lineTo(x + 16, y + 9);
      ctx.lineTo(x + 10, y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Lower walnut wainscoting
  const wGrad = ctx.createLinearGradient(0, splitY, 0, size);
  wGrad.addColorStop(0, '#3e271a');
  wGrad.addColorStop(1, '#26170f');
  ctx.fillStyle = wGrad;
  ctx.fillRect(0, splitY, size, size - splitY);

  // Chair rail molding
  ctx.fillStyle = '#5a3a26';
  ctx.fillRect(0, splitY - 8, size, 16);
  ctx.fillStyle = '#24140c';
  ctx.fillRect(0, splitY + 8, size, 5);

  ctxb.fillStyle = '#7c7c7c';
  ctxb.fillRect(0, 0, size, size);
  ctxb.fillStyle = '#c8c8c8';
  ctxb.fillRect(0, splitY - 8, size, 16);

  // Recessed wainscoting rectangles
  const cols = 2;
  const pad = 26;
  const panelW = size / cols;
  for (let i = 0; i < cols; i++) {
    const px = i * panelW + pad;
    const py = splitY + 32;
    const pw = panelW - pad * 2;
    const ph = size - splitY - 64;

    ctx.fillStyle = '#2e1d13';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#62402b';
    ctx.lineWidth = 5;
    ctx.strokeRect(px, py, pw, ph);
    ctx.strokeStyle = '#1f1109';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 8, py + 8, pw - 16, ph - 16);

    ctxb.fillStyle = '#505050';
    ctxb.fillRect(px, py, pw, ph);
    ctxb.strokeStyle = '#e0e0e0';
    ctxb.lineWidth = 5;
    ctxb.strokeRect(px, py, pw, ph);
  }

  // Subtle plank grain
  ctx.globalAlpha = 0.08;
  for (let x = 0; x < size; x += 4) {
    ctx.fillStyle = rand() > 0.5 ? '#c69a68' : '#120a05';
    ctx.fillRect(x, splitY, 1, size - splitY);
  }
  ctx.globalAlpha = 1;

  return {
    map: finalizeTexture(c, true, anisotropy, 3, 1),
    bump: finalizeTexture(cb, false, anisotropy, 3, 1),
  };
}

function createBaubleTexture(kind: 'red' | 'gold', anisotropy: number) {
  const [c, ctx] = makeCanvas(512, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (kind === 'red') {
    grad.addColorStop(0, '#5a0913');
    grad.addColorStop(0.25, '#a71426');
    grad.addColorStop(0.5, '#d11e33');
    grad.addColorStop(0.75, '#991223');
    grad.addColorStop(1, '#4c0710');
  } else {
    grad.addColorStop(0, '#725017');
    grad.addColorStop(0.28, '#c89b3b');
    grad.addColorStop(0.5, '#f2d479');
    grad.addColorStop(0.72, '#b9882f');
    grad.addColorStop(1, '#634310');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Equator antique filigree band
  const accent = kind === 'red' ? '#f3d37c' : '#8f1323';
  ctx.fillStyle = accent;
  ctx.fillRect(0, 114, 512, 5);
  ctx.fillRect(0, 137, 512, 5);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  for (let x = 0; x < 512; x += 64) {
    // Diamond medallion
    ctx.beginPath();
    ctx.moveTo(x + 32, 92);
    ctx.lineTo(x + 52, 128);
    ctx.lineTo(x + 32, 164);
    ctx.lineTo(x + 12, 128);
    ctx.closePath();
    ctx.stroke();

    // Inner star dot
    ctx.fillStyle = kind === 'red' ? '#fff2c2' : '#f7d881';
    ctx.beginPath();
    ctx.arc(x + 32, 128, 6, 0, Math.PI * 2);
    ctx.fill();

    // Upper/lower delicate snowflakes
    for (const sy of [56, 200]) {
      ctx.beginPath();
      ctx.moveTo(x + 32, sy - 10);
      ctx.lineTo(x + 32, sy + 10);
      ctx.moveTo(x + 22, sy);
      ctx.lineTo(x + 42, sy);
      ctx.stroke();
    }
  }

  return finalizeTexture(c, true, anisotropy, 1, 1, true);
}

function createClockDial(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 250);
  bg.addColorStop(0, '#f4e6c6');
  bg.addColorStop(0.76, '#e2c996');
  bg.addColorStop(1, '#b69058');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#332011';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 214, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 146, 0, Math.PI * 2);
  ctx.stroke();

  // Minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const major = i % 5 === 0;
    const r0 = major ? 202 : 208;
    const r1 = 222;
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#241409';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillText(romans[i], cx + Math.cos(a) * 176, cy + Math.sin(a) * 176);
  }

  return finalizeTexture(c, true, anisotropy, 1, 1, false);
}

function createBrickTexture(anisotropy: number) {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [cb, ctxb] = makeCanvas(size, size);
  const rand = seededRand(404);

  ctx.fillStyle = '#2b2420';
  ctx.fillRect(0, 0, size, size);
  ctxb.fillStyle = '#2e2e2e';
  ctxb.fillRect(0, 0, size, size);

  const rows = 12;
  const cols = 6;
  const bw = size / cols;
  const bh = size / rows;
  const mortar = 4;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : bw * 0.5;
    for (let col = -1; col <= cols; col++) {
      const tone = 0.78 + rand() * 0.42;
      const cr = Math.min(255, Math.round(128 * tone));
      const cg = Math.min(255, Math.round(58 * tone));
      const cbv = Math.min(255, Math.round(44 * tone));
      ctx.fillStyle = `rgb(${cr},${cg},${cbv})`;
      ctx.fillRect(col * bw + offset + mortar, r * bh + mortar, bw - mortar * 2, bh - mortar * 2);

      const bv = Math.round(165 + rand() * 75);
      ctxb.fillStyle = `rgb(${bv},${bv},${bv})`;
      ctxb.fillRect(col * bw + offset + mortar, r * bh + mortar, bw - mortar * 2, bh - mortar * 2);
    }
  }

  return {
    map: finalizeTexture(c, true, anisotropy, 2, 2),
    bump: finalizeTexture(cb, false, anisotropy, 2, 2),
  };
}

function createWindowSky(anisotropy: number) {
  const [c, ctx] = makeCanvas(256, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#07122a');
  g.addColorStop(0.55, '#122952');
  g.addColorStop(0.84, '#244675');
  g.addColorStop(1, '#dce8f6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  // Full moon glow
  const moon = ctx.createRadialGradient(178, 118, 12, 178, 118, 125);
  moon.addColorStop(0, 'rgba(255, 249, 224, 0.98)');
  moon.addColorStop(0.22, 'rgba(235, 242, 255, 0.65)');
  moon.addColorStop(1, 'rgba(130, 170, 230, 0)');
  ctx.fillStyle = moon;
  ctx.fillRect(0, 0, 256, 260);

  // Twinkling stars
  const rand = seededRand(505);
  for (let i = 0; i < 65; i++) {
    const sx = rand() * 256;
    const sy = rand() * 320;
    const sr = 0.7 + rand() * 1.9;
    ctx.fillStyle = `rgba(255, 250, 228, ${0.4 + rand() * 0.6})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant snowy pine silhouette hills
  ctx.fillStyle = '#0d1b33';
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(0, 410);
  ctx.quadraticCurveTo(85, 370, 165, 420);
  ctx.quadraticCurveTo(220, 390, 256, 415);
  ctx.lineTo(256, 512);
  ctx.closePath();
  ctx.fill();

  return finalizeTexture(c, true, anisotropy, 1, 1, false);
}

function createFabricBump(anisotropy: number) {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#707070';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      ctx.fillStyle = '#c4c4c4';
      ctx.beginPath();
      ctx.ellipse(x + 4, y + 4, 2.5, 3.6, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return finalizeTexture(c, false, anisotropy, 4, 4);
}

function createContactShadow(anisotropy: number) {
  const size = 128;
  const [c, ctx] = makeCanvas(size, size);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(6, 4, 4, 0.56)');
  g.addColorStop(0.55, 'rgba(6, 4, 4, 0.24)');
  g.addColorStop(1, 'rgba(6, 4, 4, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return finalizeTexture(c, true, anisotropy, 1, 1, false);
}

function createSocketPlate(team: 'ruby' | 'teal', anisotropy: number) {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c89b44';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#ede2ca';
  ctx.fillRect(24, 24, 208, 208);
  ctx.strokeStyle = team === 'ruby' ? '#b82132' : '#187c86';
  ctx.lineWidth = 10;
  ctx.strokeRect(30, 30, 196, 196);

  ctx.fillStyle = '#241a14';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('220В', 128, 86);

  // Two brass outlet holes
  ctx.fillStyle = '#1f1611';
  ctx.beginPath();
  ctx.arc(92, 162, 18, 0, Math.PI * 2);
  ctx.arc(164, 162, 18, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(c, true, anisotropy, 1, 1, false);
}

function createGiftPattern(
  variant: 'plaid' | 'stars' | 'stripe',
  anisotropy: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  if (variant === 'plaid') {
    ctx.fillStyle = '#8b1925';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = 'rgba(22, 66, 46, 0.58)';
    for (let i = 0; i < 256; i += 64) {
      ctx.fillRect(i, 0, 26, 256);
      ctx.fillRect(0, i, 256, 26);
    }
    ctx.fillStyle = '#e5bf69';
    for (let i = 0; i < 256; i += 64) {
      ctx.fillRect(i + 44, 0, 3, 256);
      ctx.fillRect(0, i + 44, 256, 3);
    }
  } else if (variant === 'stars') {
    ctx.fillStyle = '#153a52';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#f0cc72';
    for (let y = 32; y < 256; y += 64) {
      for (let x = 32; x < 256; x += 64) {
        const ox = y % 128 === 32 ? 0 : 32;
        ctx.beginPath();
        ctx.arc((x + ox) % 256, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(((x + ox) % 256) - 1.5, y - 14, 3, 28);
        ctx.fillRect(((x + ox) % 256) - 14, y - 1.5, 28, 3);
      }
    }
  } else {
    ctx.fillStyle = '#1d4d3a';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#d4ab55';
    ctx.save();
    ctx.rotate(-0.45);
    for (let i = -256; i < 512; i += 44) {
      ctx.fillRect(i, -128, 12, 560);
    }
    ctx.restore();
  }
  return finalizeTexture(c, true, anisotropy, 1, 1, true);
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const wood = createHerringboneWood(maxAnisotropy);
  const persianRugMap = createPersianRug(maxAnisotropy);
  const wall = createWallPanel(maxAnisotropy);
  const baubleRedMap = createBaubleTexture('red', maxAnisotropy);
  const baubleGoldMap = createBaubleTexture('gold', maxAnisotropy);
  const clockDialMap = createClockDial(maxAnisotropy);
  const brick = createBrickTexture(maxAnisotropy);
  const windowSkyMap = createWindowSky(maxAnisotropy);
  const fabricBump = createFabricBump(maxAnisotropy);
  const contactShadowMap = createContactShadow(maxAnisotropy);
  const socketPlateRubyMap = createSocketPlate('ruby', maxAnisotropy);
  const socketPlateTealMap = createSocketPlate('teal', maxAnisotropy);
  const giftPlaidRedMap = createGiftPattern('plaid', maxAnisotropy);
  const giftStarGoldMap = createGiftPattern('stars', maxAnisotropy);
  const giftStripeGreenMap = createGiftPattern('stripe', maxAnisotropy);

  const all = [
    wood.map,
    wood.bump,
    wood.rough,
    persianRugMap,
    wall.map,
    wall.bump,
    baubleRedMap,
    baubleGoldMap,
    clockDialMap,
    brick.map,
    brick.bump,
    windowSkyMap,
    fabricBump,
    contactShadowMap,
    socketPlateRubyMap,
    socketPlateTealMap,
    giftPlaidRedMap,
    giftStarGoldMap,
    giftStripeGreenMap,
  ];

  return {
    woodFloorMap: wood.map,
    woodFloorBump: wood.bump,
    woodFloorRough: wood.rough,
    persianRugMap,
    wallPanelMap: wall.map,
    wallPanelBump: wall.bump,
    baubleRedMap,
    baubleGoldMap,
    clockDialMap,
    brickMap: brick.map,
    brickBump: brick.bump,
    windowSkyMap,
    fabricBump,
    contactShadowMap,
    socketPlateRubyMap,
    socketPlateTealMap,
    giftPlaidRedMap,
    giftStarGoldMap,
    giftStripeGreenMap,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}

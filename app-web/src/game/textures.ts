// Loads generated gouache artwork and prepares offscreen chroma-masked sprites & procedural textures.

export const ASSET_PATHS = {
  titleBg: '/src/assets/images/title_bg_1798306517050.jpg',
  roomBackdrop: '/src/assets/images/room_backdrop_1798306516789.jpg',
  hearthFloor: '/src/assets/images/hearth_floor_1798306517825.jpg',
  baubleRed: '/src/assets/images/bauble_glass_red_1798306517308.jpg',
  baubleGold: '/src/assets/images/bauble_glass_gold_1798306520513.jpg',
} as const;

export interface GameTextures {
  roomBackdrop: HTMLImageElement | null;
  hearthFloor: HTMLImageElement | null;
  baubleRedSprite: HTMLCanvasElement | null;
  baubleGoldSprite: HTMLCanvasElement | null;
  grainPattern: CanvasPattern | null;
  loaded: boolean;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Flood-fill removes the flat dark emerald background (#081512) from generated ornament art
 * starting at the image edges so interior dark shadows & ornate brass caps remain intact.
 */
function createMaskedBaubleSprite(img: HTMLImageElement, targetSize = 160): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = targetSize;
  c.height = targetSize;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.drawImage(img, 0, 0, targetSize, targetSize);
  const imageData = ctx.getImageData(0, 0, targetSize, targetSize);
  const data = imageData.data;

  // Sample corner average as the key color
  const sr = data[0];
  const sg = data[1];
  const sb = data[2];

  const isBg = (idx: number): boolean => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const dist = Math.hypot(r - sr, g - sg, b - sb);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    return dist < 44 && luma < 48;
  };

  const visited = new Uint8Array(targetSize * targetSize);
  const queue = new Int32Array(targetSize * targetSize);
  let head = 0;
  let tail = 0;

  const push = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= targetSize || y >= targetSize) return;
    const p = y * targetSize + x;
    if (visited[p]) return;
    if (isBg(p * 4)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < targetSize; x++) {
    push(x, 0);
    push(x, targetSize - 1);
  }
  for (let y = 0; y < targetSize; y++) {
    push(0, y);
    push(targetSize - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % targetSize;
    const y = (p - x) / targetSize;
    data[p * 4 + 3] = 0;
    push(x + 1, y);
    push(x - 1, y);
    push(x, y + 1);
    push(x, y - 1);
  }

  // Soft 1px feather along matte boundary to avoid crisp dark jagged halo
  for (let y = 1; y < targetSize - 1; y++) {
    for (let x = 1; x < targetSize - 1; x++) {
      const p = y * targetSize + x;
      if (data[p * 4 + 3] === 0) continue;
      const touching =
        visited[p - 1] || visited[p + 1] || visited[p - targetSize] || visited[p + targetSize];
      if (touching) {
        const luma = 0.299 * data[p * 4] + 0.587 * data[p * 4 + 1] + 0.114 * data[p * 4 + 2];
        if (luma < 65) {
          data[p * 4 + 3] = Math.round(data[p * 4 + 3] * 0.45);
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return c;
}

function createGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const tctx = tile.getContext('2d');
  if (!tctx) return null;
  const id = tctx.createImageData(96, 96);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = Math.random() > 0.5 ? 255 : 0;
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = Math.floor(Math.random() * 14);
  }
  tctx.putImageData(id, 0, 0);
  return ctx.createPattern(tile, 'repeat');
}

export async function loadGameTextures(canvasCtx: CanvasRenderingContext2D): Promise<GameTextures> {
  const [roomBackdrop, hearthFloor, redImg, goldImg] = await Promise.all([
    loadImage(ASSET_PATHS.roomBackdrop),
    loadImage(ASSET_PATHS.hearthFloor),
    loadImage(ASSET_PATHS.baubleRed),
    loadImage(ASSET_PATHS.baubleGold),
  ]);

  return {
    roomBackdrop,
    hearthFloor,
    baubleRedSprite: redImg ? createMaskedBaubleSprite(redImg, 160) : null,
    baubleGoldSprite: goldImg ? createMaskedBaubleSprite(goldImg, 160) : null,
    grainPattern: createGrainPattern(canvasCtx),
    loaded: true,
  };
}

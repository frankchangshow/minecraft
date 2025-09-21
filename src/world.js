import * as THREE from 'three';
import { ImprovedNoise } from 'three/examples/jsm/math/ImprovedNoise.js';

export const BLOCK_SIZE = 1;
export const WORLD_SIZE = 48;
export const HALF_WORLD = WORLD_SIZE / 2;
const SEA_LEVEL = 6; // expressed as block index
const MOUNTAIN_LEVEL = 13;

const COLOR_SPACE = THREE.SRGBColorSpace;

function hexToRgb(hex) {
  const parsed = parseInt(hex.replace('#', ''), 16);
  return {
    r: (parsed >> 16) & 255,
    g: (parsed >> 8) & 255,
    b: parsed & 255
  };
}

function mix(a, b, t) {
  return {
    r: Math.round(a.r + (b.r - a.r) * t),
    g: Math.round(a.g + (b.g - a.g) * t),
    b: Math.round(a.b + (b.b - a.b) * t)
  };
}

function rgbToStyle({ r, g, b }) {
  return `rgb(${r},${g},${b})`;
}

function makeCanvas(size = 64) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

function applyTextureSettings(texture, { pixelated = true, repeat = 1 } = {}) {
  texture.colorSpace = COLOR_SPACE;
  if (pixelated) {
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.LinearMipMapLinearFilter;
  }
  texture.anisotropy = 4;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.needsUpdate = true;
  return texture;
}

function paintNoise(ctx, baseColor, highlightColor, shadowColor, { size = 64, roughness = 0.5, banding = null } = {}) {
  const base = hexToRgb(baseColor);
  const highlight = hexToRgb(highlightColor);
  const shadow = hexToRgb(shadowColor);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const n = Math.pow(Math.random(), roughness * 2.5);
      let gradientT = 0;
      if (banding) {
        if (banding.orientation === 'vertical') {
          gradientT = y / size;
        } else {
          gradientT = x / size;
        }
        gradientT = Math.pow(gradientT, banding.power ?? 1.5);
      }

      const baseMix = mix(shadow, highlight, n * 0.85 + 0.075);
      const finalMix = banding
        ? mix(base, baseMix, banding.mix * gradientT + (1 - banding.mix))
        : mix(base, baseMix, 0.8);

      ctx.fillStyle = rgbToStyle(finalMix);
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function drawStrata(ctx, layers) {
  const { width, height } = ctx.canvas;
  let currentY = 0;
  layers.forEach(({ color, heightRatio }) => {
    const layerHeight = Math.max(1, Math.floor(height * heightRatio));
    ctx.fillStyle = color;
    ctx.fillRect(0, currentY, width, layerHeight);
    currentY += layerHeight;
  });
}

function sprinkleDots(ctx, color, density = 0.05) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = color;
  const total = Math.floor(width * height * density);
  for (let i = 0; i < total; i += 1) {
    const x = Math.floor(Math.random() * width);
    const y = Math.floor(Math.random() * height);
    ctx.globalAlpha = 0.5 + Math.random() * 0.5;
    ctx.fillRect(x, y, 1, 1);
  }
  ctx.globalAlpha = 1;
}

function createTexture({ base, highlight, shadow, stripe, options }) {
  const size = options?.size ?? 64;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  if (stripe) {
    drawStrata(ctx, stripe.layers);
    sprinkleDots(ctx, stripe.dotColor, stripe.dotDensity ?? 0.03);
  } else {
    paintNoise(ctx, base, highlight, shadow, { size, roughness: options?.roughness ?? 0.5, banding: options?.banding });
  }

  if (options?.overlays) {
    options.overlays.forEach((overlay) => {
      ctx.fillStyle = overlay.color;
      ctx.globalAlpha = overlay.alpha ?? 1;
      overlay.draw(ctx);
      ctx.globalAlpha = 1;
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  return applyTextureSettings(texture, { pixelated: options?.pixelated ?? true, repeat: options?.repeat ?? 1 });
}

function createLeavesTexture() {
  const size = 64;
  const canvas = makeCanvas(size);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const base = hexToRgb('#1b5e20');
  const highlight = hexToRgb('#68c172');

  for (let i = 0; i < 850; i += 1) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const radius = 1 + Math.random() * 2;
    const t = Math.random();
    const color = mix(base, highlight, t * 0.9);
    ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${0.5 + Math.random() * 0.5})`;
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * (0.75 + Math.random() * 0.4), Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  sprinkleDots(ctx, 'rgba(255, 255, 255, 0.1)', 0.02);

  const texture = new THREE.CanvasTexture(canvas);
  return applyTextureSettings(texture, { pixelated: false });
}

function makeMaterial(textureOptions, materialOptions = {}) {
  const texture = typeof textureOptions === 'function' ? textureOptions() : textureOptions;
  return new THREE.MeshLambertMaterial({ map: texture, ...materialOptions });
}

function createBlockMaterialSet(type) {
  switch (type) {
    case 'grass': {
      const top = createTexture({
        base: '#6db95f',
        highlight: '#a8f07a',
        shadow: '#296c2b',
        options: { roughness: 0.9 }
      });
      const side = createTexture({
        base: '#4c8f3a',
        highlight: '#8fc96b',
        shadow: '#2f4f21',
        stripe: {
          layers: [
            { color: '#36691f', heightRatio: 0.35 },
            { color: '#5c8127', heightRatio: 0.1 },
            { color: '#6e4f25', heightRatio: 0.55 }
          ],
          dotColor: 'rgba(255,255,255,0.08)' }
      });
      const bottom = createTexture({
        base: '#6e4f25',
        highlight: '#a77738',
        shadow: '#402b15',
        options: { roughness: 0.6 }
      });
      const topMat = makeMaterial(top);
      const bottomMat = makeMaterial(bottom);
      const sideMat = makeMaterial(side);
      return [topMat, bottomMat, sideMat, sideMat, sideMat, sideMat];
    }
    case 'dirt': {
      const tex = createTexture({
        base: '#6e4f25',
        highlight: '#a77738',
        shadow: '#402b15',
        options: { roughness: 0.5 }
      });
      const mat = makeMaterial(tex);
      return [mat, mat, mat, mat, mat, mat];
    }
    case 'stone': {
      const tex = createTexture({
        base: '#60626a',
        highlight: '#adb6c0',
        shadow: '#31343a',
        options: { roughness: 0.4, banding: { orientation: 'vertical', mix: 0.6, power: 3 } }
      });
      const mat = makeMaterial(tex);
      return [mat, mat, mat, mat, mat, mat];
    }
    case 'sand': {
      const tex = createTexture({
        base: '#f0d98e',
        highlight: '#fff1c8',
        shadow: '#c8a95c',
        options: {
          roughness: 0.8,
          banding: { orientation: 'horizontal', mix: 0.5, power: 1.2 },
          overlays: [
            {
              color: '#d8ba72',
              alpha: 0.15,
              draw: (ctx) => {
                const { width, height } = ctx.canvas;
                ctx.fillRect(0, 0, width, height);
              }
            }
          ]
        }
      });
      const mat = makeMaterial(tex);
      return [mat, mat, mat, mat, mat, mat];
    }
    case 'wood': {
      const tex = createTexture({
        base: '#795548',
        highlight: '#b9825f',
        shadow: '#4e342e',
        options: {
          roughness: 0.4,
          banding: { orientation: 'vertical', mix: 0.8, power: 2.2 },
          overlays: [
            {
              color: '#613f30',
              alpha: 0.3,
              draw: (ctx) => {
                const { width, height } = ctx.canvas;
                for (let x = 0; x < width; x += 6) {
                  ctx.fillRect(x, 0, 2, height);
                }
              }
            }
          ]
        }
      });
      const topTex = createTexture({
        base: '#54382c',
        highlight: '#8f6243',
        shadow: '#371f15',
        options: { roughness: 0.7, banding: { orientation: 'horizontal', mix: 0.8, power: 2.5 } }
      });
      const sideMat = makeMaterial(tex);
      const topMat = makeMaterial(topTex);
      return [topMat, topMat, sideMat, sideMat, sideMat, sideMat];
    }
    case 'leaves': {
      const leavesTexture = createLeavesTexture();
      const mat = makeMaterial(leavesTexture, { transparent: true, alphaTest: 0.3 })
        ;
      return [mat, mat, mat, mat, mat, mat];
    }
    default:
      throw new Error(`Unsupported block type: ${type}`);
  }
}

function createBlockMaterialLibrary() {
  const cache = new Map();
  return (type) => {
    if (!cache.has(type)) {
      cache.set(type, createBlockMaterialSet(type));
    }
    return cache.get(type);
  };
}

function inBounds(ix, iz) {
  return ix >= 0 && ix < WORLD_SIZE && iz >= 0 && iz < WORLD_SIZE;
}

export function createWorld() {
  const sceneGroup = new THREE.Group();
  sceneGroup.name = 'world';

  const terrainData = new Map();
  const cubeGeometry = new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
  const getMaterials = createBlockMaterialLibrary();
  const limestone = getMaterials('stone');

  const noise = new ImprovedNoise();
  const seed = Math.random() * 100;
  const scale = 18;
  const amplitude = 8;

  const toKey = (x, z) => `${x},${z}`;

  for (let ix = 0; ix < WORLD_SIZE; ix += 1) {
    for (let iz = 0; iz < WORLD_SIZE; iz += 1) {
      const offsetX = ix - HALF_WORLD;
      const offsetZ = iz - HALF_WORLD;
      const nx = offsetX / scale;
      const nz = offsetZ / scale;
      const e = noise.noise(nx, seed, nz) * amplitude;
      const ridge = noise.noise(nx * 0.5, seed * 0.5, nz * 0.5) * 2;
      const height = Math.round(SEA_LEVEL + e + ridge);
      const clampedHeight = Math.max(2, Math.min(height, MOUNTAIN_LEVEL + 3));
      const topMaterialType = clampedHeight <= SEA_LEVEL + 1 ? 'sand' : clampedHeight >= MOUNTAIN_LEVEL ? 'stone' : 'grass';
      const columnKey = toKey(ix, iz);
      terrainData.set(columnKey, {
        topIndex: clampedHeight,
        topMaterialType
      });

      const worldX = (offsetX + 0.5) * BLOCK_SIZE;
      const worldZ = (offsetZ + 0.5) * BLOCK_SIZE;

      const topMaterial = getMaterials(topMaterialType);

      const topBlock = new THREE.Mesh(cubeGeometry, topMaterial);
      topBlock.position.set(worldX, clampedHeight * BLOCK_SIZE + BLOCK_SIZE / 2, worldZ);
      topBlock.castShadow = true;
      topBlock.receiveShadow = true;
      sceneGroup.add(topBlock);

      const layersBelow = topMaterialType === 'sand' ? 1 : 3;
      for (let layer = 1; layer <= layersBelow; layer += 1) {
        const layerIndex = clampedHeight - layer;
        if (layerIndex <= 0) break;
        const materialType = layer <= 1 ? (topMaterialType === 'stone' ? 'stone' : 'dirt') : 'stone';
        const material = getMaterials(materialType);
        const block = new THREE.Mesh(cubeGeometry, material);
        block.position.set(worldX, layerIndex * BLOCK_SIZE + BLOCK_SIZE / 2, worldZ);
        block.receiveShadow = true;
        sceneGroup.add(block);
      }

      if (topMaterialType === 'grass' && clampedHeight > SEA_LEVEL + 1 && Math.random() < 0.07) {
        buildTree(sceneGroup, getMaterials, cubeGeometry, worldX, clampedHeight * BLOCK_SIZE + BLOCK_SIZE / 2, worldZ);
      }
    }
  }

  const base = new THREE.Mesh(new THREE.BoxGeometry(WORLD_SIZE * BLOCK_SIZE, BLOCK_SIZE, WORLD_SIZE * BLOCK_SIZE), limestone);
  base.position.set(0, 0, 0);
  base.receiveShadow = true;
  sceneGroup.add(base);

  const water = buildWaterPlane();
  sceneGroup.add(water.mesh);

  const getHeightAt = (x, z) => {
    const ix = Math.floor(x / BLOCK_SIZE + HALF_WORLD);
    const iz = Math.floor(z / BLOCK_SIZE + HALF_WORLD);
    if (!inBounds(ix, iz)) {
      return SEA_LEVEL * BLOCK_SIZE;
    }
    const data = terrainData.get(toKey(ix, iz));
    if (!data) {
      return SEA_LEVEL * BLOCK_SIZE;
    }
    return (data.topIndex + 1) * BLOCK_SIZE;
  };

  const update = (elapsed, delta) => {
    water.update(elapsed, delta);
  };

  return {
    group: sceneGroup,
    getHeightAt,
    update,
    waterLevel: SEA_LEVEL * BLOCK_SIZE
  };
}

function buildTree(parent, getMaterials, cubeGeometry, baseX, baseY, baseZ) {
  const height = 3 + Math.floor(Math.random() * 3);
  const trunkMaterials = getMaterials('wood');
  const leavesMaterials = getMaterials('leaves');

  for (let i = 1; i <= height; i += 1) {
    const trunk = new THREE.Mesh(cubeGeometry, trunkMaterials);
    trunk.position.set(baseX, baseY + i * BLOCK_SIZE, baseZ);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    parent.add(trunk);
  }

  const canopyRadius = 2;
  const canopyHeight = 3;
  for (let y = -canopyHeight; y <= canopyHeight; y += 1) {
    for (let x = -canopyRadius; x <= canopyRadius; x += 1) {
      for (let z = -canopyRadius; z <= canopyRadius; z += 1) {
        const dist = Math.abs(x) + Math.abs(y) + Math.abs(z);
        if (dist > canopyRadius + 2) continue;
        if (Math.random() < 0.2 && dist > canopyRadius) continue;
        const leaf = new THREE.Mesh(cubeGeometry, leavesMaterials);
        leaf.position.set(baseX + x * BLOCK_SIZE, baseY + height * BLOCK_SIZE + y * BLOCK_SIZE, baseZ + z * BLOCK_SIZE);
        leaf.castShadow = false;
        leaf.receiveShadow = false;
        parent.add(leaf);
      }
    }
  }
}

function buildWaterPlane() {
  const size = WORLD_SIZE * BLOCK_SIZE;
  const geometry = new THREE.PlaneGeometry(size, size, WORLD_SIZE / 2, WORLD_SIZE / 2);
  geometry.rotateX(-Math.PI / 2);
  const waterMaterial = new THREE.MeshStandardMaterial({
    color: '#3ba6ff',
    transparent: true,
    opacity: 0.65,
    roughness: 0.13,
    metalness: 0.3,
    envMapIntensity: 0.7
  });
  const mesh = new THREE.Mesh(geometry, waterMaterial);
  mesh.position.y = (SEA_LEVEL + 0.2) * BLOCK_SIZE;
  mesh.receiveShadow = false;
  mesh.name = 'water';

  const basePositions = geometry.attributes.position.array.slice();
  const update = (elapsed) => {
    const positions = geometry.attributes.position.array;
    for (let i = 0; i < positions.length; i += 3) {
      const x = basePositions[i];
      const z = basePositions[i + 2];
      const offset = Math.sin((x + elapsed * 2) * 0.15) + Math.cos((z + elapsed * 1.5) * 0.12);
      positions[i + 1] = basePositions[i + 1] + offset * 0.05;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  };

  return { mesh, update };
}

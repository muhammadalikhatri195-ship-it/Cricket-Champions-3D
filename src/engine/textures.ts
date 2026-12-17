import * as THREE from 'three';

export function createOutfieldGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base rich turf green
  ctx.fillStyle = '#1f6e33';
  ctx.fillRect(0, 0, size, size);

  // Concentric & mowed stripes
  const stripeCount = 16;
  const stripeW = size / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(i * stripeW, 0, stripeW, size);
  }

  // Subtle organic grass blade speckle
  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = Math.random();
    ctx.fillStyle = v > 0.5 ? 'rgba(134, 239, 172, 0.08)' : 'rgba(5, 46, 22, 0.1)';
    ctx.fillRect(x, y, 2, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createPitchTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Hard rolled clay/tan cricket strip
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#a89368');
  grad.addColorStop(0.2, '#c5b182');
  grad.addColorStop(0.5, '#cbb98b');
  grad.addColorStop(0.8, '#c5b182');
  grad.addColorStop(1, '#a89368');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine soil & dry grass speckles
  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle = Math.random() > 0.6 ? 'rgba(92, 74, 42, 0.12)' : 'rgba(235, 222, 185, 0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle bowler footmarks & good-length wear patches
  const drawWear = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    rg.addColorStop(0, `rgba(92, 74, 48, ${alpha})`);
    rg.addColorStop(1, 'rgba(92, 74, 48, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawWear(w * 0.38, h * 0.28, 45, 70, 0.25);
  drawWear(w * 0.62, h * 0.72, 45, 70, 0.25);
  drawWear(w * 0.5, h * 0.12, 34, 45, 0.22);
  drawWear(w * 0.5, h * 0.88, 34, 45, 0.22);

  // Crisp white crease markings
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 4;

  const topStumpY = h * 0.08;
  const topPopY = h * 0.145;
  const botStumpY = h * 0.92;
  const botPopY = h * 0.855;

  // Bowling creases
  ctx.beginPath();
  ctx.moveTo(w * 0.18, topStumpY);
  ctx.lineTo(w * 0.82, topStumpY);
  ctx.moveTo(w * 0.18, botStumpY);
  ctx.lineTo(w * 0.82, botStumpY);
  ctx.stroke();

  // Popping creases
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w * 0.06, topPopY);
  ctx.lineTo(w * 0.94, topPopY);
  ctx.moveTo(w * 0.06, botPopY);
  ctx.lineTo(w * 0.94, botPopY);
  ctx.stroke();

  // Return creases & wide guidelines
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  // Top end
  ctx.moveTo(w * 0.18, 0);
  ctx.lineTo(w * 0.18, topPopY);
  ctx.moveTo(w * 0.82, 0);
  ctx.lineTo(w * 0.82, topPopY);
  // Bottom end
  ctx.moveTo(w * 0.18, h);
  ctx.lineTo(w * 0.18, botPopY);
  ctx.moveTo(w * 0.82, h);
  ctx.lineTo(w * 0.82, botPopY);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCricketBallTexture(isRedBall: boolean, maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isRedBall ? '#8c1616' : '#f1f5f9';
  ctx.fillRect(0, 0, size, size);

  // Subtle leather grain
  for (let i = 0; i < 3000; i++) {
    ctx.fillStyle = isRedBall ? 'rgba(255,200,200,0.05)' : 'rgba(15,23,42,0.04)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  // Equatorial stitched seam
  const midY = size / 2;
  ctx.fillStyle = isRedBall ? '#450a0a' : '#cbd5e1';
  ctx.fillRect(0, midY - 14, size, 28);

  ctx.strokeStyle = isRedBall ? '#f8fafc' : '#334155';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 6]);
  ctx.beginPath();
  ctx.moveTo(0, midY - 6);
  ctx.lineTo(size, midY - 6);
  ctx.moveTo(0, midY + 6);
  ctx.lineTo(size, midY + 6);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLedBoardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#09152e');
  grad.addColorStop(0.5, '#0e2954');
  grad.addColorStop(1, '#09152e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, w, 8);
  ctx.fillRect(0, h - 8, w, 8);

  ctx.font = 'bold 48px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('CRICKET CHAMPIONS 3D   •   WORLD SERIES   •   APEX STADIUM', w / 2, h / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

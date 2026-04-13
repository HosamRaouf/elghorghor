class CyanGokuScene {
  constructor() {
    this.fbCanvas = document.createElement('canvas');
    this.fbCtx = this.fbCanvas.getContext('2d');
  }

  init(canvas) {
    this.fbCanvas.width = canvas.width;
    this.fbCanvas.height = canvas.height;
  }

  render(ctx, canvas, settings, palettes, flowGrid, cols, rows, highResCanvas, detectedHands) {
    const w = canvas.width;
    const h = canvas.height;

    // 1. CLEAR TOTAL BLACK BACKGROUND
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, w, h);

    // 2. TURN THE PERSON INTO A SOLID ANIME SILHOUETTE ON FBCANVAS
    this.fbCtx.globalCompositeOperation = 'source-over';
    this.fbCtx.clearRect(0, 0, w, h);
    this.fbCtx.save();
    this.fbCtx.translate(w, 0);
    this.fbCtx.scale(-1, 1);
    this.fbCtx.drawImage(highResCanvas, 0, 0, w, h);
    this.fbCtx.restore();

    // Force shape into a deep fiery orange silhouette to start the aura
    this.fbCtx.globalCompositeOperation = 'source-in';
    this.fbCtx.fillStyle = '#ff3300'; // Deep fiery red-orange
    this.fbCtx.fillRect(0, 0, w, h);

    // 3. DRAW THE MASSIVE ROARING AURA (Hugging the body!)
    ctx.globalCompositeOperation = 'screen';

    // Pass 1: Massive outer Orange Aura
    for (let i = 1; i <= 15; i++) {
      ctx.save();
      let jx = (Math.random() - 0.5) * 10;
      let jy = (Math.random() - 0.5) * 15 - (i * 2);

      ctx.translate(w/2 + jx, h/2 + jy);
      ctx.scale(1.0 + i*0.015, 1.0 + i*0.02);
      ctx.translate(-w/2, -h/2);

      ctx.globalAlpha = 0.04;
      ctx.drawImage(this.fbCanvas, 0, 0, w, h);
      ctx.restore();
    }

    // Step 2: Inner Yellow Aura
    this.fbCtx.globalCompositeOperation = 'source-in';
    this.fbCtx.fillStyle = '#ffcc00'; // Bright yellow fire
    this.fbCtx.fillRect(0, 0, w, h);

    for (let i = 1; i <= 10; i++) {
      ctx.save();
      let jx = (Math.random() - 0.5) * 5;
      let jy = (Math.random() - 0.5) * 5 - (i * 1.5);

      ctx.translate(w/2 + jx, h/2 + jy);
      ctx.scale(1.0 + i*0.005, 1.0 + i*0.01);
      ctx.translate(-w/2, -h/2);

      ctx.globalAlpha = 0.08;
      ctx.drawImage(this.fbCanvas, 0, 0, w, h);
      ctx.restore();
    }

    // 4. DRAW THE BLINDING WHITE HOT CORE
    this.fbCtx.globalCompositeOperation = 'source-in';
    this.fbCtx.fillStyle = '#ffffff';
    this.fbCtx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 1.0;
    ctx.drawImage(this.fbCanvas, 0, 0, w, h);
    ctx.filter = 'none';

    // 5. THE OUTBURST ENGINE: Draw Lightning directly onto ctx!
    ctx.globalCompositeOperation = 'screen';

    const fireRay = (cx, cy, dirX, dirY) => {
      dirX += (Math.random() - 0.5) * 0.005;
      dirY += (Math.random() - 0.5) * 0.005;

      let vecLength = Math.sqrt(dirX*dirX + dirY*dirY);
      let mainDirX = dirX / vecLength;
      let mainDirY = dirY / vecLength;

      const drawEnergyCone = (startX, startY, dX, dY, length, endThickness, color, alpha) => {
          ctx.fillStyle = color;
          ctx.globalAlpha = alpha;

          let perpX = -dY;
          let perpY = dX;

          ctx.beginPath();
          let travelled = 0;
          let ptsLeft = [];

          let baseR = endThickness * 0.02;
          ctx.moveTo(startX + perpX * baseR, startY + perpY * baseR);
          ptsLeft.push({x: startX - perpX * baseR, y: startY - perpY * baseR});

          while (travelled < length) {
              let stepDist = 80;
              travelled += stepDist;
              if (travelled > length) travelled = length;
              let progress = travelled / length;
              let currentR = endThickness * (0.02 + progress);
              let centerJitX = (Math.random() - 0.5) * 6;
              let centerJitY = (Math.random() - 0.5) * 6;
              let centerX = startX + (dX * travelled) + centerJitX;
              let centerY = startY + (dY * travelled) + centerJitY;
              ctx.lineTo(centerX + perpX * currentR, centerY + perpY * currentR);
              ptsLeft.push({x: centerX - perpX * currentR, y: centerY - perpY * currentR});
          }
          for (let i = ptsLeft.length - 1; i >= 0; i--) {
              ctx.lineTo(ptsLeft[i].x, ptsLeft[i].y);
          }
          ctx.closePath();
          ctx.fill();
      };

      let beamLength = 1500;
      drawEnergyCone(cx, cy, mainDirX, mainDirY, beamLength, 120, '#00ffff', 0.1);
      drawEnergyCone(cx, cy, mainDirX, mainDirY, beamLength, 75, '#00ffff', 0.4);
      drawEnergyCone(cx, cy, mainDirX, mainDirY, beamLength, 40, '#00ffff', 0.8);
      drawEnergyCone(cx, cy, mainDirX, mainDirY, beamLength, 18, '#ffffff', 1.0);

      for (let w = 0; w < 3; w++) {
         let wispJitterX = mainDirX + (Math.random() - 0.5) * 0.05;
         let wispJitterY = mainDirY + (Math.random() - 0.5) * 0.05;
         drawEnergyCone(cx, cy, wispJitterX, wispJitterY, beamLength, 15, '#ffffff', 0.3);
      }
      ctx.globalAlpha = 1.0;
    };

    if (detectedHands && detectedHands.length > 0) {
      for (const hand of detectedHands) {
         let wrist = hand[0];
         let finger = hand[9];
         let cx = w - (finger.x * w);
         let cy = finger.y * h;
         let dirX = -(finger.x - wrist.x);
         let dirY = (finger.y - wrist.y);
         ctx.beginPath();
         ctx.arc(cx, cy, 35, 0, Math.PI * 2);
         ctx.fillStyle = 'rgba(0, 255, 255, 0.2)';
         ctx.fill();
         ctx.beginPath();
         ctx.arc(cx, cy, 15, 0, Math.PI * 2);
         ctx.fillStyle = '#ffffff';
         ctx.fill();
         fireRay(cx, cy, dirX, dirY);
      }
    }
  }

  resize(w, h) {
    this.fbCanvas.width = w;
    this.fbCanvas.height = h;
  }
}

window.CyanGokuScene = CyanGokuScene;

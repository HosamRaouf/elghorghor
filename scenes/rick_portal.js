class RickPortalScene {
  constructor() {
    this.portalX = 0;
    this.portalY = 0;
    this.portalRadius = 0;
    this.targetRadius = 0;
    this.isActive = false;
    this.isLocked = false;
    this.isClosing = false;
    this.closeProgress = 0;

    this.sparks = [];
    this.blobs = [];
    this.microBlobs = [];
    this.stars = [];
    this.edgeParticles = [];
    this.internalLightning = [];
    this.rotation = 0;

    // Main swirly blobs
    for (let i = 0; i < 40; i++) {
      this.blobs.push({
        angle: Math.random() * Math.PI * 2,
        dist: Math.random(),
        size: Math.random() * 0.25 + 0.05,
        speed: Math.random() * 0.01 + 0.003,
        hue: Math.random() > 0.8 ? 80 : 120
      });
    }

    // Micro blobs for high-frequency detail
    for (let i = 0; i < 60; i++) {
      this.microBlobs.push({
        angle: Math.random() * Math.PI * 2,
        dist: Math.random(),
        size: Math.random() * 0.05 + 0.01,
        speed: Math.random() * 0.03 + 0.01
      });
    }

    // Interdimensional "stars" or debris
    for (let i = 0; i < 100; i++) {
      this.stars.push({
        x: (Math.random() - 0.5) * 2,
        y: (Math.random() - 0.5) * 2,
        size: Math.random() * 2 + 0.5,
        opacity: Math.random(),
        speed: Math.random() * 0.005 + 0.001
      });
    }

    // Edge particles
    for (let i = 0; i < 200; i++) {
      this.edgeParticles.push({
        angle: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.04 + 0.015,
        offset: (Math.random() - 0.5) * 30,
        size: Math.random() * 4 + 1,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  init(canvas) {
    this.sparks = [];
    this.portalRadius = 0;
    this.targetRadius = 0;
    this.isActive = false;
    this.isLocked = false;
    this.isClosing = false;
    this.closeProgress = 0;
    this.portalX = canvas.width / 2;
    this.portalY = canvas.height / 2;
  }

  render(ctx, canvas, settings, palettes, flowGrid, cols, rows, highResCanvas, detectedHands) {
    const w = canvas.width;
    const h = canvas.height;

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, w, h);

    let h1 = null, h2 = null;
    if (detectedHands && detectedHands.length >= 1) {
      h1 = detectedHands[0];
      if (detectedHands.length >= 2) h2 = detectedHands[1];
    }

    const getGesture = (hand) => {
      if (!hand) return 'none';
      const wrist = hand[0];
      const index = hand[9];
      const dist = Math.sqrt(Math.pow(wrist.x - index.x, 2) + Math.pow(wrist.y - index.y, 2));
      if (dist < 0.06) return 'fist';
      if (index.y < wrist.y - 0.25) return 'point';
      return 'open';
    };

    const g1 = getGesture(h1);
    const g2 = getGesture(h2);

    this.isLocked = (g1 === 'fist' || g2 === 'fist');
    const triggerClose = (g1 === 'point' || g2 === 'point');

    if (triggerClose && !this.isClosing && this.portalRadius > 10) {
      this.isClosing = true;
      this.closeProgress = 0;
    }

    if (h1 && h2 && !this.isClosing) {
      this.isActive = true;
      if (!this.isLocked) {
        const midX = w - (((h1[9].x + h2[9].x) / 2) * w);
        const midY = ((h1[9].y + h2[9].y) / 2) * h;
        this.portalX += (midX - this.portalX) * 0.03;
        this.portalY += (midY - this.portalY) * 0.03;

        const spread = Math.sqrt(Math.pow(h1[9].x - h2[9].x, 2) + Math.pow(h1[9].y - h2[9].y, 2));
        this.targetRadius = Math.max(0, (spread - 0.1) * w * 0.8);
      }
    } else if (this.isClosing) {
      this.closeProgress += 0.04;
      this.targetRadius = this.portalRadius * (1 - this.closeProgress);
      if (this.closeProgress >= 1) {
        this.isActive = false;
        this.isClosing = false;
        this.portalRadius = 0;
      }
    } else {
      this.targetRadius = 0;
    }

    const easeFactor = (this.targetRadius > this.portalRadius) ? 0.015 : 0.08;
    this.portalRadius += (this.targetRadius - this.portalRadius) * easeFactor;

    if (this.isActive && this.portalRadius > 2) {
      this.drawPortal(ctx, this.portalX, this.portalY, this.portalRadius);
      this.updateSparks(ctx, this.portalX, this.portalY, this.portalRadius);
    }
  }

  drawPortal(ctx, x, y, radius) {
    this.rotation += 0.02;

    ctx.save();
    ctx.translate(x, y);

    // 1. Particle Edge
    ctx.globalCompositeOperation = 'screen';
    for (let p of this.edgeParticles) {
      p.angle += p.speed;
      const pulse = Math.sin(this.rotation * 2 + p.phase) * 10;
      const r = radius + p.offset + pulse;
      const px = Math.cos(p.angle) * r;
      const py = Math.sin(p.angle) * r;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, p.size * 2);
      grad.addColorStop(0, 'rgba(120, 255, 0, 0.8)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, p.size * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Core Swirl Clipping
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.clip();

    // Deep textured background with multi-stage gradient
    const bgGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    bgGrad.addColorStop(0, '#021002');
    bgGrad.addColorStop(0.4, '#042004');
    bgGrad.addColorStop(0.8, '#083a08');
    bgGrad.addColorStop(1, '#105010');
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // Interdimensional Stars (static but glimmering)
    for (let s of this.stars) {
      const sx = s.x * radius;
      const sy = s.y * radius;
      const alpha = (Math.sin(this.rotation * 10 + s.opacity * 10) + 1) / 2;
      ctx.fillStyle = `rgba(200, 255, 200, ${alpha * 0.6})`;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spiral Energy Waves (Expanding rings)
    ctx.strokeStyle = 'rgba(57, 255, 20, 0.15)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
        const rOffset = ((this.rotation * 50 + i * radius * 0.33) % radius);
        ctx.beginPath();
        ctx.arc(0, 0, rOffset, 0, Math.PI * 2);
        ctx.stroke();
    }

    // Swirling blobs layer 1 (Main)
    ctx.save();
    ctx.rotate(this.rotation);
    for (let blob of this.blobs) {
      blob.angle += blob.speed;
      const dist = blob.dist * radius;
      const bx = Math.cos(blob.angle) * dist;
      const by = Math.sin(blob.angle) * dist;
      const br = blob.size * radius;
      const grad = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      const color = blob.hue === 120 ? '#39ff14' : '#aaff00';
      grad.addColorStop(0, color);
      grad.addColorStop(0.6, 'rgba(20, 80, 20, 0.4)');
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Swirling micro-blobs layer 2 (Fine detail)
    ctx.rotate(-this.rotation * 1.5);
    for (let mb of this.microBlobs) {
        mb.angle += mb.speed;
        const dist = mb.dist * radius;
        const mx = Math.cos(mb.angle) * dist;
        const my = Math.sin(mb.angle) * dist;
        const mr = mb.size * radius;
        ctx.fillStyle = 'rgba(200, 255, 100, 0.4)';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();

    // 3. Internal "Lightning" arcs
    if (Math.random() > 0.8) {
        this.internalLightning.push({
            points: this.generateLightningPoints(radius),
            life: 1.0
        });
    }
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    for (let i = this.internalLightning.length - 1; i >= 0; i--) {
        const l = this.internalLightning[i];
        ctx.globalAlpha = l.life * 0.5;
        ctx.beginPath();
        ctx.moveTo(l.points[0].x, l.points[0].y);
        for(let p of l.points) ctx.lineTo(p.x, p.y);
        ctx.stroke();
        l.life -= 0.1;
        if (l.life <= 0) this.internalLightning.splice(i, 1);
    }
    ctx.globalAlpha = 1.0;

    // Inner Rim Highlight (Gives it a "portal surface" feel)
    const rimGrad = ctx.createRadialGradient(0, 0, radius * 0.9, 0, 0, radius);
    rimGrad.addColorStop(0, 'rgba(120, 255, 0, 0)');
    rimGrad.addColorStop(1, 'rgba(120, 255, 0, 0.5)');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Spiral Energy Lines
    ctx.strokeStyle = 'rgba(150, 255, 50, 0.25)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(radius * 0.4, radius * 0.6, radius * 0.8, -radius * 0.4, radius, 0);
      ctx.stroke();
    }

    ctx.restore();
  }

  generateLightningPoints(radius) {
      const pts = [];
      let curX = (Math.random() - 0.5) * radius * 1.5;
      let curY = (Math.random() - 0.5) * radius * 1.5;
      pts.push({x: curX, y: curY});
      for(let i=0; i<5; i++) {
          curX += (Math.random() - 0.5) * radius * 0.4;
          curY += (Math.random() - 0.5) * radius * 0.4;
          pts.push({x: curX, y: curY});
      }
      return pts;
  }

  updateSparks(ctx, x, y, radius) {
    if (radius > 10 && !this.isClosing) {
      for (let i = 0; i < 4; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 6 + 3;
        this.sparks.push({
          x: x + Math.cos(angle) * radius,
          y: y + Math.sin(angle) * radius,
          vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 3,
          vy: Math.sin(angle) * speed + (Math.random() - 0.5) * 3,
          life: 1.0,
          color: Math.random() > 0.3 ? '#78ff00' : '#ffffff'
        });
      }
    }
    ctx.globalCompositeOperation = 'screen';
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vx *= 0.97;
      s.vy *= 0.97;
      s.life -= 0.015;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.lineWidth = 3 * s.life;
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = s.life;
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 2, s.y - s.vy * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;
  }

  resize(w, h) {}
}

window.RickPortalScene = RickPortalScene;

class SpaceVoyageScene {
  constructor() {
    this.stars = [];
    this.nebulae = [];
    this.planets = [];
    this.ufos = [];
    this.angleX = 0;
    this.angleY = 0;
    this.speedZ = 3;
    this.renderW = 1280;
    this.renderH = 720;
    this.baseSpeed = 3.0;
    this.targetSpeed = 3.0;
  }

  init(canvas, settings) {
    this.renderW = canvas.width;
    this.renderH = canvas.height;
    if (settings && settings.speed) {
        this.baseSpeed = settings.speed;
        this.targetSpeed = settings.speed;
    }
    this.initSpace();
  }

  initSpace() {
    this.stars = [];
    for (let i = 0; i < 2000; i++) {
      this.stars.push({
        x: (Math.random() - 0.5) * 4000,
        y: (Math.random() - 0.5) * 4000,
        z: Math.random() * 4000,
        size: Math.random() * 2 + 0.5,
        color: ['#fff', '#cef', '#fec', '#fcc'][Math.floor(Math.random() * 4)]
      });
    }

    this.nebulae = [];
    for (let i = 0; i < 12; i++) {
      this.nebulae.push({
        x: (Math.random() - 0.5) * 6000,
        y: (Math.random() - 0.5) * 6000,
        z: Math.random() * 5000 + 1000,
        size: Math.random() * 2000 + 800,
        color: ['rgba(139, 92, 246, 0.08)', 'rgba(6, 182, 212, 0.08)', 'rgba(217, 70, 239, 0.08)', 'rgba(244, 63, 94, 0.08)'][Math.floor(Math.random() * 4)]
      });
    }

    this.planets = [];
    for (let i = 0; i < 5; i++) this.spawnPlanet();

    this.ufos = [];
    for (let i = 0; i < 3; i++) this.spawnUFO();
  }

  spawnPlanet() {
    this.planets.push({
      x: (Math.random() - 0.5) * 8000,
      y: (Math.random() - 0.5) * 8000,
      z: 5000 + Math.random() * 5000,
      size: 200 + Math.random() * 400,
      color: ['#ff9d00', '#4cc9f0', '#7209b7', '#f72585', '#4895ef'][Math.floor(Math.random() * 5)],
      rings: Math.random() > 0.7
    });
  }

  spawnUFO() {
    this.ufos.push({
      x: (Math.random() - 0.5) * 4000,
      y: (Math.random() - 0.5) * 4000,
      z: 3000 + Math.random() * 2000,
      size: 30 + Math.random() * 40,
      vx: (Math.random() - 0.5) * 10,
      vy: (Math.random() - 0.5) * 10,
      phase: Math.random() * Math.PI * 2
    });
  }

  render(ctx, canvas, settings, palettes, flowGrid, cols, rows, highResCanvas, detectedHands) {
    const w = canvas.width;
    const h = canvas.height;
    if (settings && settings.speed) this.baseSpeed = settings.speed;

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, w, h);

    const getGesture = (hand) => {
      const wrist = hand[0];
      const index = hand[8]; // Use tip for gesture
      
      // If the bridge is proxying (finger = wrist), it's not a real gesture
      if (wrist.x === index.x && wrist.y === index.y) return 'none';
      
      const dist = Math.sqrt(Math.pow(wrist.x - index.x, 2) + Math.pow(wrist.y - index.y, 2));
      return (dist < 0.08) ? 'fist' : 'open';
    };

    let isLocked = false;
    if (detectedHands && detectedHands.length > 0) {
      for (let hand of detectedHands) {
        if (getGesture(hand) === 'fist') isLocked = true;
      }
    }

    if (isLocked) {
      this.targetSpeed = 0;
      this.angleX = 0;
      this.angleY = 0;
    } else if (detectedHands && detectedHands.length >= 2) {
      const h1 = detectedHands[0];
      const h2 = detectedHands[1];

      const midX = (h1[9].x + h2[9].x) / 2;
      const midY = (h1[9].y + h2[9].y) / 2;
      const spread = Math.sqrt(Math.pow(h1[9].x - h2[9].x, 2) + Math.pow(h1[9].y - h2[9].y, 2));

      // Inverted steering
      this.angleY = (0.5 - midX) * 0.15;
      this.angleX = (midY - 0.5) * 0.15;

      // Zoom logic
      this.targetSpeed = (spread - 0.25) * 120;
    } else {
      this.targetSpeed = this.baseSpeed;
      this.angleY *= 0.98; this.angleX *= 0.98;
    }

    // Smooth speed transition
    this.speedZ += (this.targetSpeed - this.speedZ) * 0.05;

    const cosY = Math.cos(this.angleY); const sinY = Math.sin(this.angleY);
    const cosX = Math.cos(this.angleX); const sinX = Math.sin(this.angleX);

    const rotate3D = (obj) => {
      let tx = obj.x * cosY - obj.z * sinY;
      let tz = obj.x * sinY + obj.z * cosY;
      obj.x = tx; obj.z = tz;
      let ty = obj.y * cosX - obj.z * sinX;
      tz = obj.y * sinX + obj.z * cosX;
      obj.y = ty; obj.z = tz;
      obj.z -= this.speedZ;
    };

    this.nebulae.forEach(n => {
      n.z -= this.speedZ * 0.3;
      if (n.z < 1) n.z = 6000;
      if (n.z > 6000) n.z = 1;
      const p = 800 / n.z;
      const sx = n.x * p + w/2; const sy = n.y * p + h/2;
      const size = n.size * p;
      if (sx + size > 0 && sx - size < w && sy + size > 0 && sy - size < h) {
        const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, size);
        grad.addColorStop(0, n.color); grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad; ctx.fillRect(sx - size, sy - size, size * 2, size * 2);
      }
    });

    this.planets.forEach((pl, idx) => {
      rotate3D(pl);
      if (pl.z < 1) { this.planets.splice(idx, 1); this.spawnPlanet(); return; }
      if (pl.z > 10000) { this.planets.splice(idx, 1); this.spawnPlanet(); return; }
      const p = 800 / pl.z;
      const px = pl.x * p + w/2; const py = pl.y * p + h/2;
      const ps = pl.size * p;
      if (px + ps > 0 && px - ps < w && py + ps > 0 && py - ps < h) {
        ctx.save();
        ctx.beginPath(); ctx.arc(px, py, ps, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(px - ps/3, py - ps/3, ps/10, px, py, ps);
        grad.addColorStop(0, pl.color); grad.addColorStop(1, 'black');
        ctx.fillStyle = grad; ctx.fill();
        if (pl.rings) {
          ctx.strokeStyle = pl.color; ctx.lineWidth = ps/10; ctx.globalAlpha = 0.4;
          ctx.beginPath(); ctx.ellipse(px, py, ps * 2.2, ps * 0.5, this.angleX * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    });

    this.ufos.forEach((u, idx) => {
      u.x += u.vx; u.y += u.vy; u.phase += 0.1;
      rotate3D(u);
      if (u.z < 1) { this.ufos.splice(idx, 1); this.spawnUFO(); return; }
      if (u.z > 10000) { this.ufos.splice(idx, 1); this.spawnUFO(); return; }
      const p = 800 / u.z;
      const px = u.x * p + w/2; const py = u.y * p + h/2;
      const ps = u.size * p;
      if (px + ps > 0 && px - ps < w && py + ps > 0 && py - ps < h) {
        ctx.fillStyle = '#999'; ctx.beginPath(); ctx.ellipse(px, py, ps, ps/3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0ff'; ctx.globalAlpha = (Math.sin(u.phase) + 1) / 2;
        ctx.beginPath(); ctx.arc(px, py - ps/4, ps/4, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1.0;
      }
    });

    this.stars.forEach(s => {
      rotate3D(s);
      if (s.z < 1) { s.z = 4000; s.x = (Math.random() - 0.5) * 4000; s.y = (Math.random() - 0.5) * 4000; }
      if (s.z > 4000) s.z = 1;
      const p = 800 / s.z;
      const px = s.x * p + w/2; const py = s.y * p + h/2;
      const ps = s.size * p;
      if (px > 0 && px < w && py > 0 && py < h) {
        ctx.globalAlpha = Math.min(1, (4000 - s.z) / 1500);
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(px, py, ps, 0, Math.PI * 2); ctx.fill();
      }
    });

    // --- UFO COCKPIT HUD ---
    this.drawCockpit(ctx, w, h, this.angleX, this.angleY, detectedHands);
  }

  drawCockpit(ctx, w, h, aX, aY, hands) {
    const r = 0, g = 255, b = 255; // High-contrast Cyan
    ctx.save();
    
    // Dynamic Tilt
    ctx.translate(aY * 30, aX * 30);

    // Glass Canopy Base
    const grad = ctx.createLinearGradient(0, h * 0.7, 0, h);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.15)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, h * 0.7, w, h * 0.3);

    // Dashboard Frame
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.8)`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.9);
    ctx.bezierTo(w * 0.3, h * 0.82, w * 0.7, h * 0.82, w, h * 0.9);
    ctx.stroke();

    // Central Targeting Reticle
    ctx.beginPath();
    ctx.arc(w/2, h/2, 50, 0, Math.PI * 2);
    ctx.setLineDash([15, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
    
    ctx.beginPath();
    ctx.moveTo(w/2 - 70, h/2); ctx.lineTo(w/2 - 20, h/2);
    ctx.moveTo(w/2 + 70, h/2); ctx.lineTo(w/2 + 20, h/2);
    ctx.moveTo(w/2, h/2 - 70); ctx.lineTo(w/2, h/2 - 20);
    ctx.moveTo(w/2, h/2 + 70); ctx.lineTo(w/2, h/2 + 20);
    ctx.stroke();

    // Hand-Mapped Data Blocks
    if (hands && hands.length > 0) {
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.9)`;
        hands.forEach((hnt, idx) => {
            // New Array access (Inverted for HUD)
            const hx = (1.0 - hnt[0].x) * w;
            const hy = hnt[0].y * h;
            
            // Bracket around hand
            ctx.strokeRect(hx - 20, hy - 20, 40, 40);
            
            // Data text
            const label = idx === 0 ? "PORT CONTROL" : "STBD CONTROL";
            ctx.fillText(label, hx + 30, hy - 5);
            ctx.fillText(`STAB: ACTIVE`, hx + 30, hy + 10);
        });
    }

    ctx.restore();
  }

  resize(w, h) {
    this.renderW = w;
    this.renderH = h;
  }
}

window.SpaceVoyageScene = SpaceVoyageScene;

class ParticleFlowScene {
  constructor() {
    this.particles = [];
  }

  init(canvas, settings, palettes) {
    this.particles = [];
    for (let i = 0; i < settings.density; i++) {
      this.particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: 0,
        vy: 0,
        color: palettes[settings.palette][Math.floor(Math.random() * palettes[settings.palette].length)],
        life: Math.random()
      });
    }
  }

  render(ctx, canvas, settings, palettes, flowGrid, cols, rows) {
    const w = canvas.width;
    const h = canvas.height;

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(0, 0, 0, ${settings.fade})`;
    ctx.fillRect(0, 0, w, h);

    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];

      const gx = Math.floor((p.x / w) * cols);
      const gy = Math.floor((p.y / h) * rows);

      if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) {
        const idx = (gy * cols + gx) * 2;
        p.vx += flowGrid[idx] * 0.1;
        p.vy += flowGrid[idx+1] * 0.1;
      }

      p.vx *= 0.92;
      p.vy *= 0.92;

      const nx = p.x + p.vx;
      const ny = p.y + p.vy;

      ctx.strokeStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      p.x = nx;
      p.y = ny;

      if (p.x < 0) p.x = w;
      if (p.x > w) p.x = 0;
      if (p.y < 0) p.y = h;
      if (p.y > h) p.y = 0;
    }
  }

  updatePalette(settings, palettes) {
    for (let p of this.particles) {
      p.color = palettes[settings.palette][Math.floor(Math.random() * palettes[settings.palette].length)];
    }
  }
}

window.ParticleFlowScene = ParticleFlowScene;

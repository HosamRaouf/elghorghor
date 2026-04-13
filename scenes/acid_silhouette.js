class AcidSilhouetteScene {
  constructor() {
    this.fbCanvas = document.createElement('canvas');
    this.fbCtx = this.fbCanvas.getContext('2d');
  }

  init(canvas) {
    this.fbCanvas.width = canvas.width;
    this.fbCanvas.height = canvas.height;
  }

  render(ctx, canvas, settings, palettes, flowGrid, cols, rows, highResCanvas) {
    const w = canvas.width;
    const h = canvas.height;

    // 1. UPDATE THE OFFSCREEN FEEDBACK ENGINE
    this.fbCtx.globalCompositeOperation = 'source-over';
    this.fbCtx.fillStyle = `rgba(0, 0, 0, 0.02)`;
    this.fbCtx.fillRect(0, 0, w, h);

    // Infinite feedback loop (Scale, Rotate, Hue-Shift current abstract canvas)
    this.fbCtx.save();
    this.fbCtx.translate(w/2, h/2);
    this.fbCtx.scale(1.03, 1.03);
    this.fbCtx.rotate(0.01);
    this.fbCtx.filter = `hue-rotate(15deg)`;
    this.fbCtx.globalAlpha = 0.95;
    this.fbCtx.drawImage(this.fbCanvas, -w/2, -h/2);
    this.fbCtx.restore();

    // Draw the person footprint into the feedback to create expanding rainbow rings
    this.fbCtx.save();
    this.fbCtx.translate(w, 0);
    this.fbCtx.scale(-1, 1); // mirror it
    this.fbCtx.globalCompositeOperation = 'difference';
    this.fbCtx.drawImage(highResCanvas, 0, 0, w, h);
    this.fbCtx.restore();

    // Add strong motion splatters into the feedback loop
    this.fbCtx.globalCompositeOperation = 'screen';
    const mainColor = palettes[settings.palette][0];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let i = (y * cols + x) * 2;
        let speed = Math.sqrt(flowGrid[i]*flowGrid[i] + flowGrid[i+1]*flowGrid[i+1]);
        if (speed > 2) {
          // Flip X coordinates to match the mirroring
          let cx = (w - (x * (w / cols)));
          let cy = y * (h / rows);
          this.fbCtx.beginPath();
          this.fbCtx.fillStyle = mainColor;
          this.fbCtx.arc(cx, cy, Math.min(speed * 2, 40), 0, Math.PI*2);
          this.fbCtx.fill();
        }
      }
    }

    // 2. RENDER MASKED VERSION TO MAIN SCREEN
    // Clear display
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);

    // Draw the person's footprint first (with transparent background)
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(highResCanvas, 0, 0, w, h);
    ctx.restore();

    // Clip the wild psychedelic feedback ONLY to the inside of the person's body
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(this.fbCanvas, 0, 0, w, h);

    // Fill the remaining exterior background with PURE BLACK
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, w, h);
  }

  resize(w, h) {
    this.fbCanvas.width = w;
    this.fbCanvas.height = h;
  }
}

window.AcidSilhouetteScene = AcidSilhouetteScene;

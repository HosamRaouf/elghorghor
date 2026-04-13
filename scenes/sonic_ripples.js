class SonicRipplesScene {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.micInitialized = false;
        
        this.targetVolume = 0;
        this.smoothedVolume = 0;
        
        this.ripples = [];
        this.lastClapTime = 0;
        this.w = 1280;
        this.h = 720;
    }

    async initAudio() {
        if (this.micInitialized) return;
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            const source = this.audioContext.createMediaStreamSource(stream);
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            source.connect(this.analyser);
            this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
            this.micInitialized = true;
        } catch (e) {
            console.error("Microphone access denied or error:", e);
        }
    }

    init(canvas) {
        document.addEventListener('click', () => {
            if (!this.micInitialized) this.initAudio();
            else if (this.audioContext && this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
        });
        this.initAudio().catch(() => {});
    }

    resize(w, h) {
        this.w = w;
        this.h = h;
    }

    update(settings, hands, flowGrid, cols, rows) {
        let currentVol = 0;
        if (this.micInitialized && this.analyser) {
            this.analyser.getByteFrequencyData(this.dataArray);
            let sum = 0;
            for (let i = 0; i < this.dataArray.length; i++) {
                sum += this.dataArray[i];
            }
            currentVol = (sum / this.dataArray.length) / 255.0;
        }

        // Fast attack, slow decay for tracking average background noise
        if (currentVol > this.smoothedVolume) {
            this.smoothedVolume += (currentVol - this.smoothedVolume) * 0.5;
        } else {
            this.smoothedVolume += (currentVol - this.smoothedVolume) * 0.1;
        }

        const now = Date.now();
        const baseVol = typeof settings.baseVolume === 'number' ? settings.baseVolume : 0.15;
        const volumeSpike = (currentVol - this.smoothedVolume) > 0.05 && currentVol > baseVol;

        // CLAP DETECTION
        if (hands && hands.length >= 2) {
            // Get wrists
            let pt1 = hands[0][0];
            let pt2 = hands[1][0];
            
            if (pt1 && pt2) {
                let dx = pt1.x - pt2.x;
                let dy = pt1.y - pt2.y;
                let dist = Math.sqrt(dx * dx + dy * dy);

                // If hands are within 15% distance, and we hear a pop/spike, and 400ms have passed
                if (dist < 0.15 && volumeSpike && now - this.lastClapTime > 400) {
                    let cx = (pt1.x + pt2.x) / 2;
                    let cy = (pt1.y + pt2.y) / 2;
                    this.spawnRipple(cx * this.w, cy * this.h, currentVol);
                    this.lastClapTime = now;
                }
            }
        } else if (volumeSpike && now - this.lastClapTime > 400 && currentVol > baseVol * 1.5) {
            // Fallback: If hands are not detected but there's a MASSIVE noise spike, spawn in center.
            this.spawnRipple(this.w / 2, this.h / 2, currentVol);
            this.lastClapTime = now;
        }

        // Update Ripples
        for (let i = this.ripples.length - 1; i >= 0; i--) {
            let r = this.ripples[i];
            r.radius += r.speed;
            r.life -= 0.015;
            r.thickness *= 0.95; 

            // Push particles in flowGrid
            this.applyRippleToFlow(r, flowGrid, cols, rows);

            if (r.life <= 0) {
                this.ripples.splice(i, 1);
            }
        }
        
        // Update Fire Sparks
        if (!this.sparks) this.sparks = [];
        for (let i = this.sparks.length - 1; i >= 0; i--) {
            let s = this.sparks[i];
            s.x += s.vx;
            s.y += s.vy;
            s.vx *= 0.92; // air resistance
            s.vy *= 0.92;
            s.life -= Math.random() * 0.03 + 0.01;
            if (s.life <= 0) {
                this.sparks.splice(i, 1);
            }
        }
    }

    spawnRipple(x, y, intensity) {
        this.ripples.push({
            x: x,
            y: y,
            radius: 10,
            speed: 15 + Math.random() * 15 * intensity,
            thickness: 20 + intensity * 60,
            life: 1.0,
            intensity: intensity,
            seed: Math.random() * 1000 // for noise
        });
        
        // Spawn Fire Sparks
        if (!this.sparks) this.sparks = [];
        let numSparks = 200 + Math.floor(intensity * 400); // Drastically expand density
        for(let i = 0; i < numSparks; i++) {
            let angle = (Math.random() * Math.PI * 2);
            let spd = 2 + Math.random() * 40 * intensity;
            this.sparks.push({
                x: x + Math.cos(angle) * 10, 
                y: y + Math.sin(angle) * 10,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd,
                size: 2 + Math.random() * 10,
                life: 1.0 + Math.random() * 0.5,
                drag: 0.9 + Math.random() * 0.06 // Variable air resistance
            });
        }
    }

    applyRippleToFlow(r, flowGrid, cols, rows) {
        // Only apply force at the leading edge
        const gridCellW = this.w / cols;
        const gridCellH = this.h / rows;
        
        let cx = r.x / gridCellW;
        let cy = r.y / gridCellH;
        let cRadius = r.radius / gridCellW;
        let influenceRadius = r.thickness / gridCellW;

        let bounds = Math.ceil(cRadius + influenceRadius);
        let minX = Math.max(1, Math.floor(cx - bounds));
        let maxX = Math.min(cols - 2, Math.ceil(cx + bounds));
        let minY = Math.max(1, Math.floor(cy - bounds));
        let maxY = Math.min(rows - 2, Math.ceil(cy + bounds));

        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                let dx = x - cx;
                let dy = y - cy;
                let dist = Math.sqrt(dx * dx + dy * dy);
                
                // If cell is right on the expanding edge
                if (Math.abs(dist - cRadius) < influenceRadius) {
                    let force = (1.0 - Math.abs(dist - cRadius)/influenceRadius) * r.life * r.intensity * 50;
                    let nx = dx / dist;
                    let ny = dy / dist;
                    const gridIdx = (y * cols + (cols - x - 1)) * 2; 
                    flowGrid[gridIdx] += nx * force;
                    flowGrid[gridIdx + 1] += ny * force;
                }
            }
        }
    }

    render(ctx, canvas, settings, palettes, flowGrid, cols, rows, highResCanvas, hands) {
        this.update(settings, hands, flowGrid, cols, rows);

        ctx.save();
        ctx.fillStyle = `rgba(0, 0, 0, ${settings.fade || 0.1})`; // trails
        ctx.fillRect(0, 0, this.w, this.h);
        
        ctx.globalCompositeOperation = 'screen';
        
        // Force epic FIRE colors regardless of palette
        let r_col=255, g_col=90, b_col=10; 

        // Function to draw jagged rings
        const drawJaggedRing = (cx, cy, baseRadius, thickness, alpha, seed, frequency = 10, amplitudeMult = 0.8) => {
            if (baseRadius <= 0) return;
            ctx.beginPath();
            let segments = Math.max(80, Math.floor(baseRadius * 1.5)); // Vastly higher detail and vertices
            for (let i = 0; i <= segments; i++) {
                let angle = (i / segments) * Math.PI * 2;
                // Add overlapping frequencies (octaves) for highly realistic fire turbulence
                let noise1 = Math.sin(angle * frequency + seed) * (thickness * amplitudeMult) * Math.random();
                let noise2 = Math.cos(angle * (frequency * 2.5) - seed * 2) * (thickness * 0.3);
                let rad = baseRadius + noise1 + noise2;
                let rx = cx + Math.cos(angle) * rad;
                let ry = cy + Math.sin(angle) * rad;
                if (i === 0) ctx.moveTo(rx, ry);
                else ctx.lineTo(rx, ry);
            }
            ctx.closePath();
            ctx.stroke();
        };

        for (let r of this.ripples) {
            let alpha = Math.max(0, r.life);
            
            // Solid filled gradient core of the explosion inside the rings
            let blastGlow = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, Math.max(1, r.radius + r.thickness));
            blastGlow.addColorStop(0, `rgba(255, 255, 255, ${alpha})`); // Blinding center
            blastGlow.addColorStop(0.3, `rgba(255, 200, 50, ${alpha * 0.9})`); 
            blastGlow.addColorStop(0.7, `rgba(255, 80, 0, ${alpha * 0.5})`);
            blastGlow.addColorStop(1, `rgba(200, 20, 0, 0)`); // Fade into transparency at boundary
            
            ctx.beginPath();
            ctx.arc(r.x, r.y, Math.max(0, r.radius + r.thickness), 0, Math.PI * 2);
            ctx.fillStyle = blastGlow;
            ctx.fill();
            
            // Outer roaring fire shockwave
            ctx.strokeStyle = `rgba(${r_col},${g_col},${b_col},${alpha * 0.4})`;
            ctx.lineWidth = r.thickness * 2.0;
            drawJaggedRing(r.x, r.y, r.radius, r.thickness, alpha, r.seed + r.life * 10, 8, 1.2);

            // Mid searing layer
            ctx.strokeStyle = `rgba(255, 120, 20, ${alpha * 0.7})`;
            ctx.lineWidth = r.thickness * 0.8;
            drawJaggedRing(r.x, r.y, r.radius, r.thickness * 0.6, alpha, r.seed + r.life * 12, 14, 0.8);

            // Inner hot yellow core
            ctx.strokeStyle = `rgba(255, 200, 80, ${alpha * 0.9})`;
            ctx.lineWidth = Math.max(2, r.thickness * 0.3);
            drawJaggedRing(r.x, r.y, r.radius, r.thickness * 0.2, alpha, r.seed + r.life * 15, 20, 0.4);
            
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
            ctx.lineWidth = Math.max(1, r.thickness * 0.1);
            drawJaggedRing(r.x, r.y, r.radius, 0, alpha, 0, 5, 0.1); 
            
            // Multiple echoing jitter rings of fire with organic distortion
            let echos = 4;
            for(let j=1; j<=echos; j++) {
                ctx.strokeStyle = `rgba(200,30,0,${(alpha / (j+0.5)) * 0.6})`;
                ctx.lineWidth = r.thickness * 0.6;
                drawJaggedRing(r.x, r.y, Math.max(0, r.radius - j * r.thickness * 0.9), r.thickness * 0.7, alpha, r.seed - j * 2);
            }
        }
        
        // Draw volumetric fire sparks
        if (this.sparks) {
            for (let s of this.sparks) {
                let sparkAlpha = Math.max(0, Math.min(1, s.life));
                // White -> Yellow -> Red -> Dark Smoke
                let sr = 255;
                let sg = Math.floor(255 * sparkAlpha);
                let sb = Math.floor(100 * Math.pow(sparkAlpha, 3));
                
                // Add volumetric glow gradient to each particle
                let grad = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * sparkAlpha);
                grad.addColorStop(0, `rgba(255,255,255,${sparkAlpha})`);
                grad.addColorStop(0.3, `rgba(${sr},${sg},${sb},${sparkAlpha * 0.8})`);
                grad.addColorStop(1, `rgba(${sr},0,0,0)`);
                
                ctx.beginPath();
                ctx.arc(s.x, s.y, s.size * sparkAlpha, 0, Math.PI*2);
                ctx.fillStyle = grad;
                ctx.fill();
            }
        }
        
        ctx.restore();
    }
}

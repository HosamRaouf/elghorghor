class ElectricityAudioScene {
    constructor() {
        this.audioContext = null;
        this.analyser = null;
        this.dataArray = null;
        this.targetVolume = 0;
        this.smoothedVolume = 0;
        this.micInitialized = false;
        this.bolts = [];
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
        // Must interact with document context to resume AudioContext or request mic properly in some browsers
        document.addEventListener('click', () => {
            if (!this.micInitialized) {
                this.initAudio();
            } else if (this.audioContext && this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
        });
        
        // Attempt immediate init if policy permits
        this.initAudio().catch(() => {});
    }

    resize(w, h) {
        this.w = w;
        this.h = h;
    }

    // Called inside the render loop before draw
    update(settings) {
        if (this.micInitialized && this.analyser) {
            this.analyser.getByteFrequencyData(this.dataArray);
            let sum = 0;
            // Calculate RMS or simple average
            for (let i = 0; i < this.dataArray.length; i++) {
                sum += this.dataArray[i];
            }
            let avg = sum / this.dataArray.length;
            this.targetVolume = avg / 255.0; // 0.0 to 1.0
        }
        
        // Rapid response, smooth decay
        if (this.targetVolume > this.smoothedVolume) {
            this.smoothedVolume += (this.targetVolume - this.smoothedVolume) * 0.4;
        } else {
            this.smoothedVolume += (this.targetVolume - this.smoothedVolume) * 0.1;
        }
        
        // Fallback or explicit base threshold from settings
        let baseVol = typeof settings.baseVolume === 'number' ? settings.baseVolume : 0.1;

        // How much volume extends PAST the base cutoff
        let activeVol = Math.max(0, this.smoothedVolume - baseVol);
        // Normalize active multiplier
        let intensity = Math.min(1.0, activeVol * 2.5); // Multiply up to 1.0 peak
        
        this.bolts = [];

        // Random bolts proportional to intensity (0 to ~30 bolts)
        let boltCount = Math.floor(intensity * 30);
        // Ensure at least random sparking if intensity is very high
        if (intensity > 0.05 && Math.random() < intensity) {
            boltCount += Math.floor(Math.random() * 5);
        }
        
        for (let i = 0; i < boltCount; i++) {
            this.bolts.push(this.createBolt(intensity));
        }
        this.flashIntensity = intensity > 0.4 ? (intensity - 0.4) * 0.6 : 0;
    }

    createBolt(intensity) {
        let edges = ['top', 'bottom', 'left', 'right'];
        let edge1 = edges[Math.floor(Math.random() * edges.length)];
        
        let startX, startY;
        if (edge1 === 'top') { startX = Math.random() * this.w; startY = 0; }
        else if (edge1 === 'bottom') { startX = Math.random() * this.w; startY = this.h; }
        else if (edge1 === 'left') { startX = 0; startY = Math.random() * this.h; }
        else { startX = this.w; startY = Math.random() * this.h; }
        
        // Point somewhere in middle or opposite edge
        let endX = this.w * (0.1 + Math.random() * 0.8);
        let endY = this.h * (0.1 + Math.random() * 0.8);

        if (Math.random() < 0.4) {
             if (edge1 === 'top' || edge1 === 'bottom') {
                 endY = edge1 === 'top' ? this.h : 0;
                 endX = Math.random() * this.w;
             } else {
                 endX = edge1 === 'left' ? this.w : 0;
                 endY = Math.random() * this.h;
             }
        }
        
        // Main trunk
        let segments = 8 + Math.floor(Math.random() * 12);
        let mainTrunk = this.generateJaggedPath(startX, startY, endX, endY, segments);
        
        // Branches
        let branches = [];
        let numBranches = Math.floor(Math.random() * 5 * intensity);
        for(let i = 0; i < numBranches; i++) {
            let branchPointIndex = Math.floor(Math.random() * (mainTrunk.length - 2)) + 1;
            let bp = mainTrunk[branchPointIndex];
            
            // Random direction outward based on intensity
            let bx = bp.x + (Math.random() - 0.5) * this.w * 0.4;
            let by = bp.y + (Math.random() - 0.5) * this.h * 0.4;
            branches.push(this.generateJaggedPath(bp.x, bp.y, bx, by, Math.floor(segments / 2)));
        }

        return {
            trunk: mainTrunk,
            branches: branches,
            thickness: 1.5 + Math.random() * 5 * intensity,
            alpha: 0.7 + Math.random() * 0.3
        };
    }

    generateJaggedPath(x1, y1, x2, y2, segments) {
        let pts = [{x: x1, y: y1}];
        let dx = x2 - x1;
        let dy = y2 - y1;
        for (let i = 1; i < segments; i++) {
            let t = i / segments;
            let mx = x1 + dx * t;
            let my = y1 + dy * t;
            
            let perpX = -dy; let perpY = dx;
            let len = Math.sqrt(perpX * perpX + perpY * perpY) || 1;
            perpX /= len; perpY /= len;
            
            let jag = (Math.random() - 0.5) * (this.w * 0.15); 
            // Add erratic vibrating jitter to every point
            let vibX = (Math.random() - 0.5) * 15;
            let vibY = (Math.random() - 0.5) * 15;
            
            pts.push({x: mx + perpX * jag + vibX, y: my + perpY * jag + vibY});
        }
        pts.push({x: x2, y: y2});
        return pts;
    }

    render(ctx, canvas, settings, palettes) {
        this.update(settings);

        ctx.save();
        
        // Clear background with ghosting tail
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(0, 0, this.w, this.h);
        
        ctx.globalCompositeOperation = 'screen';
        
        let r=6, g=182, b=212; // Default Cyber
        let pal = settings.palette || 'cyber';
        if (pal === 'fire') { r=239; g=68; b=68; }
        else if (pal === 'matrix') { r=16; g=185; b=129; }
        else if (pal === 'ice') { r=56; g=189; b=248; }

        // Core flash of the thunder based on high impact
        if (this.flashIntensity > 0.05) {
            ctx.fillStyle = `rgba(${r},${g},${b},${this.flashIntensity})`;
            ctx.fillRect(0, 0, this.w, this.h);
        }

        const drawPath = (path, width, strokeCol) => {
            ctx.beginPath();
            ctx.moveTo(path[0].x, path[0].y);
            for (let i = 1; i < path.length; i++) {
                // add rapid micro-jitter directly during render loop to buzz the lightning
                let vx = (Math.random() - 0.5) * 4;
                let vy = (Math.random() - 0.5) * 4;
                ctx.lineTo(path[i].x + vx, path[i].y + vy);
            }
            ctx.strokeStyle = strokeCol;
            ctx.lineWidth = width;
            ctx.lineJoin = 'miter';
            ctx.stroke();
        };

        for (let bolt of this.bolts) {
            let paths = [bolt.trunk, ...bolt.branches];
            for (let p of paths) {
                // 1. Massive Faint Ambient Glow
                drawPath(p, bolt.thickness * 15, `rgba(${r},${g},${b},${bolt.alpha * 0.15})`);
                // 2. Focused Bright Glow
                drawPath(p, bolt.thickness * 4, `rgba(${r},${g},${b},${bolt.alpha * 0.7})`);
                // 3. White Hot Core
                drawPath(p, bolt.thickness * 0.8, `rgba(255,255,255,${bolt.alpha})`);
            }
        }
        
        ctx.restore();
    }
}

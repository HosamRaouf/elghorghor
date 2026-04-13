class JarvisComputerScene {
  constructor() {
    this.w = 1280;
    this.h = 720;
    this.modelsDir = '3d/';
    this.modelFiles = ['object_2.glb', 'object_0 (3).glb']; 
    this.models = [];
    this.currentIndex = 0;
    
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.currentModelGroup = null;
    this.environmentGroup = null;
    
    this.targetRotationY = Math.PI / 2;
    this.targetRotationX = 0;
    this.targetScale = 1.0;
    this.currentScale = 1.0;
    
    this.initialized = false;
    this.loading = false;
    this.error = null;
    
    // Interaction & UI State
    this.hoverL = false;
    this.hoverR = false;
    this.pendingPressL = false;
    this.pendingPressR = false;
    this.hoverTimerL = 0; // ms spent hovering
    this.hoverTimerR = 0;
    this.dwellThreshold = 2000; // 2 seconds to trigger
    this.clickFeedbackL = 0; 
    this.clickFeedbackR = 0;
    this.lastTriggerTime = 0; // Cooldown for auto-switching

    // Model Transition State
    this.isTransitioning = false;
    this.transitionTime = 0;
    this.transitionDuration = 600; // ms
    this.nextIndex = -1;
    
    // Swipe detection
    this.handHistory = [];
    this.lastSwipeTime = Date.now();
  }

  init(canvas) {
    if (this.initialized) return;
    
    // Ensure THREE is loaded
    if (typeof THREE === 'undefined' || typeof THREE.GLTFLoader === 'undefined') {
      setTimeout(() => this.init(canvas), 100);
      return;
    }

    this.scene = new THREE.Scene();
    
    // Setup camera
    this.camera = new THREE.PerspectiveCamera(50, this.w / this.h, 0.1, 1000);
    this.camera.position.set(0, 0, 5);

    // Setup Renderer to act as an offscreen buffer
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setSize(this.w, this.h);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setClearColor(0x000000, 0); 
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 2.0; // Pushed for projector brightness
    this.renderer.outputEncoding = THREE.sRGBEncoding;

    // Aggressive Lighting for Projector
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 3.5); 
    hemiLight.position.set(0, 20, 0);
    this.scene.add(hemiLight);
    
    const dirLight1 = new THREE.DirectionalLight(0xffffff, 4.5); 
    dirLight1.position.set(5, 10, 7);
    this.scene.add(dirLight1);

    const dirLight2 = new THREE.DirectionalLight(0xffeeb1, 2.0); 
    dirLight2.position.set(-5, 5, 5);
    this.scene.add(dirLight2);

    const rimLight = new THREE.DirectionalLight(0xffffff, 3.0); 
    rimLight.position.set(0, 5, -10);
    this.scene.add(rimLight);

    // Groups
    this.environmentGroup = new THREE.Group();
    this.scene.add(this.environmentGroup);
    
    this.currentModelGroup = new THREE.Group();
    this.scene.add(this.currentModelGroup);

    // Build Sci-Fi Environment Rings
    this.buildHolographicEnvironment();

    // Load Models
    this.loadModels();

    this.initialized = true;
  }

  buildHolographicEnvironment() {
      // Floating ambient particles (restored, heavily spread out to avoid overlapping the central model)
      const partsGeom = new THREE.BufferGeometry();
      const partsMat = new THREE.PointsMaterial({color: 0x4cc9f0, size: 0.05, transparent: true, opacity: 0.6});
      const posArray = [];
      for(let i=0; i<400; i++) {
          // Spread in a large 30x30x30 cube so they float around the room
          posArray.push((Math.random()-0.5)*30, (Math.random()-0.5)*30, (Math.random()-0.5)*30);
      }
      partsGeom.setAttribute('position', new THREE.Float32BufferAttribute(posArray, 3));
      const particles = new THREE.Points(partsGeom, partsMat);
      particles.userData = { speed: 0.002 };
      this.environmentGroup.add(particles);
  }

  loadModels() {
      this.loading = true;
      const loader = new THREE.GLTFLoader();
      
      // Apply JARVIS holographic shader material to all meshes
      const holographicMaterial = new THREE.MeshPhysicalMaterial({
          color: 0x4cc9f0,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.5,
          wireframe: true,
          transparent: true,
          opacity: 0.8,
          metalness: 1.0,
          roughness: 0.2
      });

      let loadedCount = 0;
      for (let i = 0; i < this.modelFiles.length; i++) {
          let fileName = this.modelFiles[i];
          loader.load(this.modelsDir + fileName, (gltf) => {
              const model = gltf.scene;
              
              // Compute exact bounding box and re-center the model
              const box = new THREE.Box3().setFromObject(model);
              const size = box.getSize(new THREE.Vector3());
              const center = box.getCenter(new THREE.Vector3());
              
              // Auto-scale to fit roughly a 3x3x3 space
              const maxDim = Math.max(size.x, size.y, size.z);
              const scale = 3.0 / maxDim;
              model.scale.set(scale, scale, scale);
              
              model.position.x = -center.x * scale;
              model.position.y = -center.y * scale; // center geometry to 0
              model.position.z = -center.z * scale;
              
              // Enhance realistic textures
              model.traverse((child) => {
                  if (child.isMesh && child.material) {
                      child.material.metalness = Math.max(child.material.metalness, 0.6);
                      child.material.roughness = Math.min(child.material.roughness, 0.4);
                      child.material.envMapIntensity = 1.5;
                      child.material.needsUpdate = true;
                  }
              });

              // Create a pivot wrapper so resizing/rotation centers perfectly
              const pivot = new THREE.Group();
              pivot.add(model);
              this.models[i] = pivot;
              
              loadedCount++;
              if (loadedCount === this.modelFiles.length) {
                  this.loading = false;
                  this.showModel(0, true);
              }
          }, undefined, (err) => {
              console.error("Jarvis load error for " + fileName + ": ", err);
              loadedCount++;
              this.error = "Failed to load: " + fileName;
          });
      }
  }

   showModel(index, immediate = false) {
       if (immediate) {
           this._showModelImmediate(index);
       } else {
           this.isTransitioning = true;
           this.transitionTime = 0;
           this.nextIndex = index;
       }
   }

   _showModelImmediate(index) {
       if (this.currentModelGroup.children.length > 0) {
           this.currentModelGroup.remove(this.currentModelGroup.children[0]);
       }
       if (this.models[index]) {
           this.models[index].rotation.set(0,0,0);
           this.models[index].scale.set(0.01, 0.01, 0.01);
           this.currentModelGroup.add(this.models[index]);
           this.currentIndex = index;
       }
   }

  nextModel() {
      let nextIdx = (this.currentIndex + 1) % this.modelFiles.length;
      if (this.models[nextIdx]) {
          this.showModel(nextIdx);
      }
  }
  
  prevModel() {
      let prevIdx = (this.currentIndex - 1 + this.modelFiles.length) % this.modelFiles.length;
      if (this.models[prevIdx]) {
          this.showModel(prevIdx);
      }
  }

  processGestures(hands) {
      if (!hands || hands.length === 0) {
          this.targetRotationY = Math.PI / 2;
          this.targetRotationX = 0;
          this.handHistory = [];
          this.hoverTimerL = 0;
          this.hoverTimerR = 0;
          return;
      }

      const now = Date.now();
      const hand1 = hands[0];
      const wrist1 = hand1[0];
      const wristX = 1.0 - wrist1.x; // Invert for mirrored control
      const wristY = wrist1.y;

      // 1. Defined Interaction Areas
      // Button Hovering Areas (Outer 15%)
      this.hoverL = wristX < 0.15;
      this.hoverR = wristX > 0.85;
      const inManipulationZone = !this.hoverL && !this.hoverR;

      // 2. Dwell-to-Click Logic (Only in button zones)
      const deltaTime = 16; 
      const canTrigger = (now - this.lastTriggerTime) > 1500;

      if (canTrigger && !this.isTransitioning && hands.length < 2) {
          if (this.hoverL) {
              this.hoverTimerL += deltaTime;
              if (this.hoverTimerL >= this.dwellThreshold) {
                  this.prevModel();
                  this.hoverTimerL = 0;
                  this.lastTriggerTime = now;
                  this.clickFeedbackL = 1.0;
              }
          } else {
              this.hoverTimerL = Math.max(0, this.hoverTimerL - 30);
          }

          if (this.hoverR) {
              this.hoverTimerR += deltaTime;
              if (this.hoverTimerR >= this.dwellThreshold) {
                  this.nextModel();
                  this.hoverTimerR = 0;
                  this.lastTriggerTime = now;
                  this.clickFeedbackR = 1.0;
              }
          } else {
              this.hoverTimerR = Math.max(0, this.hoverTimerR - 30);
          }
      } else {
          this.hoverTimerL = 0;
          this.hoverTimerR = 0;
      }

      // 3. Transformation Logic (Manipulation Area Only)
      if (inManipulationZone) {
          // MANUAL ROTATION DISABLED (Switched to Auto-Rotation)
          // this.targetRotationY and targetRotationX are no longer updated via gestures

          // Two-hand Zoom (Still active in center)
          if (hands.length >= 2) {
              const w1 = 1.0 - hands[0][0].x;
              const w2 = 1.0 - hands[1][0].x;
              const d = Math.sqrt(Math.pow(w1 - w2, 2) + Math.pow(hands[0][0].y - hands[1][0].y, 2));
              this.targetScale = Math.max(0.4, Math.min(2.5, d * 4.0));
          }
      }

      this.handHistory.push({ x: wristX, time: now });
      if (this.handHistory.length > 10) this.handHistory.shift();
  }

   update() {
       if (!this.initialized || !this.renderer) return;

       // Decaying feedback
       this.clickFeedbackL *= 0.9;
       this.clickFeedbackR *= 0.9;

       // Animate environment
       if (this.environmentGroup) {
           this.environmentGroup.children.forEach(child => {
               if (child.userData.axis) {
                   child.rotation[child.userData.axis] += child.userData.speed;
               } else if (child.userData.speed) {
                   child.rotation.y += child.userData.speed;
               }
           });
       }

       // Handle Model Transition
       if (this.isTransitioning) {
           this.transitionTime += 16; // Approx per frame
           let progress = Math.min(1.0, this.transitionTime / this.transitionDuration);
           
           if (this.currentModelGroup.children.length > 0) {
               let activeModel = this.currentModelGroup.children[0];
               if (progress < 0.5) {
                   // Shrink out
                   let s = this.currentScale * (1.0 - progress * 2);
                   activeModel.scale.set(s, s, s);
               } else {
                   // Swap and Grow in
                   if (this.currentIndex !== this.nextIndex) {
                       this._showModelImmediate(this.nextIndex);
                   }
                   let s = this.currentScale * (progress - 0.5) * 2;
                   activeModel.scale.set(s, s, s);
               }
           }

           if (progress >= 1.0) {
               this.isTransitioning = false;
           }
       }

       // Smooth transformations (when not transitioning)
       if (!this.isTransitioning && this.currentModelGroup && this.currentModelGroup.children.length > 0) {
           let activeModel = this.currentModelGroup.children[0];
           
           // Automatic Rotation Increment
           this.targetRotationY += 0.005;
           
           activeModel.rotation.y += (this.targetRotationY - activeModel.rotation.y) * 0.1;
           activeModel.rotation.x += (this.targetRotationX - activeModel.rotation.x) * 0.1;
           
           this.currentScale += (this.targetScale - this.currentScale) * 0.1;
           activeModel.scale.set(this.currentScale, this.currentScale, this.currentScale);
           
           // Passive hovering
           activeModel.position.y = Math.sin(Date.now() * 0.002) * 0.1;
       }
       
       // Draw 3D scene to internal buffer
       this.renderer.render(this.scene, this.camera);
   }

  resize(w, h) {
      this.w = w;
      this.h = h;
      if (this.renderer) {
          this.renderer.setSize(w, h);
          this.camera.aspect = w / h;
          this.camera.updateProjectionMatrix();
      }
  }

  render(ctx, canvas, settings, palettes, flowGrid, cols, rows, highResCanvas, hands) {
      if (!this.initialized) return;

      this.processGestures(hands);
      this.update();

      ctx.save();
      // Global theme colors
      let r=6, g=182, b=212; // Cyber default
      let pal = settings.palette || 'cyber';
      if (pal === 'fire') { r=239; g=68; b=68; }
      else if (pal === 'matrix') { r=16; g=185; b=129; }
      else if (pal === 'ice') { r=56; g=189; b=248; }

      // 1. Permanent Background
      ctx.fillStyle = `rgba(0, 10, 20, 0.95)`;
      ctx.fillRect(0, 0, this.w, this.h);
      
      // 3. Futuristic corner brackets
      const margin = 40;
      const len = 60;
      ctx.strokeStyle = `rgba(${r},${g},${b},0.6)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      // Top Left
      ctx.moveTo(margin, margin + len); ctx.lineTo(margin, margin); ctx.lineTo(margin + len, margin);
      // Top Right
      ctx.moveTo(this.w - margin - len, margin); ctx.lineTo(this.w - margin, margin); ctx.lineTo(this.w - margin, margin + len);
      // Bottom Right
      ctx.moveTo(this.w - margin, this.h - margin - len); ctx.lineTo(this.w - margin, this.h - margin); ctx.lineTo(this.w - margin - len, this.h - margin);
      // Bottom Left
      ctx.moveTo(margin + len, this.h - margin); ctx.lineTo(margin, this.h - margin); ctx.lineTo(margin, this.h - margin - len);
      ctx.stroke();

      // 4. Scanning line
      const scanY = (Date.now() * 0.15) % this.h;
      const scanGrad = ctx.createLinearGradient(0, scanY - 50, 0, scanY);
      scanGrad.addColorStop(0, `rgba(${r},${g},${b},0)`);
      scanGrad.addColorStop(1, `rgba(${r},${g},${b},0.2)`);
      ctx.fillStyle = scanGrad;
      ctx.fillRect(0, scanY - 50, this.w, 50);
      ctx.strokeStyle = `rgba(${r},${g},${b},0.5)`;
      ctx.beginPath();
      ctx.moveTo(0, scanY); ctx.lineTo(this.w, scanY);
      ctx.stroke();

      // 5. JARVIS HUD RINGS
      ctx.save();
      ctx.translate(this.w/2, this.h/2);
      ctx.strokeStyle = `rgba(${r},${g},${b},0.3)`;
      ctx.lineWidth = 1;
      // Rotating Outer Ring
      ctx.save();
      ctx.rotate(Date.now() * 0.0005);
      ctx.beginPath();
      ctx.arc(0, 0, 300, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();
      // Pulsing Inner Ring
      const pulse = Math.sin(Date.now() * 0.003) * 10;
      ctx.beginPath();
      ctx.arc(0, 0, 250 + pulse, 0, Math.PI * 2);
      ctx.setLineDash([5, 15]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // 6. Navigation Logic (Moved to bottom for layering)
      // Section 6 logic removed and moved to Section 10

      // 7. Hand Targeting UI (Inverted & Clean)
      if (hands && hands.length > 0) {
          ctx.strokeStyle = `rgba(${r},${g},${b},0.8)`;
          ctx.lineWidth = 2;
          hands.forEach((h, index) => {
              const hx = (1.0 - h[0].x) * this.w;
              const hy = h[0].y * this.h;

              // Crosshair
              ctx.beginPath();
              ctx.moveTo(hx - 20, hy); ctx.lineTo(hx + 20, hy);
              ctx.moveTo(hx, hy - 20); ctx.lineTo(hx, hy + 20);
              ctx.stroke();

              // Circle Indicator
              ctx.arc(hx, hy, 12, 0, Math.PI * 2);
              ctx.stroke();

              // Pinch Line (if fingers detected)
              const p1 = h[4]; const p2 = h[8];
              if (p1 && p2) {
                  const d = Math.sqrt(Math.pow(p1.x-p2.x,2) + Math.pow(p1.y-p2.y,2));
                  if (d < 0.9) {
                      ctx.strokeStyle = `rgba(${r},${g},${b}, ${1.0 - d*1.5})`;
                      ctx.beginPath();
                      ctx.moveTo((1.0 - p1.x) * this.w, p1.y * this.h);
                      ctx.lineTo((1.0 - p2.x) * this.w, p2.y * this.h);
                      ctx.stroke();
                  }
              }
              
              // Dwell Progress Ring
              const timer = (hx < this.w * 0.15) ? this.hoverTimerL : (hx > this.w * 0.85 ? this.hoverTimerR : 0);
              if (timer > 0) {
                  const progress = timer / this.dwellThreshold;
                  ctx.strokeStyle = `rgba(${r},${g},${b}, 0.8)`;
                  ctx.lineWidth = 4;
                  ctx.beginPath();
                  ctx.arc(hx, hy, 40, -Math.PI/2, (-Math.PI/2) + (Math.PI * 2 * progress));
                  ctx.stroke();
                  
                  ctx.strokeStyle = `rgba(${r},${g},${b}, 0.2)`;
                  ctx.lineWidth = 1;
                  ctx.beginPath();
                  ctx.arc(hx, hy, 40, 0, Math.PI * 2);
                  ctx.stroke();
              }
          });
      }

      // 8. Hologram Rendering (Crisp + Bloom)
      ctx.globalCompositeOperation = 'screen';
      ctx.filter = 'blur(15px) saturate(400%) contrast(150%)';
      ctx.globalAlpha = 0.7;
      ctx.drawImage(this.renderer.domElement, 0, 0, this.w, this.h);
      
      ctx.globalCompositeOperation = 'source-over';
      ctx.filter = 'contrast(100%) brightness(160%) saturate(100%)';
      ctx.globalAlpha = 1.0;
      ctx.shadowBlur = 30;
      ctx.shadowColor = `rgb(${r}, ${g}, ${b})`;
      ctx.drawImage(this.renderer.domElement, 0, 0, this.w, this.h);
      ctx.shadowBlur = 0;

      // 10. INTERACTIVE SIDE ARROWS (Drawn AFTER object to stay on top)
      const drawArrow = (x, dir, hover, feedback) => {
          ctx.save();
          ctx.translate(x, this.h / 2);
          ctx.scale(dir, 1);
          let alpha = 0.4 + (hover ? 0.6 : 0) + (feedback * 0.5);
          ctx.strokeStyle = `rgba(${r},${g},${b}, ${alpha})`;
          ctx.lineWidth = 6 + (feedback * 10);
          ctx.beginPath();
          ctx.moveTo(30, -60); ctx.lineTo(-30, 0); ctx.lineTo(30, 60);
          ctx.stroke();
          if (hover) {
              ctx.lineWidth = 2;
              ctx.strokeRect(-50, -80, 100, 160);
          }
          ctx.restore();
      };
      drawArrow(150, 1, this.hoverL, this.clickFeedbackL);
      drawArrow(this.w - 150, -1, this.hoverR, this.clickFeedbackR);

      // 9. Full-time HUD Text
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.font = '16px monospace';
      ctx.textAlign = 'left';
      ctx.fillText("JARVIS OS v3.2 - HOLOGRAPHIC PROJECTION", 20, 30);
      
      if (this.error) {
          ctx.fillStyle = "red";
          ctx.fillText("ERROR: " + this.error, 20, 60);
      } else if (this.loading) {
          ctx.fillText("> UPLOADING 3D ASSETS...", 20, 60);
      } else {
          ctx.fillText(`> MODEL: ${this.modelFiles[this.currentIndex]}`, 20, 60);
          ctx.fillText("> ROTA: " + this.targetRotationY.toFixed(2), 20, 80);
          ctx.fillText("> ZOOM: " + this.targetScale.toFixed(2), 20, 100);
          let gestureStatus = hands.length === 2 ? "PINCH/ZOOM ENABLED" : "ROTATION ENABLED";
          if (hands.length === 0) gestureStatus = "AWAITING HAND GESTURES";
          ctx.fillText("> STATUS: " + gestureStatus, 20, 120);

          ctx.textAlign = 'right';
          ctx.font = '10px monospace';
          ctx.fillStyle = `rgba(${r},${g},${b},0.4)`;
          for(let i=0; i<20; i++) {
              let seed = (Date.now() * 0.001 + i) * 100;
              let hex = Math.floor(Math.sin(seed) * 0xFFFFFF).toString(16).toUpperCase().padStart(6, '0');
              ctx.fillText(`0x${hex} [${(Math.sin(seed)*100).toFixed(2)}]`, this.w - 20, 150 + (i * 15));
          }
      }

      if (Math.random() > 0.98) {
          ctx.fillStyle = `rgba(${r},${g},${b},0.05)`;
          ctx.fillRect(0, Math.random() * this.h, this.w, 2);
      }

      ctx.restore();
  }
}

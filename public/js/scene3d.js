/**
 * 3D Cyber-Anime WebGL Scene Engine
 * Combines Three.js WebGL shaders, swirling neon anime ribbons,
 * holographic teleport particles (Miku-inspired), gyroscopic rings,
 * scroll-choreographed camera flight, and audio-reactive frequency modulation.
 * Includes a self-contained 3D Canvas projection fallback if offline.
 */

const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

export class CyberScene3D {
  constructor(canvas, getAudioMetrics) {
    this.canvas = canvas;
    this.getAudioMetrics = getAudioMetrics;
    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.scrollProgress = 0;
    this.targetScroll = 0;
    this.overdrive = 0;
    this.isFallback = false;
    this.isPaused = false;
    this.rafId = null;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('pointermove', (e) => {
      this.mouse.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouse.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
    }, { passive: true });

    window.addEventListener('resize', () => this.onResize(), { passive: true });
    document.addEventListener('visibilitychange', () => {
      this.isPaused = document.hidden;
    });
  }

  setScrollProgress(progress) {
    this.targetScroll = Math.max(0, Math.min(1, progress));
  }

  triggerBurst(intensity = 1.0) {
    this.overdrive = Math.min(2.0, this.overdrive + intensity);
  }

  async init() {
    try {
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Three.js CDN timeout')), 3500)
      );
      const THREE = await Promise.race([import(THREE_CDN), timeoutPromise]);
      this._initThree(THREE);
    } catch (err) {
      console.warn('Three.js CDN unavailable or slow, activating offline 3D Canvas engine:', err);
      this._initFallback3D();
    }
  }

  _initThree(THREE) {
    this.THREE = THREE;
    const isMobile = window.innerWidth < 768;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x07080d, 0.038);

    this.camera = new THREE.PerspectiveCamera(
      isMobile ? 62 : 52,
      window.innerWidth / window.innerHeight,
      0.1,
      120
    );
    this.camera.position.set(0, 0.5, isMobile ? 12.5 : 9.8);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !isMobile,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;

    // Root hero assembly
    this.coreGroup = new THREE.Group();
    this.scene.add(this.coreGroup);

    // 1. Custom GLSL Plasma Fresnel Core Shader
    this.coreUniforms = {
      uTime: { value: 0 },
      uBass: { value: 0 },
      uOverdrive: { value: 0 },
      uColorA: { value: new THREE.Color(0x00f0ff) },
      uColorB: { value: new THREE.Color(0xc4ff00) },
      uColorC: { value: new THREE.Color(0xff2a6d) },
    };

    const plasmaMat = new THREE.ShaderMaterial({
      uniforms: this.coreUniforms,
      transparent: true,
      wireframe: false,
      vertexShader: `
        uniform float uTime;
        uniform float uBass;
        uniform float uOverdrive;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying float vNoise;

        void main() {
          vNormal = normalize(normalMatrix * normal);
          float wave = sin(position.x * 3.2 + uTime * 2.2)
                     * cos(position.y * 3.2 - uTime * 1.8)
                     * sin(position.z * 3.2 + uTime * 1.5);
          vNoise = wave;
          float disp = wave * (0.14 + uBass * 0.35 + uOverdrive * 0.25);
          vec3 displaced = position + normal * disp;
          vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
          vViewPos = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBass;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uColorC;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying float vNoise;

        void main() {
          vec3 viewDir = normalize(vViewPos);
          float fresnel = pow(1.0 - max(dot(vNormal, viewDir), 0.0), 2.3);
          float scan = sin(vViewPos.y * 18.0 - uTime * 6.0) * 0.5 + 0.5;
          vec3 col = mix(uColorA, uColorB, clamp(vNoise * 1.4 + 0.5, 0.0, 1.0));
          col = mix(col, uColorC, fresnel * 0.65 + uBass * 0.35);
          float alpha = clamp(0.28 + fresnel * 0.72 + scan * 0.12, 0.15, 0.95);
          gl_FragColor = vec4(col * (1.0 + fresnel * 0.9), alpha);
        }
      `,
    });

    this.plasmaCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.45, 5),
      plasmaMat
    );
    this.coreGroup.add(this.plasmaCore);

    // Outer cyber wireframe shell
    const shellGeo = new THREE.IcosahedronGeometry(1.95, 1);
    const shellMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    });
    this.wireShell = new THREE.Mesh(shellGeo, shellMat);
    this.coreGroup.add(this.wireShell);

    // 2. Gyroscopic Orbital Rings (evolution of the shivraj.in cyan ellipse)
    this.rings = [];
    const ringConfigs = [
      { r: 2.75, tube: 0.024, color: 0x00f0ff, tiltX: 1.15, tiltY: 0.35, speed: 0.55 },
      { r: 3.35, tube: 0.018, color: 0xc4ff00, tiltX: -0.85, tiltY: 0.72, speed: -0.42 },
      { r: 4.05, tube: 0.014, color: 0xff2a6d, tiltX: 0.48, tiltY: -0.95, speed: 0.3 },
    ];
    ringConfigs.forEach((cfg) => {
      const geo = new THREE.TorusGeometry(cfg.r, cfg.tube, 12, 120);
      const mat = new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0.72,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(cfg.tiltX, cfg.tiltY, 0);
      mesh.userData = { speed: cfg.speed, baseScale: 1 };
      this.coreGroup.add(mesh);
      this.rings.push(mesh);
    });

    // 3. Swirling Acid-Lime & Cyan Anime Ribbon (inspired by "im Just COOL" GFX)
    const ribbonPoints = [];
    const totalPts = 90;
    for (let i = 0; i <= totalPts; i++) {
      const t = (i / totalPts) * Math.PI * 4;
      const rad = 3.2 + Math.sin(t * 0.75) * 0.95;
      ribbonPoints.push(new THREE.Vector3(
        Math.cos(t) * rad,
        Math.sin(t * 1.5) * 1.65,
        Math.sin(t) * rad
      ));
    }
    const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPoints, true);
    const ribbonGeo = new THREE.TubeGeometry(ribbonCurve, 180, 0.045, 8, true);
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: 0xc4ff00,
      transparent: true,
      opacity: 0.85,
    });
    this.animeRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    this.coreGroup.add(this.animeRibbon);

    // 4. Holographic Teleportation Particle Swarm (Miku video inspiration)
    const particleCount = isMobile ? 1100 : 2400;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);
    const phases = new Float32Array(particleCount);

    const palette = [
      new THREE.Color(0x00f0ff),
      new THREE.Color(0xc4ff00),
      new THREE.Color(0xff2a6d),
      new THREE.Color(0xffffff),
    ];

    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const radius = 2.5 + Math.random() * 14;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i3 + 1] = (Math.random() - 0.5) * 18;
      positions[i3 + 2] = radius * Math.sin(phi) * Math.sin(theta) - 2;

      const c = palette[i % palette.length];
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
      sizes[i] = 1.4 + Math.random() * 3.8;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    pGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.particleUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uBass: { value: 0 },
      uTreble: { value: 0 },
    };

    const pMat = new THREE.ShaderMaterial({
      uniforms: this.particleUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute vec3 color;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uBass;
        uniform float uTreble;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          vColor = color;
          vec3 pos = position;
          pos.y += mod(uTime * (0.45 + aPhase * 0.12), 18.0) - 9.0;
          pos.y = mod(pos.y + 9.0, 18.0) - 9.0;
          pos.x += sin(uTime * 0.8 + aPhase) * (0.25 + uTreble * 0.6);
          pos.z += cos(uTime * 0.7 + aPhase) * (0.25 + uBass * 0.6);

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          float pulse = 0.65 + 0.35 * sin(uTime * 3.5 + aPhase * 4.0);
          vAlpha = pulse * (0.55 + uTreble * 0.45);
          gl_PointSize = aSize * uPixelRatio * (1.0 + uBass * 0.9) * (18.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;
          float glow = pow(1.0 - dist * 2.0, 2.0);
          gl_FragColor = vec4(vColor, glow * vAlpha);
        }
      `,
    });

    this.particles = new THREE.Points(pGeo, pMat);
    this.scene.add(this.particles);

    // 5. Floating Geometric Shards (3D Depth Architecture)
    this.shards = [];
    const shardGeo = new THREE.OctahedronGeometry(0.28, 0);
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xc4ff00 : i % 3 === 1 ? 0x00f0ff : 0xff2a6d,
        wireframe: i % 2 === 0,
        transparent: true,
        opacity: 0.65,
      });
      const shard = new THREE.Mesh(shardGeo, mat);
      const angle = (i / 18) * Math.PI * 2;
      const dist = 5.2 + (i % 4) * 1.4;
      shard.position.set(
        Math.cos(angle) * dist,
        (Math.random() - 0.5) * 6,
        Math.sin(angle) * dist - 4
      );
      shard.userData = {
        angle,
        dist,
        baseY: shard.position.y,
        speed: 0.25 + Math.random() * 0.45,
      };
      this.scene.add(shard);
      this.shards.push(shard);
    }

    // 6. Infinite Perspective Cyber Grid Floor
    this.grid = new THREE.GridHelper(64, 48, 0x00f0ff, 0x152238);
    this.grid.position.y = -4.2;
    this.grid.material.transparent = true;
    this.grid.material.opacity = 0.28;
    this.scene.add(this.grid);

    this.clock = new THREE.Clock();
    this._animateThree();
  }

  _animateThree() {
    const loop = () => {
      this.rafId = requestAnimationFrame(loop);
      if (this.isPaused) return;

      const elapsed = this.clock.getElapsedTime();
      const metrics = this.getAudioMetrics ? this.getAudioMetrics() : { bass: 0, mid: 0, treble: 0 };

      this.overdrive *= 0.94;
      this.mouse.x += (this.mouse.targetX - this.mouse.x) * 0.06;
      this.mouse.y += (this.mouse.targetY - this.mouse.y) * 0.06;
      this.scrollProgress += (this.targetScroll - this.scrollProgress) * 0.07;

      const bass = metrics.bass || 0;
      const mid = metrics.mid || 0;
      const treble = metrics.treble || 0;

      // Update shaders
      this.coreUniforms.uTime.value = elapsed;
      this.coreUniforms.uBass.value = bass;
      this.coreUniforms.uOverdrive.value = this.overdrive;

      this.particleUniforms.uTime.value = elapsed;
      this.particleUniforms.uBass.value = bass;
      this.particleUniforms.uTreble.value = treble;

      // Animate core & shell
      const beatScale = 1 + bass * 0.22 + this.overdrive * 0.14;
      this.plasmaCore.scale.setScalar(beatScale);
      this.plasmaCore.rotation.y = elapsed * 0.35 + this.mouse.x * 0.5;
      this.plasmaCore.rotation.x = elapsed * 0.22 - this.mouse.y * 0.4;

      this.wireShell.rotation.y = -elapsed * 0.28;
      this.wireShell.rotation.z = elapsed * 0.18;
      this.wireShell.scale.setScalar(1 + mid * 0.16);

      // Animate gyroscopic rings
      this.rings.forEach((ring, idx) => {
        ring.rotation.z += ring.userData.speed * (0.012 + bass * 0.02 + this.overdrive * 0.02);
        ring.rotation.x += Math.sin(elapsed * 0.5 + idx) * 0.002;
        ring.scale.setScalar(1 + bass * (0.08 + idx * 0.03));
      });

      // Swirling neon ribbon
      this.animeRibbon.rotation.y = elapsed * 0.35 + this.scrollProgress * Math.PI * 2;
      this.animeRibbon.rotation.x = Math.sin(elapsed * 0.4) * 0.35 + this.mouse.y * 0.25;

      // Orbiting shards
      this.shards.forEach((shard, idx) => {
        const a = shard.userData.angle + elapsed * 0.12 * shard.userData.speed;
        shard.position.x = Math.cos(a) * shard.userData.dist;
        shard.position.z = Math.sin(a) * shard.userData.dist - 3.5;
        shard.position.y = shard.userData.baseY + Math.sin(elapsed * 1.4 + idx) * 0.55;
        shard.rotation.x += 0.015;
        shard.rotation.y += 0.02;
      });

      // Scroll-choreographed camera flight across sections
      const isMobile = window.innerWidth < 768;
      const baseZ = isMobile ? 12.5 : 9.8;
      const scrollAngle = this.scrollProgress * Math.PI * 1.45;
      const targetCamX = Math.sin(scrollAngle) * (isMobile ? 1.8 : 3.2) + this.mouse.x * 1.1;
      const targetCamY = 0.5 - this.scrollProgress * 2.2 + this.mouse.y * 0.85;
      const targetCamZ = baseZ - Math.sin(this.scrollProgress * Math.PI) * 2.4;

      this.camera.position.x += (targetCamX - this.camera.position.x) * 0.06;
      this.camera.position.y += (targetCamY - this.camera.position.y) * 0.06;
      this.camera.position.z += (targetCamZ - this.camera.position.z) * 0.06;

      // Shift core subtly left/right depending on section for clean visual balance
      const coreOffsetX = Math.sin(this.scrollProgress * Math.PI * 2) * (isMobile ? 0.5 : 2.1);
      this.coreGroup.position.x += (coreOffsetX - this.coreGroup.position.x) * 0.05;
      this.coreGroup.position.y = -this.scrollProgress * 1.4;

      this.camera.lookAt(this.coreGroup.position.x * 0.4, this.coreGroup.position.y * 0.5, 0);

      // Infinite floor glide
      this.grid.position.z = ((elapsed * 1.5 + this.scrollProgress * 12) % 1.333);
      this.particles.rotation.y = elapsed * 0.04 + this.mouse.x * 0.15;

      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  _initFallback3D() {
    this.isFallback = true;
    const ctx = this.canvas.getContext('2d');
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = window.innerWidth * dpr;
      this.canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    this._fallbackResize = resize;

    // Generate 3D vertices for icosahedron + particles
    const t = (1 + Math.sqrt(5)) / 2;
    const rawVerts = [
      [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
      [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
    ];
    const verts = rawVerts.map(([x, y, z]) => {
      const len = Math.hypot(x, y, z);
      return { x: (x / len) * 2.1, y: (y / len) * 2.1, z: (z / len) * 2.1 };
    });

    const edges = [];
    for (let i = 0; i < verts.length; i++) {
      for (let j = i + 1; j < verts.length; j++) {
        const d = Math.hypot(
          verts[i].x - verts[j].x,
          verts[i].y - verts[j].y,
          verts[i].z - verts[j].z
        );
        if (d < 2.3) edges.push([i, j]);
      }
    }

    const stars = Array.from({ length: 160 }, () => ({
      x: (Math.random() - 0.5) * 14,
      y: (Math.random() - 0.5) * 10,
      z: Math.random() * 10 + 1,
      c: ['#00f0ff', '#c4ff00', '#ff2a6d'][Math.floor(Math.random() * 3)],
    }));

    let time = 0;
    const draw = () => {
      this.rafId = requestAnimationFrame(draw);
      if (this.isPaused) return;
      time += 0.016;

      const metrics = this.getAudioMetrics ? this.getAudioMetrics() : { bass: 0, treble: 0 };
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      this.mouse.x += (this.mouse.targetX - this.mouse.x) * 0.06;
      this.mouse.y += (this.mouse.targetY - this.mouse.y) * 0.06;

      // Particles
      stars.forEach((s) => {
        s.z -= 0.03 + (metrics.bass || 0) * 0.06;
        if (s.z < 0.4) s.z = 11;
        const scale = 420 / s.z;
        const px = w / 2 + (s.x - this.mouse.x * 0.8) * scale;
        const py = h / 2 + (s.y + this.mouse.y * 0.8) * scale;
        ctx.fillStyle = s.c;
        ctx.globalAlpha = Math.min(1, (11 - s.z) / 8);
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1, 3.2 - s.z * 0.22), 0, Math.PI * 2);
        ctx.fill();
      });

      // Project 3D Icosahedron
      const rotY = time * 0.55 + this.mouse.x * 0.8;
      const rotX = time * 0.35 - this.mouse.y * 0.6;
      const pulse = 1 + (metrics.bass || 0) * 0.25;
      const projected = verts.map((v) => {
        let x = v.x * pulse;
        let y = v.y * pulse;
        let z = v.z * pulse;
        const x1 = x * Math.cos(rotY) - z * Math.sin(rotY);
        const z1 = x * Math.sin(rotY) + z * Math.cos(rotY);
        const y2 = y * Math.cos(rotX) - z1 * Math.sin(rotX);
        const z2 = y * Math.sin(rotX) + z1 * Math.cos(rotX);
        const fov = 520 / (6.5 + z2);
        return { x: w / 2 + x1 * fov, y: h / 2 + y2 * fov };
      });

      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 1.5;
      edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(projected[a].x, projected[a].y);
        ctx.lineTo(projected[b].x, projected[b].y);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    };
    draw();
  }

  onResize() {
    if (this.isFallback) {
      if (this._fallbackResize) this._fallbackResize();
      return;
    }
    if (!this.renderer || !this.camera) return;
    const isMobile = window.innerWidth < 768;
    this.camera.fov = isMobile ? 62 : 52;
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.particleUniforms) {
      this.particleUniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
    }
  }
}

// ─── Scene ───────────────────────────────────────────────────────────────────
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 5000);
function setCameraZ() { camera.position.z = window.innerWidth < 600 ? 3.2 : 2.2; }
setCameraZ();

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, canvas: document.getElementById('main-canvas') });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.03;
controls.enablePan = false;

// ─── Heart Particles ──────────────────────────────────────────────────────────
const HEART_COUNT = 6000;
const hPositions = new Float32Array(HEART_COUNT * 3);
const hColors    = new Float32Array(HEART_COUNT * 3);
const hVectors   = [];
const hColor = new THREE.Color();

for (let i = 0; i < HEART_COUNT; i++) {
  const t = (i / HEART_COUNT) * Math.PI * 2;
  const hx = (16 * Math.pow(Math.sin(t), 3)) / 17;
  const hy = (13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t)) / 17;

  const v = {
    tx: hx + (Math.random() - 0.5) * 0.05,
    ty: hy + (Math.random() - 0.5) * 0.05,
    tz: (Math.random() - 0.5) * 0.15,
    x: (Math.random() - 0.5) * 0.08,
    y: (Math.random() - 0.5) * 0.08,
    z: (Math.random() - 0.5) * 0.08
  };
  hVectors.push(v);

  const hue = 0.93 + (Math.sin(t * 0.5 + 1) * 0.5 + 0.5) * 0.04;
  hColor.setHSL(hue, 0.95, 0.52 + (Math.sin(t * 2) * 0.5 + 0.5) * 0.20);
  hColors[i * 3]     = hColor.r;
  hColors[i * 3 + 1] = hColor.g;
  hColors[i * 3 + 2] = hColor.b;

  hPositions[i * 3]     = v.x;
  hPositions[i * 3 + 1] = v.y;
  hPositions[i * 3 + 2] = v.z;
}

const hGeo = new THREE.BufferGeometry();
hGeo.setAttribute("position", new THREE.BufferAttribute(hPositions, 3));
hGeo.setAttribute("color",    new THREE.BufferAttribute(hColors, 3));

const hMat = new THREE.PointsMaterial({
  size: 0.013, vertexColors: true, transparent: true,
  opacity: 0.88, blending: THREE.AdditiveBlending,
  depthWrite: false, sizeAttenuation: true
});

const heartParticles = new THREE.Points(hGeo, hMat);
heartParticles.position.y = -0.05;
scene.add(heartParticles);

// ─── Firework System ──────────────────────────────────────────────────────────
const FW_TRAIL_COUNT = 4000;
const fwPositions = new Float32Array(FW_TRAIL_COUNT * 3);
const fwColors    = new Float32Array(FW_TRAIL_COUNT * 3);

const fwGeo = new THREE.BufferGeometry();
fwGeo.setAttribute("position", new THREE.BufferAttribute(fwPositions, 3));
fwGeo.setAttribute("color",    new THREE.BufferAttribute(fwColors, 3));

const fwMat = new THREE.PointsMaterial({
  size: 0.022, vertexColors: true, transparent: true,
  opacity: 0, blending: THREE.AdditiveBlending,
  depthWrite: false, sizeAttenuation: true
});

const fwParticles = new THREE.Points(fwGeo, fwMat);
scene.add(fwParticles);

// Firework burst data
const bursts = [];
const FW_COLOR = new THREE.Color();

function launchBurst() {
  const px = (Math.random() - 0.5) * 3.0;
  const py = (Math.random() - 0.5) * 2.0;
  const pz = (Math.random() - 0.5) * 1.0;
  const hue = Math.random();
  const count = Math.floor(80 + Math.random() * 120);
  const particles = [];

  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi   = Math.acos(2 * Math.random() - 1);
    const speed = 0.012 + Math.random() * 0.025;
    particles.push({
      x: px, y: py, z: pz,
      vx: speed * Math.sin(phi) * Math.cos(theta),
      vy: speed * Math.sin(phi) * Math.sin(theta),
      vz: speed * Math.cos(phi),
      life: 1.0,
      decay: 0.008 + Math.random() * 0.012,
      hue: hue + (Math.random() - 0.5) * 0.05
    });
  }
  bursts.push({ particles });
}

// ─── Animation State ──────────────────────────────────────────────────────────
let phase = 'heart-in'; // heart-in → heart-hold → heart-out → message → message-out → fireworks
const msg = document.getElementById('message');
const line1 = document.querySelector('.line1');
const line2 = document.querySelector('.line2');
const deco  = document.querySelector('.hearts-deco');

// Phase 1: Heart burst in
const htl = gsap.timeline({ onComplete: startHeartHold });
hVectors.forEach((v, i) => {
  htl.to(v, {
    x: v.tx, y: v.ty, z: v.tz,
    ease: "power1.out",
    duration: gsap.utils.random(4.0, 7.0)
  }, i * 0.00015);
});

// Gentle sway while visible
const swayTween = gsap.to(heartParticles.rotation, {
  y: 0.2, duration: 10, repeat: -1, yoyo: true, ease: "sine.inOut"
});
const pulseTween = gsap.to(heartParticles.scale, {
  x: 1.04, y: 1.04, z: 1.04,
  duration: 2.2, repeat: -1, yoyo: true, ease: "sine.inOut"
});

function startHeartHold() {
  phase = 'heart-hold';
  // Hold for 1 second then wipe out
  gsap.delayedCall(1.0, startHeartOut);
}

function startHeartOut() {
  phase = 'heart-out';
  swayTween.kill();
  pulseTween.kill();

  // Explode particles outward from center
  hVectors.forEach((v, i) => {
    const angle  = Math.random() * Math.PI * 2;
    const radius = 2.0 + Math.random() * 2.5;
    const depth  = (Math.random() - 0.5) * 2.0;
    gsap.to(v, {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      z: depth,
      ease: "power2.in",
      duration: gsap.utils.random(1.2, 2.2),
      delay: Math.random() * 0.4
    });
  });

  gsap.to(hMat, { opacity: 0, duration: 1.8, ease: "power2.in", delay: 0.3 });

  gsap.delayedCall(2.4, showMessage);
}

function showMessage() {
  phase = 'message';
  msg.classList.remove('hidden');

  const tl = gsap.timeline({ onComplete: startMessageOut });

  // line1 floats in
  tl.to(line1, {
    opacity: 1, y: 0,
    duration: 1.6, ease: "power3.out"
  }, 0);

  // line2 follows with a little bounce
  tl.to(line2, {
    opacity: 1, y: 0,
    duration: 1.4, ease: "back.out(1.4)"
  }, 0.8);

  // hearts sparkle in
  tl.to(deco, {
    opacity: 1,
    duration: 1.0, ease: "power2.out"
  }, 1.6);

  // Gentle float on line2
  gsap.to(line2, {
    y: -8, duration: 2.5, repeat: -1, yoyo: true,
    ease: "sine.inOut", delay: 2.2
  });

  // Hold for 3 seconds then fade out
  tl.to({}, { duration: 3.5 });
}

function startMessageOut() {
  phase = 'message-out';

  gsap.to([line1, line2, deco], {
    opacity: 0, y: -30,
    duration: 1.2, ease: "power2.in",
    stagger: 0.15,
    onComplete: startFireworks
  });
}

function startFireworks() {
  phase = 'fireworks';
  msg.classList.add('hidden');
  fwMat.opacity = 1.0;

  // Launch bursts on a schedule
  let count = 0;
  function scheduleBurst() {
    launchBurst();
    count++;
    if (count < 40) {
      gsap.delayedCall(0.18 + Math.random() * 0.35, scheduleBurst);
    }
  }
  scheduleBurst();
}

// ─── Render Loop ──────────────────────────────────────────────────────────────
function animate() {
  requestAnimationFrame(animate);

  // Update heart positions
  const hp = hGeo.attributes.position.array;
  for (let i = 0; i < HEART_COUNT; i++) {
    hp[i * 3]     = hVectors[i].x;
    hp[i * 3 + 1] = hVectors[i].y;
    hp[i * 3 + 2] = hVectors[i].z;
  }
  hGeo.attributes.position.needsUpdate = true;

  // Update firework particles
  if (phase === 'fireworks') {
    let idx = 0;
    const fp = fwGeo.attributes.position.array;
    const fc = fwGeo.attributes.color.array;

    for (let b = bursts.length - 1; b >= 0; b--) {
      const burst = bursts[b];
      let allDead = true;

      for (let p = 0; p < burst.particles.length; p++) {
        const pt = burst.particles[p];
        if (pt.life <= 0) continue;
        allDead = false;

        pt.x  += pt.vx;
        pt.y  += pt.vy;
        pt.vy -= 0.0003; // gentle gravity
        pt.z  += pt.vz;
        pt.vx *= 0.985;
        pt.vy *= 0.985;
        pt.vz *= 0.985;
        pt.life -= pt.decay;

        if (idx < FW_TRAIL_COUNT) {
          fp[idx * 3]     = pt.x;
          fp[idx * 3 + 1] = pt.y;
          fp[idx * 3 + 2] = pt.z;

          FW_COLOR.setHSL(pt.hue, 1.0, 0.5 + pt.life * 0.3);
          fc[idx * 3]     = FW_COLOR.r * pt.life;
          fc[idx * 3 + 1] = FW_COLOR.g * pt.life;
          fc[idx * 3 + 2] = FW_COLOR.b * pt.life;
          idx++;
        }
      }
      if (allDead) bursts.splice(b, 1);
    }

    // Clear unused slots
    for (let i = idx; i < FW_TRAIL_COUNT; i++) {
      fp[i * 3] = fp[i * 3 + 1] = fp[i * 3 + 2] = 0;
      fc[i * 3] = fc[i * 3 + 1] = fc[i * 3 + 2] = 0;
    }

    fwGeo.attributes.position.needsUpdate = true;
    fwGeo.attributes.color.needsUpdate    = true;
  }

  controls.update();
  renderer.render(scene, camera);
}
animate();

// ─── Resize ───────────────────────────────────────────────────────────────────
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  setCameraZ();
});
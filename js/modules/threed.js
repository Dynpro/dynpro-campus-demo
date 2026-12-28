/* =========================================================================
   Interactive 3D Learning (Three.js): Human Heart, Solar System,
   Plant Cell, Atom. Rotate, zoom, select parts, labels, identify-quiz.
   ========================================================================= */
(function () {
  'use strict';
  const { icon, esc, $, $$, toast, pageHead, confetti } = UI;
  const S = () => State.get();

  /* ---------------------------- Viewer core ---------------------------- */
  function Viewer(host, model, opts) {
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.outputEncoding = T.sRGBEncoding;
    host.appendChild(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(45, host.clientWidth / host.clientHeight, 0.1, 1000);
    scene.add(new T.AmbientLight(0xffffff, model.ambient != null ? model.ambient : 0.55));
    const dl = new T.DirectionalLight(0xffffff, model.sun != null ? model.sun : 0.85); dl.position.set(4, 6, 8); scene.add(dl);
    const dl2 = new T.DirectionalLight(0x9db4ff, 0.3); dl2.position.set(-6, -2, -4); scene.add(dl2);
    const root = new T.Group(); scene.add(root);
    const built = model.build(T, root, scene);
    const camDist = built.dist || 6;
    let dist = camDist, rotX = model.tilt || 0.25, rotY = 0.4, tRotX = rotX, tRotY = rotY;
    let autoRotate = true, animating = true, raf = null, last = performance.now(), time = 0;
    const st = { selected: null, labels: false, onPick: null, onHover: null };
    camera.position.set(0, 0, dist);

    // material bookkeeping for highlight
    const pickables = [];
    root.traverse(o => { if (o.isMesh && o.userData.part) { pickables.push(o); o.userData.baseEmissive = o.material.emissive ? o.material.emissive.getHex() : 0; } });

    function highlight(part) {
      st.selected = part;
      pickables.forEach(m => { if (!m.material.emissive) return; m.material.emissive.setHex(m.userData.part === part ? 0x3b3b55 : m.userData.baseEmissive); });
    }
    const ray = new T.Raycaster(); const v2 = new T.Vector2();
    function pickAt(cx, cy) {
      const r = renderer.domElement.getBoundingClientRect();
      v2.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v2, camera);
      const hits = ray.intersectObjects(pickables, false);
      const inner = hits.find(h => !h.object.userData.shell);
      const h = inner || hits[0];
      return h ? h.object.userData.part : null;
    }
    // pointer: drag to rotate, click to select
    let down = null;
    const cvs = renderer.domElement;
    cvs.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, rx: tRotX, ry: tRotY, moved: false }; cvs.setPointerCapture(e.pointerId); });
    cvs.addEventListener('pointermove', e => {
      if (down) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) down.moved = true;
        tRotY = down.ry + dx * 0.008; tRotX = Math.max(-1.3, Math.min(1.3, down.rx + dy * 0.008));
      } else if (st.onHover) {
        const p = pickAt(e.clientX, e.clientY);
        cvs.style.cursor = p ? 'pointer' : 'grab';
        st.onHover(p, e.clientX - cvs.getBoundingClientRect().left, e.clientY - cvs.getBoundingClientRect().top);
      }
    });
    cvs.addEventListener('pointerup', e => { if (down && !down.moved) { const p = pickAt(e.clientX, e.clientY); if (st.onPick) st.onPick(p); } down = null; });
    cvs.addEventListener('pointerleave', () => { if (st.onHover) st.onHover(null); });
    cvs.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
    function zoom(f) { dist = Math.max(camDist * 0.35, Math.min(camDist * 2.4, dist * f)); }

    const ro = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); });
    ro.observe(host);

    const tmp = new T.Vector3();
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (animating) time += dt;
      if (autoRotate && !down) tRotY += dt * 0.25;
      rotX += (tRotX - rotX) * 0.12; rotY += (tRotY - rotY) * 0.12;
      root.rotation.set(rotX, rotY, 0);
      camera.position.z += (dist - camera.position.z) * 0.15;
      if (built.update) built.update(time, animating ? dt : 0);
      renderer.render(scene, camera);
      if (opts && opts.onFrame) {
        const labels = (built.labels || []).map(l => {
          l.obj.getWorldPosition(tmp); tmp.project(camera);
          return { part: l.part, text: l.text, x: (tmp.x + 1) / 2 * host.clientWidth, y: (1 - tmp.y) / 2 * host.clientHeight, vis: tmp.z < 1 };
        });
        opts.onFrame(labels);
      }
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);

    return {
      st, highlight,
      zoomIn: () => zoom(0.8), zoomOut: () => zoom(1.25),
      reset() { tRotX = model.tilt || 0.25; tRotY = 0.4; dist = camDist; },
      toggleRotate() { autoRotate = !autoRotate; return autoRotate; },
      toggleAnim() { animating = !animating; return animating; },
      focus(part) { const m = pickables.find(p => p.userData.part === part); if (m && built.focusAngle) { const a = built.focusAngle(m); if (a != null) tRotY = a; } },
      destroy() {
        cancelAnimationFrame(raf); ro.disconnect();
        scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } });
        renderer.dispose(); if (renderer.domElement.parentNode) renderer.domElement.remove();
      }
    };
  }

  // helpers
  const mat = (T, color, o) => new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.05 }, o || {}));
  function mesh(T, geo, m, part, parent) { const x = new T.Mesh(geo, m); if (part) x.userData.part = part; if (parent) parent.add(x); return x; }
  function tube(T, pts, r, m, part, parent) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2]))); const x = mesh(T, new T.TubeGeometry(c, 48, r, 14, false), m, part, parent); x.userData.curve = c; return x; }
  function canvasTex(T, w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; }

  /* ---------------------------- Models ---------------------------- */
  const MODELS = {
    heart: {
      name: 'Human Heart', emoji: '🫀', subject: 'Biology · Class X Life Processes', light: false, tilt: 0.15,
      intro: 'The heart is a muscular organ about the size of a fist. It has four chambers and pumps blood through two circuits: pulmonary (to the lungs) and systemic (to the body). It beats about 72 times per minute.',
      facts: [['Chambers', '4 (2 atria, 2 ventricles)'], ['Heart rate', '~72 beats/min'], ['Blood pumped', '~5 litres/min'], ['Circulation', 'Double circulation']],
      parts: {
        rightAtrium: ['Right Atrium', '#E4747C', 'Receives deoxygenated blood from the body through the superior and inferior vena cava, then passes it to the right ventricle through the tricuspid valve.'],
        leftAtrium: ['Left Atrium', '#E98A90', 'Receives oxygen-rich blood from the lungs through the pulmonary veins and passes it to the left ventricle through the mitral (bicuspid) valve.'],
        rightVentricle: ['Right Ventricle', '#C2414B', 'Pumps deoxygenated blood to the lungs through the pulmonary artery. Its wall is thinner than the left ventricle because the lungs are close by.'],
        leftVentricle: ['Left Ventricle', '#A8323C', 'The thickest and strongest chamber. It pumps oxygenated blood through the aorta to the entire body.'],
        aorta: ['Aorta', '#DC2626', 'The largest artery in the body. It carries oxygen-rich blood from the left ventricle to all body parts.'],
        pulmonaryArtery: ['Pulmonary Artery', '#3B82F6', 'Carries deoxygenated blood from the right ventricle to the lungs. It is the only artery that carries deoxygenated blood.'],
        venaCava: ['Vena Cava', '#1D4ED8', 'The superior and inferior vena cava are large veins that return deoxygenated blood from the body to the right atrium.'],
        pulmonaryVeins: ['Pulmonary Veins', '#F43F5E', 'Bring oxygen-rich blood from the lungs to the left atrium. They are the only veins that carry oxygenated blood.']
      },
      build(T, root) {
        const P = this.parts; const g = new T.Group(); root.add(g);
        const m = k => mat(T, P[k][1], { roughness: 0.45 });
        const ra = mesh(T, new T.SphereGeometry(0.5, 40, 32), m('rightAtrium'), 'rightAtrium', g); ra.position.set(-0.55, 0.45, 0.15); ra.scale.set(1, 0.9, 0.95);
        const la = mesh(T, new T.SphereGeometry(0.46, 40, 32), m('leftAtrium'), 'leftAtrium', g); la.position.set(0.5, 0.55, -0.2);
        const rv = mesh(T, new T.SphereGeometry(0.7, 48, 40), m('rightVentricle'), 'rightVentricle', g); rv.position.set(-0.28, -0.35, 0.3); rv.scale.set(0.95, 1.1, 0.75); rv.rotation.z = 0.35;
        const lv = mesh(T, new T.SphereGeometry(0.75, 48, 40), m('leftVentricle'), 'leftVentricle', g); lv.position.set(0.28, -0.5, -0.05); lv.scale.set(0.95, 1.25, 0.95); lv.rotation.z = 0.45;
        const ao = tube(T, [[0.12, 0.1, -0.05], [0.15, 1.05, -0.05], [0.0, 1.6, -0.15], [-0.45, 1.55, -0.35], [-0.6, 1.0, -0.6], [-0.55, -0.2, -0.75]], 0.17, m('aorta'), 'aorta', g);
        [[0.05, 1.55, -0.12], [-0.15, 1.63, -0.2], [-0.35, 1.6, -0.3]].forEach(p => tube(T, [p, [p[0], p[1] + 0.45, p[2]]], 0.06, m('aorta'), 'aorta', g));
        const pa = tube(T, [[-0.15, 0.2, 0.45], [-0.05, 0.85, 0.42], [0.05, 1.12, 0.3]], 0.15, m('pulmonaryArtery'), 'pulmonaryArtery', g);
        tube(T, [[0.05, 1.1, 0.3], [0.55, 1.2, 0.15], [1.05, 1.15, 0.0]], 0.1, m('pulmonaryArtery'), 'pulmonaryArtery', g);
        tube(T, [[0.05, 1.1, 0.3], [-0.45, 1.22, 0.3], [-1.05, 1.18, 0.15]], 0.1, m('pulmonaryArtery'), 'pulmonaryArtery', g);
        const svc = tube(T, [[-0.75, 0.55, 0.05], [-0.8, 1.15, 0.02], [-0.8, 1.85, 0]], 0.15, m('venaCava'), 'venaCava', g);
        const ivc = tube(T, [[-0.7, 0.15, 0.0], [-0.75, -0.5, -0.1], [-0.78, -1.2, -0.15]], 0.15, m('venaCava'), 'venaCava', g);
        [[0.62, 0.0], [0.42, -0.3]].forEach(([y, z]) => tube(T, [[0.75, y + 0.1, z], [1.15, y + 0.15, z - 0.05], [1.5, y + 0.1, z - 0.1]], 0.07, m('pulmonaryVeins'), 'pulmonaryVeins', g));
        // coronary vessels (decorative)
        tube(T, [[0.05, 0.25, 0.55], [0.05, -0.3, 0.6], [0.25, -0.9, 0.45], [0.45, -1.3, 0.15]], 0.025, mat(T, '#7F1D1D'), null, g);
        // blood-flow particles
        const flows = [];
        [[ao, '#FCA5A5', 6], [pa, '#BFDBFE', 4], [svc, '#93C5FD', 4], [ivc, '#93C5FD', 4]].forEach(([t, c, n]) => {
          for (let i = 0; i < n; i++) { const p = mesh(T, new T.SphereGeometry(0.045, 10, 8), new T.MeshBasicMaterial({ color: c }), null, g); flows.push({ p, curve: t.userData.curve, o: i / n, rev: t === svc || t === ivc }); }
        });
        g.position.y = -0.2;
        return {
          dist: 5.4,
          labels: [['rightAtrium', ra], ['leftAtrium', la], ['rightVentricle', rv], ['leftVentricle', lv], ['aorta', ao], ['pulmonaryArtery', pa], ['venaCava', svc]].map(([k, o]) => ({ part: k, text: P[k][0], obj: o })),
          update(t) {
            const beat = Math.pow(Math.max(0, Math.sin(t * 7.5)), 6);
            lv.scale.set(0.95 - beat * 0.06, 1.25 - beat * 0.07, 0.95 - beat * 0.06);
            rv.scale.set(0.95 - beat * 0.05, 1.1 - beat * 0.06, 0.75 - beat * 0.04);
            const ab = Math.pow(Math.max(0, Math.sin(t * 7.5 + 2.2)), 6);
            ra.scale.setScalar(1 - ab * 0.06); la.scale.setScalar(1 - ab * 0.06);
            flows.forEach(f => { let u = (f.o + (t || 0) * 0.35) % 1; if (f.rev) u = 1 - u; u = Math.min(0.999, Math.max(0, u || 0)); f.p.position.copy(f.curve.getPointAt(u)); });
          }
        };
      }
    },

    solar: {
      name: 'Solar System', emoji: '🪐', subject: 'Geography · Class VI The Earth in the Solar System', tilt: 0.45, ambient: 0.25, sun: 0.15,
      intro: 'Our Solar System has the Sun at its centre and eight planets that revolve around it in elliptical orbits. Sizes and distances here are not to scale, so every planet stays visible.',
      facts: [['Planets', '8'], ['Star', 'Sun (G-type)'], ['Age', '~4.6 billion years'], ['Light to Earth', '~8 min 20 s']],
      parts: {
        sun: ['Sun', '#FDB813', 'A G-type main-sequence star containing 99.86% of the Solar System\'s mass. Surface temperature ~5,500 °C. Diameter 13,92,700 km.'],
        mercury: ['Mercury', '#A8A29E', 'Smallest planet, closest to the Sun. Diameter 4,879 km · 57.9 million km from the Sun · Year: 88 days · Moons: 0.'],
        venus: ['Venus', '#E9C46A', 'Hottest planet (~465 °C) due to its thick CO₂ atmosphere. Rotates backwards. Diameter 12,104 km · Year: 225 days.'],
        earth: ['Earth', '#3B82F6', 'The only known planet with life and liquid surface water. Diameter 12,756 km · 149.6 million km from the Sun · 1 Moon.'],
        mars: ['Mars', '#DC6B3C', 'The Red Planet, coloured by iron oxide. Home to Olympus Mons, the tallest volcano. Year: 687 days · Moons: 2.'],
        jupiter: ['Jupiter', '#D4A373', 'Largest planet; a gas giant whose Great Red Spot is a storm bigger than Earth. Diameter 1,42,984 km · Moons: 95.'],
        saturn: ['Saturn', '#E9D8A6', 'Gas giant famous for its bright rings of ice and rock. Least dense planet. Year: 29.4 Earth years · Moons: 146.'],
        uranus: ['Uranus', '#94D2BD', 'An ice giant that rotates on its side (tilt ~98°). Year: 84 Earth years · Moons: 28.'],
        neptune: ['Neptune', '#4361EE', 'The farthest planet, with the fastest winds (~2,100 km/h). Year: 165 Earth years · Moons: 16.']
      },
      build(T, root, scene) {
        const P = this.parts;
        const sunTex = canvasTex(T, 256, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#FDE047'); g.addColorStop(.5, '#F59E0B'); g.addColorStop(1, '#FBBF24'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(255,${150 + Math.random() * 100},0,.35)`; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, Math.random() * 6, 0, 7); c.fill(); } });
        const sun = mesh(T, new T.SphereGeometry(1.1, 48, 32), new T.MeshBasicMaterial({ map: sunTex }), 'sun', root);
        const glow = new T.Mesh(new T.SphereGeometry(1.35, 32, 24), new T.MeshBasicMaterial({ color: 0xFDB813, transparent: true, opacity: 0.12 })); root.add(glow);
        const pl = new T.PointLight(0xffffff, 2.2, 0, 0); root.add(pl);
        const band = cols => (c, w, h) => { cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, i * h / cols.length, w, h / cols.length + 1); }); };
        const defs = [
          ['mercury', 0.16, 2.0, 4.15], ['venus', 0.26, 2.7, 1.62], ['earth', 0.28, 3.5, 1.0], ['mars', 0.21, 4.3, 0.53],
          ['jupiter', 0.62, 5.6, 0.084], ['saturn', 0.52, 7.0, 0.034], ['uranus', 0.38, 8.2, 0.012], ['neptune', 0.37, 9.2, 0.006]
        ];
        const tex = {
          earth: canvasTex(T, 256, 128, (c, w, h) => { c.fillStyle = '#2563EB'; c.fillRect(0, 0, w, h); c.fillStyle = '#16A34A'; for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(Math.random() * w, 20 + Math.random() * (h - 40), 10 + Math.random() * 26, 6 + Math.random() * 14, Math.random() * 3, 0, 7); c.fill(); } c.fillStyle = '#F8FAFC'; c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8); }),
          jupiter: canvasTex(T, 64, 128, band(['#E9D5B7', '#C8A27A', '#F2E3CC', '#B07D55', '#E9D5B7', '#D9B48F', '#F2E3CC', '#A86F48', '#E9D5B7'])),
          saturn: canvasTex(T, 64, 128, band(['#F3E5AB', '#E2C98F', '#F6EBC8', '#D8BD84', '#F3E5AB'])),
          mars: canvasTex(T, 128, 64, (c, w, h) => { c.fillStyle = '#C2410C'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(120,40,10,.35)'; c.beginPath(); c.arc(Math.random() * w, Math.random() * h, Math.random() * 5, 0, 7); c.fill(); } })
        };
        const planets = defs.map(([k, r, d, sp], i) => {
          const orbit = new T.Mesh(new T.RingGeometry(d - 0.008, d + 0.008, 128), new T.MeshBasicMaterial({ color: 0x94A3B8, transparent: true, opacity: 0.35, side: T.DoubleSide }));
          orbit.rotation.x = -Math.PI / 2; root.add(orbit);
          const piv = new T.Group(); root.add(piv);
          const m = tex[k] ? mat(T, '#ffffff', { map: tex[k], roughness: 0.8 }) : mat(T, P[k][1], { roughness: 0.8 });
          const p = mesh(T, new T.SphereGeometry(r, 40, 28), m, k, piv); p.position.x = d;
          if (k === 'saturn') { const ring = mesh(T, new T.RingGeometry(r * 1.35, r * 2.2, 64), new T.MeshStandardMaterial({ color: '#D6C08F', side: T.DoubleSide, transparent: true, opacity: 0.8 }), 'saturn', p); ring.rotation.x = -Math.PI / 2.4; }
          if (k === 'earth') { const moon = new T.Mesh(new T.SphereGeometry(0.07, 16, 12), mat(T, '#CBD5E1')); moon.position.x = 0.48; const mp = new T.Group(); mp.add(moon); p.add(mp); p.userData.moon = mp; }
          piv.rotation.y = i * 1.3;
          return { k, p, piv, sp };
        });
        // star field
        const sg = new T.BufferGeometry(); const pos = [];
        for (let i = 0; i < 1400; i++) { const v = new T.Vector3().randomDirection().multiplyScalar(60 + Math.random() * 60); pos.push(v.x, v.y, v.z); }
        sg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        scene.add(new T.Points(sg, new T.PointsMaterial({ color: 0xffffff, size: 0.35, sizeAttenuation: true, transparent: true, opacity: 0.8 })));
        return {
          dist: 17,
          labels: [{ part: 'sun', text: 'Sun', obj: sun }].concat(planets.map(x => ({ part: x.k, text: P[x.k][0], obj: x.p }))),
          update(t, dt) { sun.rotation.y += dt * 0.15; planets.forEach(x => { x.piv.rotation.y += dt * x.sp * 0.45; x.p.rotation.y += dt * 1.2; if (x.p.userData.moon) x.p.userData.moon.rotation.y += dt * 3; }); }
        };
      }
    },

    cell: {
      name: 'Plant Cell', emoji: '🌿', subject: 'Science · Class VIII Cell: Structure and Functions', tilt: 0.45,
      intro: 'A plant cell is a eukaryotic cell with a rigid cell wall, a large central vacuole and chloroplasts for photosynthesis. Click on an organelle to learn what it does.',
      facts: [['Type', 'Eukaryotic'], ['Size', '10 – 100 µm'], ['Unique parts', 'Cell wall, chloroplasts'], ['Vacuole', 'Large, central']],
      parts: {
        cellWall: ['Cell Wall', '#22C55E', 'Rigid outer layer made of cellulose. It gives the plant cell shape, support and protection. Animal cells do not have a cell wall.'],
        membrane: ['Cell Membrane', '#86EFAC', 'A thin, selectively permeable layer just inside the cell wall. It controls the movement of substances into and out of the cell.'],
        nucleus: ['Nucleus', '#8B5CF6', 'The control centre of the cell. It contains chromosomes made of DNA, which carry genes, and is surrounded by a nuclear membrane.'],
        nucleolus: ['Nucleolus', '#4C1D95', 'A dense region inside the nucleus where ribosomes are made.'],
        vacuole: ['Central Vacuole', '#60A5FA', 'A large sac filled with cell sap. It stores water, food and wastes, and keeps the cell firm (turgid).'],
        chloroplast: ['Chloroplasts', '#16A34A', 'Plastids containing the green pigment chlorophyll. They carry out photosynthesis, using sunlight to make food.'],
        mitochondria: ['Mitochondria', '#F97316', 'The powerhouse of the cell. Mitochondria release energy from food through cellular respiration.'],
        golgi: ['Golgi Apparatus', '#EC4899', 'A stack of flattened sacs that packages, modifies and transports proteins and other materials.'],
        er: ['Endoplasmic Reticulum', '#F59E0B', 'A network of membranes that transports materials through the cell. Rough ER is studded with ribosomes.'],
        ribosomes: ['Ribosomes', '#334155', 'Tiny particles where proteins are made. They are found free in the cytoplasm or attached to the rough ER.']
      },
      build(T, root) {
        const P = this.parts; const g = new T.Group(); root.add(g);
        const W = 4.2, H = 2.6, D = 2.4;
        const wall = mesh(T, new T.BoxGeometry(W, H, D), mat(T, P.cellWall[1], { transparent: true, opacity: 0.18, depthWrite: false }), 'cellWall', g); wall.userData.shell = true;
        const edges = new T.LineSegments(new T.EdgesGeometry(wall.geometry), new T.LineBasicMaterial({ color: 0x15803D })); g.add(edges);
        const mem = mesh(T, new T.BoxGeometry(W - 0.16, H - 0.16, D - 0.16), mat(T, P.membrane[1], { transparent: true, opacity: 0.12, depthWrite: false }), 'membrane', g); mem.userData.shell = true;
        const memE = new T.LineSegments(new T.EdgesGeometry(mem.geometry), new T.LineBasicMaterial({ color: 0x4ADE80, transparent: true, opacity: 0.6 })); g.add(memE);
        const vac = mesh(T, new T.SphereGeometry(1, 40, 30), mat(T, P.vacuole[1], { transparent: true, opacity: 0.45, roughness: 0.2 }), 'vacuole', g); vac.scale.set(1.15, 0.8, 0.8); vac.position.set(0.55, -0.05, 0);
        const nuc = mesh(T, new T.SphereGeometry(0.48, 36, 28), mat(T, P.nucleus[1], { transparent: true, opacity: 0.85 }), 'nucleus', g); nuc.position.set(-1.25, 0.45, 0.2);
        const nl = mesh(T, new T.SphereGeometry(0.17, 20, 16), mat(T, P.nucleolus[1]), 'nucleolus', g); nl.position.set(-1.2, 0.48, 0.62);
        const chl = [];
        [[-1.6, -0.8, 0.6], [1.6, 0.9, 0.7], [1.75, -0.85, -0.6], [-0.3, 1.0, -0.8], [-1.75, -0.2, -0.8], [0.4, -1.05, 0.85], [1.0, 1.0, -0.7], [-0.6, -0.95, -0.7]].forEach((p, i) => {
          const c = mesh(T, new T.CapsuleGeometry(0.11, 0.3, 6, 12), mat(T, P.chloroplast[1]), 'chloroplast', g); c.position.set(p[0], p[1], p[2]); c.rotation.set(i, i * 0.7, Math.PI / 2); chl.push({ c, base: c.position.clone(), ph: i });
          for (let j = 0; j < 3; j++) { const st = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.03, 12), mat(T, '#14532D')); st.position.y = -0.12 + j * 0.12; c.add(st); }
        });
        [[-0.6, 0.6, 0.8], [1.8, 0.1, 0.4], [-1.8, 0.85, -0.5], [-0.2, -0.6, 0.95]].forEach((p, i) => { const m = mesh(T, new T.CapsuleGeometry(0.08, 0.22, 6, 12), mat(T, P.mitochondria[1]), 'mitochondria', g); m.position.set(p[0], p[1], p[2]); m.rotation.set(i * 0.8, 0, 1.2); });
        for (let i = 0; i < 4; i++) { const t = mesh(T, new T.TorusGeometry(0.28 - i * 0.03, 0.035, 8, 24, Math.PI), mat(T, P.golgi[1]), 'golgi', g); t.position.set(-0.6, -0.55 + i * 0.09, -0.6); t.rotation.set(-Math.PI / 2, 0, 0.4); }
        const er = tube(T, [[-0.7, 0.75, 0.1], [-0.75, 0.2, 0.5], [-1.2, -0.1, 0.6], [-1.75, 0.1, 0.4], [-1.85, 0.7, 0.0], [-1.4, 0.95, -0.4], [-0.85, 0.75, -0.3]], 0.045, mat(T, P.er[1]), 'er', g);
        const ribPts = er.userData.curve.getSpacedPoints(26);
        ribPts.forEach((p, i) => { const r = mesh(T, new T.SphereGeometry(0.028, 8, 6), mat(T, P.ribosomes[1]), 'ribosomes', g); r.position.set(p.x + (i % 2 ? 0.06 : -0.06), p.y + 0.05, p.z); });
        for (let i = 0; i < 20; i++) { const r = mesh(T, new T.SphereGeometry(0.03, 8, 6), mat(T, P.ribosomes[1]), 'ribosomes', g); r.position.set((Math.random() - 0.5) * 3.6, (Math.random() - 0.5) * 2.1, (Math.random() > 0.5 ? 1 : -1) * (0.9 + Math.random() * 0.15)); }
        return {
          dist: 6.6,
          labels: [['cellWall', wall, [2.1, 1.3, 1.2]], ['nucleus', nuc], ['vacuole', vac], ['chloroplast', chl[1].c], ['mitochondria', g.children.find(x => x.userData.part === 'mitochondria')], ['golgi', g.children.find(x => x.userData.part === 'golgi')], ['er', er]].map(([k, o, off]) => {
            if (off) { const a = new T.Object3D(); a.position.set(off[0], off[1], off[2]); g.add(a); o = a; }
            return { part: k, text: P[k][0], obj: o };
          }),
          update(t) { chl.forEach(x => { x.c.position.set(x.base.x + Math.sin(t * 0.6 + x.ph) * 0.08, x.base.y + Math.cos(t * 0.5 + x.ph) * 0.06, x.base.z); }); nuc.scale.setScalar(1 + Math.sin(t * 1.5) * 0.01); }
        };
      }
    },

    atom: {
      name: 'Atom (Bohr model)', emoji: '⚛️', subject: 'Science · Class IX Structure of the Atom', tilt: 0.3, element: 'C',
      intro: 'In the Bohr model, electrons revolve around a dense nucleus of protons and neutrons in fixed shells (K, L, M…). Choose an element to see its electron configuration.',
      facts: [], parts: {},
      elements: { H: ['Hydrogen', 1, 0], He: ['Helium', 2, 2], C: ['Carbon', 6, 6], O: ['Oxygen', 8, 8], Na: ['Sodium', 11, 12] },
      build(T, root) {
        const [name, Z, N] = this.elements[this.element];
        const shellsN = []; let left = Z; [2, 8, 8].forEach(c => { if (left > 0) { shellsN.push(Math.min(c, left)); left -= c; } });
        this.parts = {
          proton: ['Proton', '#EF4444', `Positively charged particle in the nucleus. ${name} has ${Z} proton${Z > 1 ? 's' : ''}, so its atomic number is ${Z}.`],
          neutron: ['Neutron', '#94A3B8', `Neutral particle in the nucleus. ${name} has ${N} neutron${N === 1 ? '' : 's'}, giving a mass number of ${Z + N}.`],
          electron: ['Electron', '#38BDF8', `Negatively charged particle that revolves in shells. Configuration of ${name}: ${shellsN.join(', ')}.`],
          shellK: ['K Shell (n = 1)', '#A5B4FC', 'The first shell, closest to the nucleus. It can hold a maximum of 2 electrons (2n²).'],
          shellL: ['L Shell (n = 2)', '#C4B5FD', 'The second shell. It can hold up to 8 electrons.'],
          shellM: ['M Shell (n = 3)', '#F0ABFC', 'The third shell. It can hold up to 18 electrons, but behaves as an outermost shell with 8.']
        };
        this.facts = [['Element', name + ' (' + this.element + ')'], ['Atomic number', Z], ['Mass number', Z + N], ['Configuration', shellsN.join(', ')]];
        const P = this.parts;
        const nucleus = new T.Group(); root.add(nucleus);
        const total = Z + N; const rN = 0.18 + Math.cbrt(total) * 0.13;
        for (let i = 0; i < total; i++) {
          const isP = i % 2 === 0 ? i / 2 < Z : (i - 1) / 2 >= N;
          const kind = (i < Z * 2 && i % 2 === 0) || (i >= N * 2 && i - N < Z) ? 'proton' : 'neutron';
          void isP;
          const s = mesh(T, new T.SphereGeometry(0.15, 20, 16), mat(T, P[kind][1], { roughness: 0.35 }), kind, nucleus);
          const v = new T.Vector3().randomDirection().multiplyScalar(Math.random() * rN); s.position.copy(v);
        }
        // fix counts precisely
        let pc = 0; nucleus.children.forEach(c => { const want = pc < Z ? 'proton' : 'neutron'; if (c.userData.part === 'proton' || c.userData.part === 'neutron') { c.userData.part = want; c.material.color.set(P[want][1]); pc++; } });
        const shellKeys = ['shellK', 'shellL', 'shellM'];
        const electrons = [];
        const labels = [{ part: 'proton', text: 'Nucleus', obj: nucleus }];
        shellsN.forEach((n, si) => {
          const r = 1.3 + si * 0.95;
          const pivot = new T.Group(); pivot.rotation.set(si * 0.5 + 0.2, 0, si * 0.35); root.add(pivot);
          const ring = mesh(T, new T.TorusGeometry(r, 0.018, 8, 160), mat(T, P[shellKeys[si]][1], { emissive: '#222244' }), shellKeys[si], pivot); ring.rotation.x = Math.PI / 2;
          const hit = mesh(T, new T.TorusGeometry(r, 0.09, 6, 80), new T.MeshBasicMaterial({ visible: false }), shellKeys[si], pivot); hit.rotation.x = Math.PI / 2;
          for (let e = 0; e < n; e++) { const el = mesh(T, new T.SphereGeometry(0.1, 16, 12), mat(T, P.electron[1], { emissive: '#0C4A6E' }), 'electron', pivot); electrons.push({ el, r, a: e / n * Math.PI * 2, sp: 1.6 / (si + 1) }); }
          const anchor = new T.Object3D(); anchor.position.set(r, 0, 0); pivot.add(anchor); labels.push({ part: shellKeys[si], text: P[shellKeys[si]][0], obj: anchor });
        });
        labels.push({ part: 'electron', text: 'Electron', obj: electrons[0].el });
        return { dist: 7 + shellsN.length, labels, update(t) { electrons.forEach(x => { const a = x.a + t * x.sp; x.el.position.set(Math.cos(a) * x.r, 0, Math.sin(a) * x.r); }); nucleus.rotation.y = t * 0.3; } };
      }
    }
  };

  /* ---------------------------- Embeddable viewer (textbooks, lessons) ---------------------------- */
  // Reuses the same Viewer core and MODELS; no second 3D implementation.
  function embed(host, key) {
    const m = MODELS[key]; if (!m || !window.THREE) { host.innerHTML = UI.empty('cube', '3D model unavailable'); return { destroy() {} }; }
    host.classList.add('viewer', 'embed'); host.classList.toggle('light', key === 'cell' || key === 'heart');
    host.innerHTML = `<div class="viewer-hint">${icon('rotate', 'sm')} ${esc(m.name)} · drag to rotate · scroll to zoom · click a part</div><div class="embed-info" hidden></div><div class="viewer-tools"><button data-z="in" title="Zoom in" aria-label="Zoom in">${icon('zoom-in', 'sm')}</button><button data-z="out" title="Zoom out" aria-label="Zoom out">${icon('zoom-out', 'sm')}</button><button data-z="reset" title="Reset view" aria-label="Reset view">${icon('refresh', 'sm')}</button><button data-go="learn3d:${key}" title="Open in 3D Explorer" aria-label="Open in 3D Explorer">${icon('external', 'sm')}</button></div>`;
    let v;
    try { v = Viewer(host, m, {}); } catch (e) { host.insertAdjacentHTML('beforeend', '<div style="position:absolute;inset:0;display:grid;place-items:center">WebGL is not available.</div>'); return { destroy() {} }; }
    const info = host.querySelector('.embed-info');
    v.st.onPick = p => { if (!p || !m.parts[p]) return; v.highlight(p); info.hidden = false; info.innerHTML = `<b>${esc(m.parts[p][0])}</b><span>${esc(m.parts[p][2])}</span>`; };
    host.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { const z = b.dataset.z; if (z === 'in') v.zoomIn(); else if (z === 'out') v.zoomOut(); else { v.reset(); v.highlight(null); info.hidden = true; } });
    return { destroy() { v.destroy(); } };
  }
  window.Viewer3D = { MODELS, Viewer, embed };

  /* ---------------------------- Page ---------------------------- */
  Nav.register('learn3d', {
    title: 'Interactive 3D Learning',
    render(el, param) {
      let key = MODELS[param] ? param : 'heart';
      let viewer = null, quiz = null;
      const kid = App.isKid();
      el.innerHTML = pageHead(kid ? '🪐 3D Explorer' : 'Interactive 3D Learning', 'Drag to rotate, scroll to zoom and click any part to learn about it. Then test yourself with Identify mode.', `<button class="btn" id="v-quiz">${icon('target', 'sm')} Identify mode</button>`) +
        `<div class="model-tabs">${Object.entries(MODELS).map(([k, m]) => `<button class="model-tab ${k === key ? 'active' : ''}" data-m="${k}"><span class="mt-emoji">${m.emoji}</span><span><b>${m.name}</b><br><small class="subtle">${m.subject.split(' · ')[0]}</small></span></button>`).join('')}</div>
        <div class="grid g-2-1"><div><div class="viewer" id="viewer"><div class="viewer-hint">${icon('rotate', 'sm')} Drag to rotate · Scroll to zoom · Click to select</div><div class="viewer-tools"><button id="v-zi" title="Zoom in">${icon('zoom-in', 'sm')}</button><button id="v-zo" title="Zoom out">${icon('zoom-out', 'sm')}</button><button id="v-rs" title="Reset view">${icon('refresh', 'sm')}</button><button id="v-ar" class="active" title="Auto-rotate">${icon('rotate', 'sm')}</button><button id="v-an" class="active" title="Play/pause animation">${icon('pause', 'sm')}</button><button id="v-lb" title="Show labels">${icon('type', 'sm')}</button></div><div id="v-labels"></div></div><div id="quizbar"></div></div><div class="col" id="v-side"></div></div>`;
      const side = $('#v-side', el);
      const vhost = $('#viewer', el);
      const labelsEl = $('#v-labels', el);
      let tip = null;

      function drawSide() {
        const m = MODELS[key];
        const sel = viewer && viewer.st.selected;
        side.innerHTML = `
          <div class="card"><div class="row"><div style="font-size:34px">${m.emoji}</div><div><h2>${m.name}</h2><div class="subtle">${m.subject}</div></div></div><p class="muted" style="margin-top:10px;font-size:13.5px">${m.intro}</p>
            ${key === 'atom' ? `<div class="field" style="margin:6px 0 10px"><label>Element</label><select class="select sm" id="el-sel">${UI.opts(Object.entries(m.elements).map(([k, v]) => [k, v[0] + ' (' + k + ')']), m.element)}</select></div>` : ''}
            <div class="readout" style="grid-template-columns:1fr 1fr">${m.facts.map(f => `<div><span>${f[0]}</span><b style="font-size:14px">${f[1]}</b></div>`).join('')}</div></div>
          <div class="card" id="sel-card">${sel && m.parts[sel] ? `<div class="row"><span style="width:14px;height:14px;border-radius:4px;background:${m.parts[sel][1]}"></span><h3>${m.parts[sel][0]}</h3>${UI.TTS.supported ? `<button class="icon-btn" id="sel-say" style="margin-left:auto" title="Listen">${icon('volume', 'sm')}</button>` : ''}</div><p style="margin-top:8px;font-size:13.5px">${m.parts[sel][2]}</p>` : `<div class="row">${icon('info')}<b>Select a part</b></div><p class="subtle" style="margin-top:6px">Click a part in the model or choose from the list below.</p>`}</div>
          <div class="card"><div class="li-title" style="margin-bottom:6px">Parts (${Object.keys(m.parts).length})</div><div class="part-list">${Object.entries(m.parts).map(([k, p]) => `<div class="part ${sel === k ? 'active' : ''}" data-p="${k}"><i style="background:${p[1]}"></i>${p[0]}</div>`).join('')}</div></div>`;
        $$('[data-p]', side).forEach(p => p.onclick = () => select(p.dataset.p));
        const say = $('#sel-say', side); if (say) say.onclick = () => UI.TTS.speak(m.parts[sel][0] + '. ' + m.parts[sel][2]);
        const es = $('#el-sel', side); if (es) es.onchange = () => { MODELS.atom.element = es.value; load(); };
      }
      function select(part) {
        if (!viewer) return;
        if (quiz) { answerQuiz(part); return; }
        viewer.highlight(part); drawSide();
      }
      function load() {
        if (viewer) { viewer.destroy(); viewer = null; }
        quiz = null; $('#quizbar', el).innerHTML = '';
        const m = MODELS[key];
        vhost.classList.toggle('light', key === 'cell' || key === 'heart');
        if (!window.THREE) { vhost.innerHTML = UI.empty('alert', '3D library not loaded'); return; }
        try { viewer = Viewer(vhost, m, { onFrame }); }
        catch (e) { console.error(e); vhost.insertAdjacentHTML('beforeend', `<div style="position:absolute;inset:0;display:grid;place-items:center;color:#fff">WebGL is not available in this browser.</div>`); return; }
        viewer.st.onPick = p => { if (p) select(p); };
        viewer.st.onHover = (p, x, y) => {
          if (!p) { if (tip) { tip.remove(); tip = null; } return; }
          if (!tip) { tip = document.createElement('div'); tip.className = 'viewer-label'; vhost.appendChild(tip); }
          tip.textContent = m.parts[p] ? m.parts[p][0] : p; tip.style.left = x + 'px'; tip.style.top = y + 'px';
        };
        ['v-ar', 'v-an'].forEach(id => $('#' + id, el).classList.add('active'));
        $('#v-an', el).innerHTML = icon('pause', 'sm');
        drawSide();
        const mv = (S().modelsViewed[App.student().id] = S().modelsViewed[App.student().id] || {}); mv[key] = true; State.save();
        if (key === 'solar' && App.role === 'student') App.earnBadge('b10');
      }
      let showLabels = false;
      function onFrame(labels) {
        if (!showLabels) { if (labelsEl.innerHTML) labelsEl.innerHTML = ''; return; }
        labelsEl.innerHTML = labels.filter(l => l.vis).map(l => `<div class="viewer-label" style="left:${l.x}px;top:${l.y}px;${viewer && viewer.st.selected === l.part ? 'background:var(--primary)' : ''}">${esc(l.text)}</div>`).join('');
      }
      // quiz mode
      function nextQuiz() {
        const keys = Object.keys(MODELS[key].parts).filter(k => !(quiz && quiz.asked.includes(k)));
        if (!keys.length || quiz.asked.length >= 5) {
          const sc = quiz.score, n = quiz.asked.length;
          $('#quizbar', el).innerHTML = `<div class="callout ${sc >= n - 1 ? 'good' : 'info'} mt">${icon('award')}<div class="grow"><b>Identify mode complete: ${sc} / ${n} correct.</b> ${sc === n ? 'Perfect! 🎉' : 'Explore the parts and try again.'}</div><button class="btn sm" id="q-again">Try again</button></div>`;
          if (sc === n) { confetti(); App.role === 'student' && App.addPoints(25); }
          $('#q-again', el).onclick = startQuiz; quiz = null; return;
        }
        quiz.target = keys[Math.floor(Math.random() * keys.length)];
        quiz.asked.push(quiz.target);
        $('#quizbar', el).innerHTML = `<div class="callout info mt">${icon('target')}<div class="grow">Question ${quiz.asked.length} of 5: <b>Click on the ${MODELS[key].parts[quiz.target][0]}</b> in the model. <span class="subtle">Score: ${quiz.score}</span></div><button class="btn sm" id="q-stop">Exit</button></div>`;
        $('#q-stop', el).onclick = () => { quiz = null; $('#quizbar', el).innerHTML = ''; };
      }
      function answerQuiz(part) {
        const ok = part === quiz.target;
        if (ok) quiz.score++;
        viewer.highlight(quiz.target);
        toast(ok ? 'Correct! That is the ' + MODELS[key].parts[part][0] : 'Not quite. You clicked the ' + (MODELS[key].parts[part] ? MODELS[key].parts[part][0] : part), ok ? 'good' : 'bad');
        setTimeout(nextQuiz, 700);
      }
      function startQuiz() { if (!viewer) return; quiz = { asked: [], score: 0, target: null }; viewer.highlight(null); drawSide(); nextQuiz(); }
      $('#v-quiz', el).onclick = startQuiz;
      $$('[data-m]', el).forEach(b => b.onclick = () => { key = b.dataset.m; $$('[data-m]', el).forEach(x => x.classList.toggle('active', x === b)); load(); });
      $('#v-zi', el).onclick = () => viewer && viewer.zoomIn();
      $('#v-zo', el).onclick = () => viewer && viewer.zoomOut();
      $('#v-rs', el).onclick = () => { if (viewer) { viewer.reset(); viewer.highlight(null); drawSide(); } };
      $('#v-ar', el).onclick = e => viewer && e.currentTarget.classList.toggle('active', viewer.toggleRotate());
      $('#v-an', el).onclick = e => { if (!viewer) return; const on = viewer.toggleAnim(); e.currentTarget.classList.toggle('active', on); e.currentTarget.innerHTML = icon(on ? 'pause' : 'play', 'sm'); };
      $('#v-lb', el).onclick = e => { showLabels = !showLabels; e.currentTarget.classList.toggle('active', showLabels); };
      load();
      return () => { if (viewer) viewer.destroy(); };
    }
  });
})();

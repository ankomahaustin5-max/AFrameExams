window.resortWindMultiplier = 1.0;
window.resortWindTargets = [];
window.doorOpenState = {};

// Shared procedural texture loader for realistic bark & leaf-cluster foliage cards
function getResortTex(path, repeatX, repeatY) {
  var loader = new THREE.TextureLoader();
  var tex = loader.load(path);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeatX || repeatY) tex.repeat.set(repeatX || 1, repeatY || 1);
  return tex;
}

function makeRealisticTree(scale, seedVal) {
  var group = new THREE.Group();
  var barkFiles = [
    'assets/textures/bark.jpg',
    'assets/textures/bark_mahogany.jpg',
    'assets/textures/bark_silver.jpg',
    'assets/textures/bark_dark.jpg'
  ];
  var barkFile = barkFiles[(seedVal || 0) % barkFiles.length];
  var barkTex = getResortTex(barkFile, 1, 2);
  var leafTex = getResortTex('assets/textures/leaf_cluster.png', 1, 1);
  var barkMat = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.95, metalness: 0.0 });
  var treePalettes = [0xffffff, 0xbcd48a, 0x7fb888, 0xd6d292, 0x98c97a, 0xa8be94];
  var pColor = treePalettes[(seedVal || 0) % treePalettes.length];
  var leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    color: pColor,
    alphaTest: 0.52,
    side: THREE.DoubleSide,
    roughness: 0.92,
    metalness: 0.0
  });

  // Tapered main trunk grounded firmly at y = 0
  var trunkH = 3.85;
  var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, trunkH, 9), barkMat);
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  trunk.userData.isTreeTrunk = true;
  trunk.userData.trunkRadius = 0.36;
  group.add(trunk);

  // Subtle root flares grounding trunk into terrain
  for (var rf = 0; rf < 4; rf++) {
    var ra = (rf / 4) * Math.PI * 2 + ((seedVal || 0) * 0.3);
    var root = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.75, 6), barkMat);
    root.position.set(Math.cos(ra) * 0.24, 0.22, Math.sin(ra) * 0.24);
    root.rotation.z = -Math.cos(ra) * 0.55;
    root.rotation.x = Math.sin(ra) * 0.55;
    group.add(root);
  }

  // Whole upper crown pivot anchored seamlessly at the trunk top (sways together in wind!)
  var crownPivot = new THREE.Group();
  crownPivot.position.set(0, trunkH - 0.35, 0);
  group.add(crownPivot);

  var cardGeo = new THREE.PlaneGeometry(2.9, 2.5);
  var branchSpecs = [
    { az: 0.3 + (seedVal || 0) * 0.5, tilt: 0.56, len: 1.75 },
    { az: 2.35 + (seedVal || 0) * 0.5, tilt: 0.62, len: 1.65 },
    { az: 4.45 + (seedVal || 0) * 0.5, tilt: 0.52, len: 1.8 }
  ];

  branchSpecs.forEach(function (spec, idx) {
    // Pivot sits INSIDE the top of the trunk so bottom of every branch is 100% attached!
    var bPivot = new THREE.Group();
    bPivot.rotation.y = spec.az;
    bPivot.rotation.z = spec.tilt;

    var br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.145, spec.len, 7), barkMat);
    br.position.y = spec.len / 2;
    br.castShadow = true;
    bPivot.add(br);

    // Foliage cluster attached directly at the tip of the branch
    var tip = new THREE.Group();
    tip.position.y = spec.len - 0.15;
    for (var c = 0; c < 4; c++) {
      var shadeMat = (c === 0)
        ? new THREE.MeshStandardMaterial({ map: leafTex, color: '#a8bfa0', alphaTest: 0.52, side: THREE.DoubleSide, roughness: 0.94 })
        : leafMat;
      var card = new THREE.Mesh(cardGeo, shadeMat);
      card.rotation.set(c === 3 ? 1.1 : (0.28 * (c - 1)), (c * Math.PI) / 3 + idx * 0.5, (c % 2 === 0 ? 0.1 : -0.1));
      var s = (c === 3 ? 0.92 : 0.88 + ((c + idx) % 2) * 0.16);
      card.scale.set(s, s, 1);
      card.castShadow = true;
      tip.add(card);
    }
    bPivot.add(tip);
    crownPivot.add(bPivot);

    window.resortWindTargets.push({
      obj: bPivot,
      baseX: bPivot.rotation.x,
      baseZ: bPivot.rotation.z,
      amp: 0.045,
      speed: 1.55 + idx * 0.22,
      phase: (seedVal || 0) * 0.9 + idx * 1.4
    });
  });

  // Central upper crown foliage cards
  var topCluster = new THREE.Group();
  topCluster.position.y = 1.25;
  for (var t = 0; t < 4; t++) {
    var tc = new THREE.Mesh(cardGeo, leafMat);
    tc.rotation.set(t === 3 ? 1.15 : 0.08, (t * Math.PI) / 3 + (seedVal || 0) * 0.3, 0);
    tc.position.y = t === 3 ? 0.55 : 0;
    tc.castShadow = true;
    topCluster.add(tc);
  }
  crownPivot.add(topCluster);

  window.resortWindTargets.push({
    obj: crownPivot,
    baseX: 0,
    baseZ: 0,
    amp: 0.032,
    speed: 1.15,
    phase: (seedVal || 0) * 0.7
  });

  group.scale.set(scale, scale, scale);
  return group;
}

/*
 * Sankofa Horizons — Custom A-Frame Components (v4)
 * Fixes: raycastable auto+click sliding/push doors, clean forest exclusion zones,
 * canopy forest floor generator, smooth 360 camera turning.
 * Fake procedural insects removed so you can import your own realistic .glb models.
 */

// 1. Drifting clouds
/* A box with rounded front corners, for upholstery. */
function roundedSlab(w, h, d, r) {
  var x = w / 2 - r, y = h / 2 - r, H = Math.PI / 2, shape = new THREE.Shape();
  shape.absarc(x, y, r, 0, H);
  shape.absarc(-x, y, r, H, 2 * H);
  shape.absarc(-x, -y, r, 2 * H, 3 * H);
  shape.absarc(x, -y, r, 3 * H, 4 * H);
  var geo = new THREE.ExtrudeGeometry(shape, { depth: d - 0.03, bevelEnabled: true,
    bevelThickness: 0.015, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 2, curveSegments: 4 });
  geo.center();
  return geo;
}

/* Draws identical parts (same shape and material) with one InstancedMesh each. */
function instanceRepeats(group) {
  var buckets = {}, out = new THREE.Group();
  group.updateMatrixWorld(true);
  group.traverse(function (n) {
    if (!n.isMesh) return;
    n.geometry.computeBoundingBox();
    var b = n.geometry.boundingBox;
    var key = n.material.uuid + n.geometry.type + [b.max.x, b.max.y, b.max.z].map(function (v) { return v.toFixed(3); });
    (buckets[key] = buckets[key] || []).push(n);
  });
  Object.keys(buckets).forEach(function (key) {
    var list = buckets[key];
    var inst = new THREE.InstancedMesh(list[0].geometry, list[0].material, list.length);
    list.forEach(function (n, i) { inst.setMatrixAt(i, n.matrixWorld); });
    inst.frustumCulled = false; // this three.js version culls instances by the base shape only
    out.add(inst);
  });
  return out;
}

/* One arched palm leaf along +X, with a narrowing, saw-toothed outline. */
function palmFrond() {
  var geo = new THREE.PlaneGeometry(3, 1, 24, 2), p = geo.attributes.position;
  for (var i = 0; i < p.count; i++) {
    var t = p.getX(i) / 3 + 0.5, side = p.getY(i);
    var width = 0.85 * Math.sin(Math.PI * Math.min(0.97, t * 0.85 + 0.08));
    if (i % 2) width *= 0.55;
    p.setXYZ(i, t * 2.9, t * 0.7 - t * t * 1.5 - Math.abs(side) * 0.25, side * width);
  }
  geo.computeVertexNormals();
  return geo;
}

/* Removes anything planted on or right beside the canopy walkway. */
function clearWalkway(el, group) {
  var decks = [[16.2, 18.8, -38, -32], [15.8, 36.2, -40.8, -37.2], [33.1, 36, -39, -7],
    [32.4, 36.8, -10.2, -6.2], [27.5, 33, -9.6, -6.8]]; // minX, maxX, minZ, maxZ
  var margin = 2.4, origin = new THREE.Vector3();
  el.object3D.updateWorldMatrix(true, false);
  el.object3D.getWorldPosition(origin);
  group.children.slice().forEach(function (child) {
    var x = origin.x + child.position.x, z = origin.z + child.position.z;
    var onDeck = decks.some(function (d) {
      return x > d[0] - margin && x < d[1] + margin && z > d[2] - margin && z < d[3] + margin;
    });
    if (onDeck) group.remove(child);
  });
}

AFRAME.registerComponent('drift-cloud', {
  schema: {
    speed: { type: 'number', default: 0.7 },
    limit: { type: 'number', default: 78 }
  },
  tick: function (time, delta) {
    var pos = this.el.object3D.position;
    pos.x += this.data.speed * (window.resortWindMultiplier || 1.0) * (delta / 1000);
    if (pos.x > this.data.limit) pos.x = -this.data.limit;
  }
});

// 2. Gentle breeze sway
AFRAME.registerComponent('sway-foliage', {
  schema: {
    speed: { type: 'number', default: 0.9 },
    amount: { type: 'number', default: 1.2 }
  },
  init: function () {
    this.phase = Math.random() * Math.PI * 2;
  },
  tick: function (time) {
    var w = window.resortWindMultiplier || 1.0;
    var t = (time / 1000) * this.data.speed * (w > 1.5 ? 2.1 : 1.0) + this.phase;
    var lean = w > 1.5 ? 4.2 : 0;
    this.el.object3D.rotation.z = THREE.MathUtils.degToRad(lean + Math.sin(t) * this.data.amount * w);
  }
});

// 3. Textured water shimmer & UV drift
AFRAME.registerComponent('ripple-water', {
  schema: {
    speed: { type: 'number', default: 0.03 }
  },
  init: function () {
    this.baseY = this.el.object3D.position.y;
    this.offset = 0;
  },
  tick: function (time, delta) {
    var t = time / 820;
    this.el.object3D.position.y = this.baseY + Math.sin(t) * 0.01;
    this.offset = (this.offset + (delta / 1000) * this.data.speed) % 1;
    var mesh = this.el.getObject3D('mesh');
    if (mesh && mesh.material && mesh.material.map) {
      mesh.material.map.offset.set(this.offset, Math.sin(t * 0.4) * 0.03);
    }
  }
});

// 4. Multi-stream animated fountain water arcs

// 5. Realistic SLIDING GLASS DOOR (walk close OR click)
AFRAME.registerComponent('sliding-door', {
  schema: {
    leftId: { type: 'string', default: '' },
    rightId: { type: 'string', default: '' },
    distance: { type: 'number', default: 1.28 },
    autoOpen: { type: 'boolean', default: true },
    triggerRadius: { type: 'number', default: 4.8 }
  },
  init: function () {
    this.isOpen = false;
    this.progress = 0;
    this.manualLock = false;
    this.leftEl = this.data.leftId ? document.getElementById(this.data.leftId) : null;
    this.rightEl = this.data.rightId ? document.getElementById(this.data.rightId) : null;
    this.leftBaseX = this.leftEl ? this.leftEl.object3D.position.x : 0;
    this.rightBaseX = this.rightEl ? this.rightEl.object3D.position.x : 0;
    this.camPos = new THREE.Vector3();
    this.doorPos = new THREE.Vector3();

    var self = this;
    this.el.addEventListener('click', function () {
      self.isOpen = !self.isOpen;
      self.manualLock = true;
      window.clearTimeout(self.lockTimer);
      self.lockTimer = window.setTimeout(function () { self.manualLock = false; }, 5000);
    });
  },
  tick: function (time, delta) {
    var dt = Math.min(delta / 1000, 0.05);
    if (this.data.autoOpen && !this.manualLock && this.el.sceneEl.camera) {
      this.el.sceneEl.camera.getWorldPosition(this.camPos);
      this.el.object3D.getWorldPosition(this.doorPos);
      this.isOpen = this.camPos.distanceTo(this.doorPos) < this.data.triggerRadius;
    }
    var target = this.isOpen ? 1 : 0;
    this.progress += (target - this.progress) * Math.min(1, dt * 4.5);
    var offset = this.progress * this.data.distance;
    if (this.leftEl) this.leftEl.object3D.position.x = this.leftBaseX - offset;
    if (this.rightEl) this.rightEl.object3D.position.x = this.rightBaseX + offset;
    if (window.doorOpenState) {
      window.doorOpenState[this.data.leftId + '-group'] = this.progress > 0.55;
    }
  }
});

// 6. Realistic PUSH / SWING GLASS DOOR (walk close OR click — fixed hitbox!)
AFRAME.registerComponent('push-door', {
  schema: {
    leftId: { type: 'string', default: '' },
    rightId: { type: 'string', default: '' },
    angle: { type: 'number', default: 80 },
    autoOpen: { type: 'boolean', default: true },
    triggerRadius: { type: 'number', default: 4.5 }
  },
  init: function () {
    this.isOpen = false;
    this.progress = 0;
    this.manualLock = false;
    this.leftEl = this.data.leftId ? document.getElementById(this.data.leftId) : null;
    this.rightEl = this.data.rightId ? document.getElementById(this.data.rightId) : null;
    this.camPos = new THREE.Vector3();
    this.doorPos = new THREE.Vector3();

    var self = this;
    this.el.addEventListener('click', function () {
      self.isOpen = !self.isOpen;
      self.manualLock = true;
      window.clearTimeout(self.lockTimer);
      self.lockTimer = window.setTimeout(function () { self.manualLock = false; }, 5000);
    });
  },
  tick: function (time, delta) {
    var dt = Math.min(delta / 1000, 0.05);
    if (this.data.autoOpen && !this.manualLock && this.el.sceneEl.camera) {
      this.el.sceneEl.camera.getWorldPosition(this.camPos);
      this.el.object3D.getWorldPosition(this.doorPos);
      this.isOpen = this.camPos.distanceTo(this.doorPos) < this.data.triggerRadius;
    }
    var target = this.isOpen ? 1 : 0;
    this.progress += (target - this.progress) * Math.min(1, dt * 4.5);
    var rad = THREE.MathUtils.degToRad(this.progress * this.data.angle);
    if (this.leftEl) this.leftEl.object3D.rotation.y = -rad;
    if (this.rightEl) this.rightEl.object3D.rotation.y = rad;
  }
});

// 7. Smooth 360 keyboard turning (Q / E keys) in addition to mouse/touch drag
AFRAME.registerComponent('smooth-turn', {
  schema: { speed: { type: 'number', default: 68 } },
  init: function () {
    this.keys = {};
    var self = this;
    window.addEventListener('keydown', function (e) { self.keys[e.code] = true; });
    window.addEventListener('keyup', function (e) { self.keys[e.code] = false; });
    window.addEventListener('blur', function () { self.keys = {}; });
  },
  tick: function (time, delta) {
    var dt = delta / 1000;
    if (this.keys['KeyQ']) {
      this.el.object3D.rotation.y += THREE.MathUtils.degToRad(this.data.speed * dt);
    }
    if (this.keys['KeyE']) {
      this.el.object3D.rotation.y -= THREE.MathUtils.degToRad(this.data.speed * dt);
    }
  }
});

// 8. Clickable jump for Reception Directory Board
AFRAME.registerComponent('jump-to', {
  schema: {
    pos: { type: 'string', default: '0 0 36' },
    rot: { type: 'string', default: '0 0 0' },
    zone: { type: 'string', default: '' }
  },
  init: function () {
    var d = this.data;
    this.el.addEventListener('click', function () {
      if (typeof window.jumpResortView === 'function') {
        window.jumpResortView(d.pos, d.rot, d.zone);
      }
    });
  }
});

// 9. Static 5-pointed Black Star crest with gold rim
AFRAME.registerComponent('black-star', {
  schema: {
    outer: { type: 'number', default: 0.96 },
    inner: { type: 'number', default: 0.38 },
    depth: { type: 'number', default: 0.24 }
  },
  init: function () {
    var shape = new THREE.Shape();
    for (var i = 0; i < 10; i++) {
      var r = i % 2 === 0 ? this.data.outer : this.data.inner;
      var a = (i * Math.PI) / 5 + Math.PI / 2;
      var x = Math.cos(a) * r;
      var y = Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.closePath();

    var geo = new THREE.ExtrudeGeometry(shape, { depth: this.data.depth, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
    geo.center();
    var star = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#181818', roughness: 0.35, metalness: 0.58 }));
    star.castShadow = true;

    var rimGeo = new THREE.ExtrudeGeometry(shape, { depth: this.data.depth * 0.6, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 2 });
    rimGeo.center();
    rimGeo.scale(1.09, 1.09, 1.0);
    var rim = new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({ color: '#d4a437', roughness: 0.25, metalness: 0.82, emissive: '#5e4309', emissiveIntensity: 0.2 }));
    rim.position.z = -0.04;

    var g = new THREE.Group();
    g.add(rim);
    g.add(star);
    this.el.setObject3D('mesh', g);
  }
});

// 10. Procedural Palm Tree
AFRAME.registerComponent('palm-tree', {
  schema: {
    height: { type: 'number', default: 5.8 },
    lean: { type: 'number', default: 0.65 }
  },
  init: function () {
    var group = new THREE.Group();
    var trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4d32', roughness: 0.92 });
    var frondMat = new THREE.MeshStandardMaterial({ color: '#2f6b2e', roughness: 0.72, side: THREE.DoubleSide });
    var segs = 7;
    var segH = this.data.height / segs;
    var topX = 0, topY = 0;
    for (var i = 0; i < segs; i++) {
      var rBot = 0.24 - i * 0.018;
      var rTop = 0.22 - i * 0.018;
      var seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.06, 8), trunkMat);
      var t = i / (segs - 1);
      var x = Math.sin(t * 1.15) * this.data.lean;
      var y = i * segH + segH * 0.5;
      seg.position.set(x, y, 0);
      seg.rotation.z = -Math.cos(t * 1.15) * this.data.lean * 0.16;
      seg.castShadow = true;
      if (i === 0) {
        seg.userData.isTreeTrunk = true;
        seg.userData.trunkRadius = 0.30;
      }
      group.add(seg);
      topX = x;
      topY = (i + 1) * segH;
    }
    var crown = new THREE.Group();
    crown.position.set(topX, topY, 0);
    for (var f = 0; f < 9; f++) {
      var p = new THREE.Group();
      p.rotation.y = (f / 9) * Math.PI * 2;
      p.rotation.z = 0.42 + (f % 3) * 0.18;
      p.add(new THREE.Mesh(palmFrond(), frondMat));
      crown.add(p);
    }
    group.add(crown);
    window.resortWindTargets.push({
      obj: crown,
      baseX: 0,
      baseZ: 0,
      amp: 0.06,
      speed: 1.35,
      phase: Math.random() * 6.28
    });
    this.el.setObject3D('mesh', group);
  }
});

// 11. Realistic Branching Tropical Shade Tree (textured bark + alpha leaf-cluster cards)
AFRAME.registerComponent('tropical-tree', {
  schema: { scale: { type: 'number', default: 1.0 } },
  init: function () {
    this.el.setObject3D('mesh', makeRealisticTree(this.data.scale, Math.floor(Math.random() * 10)));
  }
});


// Helper: Realistic layered alpha-cutout tropical shrub (replaces smooth sphere bushes!)
function makeRealisticBush(scale, seedIdx, withFlowers) {
  var g = new THREE.Group();
  var sc = scale || 1.0;
  var rseed = 9001 + (seedIdx || 0) * 137;
  function rr() {
    rseed = (rseed * 1664525 + 1013904223) % 4294967296;
    return rseed / 4294967296;
  }
  var leafCardTex = getResortTex('assets/textures/leaf_cluster.png', 1, 1);
  var tints = [0x2f6b2e, 0x3b7d34, 0x265827, 0x4b8f3c, 0x346f30];
  var stemMat = new THREE.MeshStandardMaterial({ color: '#4c3420', roughness: 0.95 });

  // Short woody branching stems grounded firmly at y = 0
  for (var s = 0; s < 3; s++) {
    var ang = (s / 3) * Math.PI * 2 + rr() * 0.6;
    var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * sc, 0.055 * sc, 0.36 * sc, 5), stemMat);
    stem.position.set(Math.cos(ang) * 0.08 * sc, 0.16 * sc, Math.sin(ang) * 0.08 * sc);
    stem.rotation.z = Math.cos(ang) * 0.32;
    stem.rotation.x = Math.sin(ang) * 0.32;
    g.add(stem);
  }

  // 7 crossed & angled alpha-cutout foliage cards for full 3D organic silhouette
  var planeGeo = new THREE.PlaneGeometry(1.15 * sc, 0.85 * sc);
  for (var i = 0; i < 7; i++) {
    var mat = new THREE.MeshStandardMaterial({
      map: leafCardTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      color: tints[(seedIdx + i) % tints.length],
      roughness: 0.88,
      metalness: 0.0
    });
    var card = new THREE.Mesh(planeGeo, mat);
    var yAng = (i / 7) * Math.PI * 2 + rr() * 0.35;
    var tilt = (i % 2 === 0) ? 0.28 : -0.35;
    var rad = (i === 0) ? 0 : (0.14 + rr() * 0.16) * sc;
    card.position.set(Math.cos(yAng) * rad, (0.36 + rr() * 0.18) * sc, Math.sin(yAng) * rad);
    card.rotation.set(tilt + (rr() - 0.5) * 0.25, yAng, (rr() - 0.5) * 0.2);
    card.castShadow = true;
    card.receiveShadow = true;
    g.add(card);
  }

  // Optional subtle tropical blooms nestled in foliage
  if (withFlowers) {
    var flColors = [0xd9534f, 0xf0b429, 0xe879a5];
    var flMat = new THREE.MeshStandardMaterial({ color: flColors[seedIdx % 3], roughness: 0.72 });
    var flGeo = new THREE.DodecahedronGeometry(0.065 * sc, 0);
    for (var f = 0; f < 4; f++) {
      var fa = rr() * Math.PI * 2;
      var fr = (0.18 + rr() * 0.22) * sc;
      var fl = new THREE.Mesh(flGeo, flMat);
      fl.position.set(Math.cos(fa) * fr, (0.5 + rr() * 0.2) * sc, Math.sin(fa) * fr);
      g.add(fl);
    }
  }
  window.resortWindTargets.push({
    obj: g,
    baseX: 0,
    baseZ: 0,
    amp: 0.048,
    speed: 1.9,
    phase: (seedIdx || 0) * 0.65
  });
  return g;
}

// 12. Full Dense Rainforest Understory directly under the Canopy Walkway (East North)
AFRAME.registerComponent('canopy-forest', {
  init: function () {
    var group = new THREE.Group();
    var seed = 313;
    function rand() {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    }
    var bark = new THREE.MeshStandardMaterial({ color: '#4c3420', roughness: 0.95 });
    var greens = [
      new THREE.MeshStandardMaterial({ color: '#1b471f', roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ color: '#265c29', roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: '#337332', roughness: 0.96 })
    ];
    var rockMat = new THREE.MeshStandardMaterial({ color: '#636863', roughness: 0.95 });

    // Dense trees surrounding & growing beneath the elevated bridge (stairs & sign kept 100% CLEAR!)
    for (var i = 0; i < 38; i++) {
      var x = (rand() - 0.5) * 28;
      var z = (rand() - 0.5) * 22;
      var wx = 26 + x, wz = -39 + z;
      if (wx > 17.5 && wx < 30.2 && wz > -33.5 && wz < -22.2) continue; // Strictly clear Fitness Pavilion!
      if (x > -10.8 && x < -6.2 && z > -2.0 && z < 8.5) continue;  // Clear stair & sign corridor!
      if (x > -10.2 && x < 10.2 && z > -1.8 && z < 1.8) continue;  // Clear bridge deck!
      var tall = rand() > 0.45;
      var h = tall ? (5.2 + rand() * 3.8) : (2.2 + rand() * 1.8);
      var sc = tall ? (0.9 + rand() * 0.55) : (0.55 + rand() * 0.35);

      var t = makeRealisticTree(sc, i);
      var _hh = window.getSankofaHighlandHeight ? window.getSankofaHighlandHeight(x, z) : 0;
      if (_hh > 3.0) continue;
      t.position.set(x, _hh > 0.05 ? _hh - 0.14 : 0, z);
      group.add(t);
    }

    // Thick low forest bushes / ferns across the floor
    for (var b = 0; b < 44; b++) {
      var bx = (rand() - 0.5) * 26;
      var bz = (rand() - 0.5) * 20;
      var bwx = 26 + bx, bwz = -39 + bz;
      if (bwx > 17.5 && bwx < 30.2 && bwz > -33.5 && bwz < -22.2) continue; // Strictly clear Fitness Pavilion!
      if (bx > -10.8 && bx < -6.2 && bz > -2.0 && bz < 8.5) continue; // Keep stair entry clear!
      var br = 0.85 + rand() * 0.85;
      var bush = makeRealisticBush(br, b + 11, false);
      bush.position.set(bx, 0, bz);
      group.add(bush);
    }

    // Mossy forest boulders
    for (var r = 0; r < 10; r++) {
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + rand() * 0.45, 0), rockMat);
      rock.position.set((rand() - 0.5) * 20, 0.2, (rand() - 0.5) * 14);
      rock.scale.set(1.35, 0.6, 1.1);
      group.add(rock);
    }

    clearWalkway(this.el, group);
    this.el.setObject3D('mesh', group);
  }
});

// 13. Outer Forest Ring & Cleanly Excluded Bushes (NEVER overlaps court/pool/paths!)
AFRAME.registerComponent('resort-forest', {
  init: function () {
    var group = new THREE.Group();
    var seed = 42;
    function rand() {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    }

    var rockMat = new THREE.MeshStandardMaterial({ color: '#707470', roughness: 0.94 });

    // Disable heavy shadow casting on distant forest foliage for silky 60 FPS
    function noShadowDeep(obj) {
      obj.traverse(function (n) {
        if (n.isMesh) {
          n.castShadow = false;
          n.receiveShadow = false;
        }
      });
    }

    // Lush staggered outer forest ring (86 fuller trees instead of 194 heavy ones!)
    for (var i = 0; i < 86; i++) {
      var angle = (i / 86) * Math.PI * 2 + (rand() - 0.5) * 0.05;
      var ringRadius = (i % 2 === 0) ? (38 + rand() * 11) : (47 + rand() * 11);
      var x = Math.cos(angle) * ringRadius;
      var z = Math.sin(angle) * (ringRadius + 2) - 4;
      if (z < -42 && Math.abs(x) < 26) continue;
      if (z > 24 && Math.abs(x) < 22) continue; // Keep entrance & new left helipad open!
      if (x > -36 && x < -12 && z > -4 && z < 18) continue;
      if (x > -43 && x < -12 && z > -38 && z < -13) continue;
      if (x > 8 && x < 30 && z > -13 && z < 9) continue;
      if (x > 10 && x < 31 && z > -35 && z < -16) continue;

      var sc = 1.05 + rand() * 1.15;
      var t = makeRealisticTree(sc, i);
      var _hh = window.getSankofaHighlandHeight ? window.getSankofaHighlandHeight(x, z) : 0;
      if (_hh > 3.0) continue;
      t.position.set(x, _hh > 0.05 ? _hh - 0.14 : 0, z);
      noShadowDeep(t);
      group.add(t);
    }

    // Eastern rainforest canopy right underneath the extended Kakum skywalk
    for (var m = 0; m < 18; m++) {
      var mx = 30.8 + rand() * 13.5;
      var mz = -41 + rand() * 38;
      var mt = makeRealisticTree(1.0 + rand() * 0.75, m + 300);
      var _mh = window.getSankofaHighlandHeight ? window.getSankofaHighlandHeight(mx, mz) : 0;
      if (_mh > 3.0) continue;
      mt.position.set(mx, _mh > 0.05 ? _mh - 0.14 : 0, mz);
      noShadowDeep(mt);
      group.add(mt);
    }

    // Lush shrubs & flowering bushes with strict exclusion zones
    for (var b = 0; b < 68; b++) {
      var bx = (rand() - 0.5) * 90;
      var bz = (rand() - 0.5) * 84;
      if (Math.abs(bx) < 5.6 && bz > -44 && bz < 34) continue;
      if (bx * bx + (bz - 47.2) * (bz - 47.2) < 52) continue; // Clear centered helipad!
      if (bz > 34 && Math.abs(bx) < 12) continue;
      if (Math.abs(bz + 2) < 3.4 || Math.abs(bz + 25) < 3.4) continue;
      if (Math.abs(bx) < 12 && bz > 6 && bz < 22) continue;
      if (Math.abs(bx) < 12 && bz > -24 && bz < -7) continue;
      if (bx > -35 && bx < -11 && bz > -11 && bz < 17) continue;
      if (bx > 8.5 && bx < 30 && bz > -12 && bz < 8) continue;
      if (bx > -43 && bx < -12 && bz > -38 && bz < -13) continue;
      if (bx > 10 && bx < 31 && bz > -35 && bz < -16) continue;
      if (bz < -44 && Math.abs(bx) < 22) continue;
      if (bx * bx / (54 * 54) + (bz + 3) * (bz + 3) / (58 * 58) > 0.94) continue;

      var br = 0.85 + rand() * 0.85;
      var bush = makeRealisticBush(br, b + 101, rand() > 0.38);
      bush.position.set(bx, 0, bz);
      noShadowDeep(bush);
      group.add(bush);
    }

    // Curated tropical flowering shrubs flanking Entrance Arch
    [[-6.8, 30.2], [6.8, 30.2], [-6.8, 25.5], [6.8, 25.5]].forEach(function (sp, si) {
      var sh = makeRealisticBush(1.08, si + 250, true);
      sh.position.set(sp[0], 0, sp[1]);
      noShadowDeep(sh);
      group.add(sh);
    });

    // Coastal boulders
    for (var r = 0; r < 14; r++) {
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + rand() * 0.65, 0), rockMat);
      var side = r % 2 === 0 ? -1 : 1;
      rock.position.set(side * (16 + rand() * 14), 0.25, -44 - rand() * 6);
      rock.scale.set(1.4, 0.65, 1.1);
      group.add(rock);
    }

    clearWalkway(this.el, group);
    this.el.setObject3D('mesh', group);
  }
});

AFRAME.registerComponent('flying-birds', {
  schema: { count: { type: 'number', default: 6 } },
  init: function () {
    this.items = [];
    var mat = new THREE.MeshStandardMaterial({ color: '#f5f7fa', roughness: 0.7, side: THREE.DoubleSide });
    for (var i = 0; i < this.data.count; i++) {
      var g = new THREE.Group();
      var wL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.28), mat);
      wL.position.x = -0.48;
      var wR = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.28), mat);
      wR.position.x = 0.48;
      g.add(wL, wR);
      this.el.object3D.add(g);
      this.items.push({
        group: g, wL: wL, wR: wR,
        y: 14 + Math.random() * 8,
        rad: 14 + Math.random() * 14,
        spd: 0.22 + Math.random() * 0.14,
        phase: (i / this.data.count) * Math.PI * 2
      });
    }
  },
  tick: function (time) {
    var t = time / 1000;
    this.items.forEach(function (b) {
      var a = t * b.spd + b.phase;
      b.group.position.set(Math.cos(a) * b.rad, b.y + Math.sin(a * 2) * 0.7, -46 + Math.sin(a) * b.rad * 0.6);
      b.group.rotation.y = -a;
      var flap = Math.sin(t * 5.2 + b.phase) * 0.45;
      b.wL.rotation.z = flap;
      b.wR.rotation.z = -flap;
    });
  }
});

// 15. Realistic Articulated Koi / Tropical Fish (LatheGeometry body + fins + waving caudal tail!)
AFRAME.registerComponent('swimming-fish', {
  schema: { count: { type: 'number', default: 9 } },
  init: function () {
    this.items = [];
    var palettes = [
      { body: '#ff6f20', accent: '#fff4e0' },
      { body: '#f7c93e', accent: '#ff9020' },
      { body: '#f2f2ef', accent: '#d9381e' },
      { body: '#2c93c4', accent: '#f7d154' },
      { body: '#ff8a47', accent: '#fff6eb' }
    ];
    // Sculpted fusiform fish profile revolved via LatheGeometry (streamlined snout to peduncle)
    var pts = [
      new THREE.Vector2(0.004, -0.26),
      new THREE.Vector2(0.025, -0.20),
      new THREE.Vector2(0.048, -0.10),
      new THREE.Vector2(0.072,  0.00),
      new THREE.Vector2(0.082,  0.08),
      new THREE.Vector2(0.074,  0.16),
      new THREE.Vector2(0.048,  0.22),
      new THREE.Vector2(0.004,  0.26)
    ];
    var bodyGeo = new THREE.LatheGeometry(pts, 12);
    bodyGeo.rotateX(Math.PI / 2); // Orient snout toward +Z
    bodyGeo.scale(0.68, 0.92, 1.0);

    var tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(-0.18, 0.13);
    tailShape.lineTo(-0.11, 0.0);
    tailShape.lineTo(-0.18, -0.13);
    tailShape.closePath();
    var tailGeo = new THREE.ShapeGeometry(tailShape);
    tailGeo.rotateY(Math.PI / 2);

    var dorsalShape = new THREE.Shape();
    dorsalShape.moveTo(0, 0);
    dorsalShape.quadraticCurveTo(-0.08, 0.11, -0.17, 0.04);
    dorsalShape.lineTo(-0.15, 0);
    dorsalShape.closePath();
    var dorsalGeo = new THREE.ShapeGeometry(dorsalShape);
    dorsalGeo.rotateY(Math.PI / 2);

    var pecGeo = new THREE.PlaneGeometry(0.11, 0.055);
    var eyeGeo = new THREE.SphereGeometry(0.012, 6, 6);
    var eyeMat = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.12, metalness: 0.5 });

    for (var i = 0; i < this.data.count; i++) {
      var pal = palettes[i % palettes.length];
      var g = new THREE.Group();
      var scale = 0.85 + (i % 4) * 0.14;
      g.scale.setScalar(scale);

      var bodyMat = new THREE.MeshStandardMaterial({
        color: pal.body, roughness: 0.28, metalness: 0.22
      });
      var finMat = new THREE.MeshStandardMaterial({
        color: pal.accent, roughness: 0.42, metalness: 0.1,
        transparent: true, opacity: 0.82, side: THREE.DoubleSide
      });

      var body = new THREE.Mesh(bodyGeo, bodyMat);
      g.add(body);

      var dorsal = new THREE.Mesh(dorsalGeo, finMat);
      dorsal.position.set(0, 0.072, 0.02);
      g.add(dorsal);

      // Articulated forked tail pivot for natural side-to-side propulsion!
      var tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0, -0.25);
      var tail = new THREE.Mesh(tailGeo, finMat);
      tailPivot.add(tail);
      g.add(tailPivot);

      var pecL = new THREE.Mesh(pecGeo, finMat);
      pecL.position.set(0.058, -0.02, 0.09);
      pecL.rotation.set(0.2, 0.65, -0.25);
      g.add(pecL);

      var pecR = new THREE.Mesh(pecGeo, finMat);
      pecR.position.set(-0.058, -0.02, 0.09);
      pecR.rotation.set(0.2, -0.65, 0.25);
      g.add(pecR);

      var eyeL = new THREE.Mesh(eyeGeo, eyeMat);
      eyeL.position.set(0.036, 0.025, 0.19);
      var eyeR = new THREE.Mesh(eyeGeo, eyeMat);
      eyeR.position.set(-0.036, 0.025, 0.19);
      g.add(eyeL, eyeR);

      this.el.object3D.add(g);
      this.items.push({
        group: g,
        tail: tailPivot,
        pecL: pecL,
        pecR: pecR,
        rx: 1.9 + Math.random() * 2.7,
        rz: 1.2 + Math.random() * 1.9,
        yBase: 0.20 + Math.random() * 0.14,
        spd: 0.38 + Math.random() * 0.32,
        wiggleSpd: 6.5 + Math.random() * 3.5,
        phase: (i / this.data.count) * Math.PI * 2
      });
    }
  },
  tick: function (time) {
    var t = time * 0.001;
    this.items.forEach(function (f) {
      var a = t * f.spd + f.phase;
      var nx = Math.cos(a) * f.rx;
      var nz = Math.sin(a) * f.rz;
      var vx = -Math.sin(a) * f.rx;
      var vz = Math.cos(a) * f.rz;
      var yaw = Math.atan2(vx, vz);
      f.group.position.set(nx, f.yBase + Math.sin(t * 1.4 + f.phase) * 0.035, nz);
      f.group.rotation.y = yaw;
      var wag = Math.sin(t * f.wiggleSpd + f.phase);
      f.tail.rotation.y = wag * 0.42;
      f.group.rotation.z = wag * 0.04;
      f.pecL.rotation.y = 0.65 + wag * 0.16;
      f.pecR.rotation.y = -0.65 - wag * 0.16;
    });
  }
});

// 16. Gentle ocean wave bobbing for the island arrival boat
AFRAME.registerComponent('bob-boat', {
  init: function () {
    this.baseY = this.el.object3D.position.y;
  },
  tick: function (time) {
    var t = time / 900;
    this.el.object3D.position.y = this.baseY + Math.sin(t) * 0.08;
    this.el.object3D.rotation.z = THREE.MathUtils.degToRad(Math.sin(t * 0.85) * 2.2);
    this.el.object3D.rotation.x = THREE.MathUtils.degToRad(Math.cos(t * 0.7) * 1.4);
  }
});

// 17. Flickering warm beach fire pit light & flames

// 18. Gentle shoreline sea-foam pulse
AFRAME.registerComponent('shore-foam', {
  init: function () {
    this.baseScaleX = this.el.object3D.scale.x;
    this.baseScaleZ = this.el.object3D.scale.z;
  },
  tick: function (time) {
    var t = time / 1300;
    var p = 1.0 + Math.sin(t) * 0.012;
    this.el.object3D.scale.set(this.baseScaleX * p, 1, this.baseScaleZ * p);
  }
});

// 19. Realistic Cloth Simulation for Flags & Banners (pinned at mast, traveling breeze waves!)
AFRAME.registerComponent('flag-wave', {
  schema: { phaseOffset: { type: 'number', default: -1 } },
  init: function () {
    this.phase = this.data.phaseOffset >= 0 ? this.data.phaseOffset : Math.random() * Math.PI * 2;
    this.clothReady = false;
    var self = this;
    function initCloth() {
      var mesh = self.el.getObject3D('mesh');
      if (!mesh || self.clothReady) return;
      var geoAttr = self.el.getAttribute('geometry') || {};
      var w = parseFloat(geoAttr.width) || 1.4;
      var h = parseFloat(geoAttr.height) || 0.85;
      var oldMat = mesh.material;
      var mat = (oldMat && oldMat.clone) ? oldMat.clone() : new THREE.MeshStandardMaterial({ color: '#d99b26', roughness: 0.72 });
      mat.side = THREE.DoubleSide;
      // Subdivided cloth mesh pinned on left edge (x = -w/2)
      var cGeo = new THREE.PlaneGeometry(w, h, 14, 8);
      self.basePos = cGeo.attributes.position.array.slice();
      self.clothWidth = w;
      self.clothGeo = cGeo;
      mesh.geometry = cGeo;
      mesh.material = mat;
      self.clothReady = true;
    }
    if (this.el.hasLoaded) initCloth();
    this.el.addEventListener('loaded', initCloth, { once: true });
    this.el.addEventListener('object3dset', initCloth);
  },
  tick: function (time) {
    if (!this.clothReady || !this.clothGeo) return;
    var w = window.resortWindMultiplier || 1.0;
    var t = (time || 0) * 0.001 * (2.6 + w * 1.4) + this.phase;
    var arr = this.clothGeo.attributes.position.array;
    var base = this.basePos;
    var halfW = this.clothWidth * 0.5;
    for (var i = 0; i < arr.length; i += 3) {
      var bx = base[i];
      var by = base[i + 1];
      // Pin fraction: 0 at flagpole edge, 1 at free trailing tip
      var u = Math.max(0.0, Math.min(1.0, (bx + halfW) / Math.max(0.01, this.clothWidth)));
      var amp = u * (0.08 + 0.06 * Math.min(w, 2.2));
      var wave1 = Math.sin(u * 5.2 - t + by * 1.6) * amp;
      var wave2 = Math.cos(u * 10.5 - t * 1.7 + by * 2.8) * amp * 0.28;
      var sag = -u * u * (w > 1.3 ? 0.015 : 0.065);
      arr[i + 1] = by + sag;
      arr[i + 2] = wave1 + wave2;
    }
    this.clothGeo.attributes.position.needsUpdate = true;
    this.clothGeo.computeVertexNormals();
  }
});

// 20. Procedural wooden staircase connecting ground to elevated platforms
AFRAME.registerComponent('wood-stairs', {
  schema: {
    steps: { type: 'number', default: 14 },
    width: { type: 'number', default: 1.8 },
    rise: { type: 'number', default: 4.0 },
    run: { type: 'number', default: 5.2 }
  },
  init: function () {
    var group = new THREE.Group();
    var mat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.8 });
    var railMat = new THREE.MeshStandardMaterial({ color: '#8f6c3e', roughness: 0.95 });
    var stepH = this.data.rise / this.data.steps;
    var stepD = this.data.run / this.data.steps;
    for (var i = 0; i < this.data.steps; i++) {
      var tread = new THREE.Mesh(new THREE.BoxGeometry(this.data.width, 0.08, stepD + 0.06), mat);
      tread.position.set(0, (i + 0.5) * stepH, i * stepD);
      tread.castShadow = true;
      tread.receiveShadow = true;
      group.add(tread);
    }
    var length = Math.sqrt(this.data.rise * this.data.rise + this.data.run * this.data.run);
    var slope = Math.atan2(this.data.rise, this.data.run);
    [-this.data.width / 2, this.data.width / 2].forEach(function (rx) {
      var stringer = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, length), mat);
      stringer.position.set(rx, this.data.rise / 2, this.data.run / 2);
      stringer.rotation.x = -slope;
      group.add(stringer);

      var rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, length), railMat);
      rail.position.set(rx, this.data.rise / 2 + 0.92, this.data.run / 2);
      rail.rotation.x = -slope;
      group.add(rail);
      [0.05, 0.5, 0.95].forEach(function (f) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.96, 0.07), mat);
        post.position.set(rx, f * this.data.rise + 0.45, f * this.data.run);
        group.add(post);
      }, this);
    }, this);
    this.el.setObject3D('mesh', group);
  }
});

// 21. Realistic multi-stream parabolic water fountain (replaces floating balls!)

// 22. World-space solid wall, building, pool & island collision
// Placed directly on <a-camera> so it ALWAYS catches wasd-controls movement!
// Automatically disables above y = 8m so Aerial View stays completely free.
AFRAME.registerComponent('player-collision', {
  schema: {
    radius: { type: 'number', default: 0.45 }
  },
  init: function () {
    // [minX, maxX, minZ, maxZ] world-space solid boxes
    this.obstacles = [
      // Entrance Arch columns & perimeter walls (center archway WIDE OPEN: -3.6 to +3.6)
      [-6.0, -3.6, 26.8, 29.2],
      [3.6, 6.0, 26.8, 29.2],
      [-22.2, -5.8, 27.5, 28.5],
      [5.8, 22.2, 27.5, 28.5],

      // Reception side walls, glass curtain, back wall, check-in desk & 3 sofas
      [-7.75, -6.65, 9.4, 18.6],
      [6.65, 7.75, 9.4, 18.6],
      [-6.8, -2.25, 18.0, 18.65],
      [2.25, 6.8, 18.0, 18.65],
      [-6.8, -2.05, 9.35, 10.0],
      [2.05, 6.8, 9.35, 10.0],
      [-5.8, -1.8, 13.2, 14.4],
      [2.6, 5.8, 13.8, 15.6],
      [-1.95, -0.45, 15.05, 16.55], // Reception brass luggage cart & suitcases!

      

      // Expanded Savanna Restaurant kitchen/bar wing + serving bar + ALL 6 dining tables + pillars!
      [22.4, 27.0, -8.2, 4.2],     // Kitchen block
      [21.6, 22.5, -7.0, 3.0],     // Long serving bar counter
      // 6 Dining table sets (center 18.5, -2.0 -> offsets (-5.2, -0.8) x (-3.9, 0, +3.9))
      [12.3, 14.3, -6.9, -4.9], [12.3, 14.3, -3.0, -1.0], [12.3, 14.3, 0.9, 2.9],
      [16.7, 18.7, -6.9, -4.9], [16.7, 18.7, -3.0, -1.0], [16.7, 18.7, 0.9, 2.9],
      // 5 Terrace support pillars
      [10.4, 11.0, -8.5, -7.9], [10.4, 11.0, -2.3, -1.7], [10.4, 11.0, 3.9, 4.5],
      [21.7, 22.3, -8.5, -7.9], [21.7, 22.3, 3.9, 4.5],

      // Expanded Grand Event Centre perimeter walls (25m x 22m; wide-open front aisle!)
      [-41.6, -40.7, -36.2, -13.8], // Back wall
      [-41.6, -17.0, -36.2, -35.2], // North wall
      [-41.6, -17.0, -14.8, -13.8], // South wall
      [-17.8, -17.0, -36.2, -26.9], // Front north of doors
      [-17.8, -17.0, -23.1, -13.8], // Front south of doors
      [-40.8, -35.8, -33.2, -16.8], // Elevated stage
      [-33.8, -19.8, -34.2, -27.0], // North seating bank
      [-33.8, -19.8, -23.0, -15.8], // South seating bank

      // Expanded Fitness Pavilion / Gym (shifted NE to center 23.8, -28.2; ZERO overlap with court!)
      [28.0, 28.4, -31.9, -24.5],   // Back east wall
      [19.4, 28.4, -31.9, -31.55],  // North wall
      [19.4, 28.4, -24.85, -24.5],  // South wall
      [19.4, 19.8, -31.9, -29.05],  // Front west wall north of door
      [19.4, 19.8, -27.35, -24.5],  // Front west wall south of door

      // Nsu Bar kiosk counter
      [4.2, 8.2, -19.6, -15.6],

      // Maintenance zone barricades
      [12.0, 14.5, -14.9, -13.4],

      // SOLID VEHICLE COLLIDERS (cannot walk through ANY vehicle!)
      [-2.8, 2.8, 44.4, 50.0],      // Resort Helicopter (centered at foot of entrance spine!)
      [9.7, 11.9, 15.8, 18.6],      // Reception Golf Cart
      [-4.6, -3.0, -57.2, -53.2]    // Coastal Kayak on beach
    ];

    this.treeColliders = [];
    this.treesScanned = false;
    this.curWorld = new THREE.Vector3();
    this.lastSafeWorld = new THREE.Vector3();
    this.hasSafe = false;
    this.scanAttempts = 0;
  },
  scanTrees: function () {
    if (this.treesScanned || this.scanAttempts > 30 || !this.el.sceneEl || !this.el.sceneEl.object3D) return;
    this.scanAttempts++;
    var root = this.el.sceneEl.object3D;
    root.updateMatrixWorld(true);
    var wp = new THREE.Vector3();
    var ws = new THREE.Vector3();
    var list = [];
    var tmpBox = new THREE.Box3();
    root.traverse(function (node) {
      if (node.userData && node.userData.isTreeTrunk) {
        node.getWorldPosition(wp);
        node.getWorldScale(ws);
        list.push({ x: wp.x, z: wp.z, r: (node.userData.trunkRadius || 0.35) * Math.max(ws.x, ws.z) });
        return;
      }
      // Auto-register EVERY grounded vertical pole, flagpole, signpost, lamp post & support pillar!
      if (node.isMesh && node.geometry && node.geometry.type === 'CylinderGeometry') {
        var gp = node.geometry.parameters || {};
        var rad = Math.max(gp.radiusTop || 0, gp.radiusBottom || 0);
        var hgt = gp.height || 0;
        if (rad >= 0.045 && rad <= 0.55 && hgt >= 0.72) {
          tmpBox.setFromObject(node);
          // Only ground-anchored poles (skip elevated railings, table legs, lamps, roof trims)
          if (tmpBox.min.y < 0.9 && tmpBox.max.y > 0.7) {
            node.getWorldPosition(wp);
            node.getWorldScale(ws);
            var wr = Math.max(0.14, rad * Math.max(ws.x, ws.z));
            // Skip tiny interior furniture legs right inside restaurant/chalets or lighthouse water reef
            if (wp.z > -76 && wp.z < 64 && Math.abs(wp.x) < 58) {
              list.push({ x: wp.x, z: wp.z, r: wr });
            }
          }
        }
      }
    });
    if (list.length > 0) {
      this.treeColliders = list;
      this.treesScanned = true;
    }
  },
  isBlocked: function (x, z) {
    var r = this.data.radius;
    var ds = window.doorOpenState || {};
    var dynDoors = [
      { id: 'rec-slide-l-group', box: [-2.25, 2.25, 18.0, 18.65] },
      { id: 'gym-swing-door', box: [19.35, 19.95, -29.05, -27.35] },
    ];
    for (var d = 0; d < dynDoors.length; d++) {
      if (!ds[dynDoors[d].id]) {
        var db = dynDoors[d].box;
        if (x + r > db[0] && x - r < db[1] && z + r > db[2] && z - r < db[3]) return true;
      }
    }
    for (var i = 0; i < this.obstacles.length; i++) {
      var b = this.obstacles[i];
      if (x + r > b[0] && x - r < b[1] && z + r > b[2] && z - r < b[3]) return true;
    }
    // Oval Lagoon Pool water basin
    var px = x / 5.7, pz = (z + 15) / 3.9;
    if (px * px + pz * pz < 1.0) return true;
    // Tree trunks
    if (this.treeColliders.length) {
      for (var t = 0; t < this.treeColliders.length; t++) {
        var tc = this.treeColliders[t];
        var dx = x - tc.x, dz = z - tc.z;
        var md = r + tc.r;
        if (dx * dx + dz * dz < md * md) return true;
      }
    }
    // Prevent walking through steep Highland mountain ridges (lower grass slopes remain climbable!)
    if (window.getSankofaHighlandHeight && window.getSankofaHighlandHeight(x, z) > 1.75) {
      return true;
    }
    // Island shoreline boundary (pier walkable!)
    var onPier = Math.abs(x) < 1.45 && z < -42 && z > -74.5;
    if (!onPier) {
      var ix = x / 62, iz = (z + 4) / 68;
      if (ix * ix + iz * iz > 1.0) return true;
    }
    return false;
  },
  tick: function () {
    var obj = this.el.object3D;
    var parent = obj.parent;
    if (!parent) return;
    if (!this.treesScanned) this.scanTrees();
    obj.getWorldPosition(this.curWorld);

    if (!this.hasSafe || this.curWorld.y > 8) {
      this.lastSafeWorld.copy(this.curWorld);
      this.hasSafe = true;
      return;
    }

    var wx = this.curWorld.x, wz = this.curWorld.z;
    var targetRigY = null;

    // 1. FULL EXTENDED CANOPY WALKWAY (North stairs + E-W bridge + 29m N-S skywalk + South deck + South stairs!)
    if (wx > 16.2 && wx < 18.8 && wz > -38.0 && wz < -32.0) {
      targetRigY = Math.max(0, Math.min(1, (-32.4 - wz) / 5.4)) * 4.05;
    } else if (wx > 15.8 && wx < 36.2 && wz > -40.8 && wz < -37.2 && parent.position.y > 1.5) {
      targetRigY = 4.05;
    } else if (wx > 33.1 && wx < 36.0 && wz >= -39.0 && wz <= -7.2 && parent.position.y > 1.5) {
      targetRigY = 4.05;
    } else if (wx > 32.4 && wx < 36.8 && wz > -10.2 && wz < -6.2 && parent.position.y > 1.5) {
      targetRigY = 4.05;
    } else if (wx >= 27.5 && wx <= 33.0 && wz > -9.6 && wz < -6.8) {
      // Smooth turned South Exit Staircase (flush to West edge of observation deck!)
      targetRigY = Math.max(0, Math.min(1, (wx - 27.7) / 5.2)) * 4.05;
    } else if (Math.abs(wx) < 1.55 && wz <= -52.5 && wz >= -76.5) {
      // Smooth ramp & timber pier deck elevation (no walking through pier!)
      if (wz > -56.5) targetRigY = Math.max(0, Math.min(1, (-52.5 - wz) / 4.0)) * 0.65;
      else targetRigY = 0.65;
    // 2. ALL 5 GUEST CHALETS (stairs + elevated teak decks at y = 1.49!)
    } else if (wx > -14.95 && wx < -13.05 && wz > -7.75 && wz < -5.85) {
      targetRigY = Math.max(0, Math.min(1, (-13.25 - wx) / 1.6)) * 1.49;
    } else if (wx > -21.2 && wx < -14.8 && wz > -9.4 && wz < -4.2) {
      targetRigY = 1.49;
    } else if (wx > -14.95 && wx < -13.05 && wz > 1.85 && wz < 3.75) {
      targetRigY = Math.max(0, Math.min(1, (-13.25 - wx) / 1.6)) * 1.49;
    } else if (wx > -21.2 && wx < -14.8 && wz > 0.2 && wz < 5.4) {
      targetRigY = 1.49;
    } else if (wx > -26.45 && wx < -24.55 && wz > 9.55 && wz < 11.45) {
      targetRigY = Math.max(0, Math.min(1, (-24.75 - wx) / 1.6)) * 1.49;
    } else if (wx > -32.7 && wx < -26.3 && wz > 7.9 && wz < 13.1) {
      targetRigY = 1.49;
    } else if (wx > -26.45 && wx < -24.55 && wz > -0.45 && wz < 1.45) {
      targetRigY = Math.max(0, Math.min(1, (-24.75 - wx) / 1.6)) * 1.49;
    } else if (wx > -32.7 && wx < -26.3 && wz > -2.1 && wz < 3.1) {
      targetRigY = 1.49;
    } else if (wx > -15.95 && wx < -14.05 && wz > 11.55 && wz < 13.45) {
      targetRigY = Math.max(0, Math.min(1, (-14.25 - wx) / 1.6)) * 1.49;
    } else if (wx > -22.2 && wx < -15.8 && wz > 9.9 && wz < 15.1) {
      targetRigY = 1.49;
    // 3. SAVANNA RESTAURANT ELEVATED SLATE TERRACE (top surface y = 0.48!)
    } else if (wx > 9.35 && wx < 27.65 && wz > -9.95 && wz < 5.95) {
      targetRigY = 0.48;
    // 4. CLIMBABLE LOWER HIGHLAND SLOPES (prevents walking inside mountain skirts!)
    } else if (window.getSankofaHighlandHeight && window.getSankofaHighlandHeight(wx, wz) > 0.04) {
      targetRigY = Math.min(1.75, window.getSankofaHighlandHeight(wx, wz));
    } else if (parent.position.y > 0.05 && parent.position.y < 6.0) {
      targetRigY = 0;
    }
    if (targetRigY !== null) {
      parent.position.y += (targetRigY - parent.position.y) * 0.24;
    }

    if (this.curWorld.distanceTo(this.lastSafeWorld) > 6.0) {
      this.lastSafeWorld.copy(this.curWorld);
      return;
    }
    if (!this.isBlocked(this.curWorld.x, this.curWorld.z)) {
      this.lastSafeWorld.copy(this.curWorld);
      return;
    }
    var curX = this.curWorld.x, curZ = this.curWorld.z;
    var safeX = this.lastSafeWorld.x, safeZ = this.lastSafeWorld.z;
    if (!this.isBlocked(curX, safeZ)) {
      parent.position.z += (safeZ - curZ);
      this.lastSafeWorld.set(curX, this.curWorld.y, safeZ);
    } else if (!this.isBlocked(safeX, curZ)) {
      parent.position.x += (safeX - curX);
      this.lastSafeWorld.set(safeX, this.curWorld.y, curZ);
    } else {
      parent.position.x += (safeX - curX);
      parent.position.z += (safeZ - curZ);
    }
  }
});

AFRAME.registerComponent('island-boat', {
  schema: {
    hullColor: { type: 'string', default: '#f6f7f8' },
    accentColor: { type: 'string', default: '#162f4a' },
    stripeColor: { type: 'string', default: '#d4a437' }
  },
  init: function () {
    var g = new THREE.Group();
    var whiteMat = new THREE.MeshStandardMaterial({ color: this.data.hullColor, roughness: 0.22, metalness: 0.08 });
    var navyMat = new THREE.MeshStandardMaterial({ color: this.data.accentColor, roughness: 0.28, metalness: 0.18 });
    var goldMat = new THREE.MeshStandardMaterial({ color: this.data.stripeColor, roughness: 0.25, metalness: 0.82 });
    var teakMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/teak.jpg', 2, 2), roughness: 0.65 });
    var glassMat = new THREE.MeshStandardMaterial({ color: '#17384c', roughness: 0.06, metalness: 0.82, transparent: true, opacity: 0.78 });
    var steelMat = new THREE.MeshStandardMaterial({ color: '#cfd6dc', roughness: 0.2, metalness: 0.9 });
    var darkMat = new THREE.MeshStandardMaterial({ color: '#222629', roughness: 0.45, metalness: 0.6 });

    // Sculpted flared cruiser hull using ExtrudeGeometry
    var shape = new THREE.Shape();
    shape.moveTo(-1.35, -3.4);
    shape.lineTo(1.35, -3.4);
    shape.lineTo(1.48, -0.6);
    shape.quadraticCurveTo(1.32, 2.2, 0, 3.6);
    shape.quadraticCurveTo(-1.32, 2.2, -1.48, -0.6);
    shape.closePath();

    var hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.92, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 2 });
    hullGeo.rotateX(-Math.PI / 2);
    var hull = new THREE.Mesh(hullGeo, navyMat);
    hull.position.y = 0.0;
    hull.castShadow = true;
    g.add(hull);

    // Gold waterline stripe & white upper gunwale trim
    var stripeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
    stripeGeo.rotateX(-Math.PI / 2);
    var stripe = new THREE.Mesh(stripeGeo, goldMat);
    stripe.scale.set(1.015, 1, 1.01);
    stripe.position.y = 0.72;
    g.add(stripe);

    // Teak aft sun deck inside cockpit
    var deck = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.08, 3.6), teakMat);
    deck.position.set(0, 1.02, 1.2);
    g.add(deck);

    // White forward cabin superstructure
    var cabin = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.85, 2.8), whiteMat);
    cabin.position.set(0, 1.38, -0.55);
    cabin.castShadow = true;
    g.add(cabin);

    // Wraparound tinted windshield + steel mullions
    var ws = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.56, 0.12), glassMat);
    ws.position.set(0, 1.72, 0.82);
    ws.rotation.x = -0.38;
    g.add(ws);
    [-1.12, 1.12].forEach(function (sx) {
      var sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 1.85), glassMat);
      sideWin.position.set(sx, 1.50, -0.55);
      g.add(sideWin);
    });

    // Hardtop flybridge roof & radar arch
    var roof = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.10, 2.65), whiteMat);
    roof.position.set(0, 2.02, -0.2);
    g.add(roof);
    var arch = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.06, 8, 20, Math.PI), whiteMat);
    arch.position.set(0, 2.02, -0.95);
    g.add(arch);
    var mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff8d4' }));
    mastLight.position.set(0, 3.12, -0.95);
    g.add(mastLight);

    // Stainless steel bow safety rails
    [-0.95, 0.95].forEach(function (rx) {
      var rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.5, 8), steelMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(rx, 1.32, -2.05);
      rail.rotation.z = rx > 0 ? -0.18 : 0.18;
      g.add(rail);
    });

    // Rear swim platform + twin outboard motors
    var swim = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 0.68), teakMat);
    swim.position.set(0, 0.34, 3.62);
    g.add(swim);
    [-0.58, 0.58].forEach(function (mx) {
      var motor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.68, 0.46), darkMat);
      motor.position.set(mx, 0.72, 3.65);
      g.add(motor);
      var shaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.22), darkMat);
      shaft.position.set(mx, 0.22, 3.68);
      g.add(shaft);
    });

    // Cockpit lounge bench seating
    var bench = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.38, 0.65), new THREE.MeshStandardMaterial({ color: '#ede7da', roughness: 0.85 }));
    bench.position.set(0, 1.24, 2.45);
    g.add(bench);

    // v21 Realism Upgrades: lifebuoy, radar dome & port/starboard nav lights
    var buoy = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.065, 8, 16),
      new THREE.MeshStandardMaterial({ color: '#e6512c', roughness: 0.55 })
    );
    buoy.position.set(1.22, 1.15, -1.6);
    buoy.rotation.y = Math.PI / 2;
    g.add(buoy);
    var radarDome = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.22, 14), whiteMat);
    radarDome.position.set(0, 2.55, 0.15);
    g.add(radarDome);
    var bPort = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
    bPort.position.set(-1.38, 1.12, 1.25);
    g.add(bPort);
    var bStbd = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshBasicMaterial({ color: '#34c759' }));
    bStbd.position.set(1.38, 1.12, 1.25);
    g.add(bStbd);
    // Stainless steel swim boarding ladder at stern
    [-0.25, 0.25].forEach(function (lx) {
      var rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), steelMat);
      rail.position.set(lx, 0.42, -3.52);
      g.add(rail);
    });
    this.el.setObject3D('mesh', g);
  }
});
 // 24. Realistic Multi-Particle Animated Campfire (logs, stones, rising embers & smoke!)
AFRAME.registerComponent('real-campfire', {
  init: function () {
    var g = new THREE.Group();
    var stoneMat = new THREE.MeshStandardMaterial({ color: '#474540', roughness: 0.96 });
    var logMat = new THREE.MeshStandardMaterial({ color: '#332013', roughness: 0.95 });
    var emberMat = new THREE.MeshBasicMaterial({ color: '#ff4800' });

    // Circle of rough natural campfire stones
    for (var s = 0; s < 10; s++) {
      var a = (s / 10) * Math.PI * 2;
      var st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2 + (s % 2) * 0.05, 0), stoneMat);
      st.position.set(Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85);
      st.scale.set(1.2, 0.75, 1.0);
      g.add(st);
    }

    // Glowing coal bed + crossed charred logs
    var coals = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.09, 12), emberMat);
    coals.position.y = 0.06;
    g.add(coals);

    for (var l = 0; l < 5; l++) {
      var la = (l / 5) * Math.PI * 2;
      var log = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.15, 7), logMat);
      log.position.set(Math.cos(la) * 0.2, 0.22, Math.sin(la) * 0.2);
      log.rotation.set(0.65 * Math.sin(la), 0, -0.65 * Math.cos(la));
      g.add(log);
    }

    // Animated rising flame tongues & sparks (additive blended for hot glowing core!)
    this.flames = [];
    var colors = ['#fff2a6', '#ffb638', '#ff6a14', '#e03400'];
    var geo = new THREE.SphereGeometry(0.18, 6, 6);
    for (var i = 0; i < 26; i++) {
      var mat = new THREE.MeshBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      var m = new THREE.Mesh(geo, mat);
      g.add(m);
      this.flames.push({
        mesh: m,
        mat: mat,
        phase: Math.random(),
        speed: 0.85 + Math.random() * 0.75,
        rad: Math.random() * 0.28,
        angle: Math.random() * Math.PI * 2,
        maxH: 0.95 + Math.random() * 0.65
      });
    }

    // Subtle rising smoke wisps
    this.smokes = [];
    var sGeo = new THREE.SphereGeometry(0.24, 6, 6);
    for (var k = 0; k < 6; k++) {
      var sMat = new THREE.MeshBasicMaterial({ color: '#8f8b86', transparent: true, opacity: 0.16, depthWrite: false });
      var sm = new THREE.Mesh(sGeo, sMat);
      g.add(sm);
      this.smokes.push({ mesh: sm, mat: sMat, phase: k / 6 });
    }

    this.el.setObject3D('mesh', g);
  },
  tick: function (time) {
    var t = time / 1000;
    var w = window.resortWindMultiplier || 1.0;
    var leanX = w > 1.5 ? 0.42 : 0.05;
    for (var i = 0; i < this.flames.length; i++) {
      var f = this.flames[i];
      var u = (t * f.speed + f.phase) % 1.0;
      var sc = (1.0 - u * 0.72) * (0.7 + (i % 3) * 0.18);
      f.mesh.position.set(
        Math.cos(f.angle) * f.rad * (1.0 - u * 0.4) + Math.sin(t * 9 + i) * 0.05 + u * leanX,
        0.16 + u * f.maxH,
        Math.sin(f.angle) * f.rad * (1.0 - u * 0.4)
      );
      f.mesh.scale.set(sc * 0.8, sc * 1.45, sc * 0.8);
      f.mat.opacity = (1.0 - u) * 0.82;
    }
    for (var k = 0; k < this.smokes.length; k++) {
      var sm = this.smokes[k];
      var su = (t * 0.28 + sm.phase) % 1.0;
      sm.mesh.position.set(su * (0.6 + leanX * 2.4), 1.15 + su * 2.4, Math.sin(t + k) * 0.18);
      var ssc = 0.7 + su * 1.8;
      sm.mesh.scale.set(ssc, ssc, ssc);
      sm.mat.opacity = (1.0 - su) * 0.16;
    }
  }
});

// 25. Sculpted Private Resort Helicopter with spinning main & tail rotors
AFRAME.registerComponent('resort-helicopter', {
  init: function () {
    var g = new THREE.Group();
    var bodyMat = new THREE.MeshStandardMaterial({ color: '#13283d', roughness: 0.24, metalness: 0.58 });
    var cowlMat = new THREE.MeshStandardMaterial({ color: '#1f364d', roughness: 0.28, metalness: 0.52 });
    var stripeMat = new THREE.MeshStandardMaterial({ color: '#d4a437', roughness: 0.25, metalness: 0.82 });
    var glassMat = new THREE.MeshStandardMaterial({ color: '#143042', roughness: 0.05, metalness: 0.88, transparent: true, opacity: 0.84 });
    var metalMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.32, metalness: 0.78 });
    var chromeMat = new THREE.MeshStandardMaterial({ color: '#bfc7cf', roughness: 0.2, metalness: 0.9 });

    // Sculpted aerodynamic cabin fuselage
    var fuse = new THREE.Mesh(new THREE.SphereGeometry(1.18, 18, 14), bodyMat);
    fuse.scale.set(0.96, 0.84, 2.05);
    fuse.position.set(0, 1.48, 0.2);
    fuse.castShadow = true;
    g.add(fuse);

    // Tapered nose cone & panoramic wraparound cockpit windshield
    var nose = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 12), glassMat);
    nose.scale.set(0.94, 0.78, 1.32);
    nose.position.set(0, 1.50, -1.32);
    g.add(nose);
    // Windshield center divider mullion
    var wsBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.98, 0.14), metalMat);
    wsBar.position.set(0, 1.72, -1.96);
    wsBar.rotation.x = 0.55;
    g.add(wsBar);

    // Side recessed tinted cabin windows
    [-1.08, 1.08].forEach(function (wx) {
      [-0.45, 0.65].forEach(function (wz) {
        var win = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.82), glassMat);
        win.position.set(wx, 1.62, wz);
        g.add(win);
      });
    });

    // Twin-engine upper cowling fairing & exhaust ports
    var cowl = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.56, 2.35), cowlMat);
    cowl.position.set(0, 2.28, 0.45);
    cowl.castShadow = true;
    g.add(cowl);
    [-0.42, 0.42].forEach(function (ex) {
      var exh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.55, 10), metalMat);
      exh.rotation.x = Math.PI / 2;
      exh.position.set(ex, 2.32, 1.68);
      g.add(exh);
    });

    // Gold luxury livery stripe
    var stripe = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 2.75), stripeMat);
    stripe.position.set(0, 1.32, 0.28);
    g.add(stripe);

    // Navigation lights (red port, green starboard) & glowing strobe beacon on tail fin
    var redNav = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
    redNav.position.set(-1.14, 1.35, -0.35);
    g.add(redNav);
    var grnNav = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), new THREE.MeshBasicMaterial({ color: '#34c759' }));
    grnNav.position.set(1.14, 1.35, -0.35);
    g.add(grnNav);

    // Tapered tail boom
    var boom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 4.35, 12), bodyMat);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(0, 1.72, 3.65);
    boom.castShadow = true;
    g.add(boom);

    // Horizontal tail stabilizer with twin endplates
    var stab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.58), bodyMat);
    stab.position.set(0, 1.72, 4.35);
    g.add(stab);
    [-1.2, 1.2].forEach(function (epx) {
      var ep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.44), stripeMat);
      ep.position.set(epx, 1.78, 4.35);
      g.add(ep);
    });

    // Swept vertical tail fin + Fenestron shrouded tail rotor ring
    var fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 0.96), bodyMat);
    fin.position.set(0, 2.25, 5.55);
    fin.rotation.x = -0.26;
    g.add(fin);
    var shroud = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 10, 22), bodyMat);
    shroud.rotation.y = Math.PI / 2;
    shroud.position.set(0, 2.15, 5.52);
    g.add(shroud);
    var strobe = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5233' }));
    strobe.position.set(0, 3.12, 5.82);
    g.add(strobe);

    // Curved tubular landing skids with upturned front tips & cross-tubes
    [-1.08, 1.08].forEach(function (sx) {
      var skid = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 4.2, 10), metalMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.14, 0.2);
      g.add(skid);
      var toe = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.075, 0.55, 10), metalMat);
      toe.position.set(sx, 0.28, -2.02);
      toe.rotation.x = -0.65;
      g.add(toe);
      [-0.85, 1.1].forEach(function (sz) {
        var strut = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 1.05, 8), chromeMat);
        strut.position.set(sx * 0.80, 0.62, sz);
        strut.rotation.z = sx > 0 ? 0.36 : -0.36;
        g.add(strut);
      });
    });

    // Main Rotor Mast, Swashplate Hub & 4 Tapered Composite Blades
    this.mainRotor = new THREE.Group();
    this.mainRotor.position.set(0, 2.74, 0.32);
    var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.52, 12), chromeMat);
    mast.position.y = -0.18;
    this.mainRotor.add(mast);
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.18, 12), metalMat);
    this.mainRotor.add(hub);
    for (var b = 0; b < 4; b++) {
      var bladeWrap = new THREE.Group();
      bladeWrap.rotation.y = (b * Math.PI) / 2;
      var blade = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.035, 0.24), metalMat);
      blade.position.x = 1.98;
      bladeWrap.add(blade);
      var tip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.038, 0.24), stripeMat);
      tip.position.x = 3.76;
      bladeWrap.add(tip);
      this.mainRotor.add(bladeWrap);
    }
    g.add(this.mainRotor);

    // Shrouded Tail Rotor (4-blade Fenestron style)
    this.tailRotor = new THREE.Group();
    this.tailRotor.position.set(0.06, 2.15, 5.52);
    for (var tb = 0; tb < 4; tb++) {
      var tbl = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.12, 0.11), stripeMat);
      tbl.rotation.x = (tb * Math.PI) / 4;
      this.tailRotor.add(tbl);
    }
    g.add(this.tailRotor);

    // v21 Realism Upgrades: searchlight, nav strobes, twin turbine intakes, tail stabilizer & step bars
    var searchLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.08, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff8d6 })
    );
    searchLens.rotation.x = Math.PI / 2.4;
    searchLens.position.set(0, 0.96, -1.92);
    g.add(searchLens);

    var redNav = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }));
    redNav.position.set(-1.32, 1.38, -0.2);
    g.add(redNav);
    var greenNav = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshBasicMaterial({ color: 0x34c759 }));
    greenNav.position.set(1.32, 1.38, -0.2);
    g.add(greenNav);
    var whiteStrobe = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    whiteStrobe.position.set(0, 2.72, 5.18);
    g.add(whiteStrobe);

    // Side boarding step bars
    [-1.22, 1.22].forEach(function (sx) {
      var stepBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 1.4), chromeMat);
      stepBar.position.set(sx, 0.68, -0.15);
      g.add(stepBar);
      // Twin turbine intake pods
      var intake = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.95, 12), cowlMat);
      intake.rotation.x = Math.PI / 2;
      intake.position.set(sx * 0.56, 2.28, 0.35);
      g.add(intake);
      var exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.42, 10), metalMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(sx * 0.56, 2.28, 1.05);
      g.add(exhaust);
    });

    // Horizontal stabilizer winglet endplates
    [-1.08, 1.08].forEach(function (wx) {
      var winglet = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.48), bodyMat);
      winglet.position.set(wx, 1.72, 4.18);
      g.add(winglet);
    });

    this.el.setObject3D('mesh', g);
  },
  tick: function (time, delta) {
    var dt = delta / 1000;
    var wm = window.resortWindMultiplier || 1.0;
    if (this.mainRotor) this.mainRotor.rotation.y += dt * (1.8 + wm * 3.8);
    if (this.tailRotor) this.tailRotor.rotation.x += dt * (7.5 + wm * 8.5);
  }
});
 // 26. Realistic Potted Tropical Planter (ceramic/slate pot, rim, soil, branching stems & leaf_cluster foliage)
AFRAME.registerComponent('realistic-planter', {
  schema: {
    potColor: { type: 'string', default: '#484f54' },
    scale: { type: 'number', default: 1.0 }
  },
  init: function () {
    var g = new THREE.Group();
    var sc = this.data.scale;
    var potMat = new THREE.MeshStandardMaterial({
      color: this.data.potColor,
      roughness: 0.72,
      metalness: 0.08
    });
    var soilMat = new THREE.MeshStandardMaterial({ color: '#3b2b1e', roughness: 0.96 });
    var stemMat = new THREE.MeshStandardMaterial({ color: '#4d3a24', roughness: 0.92 });
    var leafTex = getResortTex('assets/textures/leaf_cluster.png', 1, 1);

    // Tapered architectural planter pot grounded at y = 0
    var pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * sc, 0.32 * sc, 0.68 * sc, 16), potMat);
    pot.position.y = 0.34 * sc;
    pot.castShadow = true;
    pot.receiveShadow = true;
    g.add(pot);

    // Molded upper rim lip
    var rim = new THREE.Mesh(new THREE.TorusGeometry(0.415 * sc, 0.042 * sc, 8, 20), potMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.68 * sc;
    g.add(rim);

    // Dark soil bed recessed inside the rim
    var soil = new THREE.Mesh(new THREE.CylinderGeometry(0.38 * sc, 0.38 * sc, 0.06 * sc, 14), soilMat);
    soil.position.y = 0.64 * sc;
    g.add(soil);

    // Multi-stem potted tropical palm / foliage fronds
    var leafTints = [0x2d6b2e, 0x3b7e34, 0x265a28, 0x488d3a];
    var cardGeo = new THREE.PlaneGeometry(0.68 * sc, 0.54 * sc);
    for (var i = 0; i < 6; i++) {
      var ang = (i / 6) * Math.PI * 2 + 0.25;
      var stemH = (0.48 + (i % 3) * 0.14) * sc;
      var lean = 0.36 + (i % 2) * 0.18;

      var stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016 * sc, 0.028 * sc, stemH, 6), stemMat);
      var sx = Math.cos(ang) * 0.14 * sc;
      var sz = Math.sin(ang) * 0.14 * sc;
      stem.position.set(sx, 0.66 * sc + stemH * 0.42, sz);
      stem.rotation.z = -Math.cos(ang) * lean;
      stem.rotation.x = Math.sin(ang) * lean;
      g.add(stem);

      var lMat = new THREE.MeshStandardMaterial({
        map: leafTex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        color: leafTints[i % leafTints.length],
        roughness: 0.85
      });
      var card = new THREE.Mesh(cardGeo, lMat);
      card.position.set(
        Math.cos(ang) * (0.30 + (i % 2) * 0.12) * sc,
        0.72 * sc + stemH * 0.78,
        Math.sin(ang) * (0.30 + (i % 2) * 0.12) * sc
      );
      card.rotation.set(0.35 + (i % 2) * 0.25, -ang + Math.PI / 2, 0.1);
      card.castShadow = true;
      g.add(card);
    }

    // Upright center crown leaf cluster for fullness
    for (var c = 0; c < 3; c++) {
      var cm = new THREE.MeshStandardMaterial({
        map: leafTex,
        alphaTest: 0.42,
        side: THREE.DoubleSide,
        color: leafTints[(c + 1) % leafTints.length],
        roughness: 0.85
      });
      var top = new THREE.Mesh(new THREE.PlaneGeometry(0.62 * sc, 0.62 * sc), cm);
      top.position.set(0, 1.18 * sc, 0);
      top.rotation.y = (c * Math.PI) / 3;
      top.castShadow = true;
      g.add(top);
    }

    this.el.setObject3D('mesh', g);
  }
});

// 27. Grounded Hotel Brass Luggage Cart with caster wheels, continuous arch frame & textured suitcases
AFRAME.registerComponent('luggage-cart', {
  init: function () {
    var g = new THREE.Group();
    var brassMat = new THREE.MeshStandardMaterial({ color: '#d4a63a', roughness: 0.22, metalness: 0.86 });
    var teakMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/teak.jpg', 1, 1), roughness: 0.65 });
    var carpetMat = new THREE.MeshStandardMaterial({ color: '#6b1d24', roughness: 0.94 });
    var rubberMat = new THREE.MeshStandardMaterial({ color: '#1b1d1f', roughness: 0.9 });
    var chromeMat = new THREE.MeshStandardMaterial({ color: '#adb4ba', roughness: 0.25, metalness: 0.85 });
    var leatherMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/leather.jpg', 1, 1), roughness: 0.58, metalness: 0.06 });
    var slateCaseMat = new THREE.MeshStandardMaterial({ color: '#2b3b48', roughness: 0.42, metalness: 0.18 });
    var toteMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/fabric_linen.jpg', 1, 1), color: '#d9ccb2', roughness: 0.88 });

    // 4 Grounded swivel caster wheels (touching y = 0!)
    var wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.036, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    [[-0.36, -0.22], [0.36, -0.22], [-0.36, 0.22], [0.36, 0.22]].forEach(function (pos) {
      var w = new THREE.Mesh(wheelGeo, rubberMat);
      w.position.set(pos[0], 0.055, pos[1]);
      g.add(w);
      var fork = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.04), chromeMat);
      fork.position.set(pos[0], 0.105, pos[1]);
      g.add(fork);
    });

    // Teak deck frame + burgundy velvet carpet top + rubber bumper rim
    var deck = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.075, 0.62), teakMat);
    deck.position.set(0, 0.165, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    var carpet = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.02, 0.54), carpetMat);
    carpet.position.set(0, 0.21, 0);
    g.add(carpet);

    var bumperL = new THREE.Mesh(new THREE.BoxGeometry(0.99, 0.035, 0.03), rubberMat);
    bumperL.position.set(0, 0.165, 0.315);
    g.add(bumperL);
    var bumperR = bumperL.clone();
    bumperR.position.z = -0.315;
    g.add(bumperR);

    // Continuous brass arch frame anchored directly into deck sockets (ZERO floating!)
    var postH = 0.72;
    [-0.41, 0.41].forEach(function (px) {
      var socket = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.04, 12), brassMat);
      socket.position.set(px, 0.215, 0);
      g.add(socket);

      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, postH, 12), brassMat);
      post.position.set(px, 0.215 + postH / 2, 0);
      post.castShadow = true;
      g.add(post);

      // Subtle side brace down to deck edges
      [-0.18, 0.18].forEach(function (bz) {
        var brace = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 8), brassMat);
        brace.position.set(px, 0.34, bz * 0.5);
        brace.rotation.x = bz > 0 ? -0.5 : 0.5;
        g.add(brace);
      });
    });

    // Top semicircular brass arch seamlessly joining top of both vertical posts (y = 0.935)
    var arch = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.026, 10, 28, Math.PI), brassMat);
    arch.position.set(0, 0.935, 0);
    arch.castShadow = true;
    g.add(arch);

    // Decorative finial ball & horizontal garment hanging bar
    var finial = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), brassMat);
    finial.position.set(0, 1.385, 0);
    g.add(finial);
    var hangBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.82, 10), brassMat);
    hangBar.rotation.z = Math.PI / 2;
    hangBar.position.set(0, 0.94, 0);
    g.add(hangBar);

    // Suitcase 1: Vintage textured cognac leather trunk (resting flush on carpet y = 0.22)
    var s1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.26), leatherMat);
    s1.position.set(-0.15, 0.22 + 0.21, 0);
    s1.castShadow = true;
    g.add(s1);
    // Leather straps, brass buckles & handle
    [-0.12, 0.12].forEach(function (sx) {
      var strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.43, 0.27), rubberMat);
      strap.position.set(-0.15 + sx, 0.43, 0);
      g.add(strap);
      var buckle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.05, 0.02), brassMat);
      buckle.position.set(-0.15 + sx, 0.46, 0.14);
      g.add(buckle);
    });
    var h1 = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), brassMat);
    h1.position.set(-0.15, 0.64, 0);
    g.add(h1);

    // Suitcase 2: Ribbed slate hard-shell spinner resting flush on carpet
    var s2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.22), slateCaseMat);
    s2.position.set(0.21, 0.22 + 0.17, 0.04);
    s2.castShadow = true;
    g.add(s2);
    for (var rb = -0.08; rb <= 0.08; rb += 0.08) {
      var rib = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.018, 0.23), chromeMat);
      rib.position.set(0.21, 0.39 + rb, 0.04);
      g.add(rib);
    }
    var h2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.02), chromeMat);
    h2.position.set(0.21, 0.59, 0.04);
    g.add(h2);

    // Small woven weekender carry-on resting flush atop leather trunk
    var tote = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.18), toteMat);
    tote.position.set(-0.15, 0.64 + 0.08, 0);
    tote.rotation.y = 0.18;
    tote.castShadow = true;
    g.add(tote);

    this.el.setObject3D('mesh', g);
  }
});

// 28. Grounded Woven-Linen Lounge Sofa & Legged Teak Coffee Table (zero floating!)
AFRAME.registerComponent('lounge-set', {
  init: function () {
    var g = new THREE.Group();
    var teakMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/teak.jpg', 2, 1), roughness: 0.66 });
    var linenMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/fabric_linen.jpg', 2, 2), roughness: 0.92, metalness: 0.0 });
    var emeraldMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/fabric_linen.jpg', 1, 1), color: '#2b5e4e', roughness: 0.9 });
    var terraMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/fabric_linen.jpg', 1, 1), color: '#b85c38', roughness: 0.9 });
    var glassMat = new THREE.MeshStandardMaterial({ color: '#cce6ec', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.55 });
    var trayMat = new THREE.MeshStandardMaterial({ color: '#dfd6c5', roughness: 0.62 });

    // --- SOFA (grounded at y = 0 on 4 tapered teak legs) ---
    [[-1.26, -0.36], [1.26, -0.36], [-1.26, 0.36], [1.26, 0.36]].forEach(function (lp) {
      var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.18, 8), teakMat);
      leg.position.set(lp[0], 0.09, lp[1]);
      leg.castShadow = true;
      g.add(leg);
    });

    // Teak plinth base
    var base = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.16, 0.94), teakMat);
    base.position.set(0, 0.25, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    // Side wooden armrests
    [-1.34, 1.34].forEach(function (ax) {
      var arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.90), teakMat);
      arm.position.set(ax, 0.52, 0);
      arm.castShadow = true;
      g.add(arm);
      var armPad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.86), linenMat);
      armPad.position.set(ax, 0.74, 0);
      g.add(armPad);
    });

    // Rear teak frame rail
    var rear = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.52, 0.12), teakMat);
    rear.position.set(0, 0.58, -0.41);
    g.add(rear);

    // 3 Individual plump woven-linen seat cushions
    [-0.84, 0, 0.84].forEach(function (cx) {
      var seat = new THREE.Mesh(new THREE.BoxGeometry(0.81, 0.19, 0.80), linenMat);
      seat.position.set(cx, 0.425, 0.05);
      seat.castShadow = true;
      seat.receiveShadow = true;
      g.add(seat);

      // Angled plush backrest cushion
      var back = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.52, 0.18), linenMat);
      back.position.set(cx, 0.74, -0.27);
      back.rotation.x = -0.14;
      back.castShadow = true;
      g.add(back);
    });

    // 4 Textured accent throw pillows
    [
      { x: -1.04, y: 0.66, z: -0.09, ry: 0.42, rz: 0.16, mat: emeraldMat },
      { x: -0.82, y: 0.64, z: -0.12, ry: 0.2, rz: -0.1, mat: terraMat },
      { x: 1.04, y: 0.66, z: -0.09, ry: -0.42, rz: -0.16, mat: emeraldMat },
      { x: 0.82, y: 0.64, z: -0.12, ry: -0.2, rz: 0.1, mat: terraMat }
    ].forEach(function (p) {
      var pil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.11), p.mat);
      pil.position.set(p.x, p.y, p.z);
      pil.rotation.set(-0.18, p.ry, p.rz);
      pil.castShadow = true;
      g.add(pil);
    });

    // --- COFFEE TABLE (grounded firmly at y = 0 on 4 sturdy legs!) ---
    var tz = 1.24;
    [[-0.64, tz - 0.28], [0.64, tz - 0.28], [-0.64, tz + 0.28], [0.64, tz + 0.28]].forEach(function (tp) {
      var tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.38, 8), teakMat);
      tLeg.position.set(tp[0], 0.19, tp[1]);
      tLeg.castShadow = true;
      g.add(tLeg);
    });

    // Lower slatted shelf
    var shelf = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.035, 0.50), teakMat);
    shelf.position.set(0, 0.15, tz);
    g.add(shelf);
    var mag = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.22), emeraldMat);
    mag.position.set(-0.22, 0.178, tz);
    mag.rotation.y = 0.22;
    g.add(mag);

    // Table top
    var top = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.065, 0.72), teakMat);
    top.position.set(0, 0.40, tz);
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);

    // Ceramic serving tray + 2 water glasses
    var tray = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.024, 0.34), trayMat);
    tray.position.set(0.05, 0.445, tz);
    g.add(tray);
    [-0.08, 0.16].forEach(function (gx, gi) {
      var glass = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.13, 12), glassMat);
      glass.position.set(gx, 0.52, tz + (gi === 0 ? -0.04 : 0.05));
      g.add(glass);
    });

    this.el.setObject3D('mesh', g);
  }
});

// 29. Global Wind Sway Engine (visibly bends all tree crowns, branches, bushes & palms!)
AFRAME.registerComponent('resort-wind', {
  tick: function (time) {
    var list = window.resortWindTargets;
    if (!list || !list.length) return;
    var wm = window.resortWindMultiplier || 1.0;
    var t = time * 0.001;
    // Strong gust envelope when Wind: Strong is active
    var gust = wm > 1.5 ? (1.0 + 0.55 * Math.sin(t * 2.1) + 0.35 * Math.sin(t * 4.3)) : 1.0;
    var biasLean = wm > 1.5 ? 0.14 : 0.0;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var wave = Math.sin(t * item.speed * Math.min(wm, 2.2) + item.phase);
      var cross = Math.cos(t * item.speed * 0.8 * Math.min(wm, 2.0) + item.phase * 1.3);
      item.obj.rotation.z = item.baseZ + biasLean + wave * item.amp * wm * gust;
      item.obj.rotation.x = item.baseX + cross * item.amp * 0.55 * wm * gust;
    }
  }
});

// 30. Touch/Proximity & Click Swinging Door (swings open smoothly when you approach or click!)
AFRAME.registerComponent('swing-door', {
  schema: {
    pivotId: { type: 'string' },
    openAngle: { type: 'number', default: 94 },
    triggerRadius: { type: 'number', default: 1.55 },
    autoOpen: { type: 'boolean', default: true },
    outX: { type: 'number', default: 1 },
    outZ: { type: 'number', default: 0 },
    inwardOnly: { type: 'boolean', default: false }
  },
  init: function () {
    this.isOpen = false;
    this.currentDir = 1;
    this.currentAngle = 0;
    this.pivot = null;
    this.camPos = new THREE.Vector3();
    this.doorPos = new THREE.Vector3();
    var self = this;
    if (this.data.pivotId) { window.doorOpenState[this.data.pivotId] = false; }
    this.el.addEventListener('click', function () {
      self.isOpen = !self.isOpen;
      if (self.data.pivotId) { window.doorOpenState[self.data.pivotId] = self.isOpen; }
    });
  },
  tick: function () {
    if (!this.pivot && this.data.pivotId) {
      var pel = document.getElementById(this.data.pivotId);
      if (pel) this.pivot = pel;
    }
    if (!this.pivot) return;
    var cam = this.el.sceneEl && this.el.sceneEl.camera;
    if (this.data.autoOpen && cam) {
      cam.getWorldPosition(this.camPos);
      this.el.object3D.getWorldPosition(this.doorPos);
      var dx = this.camPos.x - this.doorPos.x;
      var dz = this.camPos.z - this.doorPos.z;
      var dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < this.data.triggerRadius) {
        // Check which side of the door the player is on via outward normal dot product:
        // Coming from OUTSIDE (dot >= 0) -> push door INWARD; coming from INSIDE (dot < 0) -> push door OUTWARD!
        if (this.data.inwardOnly) {
          // Always swing strictly INWARD into the room regardless of which side user approaches from
          this.currentDir = 1;
        } else {
          var dot = dx * this.data.outX + dz * this.data.outZ;
          this.currentDir = (dot >= 0) ? -1 : 1;
        }
        this.isOpen = true;
      } else {
        this.isOpen = false;
      }
    }
    var target = this.isOpen ? (this.data.openAngle * this.currentDir) : 0;
    this.currentAngle += (target - this.currentAngle) * 0.16;
    this.pivot.object3D.rotation.y = THREE.Math.degToRad(this.currentAngle);
    if (this.data.pivotId) {
      window.doorOpenState[this.data.pivotId] = Math.abs(this.currentAngle) > 36;
    }
  }
});

// 31. Realistic Plush Auditorium Seating (individual chairs, armrests, headrests & amber aisle lights)
AFRAME.registerComponent('auditorium-seating', {
  init: function () {
    var g = new THREE.Group();
    var velvetMat = new THREE.MeshStandardMaterial({
      map: getResortTex('assets/textures/fabric_linen.jpg', 1, 1),
      color: '#7a1c22',
      roughness: 0.88
    });
    var woodMat = new THREE.MeshStandardMaterial({
      map: getResortTex('assets/textures/teak.jpg', 1, 1),
      roughness: 0.65
    });
    var riserMat = new THREE.MeshStandardMaterial({ color: '#1f1b18', roughness: 0.92 });
    var ledMat = new THREE.MeshBasicMaterial({ color: '#ffcf6e' });

    var rows = 8;
    var seatsPerSide = 8;
    for (var r = 0; r < rows; r++) {
      var rx = 1.6 - r * 1.9;
      var ry = 0.62 + (rows - 1 - r) * 0.20; // back rows sit higher than front rows
      [-1, 1].forEach(function (side) {
        var riserCenterZ = side * 5.65;
        // Wide tiered riser platform
        var riser = new THREE.Mesh(new THREE.BoxGeometry(1.62, ry - 0.50, 7.6), riserMat);
        riser.position.set(rx, 0.50 + (ry - 0.50) / 2, riserCenterZ);
        g.add(riser);

        // Warm amber step edge LED strip along center aisle
        var led = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.035, 0.05), ledMat);
        led.position.set(rx, ry + 0.02, side * 1.85);
        g.add(led);

        for (var s = 0; s < seatsPerSide; s++) {
          var sz = side * (2.35 + s * 0.84);
          var seat = new THREE.Group();
          seat.position.set(rx, ry, sz);
          seat.rotation.y = 0; // Facing stage (-x) directly!

          // Seat cushion
          var cush = new THREE.Mesh(roundedSlab(0.54, 0.14, 0.56, 0.06), velvetMat);
          cush.position.set(-0.08, 0.42, 0);
          seat.add(cush);

          // Angled plush backrest + headrest
          var back = new THREE.Mesh(roundedSlab(0.14, 0.68, 0.54, 0.065), velvetMat);
          back.position.set(0.20, 0.78, 0);
          back.rotation.z = -0.14;
          seat.add(back);

          // Wooden side armrests & stanchions
          [-0.31, 0.31].forEach(function (az) {
            var leg = new THREE.Mesh(roundedSlab(0.46, 0.46, 0.06, 0.02), woodMat);
            leg.position.set(-0.02, 0.23, az);
            seat.add(leg);
            var arm = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.055, 0.09), woodMat);
            arm.position.set(-0.04, 0.58, az);
            seat.add(arm);
          });

          g.add(seat);
        }
      });
    }
    this.el.setObject3D('mesh', instanceRepeats(g));
  }
});

// 32. Realistic Multi-Part Gym Equipment (treadmills, barbell bench, dumbbell rack, exercise ball & yoga mats)
AFRAME.registerComponent('gym-equipment', {
  init: function () {
    var g = new THREE.Group();
    var steelMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.34, metalness: 0.72 });
    var chromeMat = new THREE.MeshStandardMaterial({ color: '#c4ccd2', roughness: 0.2, metalness: 0.9 });
    var beltMat = new THREE.MeshStandardMaterial({ color: '#181a1d', roughness: 0.88 });
    var lineMat = new THREE.MeshBasicMaterial({ color: '#d9dfe3' });
    var screenMat = new THREE.MeshStandardMaterial({ color: '#0f2838', emissive: '#22a6d4', emissiveIntensity: 0.75, roughness: 0.15 });
    var padMat = new THREE.MeshStandardMaterial({ color: '#222427', roughness: 0.58, metalness: 0.08 });
    var ironMat = new THREE.MeshStandardMaterial({ color: '#2e3134', roughness: 0.45, metalness: 0.65 });

    // --- 2 Detailed Treadmills ---
    [-1.25, 0.25].forEach(function (tz) {
      var tm = new THREE.Group();
      tm.position.set(-0.85, 0.33, tz);

      // Base deck & rubber running belt
      var deck = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 0.76), steelMat);
      deck.position.set(0, 0.08, 0);
      deck.castShadow = true;
      tm.add(deck);

      var belt = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.02, 0.52), beltMat);
      belt.position.set(0.1, 0.16, 0);
      tm.add(belt);

      // Side safety rails & belt speed stripe
      [-0.31, 0.31].forEach(function (rz) {
        var rail = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.025, 0.08), chromeMat);
        rail.position.set(0.1, 0.16, rz);
        tm.add(rail);
      });
      var stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.48), lineMat);
      stripe.position.set(0.15, 0.161, 0);
      tm.add(stripe);

      // Front motor hood
      var hood = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.74, 12), steelMat);
      hood.rotation.x = Math.PI / 2;
      hood.position.set(-0.76, 0.16, 0);
      tm.add(hood);

      // Angled twin steel uprights & ergonomic side handlebars
      [-0.32, 0.32].forEach(function (uz) {
        var up = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 1.18, 10), chromeMat);
        up.position.set(-0.72, 0.70, uz);
        up.rotation.z = -0.14;
        tm.add(up);

        var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.58, 10), padMat);
        arm.rotation.z = Math.PI / 2;
        arm.position.set(-0.38, 0.96, uz);
        tm.add(arm);
      });

      // Tilted glowing digital console display
      var consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.68), steelMat);
      consoleBox.position.set(-0.62, 1.24, 0);
      consoleBox.rotation.z = 0.52;
      tm.add(consoleBox);

      var screen = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.19), screenMat);
      screen.rotation.set(0, Math.PI / 2, 0);
      screen.rotation.y = Math.PI / 2;
      screen.position.set(-0.56, 1.29, 0);
      screen.rotation.order = 'YXZ';
      screen.rotation.x = -0.52;
      tm.add(screen);

      g.add(tm);
    });

    // --- Weight Bench + Barbell Rack with Iron Plates ---
    var bw = new THREE.Group();
    bw.position.set(1.25, 0.33, -0.35);

    var bFrame = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.06, 0.12), steelMat);
    bFrame.position.set(0, 0.36, 0);
    bw.add(bFrame);
    [-0.5, 0.5].forEach(function (lx) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.38), steelMat);
      leg.position.set(lx, 0.19, 0);
      bw.add(leg);
    });
    // Stitched leather seat & inclined pad
    var pad = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.09, 0.32), padMat);
    pad.position.set(0.18, 0.43, 0);
    bw.add(pad);
    var headPad = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.28), padMat);
    headPad.position.set(-0.42, 0.48, 0);
    headPad.rotation.z = 0.22;
    bw.add(headPad);

    // Chrome barbell rack uprights
    [-0.46, 0.46].forEach(function (rz) {
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.05, 8), chromeMat);
      post.position.set(-0.55, 0.52, rz);
      bw.add(post);
    });
    // Loaded Chrome Barbell + 4 Iron Weight Plates
    var bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.65, 10), chromeMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(-0.55, 0.98, 0);
    bw.add(bar);
    [-0.72, -0.64, 0.64, 0.72].forEach(function (pz, pi) {
      var pr = (pi === 1 || pi === 2) ? 0.21 : 0.16;
      var plate = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, 0.045, 16), ironMat);
      plate.rotation.x = Math.PI / 2;
      plate.position.set(-0.55, 0.98, pz);
      bw.add(plate);
    });
    g.add(bw);

    // --- 2-Tier Dumbbell Rack with 5 Pairs of Hex Dumbbells ---
    var rack = new THREE.Group();
    rack.position.set(2.35, 0.33, -1.25);
    var rBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 1.56), steelMat);
    rBase.position.y = 0.04;
    rack.add(rBase);
    [-0.68, 0.68].forEach(function (rz) {
      var st = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.76, 0.07), steelMat);
      st.position.set(0, 0.42, rz);
      rack.add(st);
    });
    [0.44, 0.76].forEach(function (ry) {
      var shelf = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 1.44), steelMat);
      shelf.position.set(0, ry, 0);
      rack.add(shelf);
      for (var d = 0; d < 5; d++) {
        var dz = -0.52 + d * 0.26;
        var handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8), chromeMat);
        handle.rotation.z = Math.PI / 2;
        handle.position.set(0, ry + 0.07, dz);
        rack.add(handle);
        [-0.10, 0.10].forEach(function (hx) {
          var hex = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.055, 6), ironMat);
          hex.rotation.z = Math.PI / 2;
          hex.position.set(hx, ry + 0.07, dz);
          rack.add(hex);
        });
      }
    });
    g.add(rack);

    // --- Rolled Yoga Mats & Exercise Stability Ball ---
    var ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), new THREE.MeshStandardMaterial({ color: '#1c7d8c', roughness: 0.42 }));
    ball.position.set(2.15, 0.65, 1.35);
    ball.castShadow = true;
    g.add(ball);

    var mat1 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.035, 0.62), new THREE.MeshStandardMaterial({ color: '#1c6c78', roughness: 0.9 }));
    mat1.position.set(1.05, 0.35, 1.5);
    g.add(mat1);
    var mat2 = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.035, 0.62), new THREE.MeshStandardMaterial({ color: '#c9522b', roughness: 0.9 }));
    mat2.position.set(1.05, 0.35, 0.72);
    g.add(mat2);

    this.el.setObject3D('mesh', g);
  }
});

// 33. Sculpted Chalet Bed (rounded puffed pillows, draped duvet blanket & glowing lampshade — ZERO cube pillows!)
AFRAME.registerComponent('chalet-bed', {
  init: function () {
    var g = new THREE.Group();
    var teakMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/teak.jpg', 1, 1), roughness: 0.66 });
    var linenTex = getResortTex('assets/textures/fabric_linen.jpg', 2, 2);
    var sheetMat = new THREE.MeshStandardMaterial({ map: linenTex, color: '#f3ede2', roughness: 0.9 });
    var duvetMat = new THREE.MeshStandardMaterial({ map: linenTex, color: '#2e5d52', roughness: 0.92 });
    var pillowMat = new THREE.MeshStandardMaterial({ map: linenTex, color: '#f7f3eb', roughness: 0.88 });
    var accentMat = new THREE.MeshStandardMaterial({ map: linenTex, color: '#c46c3b', roughness: 0.9 });
    var shadeMat = new THREE.MeshStandardMaterial({ color: '#fff1d0', emissive: '#ffbe4d', emissiveIntensity: 0.65, roughness: 0.7 });

    // Wooden bed frame & legs
    var frame = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.32, 1.68), teakMat);
    frame.position.set(-1.25, 1.68, 0);
    frame.castShadow = true;
    g.add(frame);

    // Tall slatted headboard
    var head = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 1.82), teakMat);
    head.position.set(-2.22, 2.22, 0);
    head.castShadow = true;
    g.add(head);

    // Plush white mattress
    var mattress = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.22, 1.56), sheetMat);
    mattress.position.set(-1.22, 1.95, 0);
    g.add(mattress);

    // Softly draped duvet blanket covering foot 70% of bed with rounded edges
    var duvet = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.26, 1.62), duvetMat);
    duvet.position.set(-0.92, 1.96, 0);
    duvet.castShadow = true;
    g.add(duvet);
    var fold = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.62, 12), sheetMat);
    fold.rotation.x = Math.PI / 2;
    fold.position.set(-1.54, 2.06, 0);
    g.add(fold);

    // 2 Sculpted Rounded Sleeping Pillows (flattened puffed spheres — NOT cubes!)
    [-0.38, 0.38].forEach(function (pz) {
      var p = new THREE.Mesh(new THREE.SphereGeometry(0.28, 18, 14), pillowMat);
      p.scale.set(0.68, 0.38, 1.05);
      p.position.set(-1.90, 2.13, pz);
      p.rotation.z = 0.28;
      p.castShadow = true;
      g.add(p);
    });

    // 2 Smaller Sculpted Accent Cushion Pillows tucked in front
    [-0.32, 0.32].forEach(function (pz) {
      var ap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), accentMat);
      ap.scale.set(0.55, 0.65, 0.92);
      ap.position.set(-1.72, 2.16, pz);
      ap.rotation.z = 0.35;
      g.add(ap);
    });

    // Nightstand + Cylindrical Brass Base + Glowing Linen Shade Lamp
    var stand = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.54, 0.46), teakMat);
    stand.position.set(-1.92, 1.77, -1.24);
    g.add(stand);
    var lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.16, 12), new THREE.MeshStandardMaterial({ color: '#d4a437', metalness: 0.8, roughness: 0.25 }));
    lampBase.position.set(-1.92, 2.12, -1.24);
    g.add(lampBase);
    var shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.22, 14, 1, true), shadeMat);
    shade.position.set(-1.92, 2.28, -1.24);
    g.add(shade);

    this.el.setObject3D('mesh', g);
  }
});

// 34. Real Woven Diamond-Mesh Nylon Basketball Net (alpha-cutout net.png)
AFRAME.registerComponent('basketball-net', {
  init: function () {
    var netTex = getResortTex('assets/textures/net.png', 1, 1);
    var mat = new THREE.MeshStandardMaterial({
      map: netTex,
      alphaTest: 0.35,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.0
    });
    // Tapered open-ended frustum matching a real hanging nylon basketball net
    var geo = new THREE.CylinderGeometry(0.23, 0.135, 0.48, 16, 1, true);
    var mesh = new THREE.Mesh(geo, mat);
    this.el.setObject3D('mesh', mesh);
  }
});

// 35. Realistic Auditorium Architectural Details (acoustic slats, brass sconces, curtains, podium, speakers)
AFRAME.registerComponent('auditorium-details', {
  init: function () {
    var g = new THREE.Group();
    var teakMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/teak.jpg', 1, 2), roughness: 0.68 });
    var darkWoodMat = new THREE.MeshStandardMaterial({ color: '#3b2416', roughness: 0.62 });
    var curtainMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/fabric_linen.jpg', 2, 4), color: '#5c151b', roughness: 0.94 });
    var brassMat = new THREE.MeshStandardMaterial({ color: '#d4a437', metalness: 0.82, roughness: 0.25 });
    var sconceGlow = new THREE.MeshBasicMaterial({ color: '#ffda85' });
    var speakerMat = new THREE.MeshStandardMaterial({ color: '#1b1d1f', roughness: 0.5, metalness: 0.4 });
    var chromeMat = new THREE.MeshStandardMaterial({ color: '#bfc7cc', metalness: 0.88, roughness: 0.2 });

    // Acoustic vertical teak slats & warm brass sconces along both side walls
    [-8.14, 8.14].forEach(function (wz) {
      for (var sx = -11.5; sx <= 2.5; sx += 1.0) {
        var slat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 6.2, 0.16), teakMat);
        slat.position.set(sx, 3.8, wz);
        g.add(slat);
      }
      // 3 warm brass architectural wall sconces per side
      [-9.0, -4.5, 0.0].forEach(function (lx) {
        var body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.48, 10), brassMat);
        body.position.set(lx, 4.4, wz > 0 ? wz - 0.18 : wz + 0.18);
        g.add(body);
        var glowTop = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 10), sconceGlow);
        glowTop.position.set(lx, 4.68, wz > 0 ? wz - 0.18 : wz + 0.18);
        g.add(glowTop);
      });
    });

    // Velvet burgundy side stage proscenium curtains (pleated vertical folds!)
    [-6.2, 6.2].forEach(function (cz) {
      for (var f = 0; f < 4; f++) {
        var pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 6.4, 10), curtainMat);
        pleat.position.set(-14.3, 4.3, cz + (f - 1.5) * 0.36);
        g.add(pleat);
      }
    });
    // Top stage valance drape
    var valance = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 13.8), curtainMat);
    valance.position.set(-14.2, 7.1, 0);
    g.add(valance);

    // Twin hanging line-array speaker stacks flanking the LED screen
    [-6.0, 6.0].forEach(function (spz) {
      var stack = new THREE.Group();
      stack.position.set(-13.6, 5.2, spz);
      stack.rotation.z = 0.08;
      for (var b = 0; b < 4; b++) {
        var cab = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, 0.92), speakerMat);
        cab.position.y = -b * 0.38;
        stack.add(cab);
      }
      g.add(stack);
    });

    // Wooden Speaker's Podium & Gooseneck Microphone on Stage
    var pod = new THREE.Group();
    pod.position.set(-11.8, 1.53, 1.8);
    var pBase = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.62), darkWoodMat);
    pBase.position.y = 0.04;
    pod.add(pBase);
    var pShaft = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.08, 0.48), teakMat);
    pShaft.position.y = 0.62;
    pod.add(pShaft);
    var pTop = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.68), darkWoodMat);
    pTop.position.set(0.05, 1.18, 0);
    pTop.rotation.z = -0.25;
    pod.add(pTop);
    var micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.32, 6), chromeMat);
    micStem.position.set(0.08, 1.32, 0);
    micStem.rotation.z = 0.25;
    pod.add(micStem);
    var micHead = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), speakerMat);
    micHead.position.set(0.04, 1.47, 0);
    pod.add(micHead);
    g.add(pod);

    this.el.setObject3D('mesh', g);
  }
});

// 36. Realistic Club Car Resort Golf Cart (windshield, headlights, steering wheel, seats, tires & golf bags!)
AFRAME.registerComponent('resort-golf-cart', {
  init: function () {
    var g = new THREE.Group();
    var bodyMat = new THREE.MeshStandardMaterial({ color: '#f6f5f1', roughness: 0.25, metalness: 0.15 });
    var roofMat = new THREE.MeshStandardMaterial({ color: '#e9e6df', roughness: 0.38 });
    var darkMat = new THREE.MeshStandardMaterial({ color: '#222629', roughness: 0.5, metalness: 0.55 });
    var tireMat = new THREE.MeshStandardMaterial({ color: '#1b1d1f', roughness: 0.92 });
    var rimMat = new THREE.MeshStandardMaterial({ color: '#c8cfd4', roughness: 0.22, metalness: 0.88 });
    var seatMat = new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/fabric_linen.jpg', 1, 1), color: '#d9ccb2', roughness: 0.88 });
    var glassMat = new THREE.MeshStandardMaterial({ color: '#b7dce8', roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.45 });
    var headMat = new THREE.MeshBasicMaterial({ color: '#fff8d9' });
    var bagMat1 = new THREE.MeshStandardMaterial({ color: '#1f4d3f', roughness: 0.78 });
    var bagMat2 = new THREE.MeshStandardMaterial({ color: '#7a2525', roughness: 0.78 });

    // Lower steel chassis frame
    var chassis = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.14, 2.38), darkMat);
    chassis.position.set(0, 0.36, 0);
    g.add(chassis);

    // Sculpted white front cowl & rear body panels
    var cowl = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.44, 0.88), bodyMat);
    cowl.position.set(0, 0.62, 0.78);
    cowl.castShadow = true;
    g.add(cowl);
    var rearBody = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.42, 0.92), bodyMat);
    rearBody.position.set(0, 0.61, -0.72);
    rearBody.castShadow = true;
    g.add(rearBody);
    // Front grille & chrome bumper
    var grille = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.06), darkMat);
    grille.position.set(0, 0.58, 1.22);
    g.add(grille);
    var bumper = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.09, 0.12), rimMat);
    bumper.position.set(0, 0.38, 1.26);
    g.add(bumper);
    // Twin glowing LED headlights
    [-0.46, 0.46].forEach(function (hx) {
      var hl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.05), headMat);
      hl.position.set(hx, 0.66, 1.23);
      g.add(hl);
    });

    // 2-Tone Contoured Seat Cushion, Backrest & Side Armrests
    var seat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.16, 0.56), seatMat);
    seat.position.set(0, 0.88, -0.22);
    g.add(seat);
    var back = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.38, 0.14), seatMat);
    back.position.set(0, 1.15, -0.52);
    back.rotation.x = -0.15;
    g.add(back);
    [-0.60, 0.60].forEach(function (ax) {
      var arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.50), darkMat);
      arm.position.set(ax, 1.04, -0.22);
      g.add(arm);
    });

    // Steering Column, Wheel & Dashboard
    var dash = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.22), darkMat);
    dash.position.set(0, 0.90, 0.44);
    g.add(dash);
    var col = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.58, 8), darkMat);
    col.position.set(-0.28, 0.82, 0.46);
    col.rotation.x = 0.55;
    g.add(col);
    var wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 18), darkMat);
    wheel.position.set(-0.28, 1.04, 0.26);
    wheel.rotation.x = 1.05;
    g.add(wheel);

    // Tinted Split Windshield & Canopy Roof Struts
    var ws = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.04), glassMat);
    ws.position.set(0, 1.38, 0.58);
    ws.rotation.x = -0.18;
    g.add(ws);
    [[-0.58, 0.56], [0.58, 0.56], [-0.58, -0.92], [0.58, -0.92]].forEach(function (sp) {
      var strut = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 1.08, 8), darkMat);
      strut.position.set(sp[0], 1.36, sp[1]);
      g.add(strut);
    });
    var roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.075, 1.88), roofMat);
    roof.position.set(0, 1.92, -0.18);
    roof.castShadow = true;
    g.add(roof);

    // Rear Golf Bag Well holding 2 Golf Bags
    [-0.24, 0.24].forEach(function (bx, bi) {
      var bag = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.13, 0.86, 10), bi === 0 ? bagMat1 : bagMat2);
      bag.position.set(bx, 1.15, -0.92);
      bag.rotation.x = -0.12;
      g.add(bag);
    });

    // 4 Grounded Treaded Rubber Tires + 5-Spoke Alloy Rims (touching y = 0!)
    var tireGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.20, 18);
    tireGeo.rotateZ(Math.PI / 2);
    var rimGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.215, 12);
    rimGeo.rotateZ(Math.PI / 2);
    [[-0.66, 0.82], [0.66, 0.82], [-0.66, -0.82], [0.66, -0.82]].forEach(function (wp) {
      var tire = new THREE.Mesh(tireGeo, tireMat);
      tire.position.set(wp[0], 0.28, wp[1]);
      tire.castShadow = true;
      g.add(tire);
      var rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(wp[0], 0.28, wp[1]);
      g.add(rim);
    });

    // v21 Realism Upgrades: taillights, side mirrors & front bumper grille
    var tailMat = new THREE.MeshBasicMaterial({ color: '#ff3b30' });
    [-0.48, 0.48].forEach(function (tx) {
      var tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.05), tailMat);
      tl.position.set(tx, 0.64, -1.19);
      g.add(tl);
    });
    [-0.70, 0.70].forEach(function (mx) {
      var mirArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), darkMat);
      mirArm.position.set(mx, 1.38, 0.44);
      g.add(mirArm);
      var mirHead = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.10), darkMat);
      mirHead.position.set(mx + (mx > 0 ? 0.06 : -0.06), 1.38, 0.44);
      g.add(mirHead);
    });
    var grille = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.05), darkMat);
    grille.position.set(0, 0.54, 1.22);
    g.add(grille);
    this.el.setObject3D('mesh', g);
  }
});


/* =========================================================================
 * v20 REALISM UPGRADES:
 *   1. cinematic-tone  — ACES Filmic tone mapping & balanced exposure
 *   2. sky-atmosphere  — Twinkling starfield, glowing Moon & atmospheric Sun disc
 *   3. night-fireflies — Warm drifting fireflies around forest, canopy & pool
 *   4. coastal-kayak   — Sculpted multi-part sea kayak + double-bladed paddle
 *   5. pier-lanterns   — Teak jetty lantern posts + sagging rope railings
 * ========================================================================= */

AFRAME.registerComponent('cinematic-tone', {
  schema: {
    exposure: { type: 'number', default: 1.04 }
  },
  init: function () {
    var self = this;
    function apply() {
      var r = self.el.renderer;
      if (!r) return;
      if (typeof THREE.ACESFilmicToneMapping !== 'undefined') {
        r.toneMapping = THREE.ACESFilmicToneMapping;
      }
      r.toneMappingExposure = self.data.exposure;
    }
    if (this.el.hasLoaded) apply();
    else this.el.addEventListener('loaded', apply);
  }
});

AFRAME.registerComponent('sky-atmosphere', {
  init: function () {
    var g = new THREE.Group();

    // --- 1. Twinkling Starfield (visible at Sunset & Night) ---
    var starCount = 260;
    var starPositions = new Float32Array(starCount * 3);
    for (var i = 0; i < starCount; i++) {
      var theta = Math.random() * Math.PI * 2;
      var phi = Math.random() * Math.PI * 0.44; // upper sky dome only
      var rad = 148;
      starPositions[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = rad * Math.cos(phi) + 8;
      starPositions[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }
    var starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xeef5ff,
      size: 1.25,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      fog: false
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    g.add(this.stars);

    // --- 2. Atmospheric Sun Disc & Warm Halo ---
    this.sunGroup = new THREE.Group();
    this.sunDiscMat = new THREE.MeshBasicMaterial({
      color: 0xfff8e2,
      transparent: true,
      opacity: 0.92,
      fog: false,
      depthWrite: false
    });
    var sunDisc = new THREE.Mesh(new THREE.SphereGeometry(5.8, 20, 16), this.sunDiscMat);
    this.sunGroup.add(sunDisc);

    this.sunHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffd796,
      transparent: true,
      opacity: 0.24,
      fog: false,
      depthWrite: false,
      side: THREE.BackSide
    });
    var sunHalo = new THREE.Mesh(new THREE.SphereGeometry(12.5, 20, 16), this.sunHaloMat);
    this.sunGroup.add(sunHalo);
    this.sunGroup.position.set(82, 92, 68);
    g.add(this.sunGroup);

    // --- 3. Glowing Full Moon (visible at Night) ---
    this.moonGroup = new THREE.Group();
    this.moonMat = new THREE.MeshBasicMaterial({
      color: 0xeef4ff,
      transparent: true,
      opacity: 0.0,
      fog: false,
      depthWrite: false
    });
    var moonDisc = new THREE.Mesh(new THREE.SphereGeometry(4.4, 20, 16), this.moonMat);
    this.moonGroup.add(moonDisc);

    this.moonHaloMat = new THREE.MeshBasicMaterial({
      color: 0x8fb4ff,
      transparent: true,
      opacity: 0.0,
      fog: false,
      depthWrite: false,
      side: THREE.BackSide
    });
    var moonHalo = new THREE.Mesh(new THREE.SphereGeometry(10.5, 20, 16), this.moonHaloMat);
    this.moonGroup.add(moonHalo);
    this.moonGroup.position.set(-66, 82, -52);
    g.add(this.moonGroup);

    this.el.setObject3D('mesh', g);
    this.targetStarOpacity = 0.0;
    this.targetMoonOpacity = 0.0;
    this.targetSunOpacity = 0.92;
    this.mode = 'Day';
    window.skyAtmosphereCtrl = this;
  },
  setMode: function (modeName) {
    this.mode = modeName;
    if (modeName === 'Day') {
      this.targetStarOpacity = 0.0;
      this.targetMoonOpacity = 0.0;
      this.targetSunOpacity = 0.92;
      this.sunDiscMat.color.setHex(0xfff8e2);
      this.sunHaloMat.color.setHex(0xffd796);
      this.sunGroup.position.set(82, 92, 68);
    } else if (modeName === 'Sunset') {
      this.targetStarOpacity = 0.35;
      this.targetMoonOpacity = 0.25;
      this.targetSunOpacity = 0.96;
      this.sunDiscMat.color.setHex(0xffb36b);
      this.sunHaloMat.color.setHex(0xff6f3c);
      this.sunGroup.position.set(-106, 26, -42);
    } else {
      // Night
      this.targetStarOpacity = 0.95;
      this.targetMoonOpacity = 0.96;
      this.targetSunOpacity = 0.0;
    }
  },
  tick: function (time, dt) {
    var s = Math.min(1, (dt || 16) * 0.004);
    var twinkle = this.targetStarOpacity > 0.05
      ? 0.88 + 0.12 * Math.sin(time * 0.0018)
      : 1.0;
    this.starMat.opacity += (this.targetStarOpacity * twinkle - this.starMat.opacity) * s;
    this.moonMat.opacity += (this.targetMoonOpacity - this.moonMat.opacity) * s;
    this.moonHaloMat.opacity += (this.targetMoonOpacity * 0.22 - this.moonHaloMat.opacity) * s;
    this.sunDiscMat.opacity += (this.targetSunOpacity - this.sunDiscMat.opacity) * s;
    this.sunHaloMat.opacity += (this.targetSunOpacity * 0.26 - this.sunHaloMat.opacity) * s;
    if (this.stars) {
      this.stars.rotation.y += (dt || 16) * 0.000008;
    }
  }
});

AFRAME.registerComponent('night-fireflies', {
  schema: {
    count: { type: 'number', default: 42 }
  },
  init: function () {
    var n = this.data.count;
    this.basePositions = [];
    this.phases = [];
    var positions = new Float32Array(n * 3);
    // Cluster fireflies naturally around garden, canopy walkway, chalets & pool edges
    var anchors = [
      { x: 24, z: -38, r: 12 },
      { x: -18, z: -4, r: 10 },
      { x: 0, z: -18, r: 11 },
      { x: -14, z: -54, r: 7 }
    ];
    for (var i = 0; i < n; i++) {
      var a = anchors[i % anchors.length];
      var ang = Math.random() * Math.PI * 2;
      var dist = Math.random() * a.r;
      var px = a.x + Math.cos(ang) * dist;
      var py = 0.9 + Math.random() * 2.8;
      var pz = a.z + Math.sin(ang) * dist;
      this.basePositions.push({ x: px, y: py, z: pz });
      this.phases.push(Math.random() * Math.PI * 2);
      positions[i * 3] = px;
      positions[i * 3 + 1] = py;
      positions[i * 3 + 2] = pz;
    }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.mat = new THREE.PointsMaterial({
      color: 0xffdd78,
      size: 0.24,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.el.setObject3D('mesh', this.points);
    this.targetOpacity = 0.0;
    window.firefliesCtrl = this;
  },
  setVisible: function (opacity) {
    this.targetOpacity = opacity;
  },
  tick: function (time, dt) {
    var step = Math.min(1, (dt || 16) * 0.004);
    var pulse = this.targetOpacity > 0.02 ? (0.72 + 0.28 * Math.sin(time * 0.0032)) : 1.0;
    this.mat.opacity += (this.targetOpacity * pulse - this.mat.opacity) * step;
    if (this.mat.opacity < 0.01) return;
    var arr = this.geo.attributes.position.array;
    var t = time * 0.001;
    for (var i = 0; i < this.basePositions.length; i++) {
      var b = this.basePositions[i];
      var ph = this.phases[i];
      arr[i * 3] = b.x + Math.sin(t * 0.65 + ph) * 0.45;
      arr[i * 3 + 1] = b.y + Math.sin(t * 1.1 + ph * 1.7) * 0.28;
      arr[i * 3 + 2] = b.z + Math.cos(t * 0.58 + ph * 0.8) * 0.45;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
});

AFRAME.registerComponent('coastal-kayak', {
  init: function () {
    var g = new THREE.Group();
    var hullMat = new THREE.MeshStandardMaterial({ color: 0xd9572a, roughness: 0.34, metalness: 0.08 });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0x26292c, roughness: 0.55, metalness: 0.25 });
    var seatMat = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.85, metalness: 0.05 });
    var paddleShaftMat = new THREE.MeshStandardMaterial({ color: 0x222528, roughness: 0.4, metalness: 0.6 });
    var paddleBladeMat = new THREE.MeshStandardMaterial({ color: 0xf0c14b, roughness: 0.42, metalness: 0.1 });

    // Sculpted center hull + tapered bow & stern
    var mid = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.30, 1.9, 14), hullMat);
    mid.rotation.x = Math.PI / 2;
    mid.scale.set(1.08, 1.0, 0.46);
    mid.position.set(0, 0.15, 0);
    mid.castShadow = true;
    g.add(mid);

    var bow = new THREE.Mesh(new THREE.ConeGeometry(0.31, 1.05, 14), hullMat);
    bow.rotation.x = -Math.PI / 2;
    bow.scale.set(1.08, 1.0, 0.46);
    bow.position.set(0, 0.15, -1.46);
    bow.castShadow = true;
    g.add(bow);

    var stern = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.95, 14), hullMat);
    stern.rotation.x = Math.PI / 2;
    stern.scale.set(1.08, 1.0, 0.46);
    stern.position.set(0, 0.15, 1.41);
    stern.castShadow = true;
    g.add(stern);

    // Cockpit coaming rim & dark recessed interior
    var rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 18), trimMat);
    rim.rotation.x = Math.PI / 2;
    rim.scale.set(0.92, 1.55, 1.0);
    rim.position.set(0, 0.285, 0.05);
    g.add(rim);

    var well = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.06, 14), seatMat);
    well.scale.set(0.92, 1.0, 1.45);
    well.position.set(0, 0.245, 0.05);
    g.add(well);

    // Seat backrest
    var backrest = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.18, 0.05), trimMat);
    backrest.position.set(0, 0.34, 0.24);
    backrest.rotation.x = -0.22;
    g.add(backrest);

    // Deck bungee cross-cord lines
    var cord1 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.015, 0.015), trimMat);
    cord1.position.set(0, 0.285, -0.78);
    g.add(cord1);
    var cord2 = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.015, 0.015), trimMat);
    cord2.position.set(0, 0.275, -1.02);
    g.add(cord2);

    // Double-bladed paddle resting diagonally alongside kayak
    var paddle = new THREE.Group();
    var shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 2.05, 8), paddleShaftMat);
    shaft.rotation.x = Math.PI / 2;
    paddle.add(shaft);
    var b1 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.014, 0.38), paddleBladeMat);
    b1.position.set(0, 0, -1.16);
    paddle.add(b1);
    var b2 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.014, 0.38), paddleBladeMat);
    b2.position.set(0, 0, 1.16);
    b2.rotation.z = 0.65;
    paddle.add(b2);
    paddle.position.set(0.58, 0.06, -0.08);
    paddle.rotation.y = 0.16;
    g.add(paddle);

    this.el.setObject3D('mesh', g);
  }
});

AFRAME.registerComponent('pier-lanterns', {
  init: function () {
    var g = new THREE.Group();
    var teakMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.85, metalness: 0.05 });
    var brassMat = new THREE.MeshStandardMaterial({ color: 0x3b352c, roughness: 0.4, metalness: 0.65 });
    var ropeMat = new THREE.MeshStandardMaterial({ color: 0xb99d72, roughness: 0.96, metalness: 0.0 });
    var bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: 0xffb946,
      emissiveIntensity: 0.45,
      roughness: 0.25
    });

    var zPosts = [-4.2, -9.2, -14.2, -19.2];
    var xSides = [-1.52, 1.52];

    xSides.forEach(function (xs) {
      zPosts.forEach(function (zp, idx) {
        // Vertical timber post seated into jetty deck
        var post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.18, 8), teakMat);
        post.position.set(xs, 1.14, zp);
        post.castShadow = true;
        g.add(post);

        // Warm glowing cap lantern on every second post & jetty end
        if (idx === 0 || idx === 2 || idx === 3) {
          var capBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.06, 8), brassMat);
          capBase.position.set(xs, 1.75, zp);
          g.add(capBase);

          var bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 10), bulbMat);
          bulb.position.set(xs, 1.85, zp);
          g.add(bulb);

          var capTop = new THREE.Mesh(new THREE.ConeGeometry(0.135, 0.09, 8), brassMat);
          capTop.position.set(xs, 1.96, zp);
          g.add(capTop);
        }

        // Sagging rope rail between posts
        if (idx < zPosts.length - 1) {
          var zNext = zPosts[idx + 1];
          var curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(xs, 1.56, zp),
            new THREE.Vector3(xs, 1.34, (zp + zNext) * 0.5),
            new THREE.Vector3(xs, 1.56, zNext)
          );
          var ropeGeo = new THREE.TubeGeometry(curve, 12, 0.022, 6, false);
          var rope = new THREE.Mesh(ropeGeo, ropeMat);
          rope.castShadow = true;
          g.add(rope);
        }
      });
    });

    this.bulbMat = bulbMat;
    this.el.setObject3D('mesh', g);
    window.pierLanternsCtrl = this;
  },
  setIntensity: function (val) {
    if (this.bulbMat) this.bulbMat.emissiveIntensity = val;
  }
});


/* =========================================================================
 * v22 REALISM, WAVES, WEATHERING, FANS & CREATIVE FEATURES:
 *   1. wave-ocean           — Real-time 3D rolling vertex ocean waves
 *   2. ceiling-fan          — Animated rotating teak ceiling fan + downlight
 *   3. building-weathering  — AC vents, wall cracks, rust patina, downspouts
 *   4. maintenance-zone     — Under-maintenance barricades, cones, ladder & sign
 *   5. island-lighthouse    — Coastal banded lighthouse + sweeping night beam
 * ========================================================================= */

AFRAME.registerComponent('wave-ocean', {
  schema: {
    size: { type: 'number', default: 380 },
    segments: { type: 'number', default: 42 },
    amplitude: { type: 'number', default: 0.34 },
    speed: { type: 'number', default: 1.1 }
  },
  init: function () {
    var geo = new THREE.PlaneGeometry(this.data.size, this.data.size, this.data.segments, this.data.segments);
    geo.rotateX(-Math.PI / 2);
    var tex = getResortTex('assets/textures/ocean.jpg', 12, 8);
    var mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.05,
      color: '#1b8ea8',
      roughness: 0.14,
      metalness: 0.42,
      transparent: true,
      opacity: 0.94
    });
    this.tex = tex;
    this.geo = geo;
    this.mesh = new THREE.Mesh(geo, mat);
    this.basePos = geo.attributes.position.array.slice();
    this.el.setObject3D('mesh', this.mesh);
  },
  tick: function (time, dt) {
    var t = (time || 0) * 0.001 * this.data.speed;
    var arr = this.geo.attributes.position.array;
    var base = this.basePos;
    var amp = this.data.amplitude;
    for (var i = 0; i < arr.length; i += 3) {
      var x = base[i];
      var z = base[i + 2];
      // Keep ocean strictly beneath the island sand/grass ellipse (zero water clipping onto land!)
      var ix = x / 67.5;
      var iz = (z + 4.0) / 73.5;
      var dist2 = ix * ix + iz * iz;
      var shoreMask = dist2 < 0.88 ? 0.0 : (dist2 > 1.25 ? 1.0 : (dist2 - 0.88) / 0.37);
      // Rolling multi-directional ocean swells
      var swell =
        Math.sin(x * 0.09 + t * 1.35) * amp * 0.6 +
        Math.cos(z * 0.11 + t * 1.05) * amp * 0.55 +
        Math.sin((x + z) * 0.07 - t * 0.8) * amp * 0.3;
      arr[i + 1] = swell * shoreMask - (1.0 - shoreMask) * 0.45;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.tex.offset.x = (t * 0.015) % 1;
    this.tex.offset.y = (t * 0.009) % 1;
  }
});

AFRAME.registerComponent('ceiling-fan', {
  schema: {
    speed: { type: 'number', default: 2.8 },
    radius: { type: 'number', default: 0.72 }
  },
  init: function () {
    var g = new THREE.Group();
    var brassMat = new THREE.MeshStandardMaterial({ color: '#c49a38', roughness: 0.32, metalness: 0.8 });
    var woodMat = new THREE.MeshStandardMaterial({ color: '#5c3c22', roughness: 0.65 });
    var bulbMat = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffca52', emissiveIntensity: 0.55 });

    // Downrod & canopy
    var rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), brassMat);
    rod.position.y = 0.21;
    g.add(rod);
    var canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.08, 12), brassMat);
    canopy.position.y = 0.40;
    g.add(canopy);

    // Rotating hub & 4 pitched blades
    this.spinner = new THREE.Group();
    var hub = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.10, 12), brassMat);
    this.spinner.add(hub);
    var r = this.data.radius;
    for (var i = 0; i < 4; i++) {
      var pivot = new THREE.Group();
      pivot.rotation.y = (i * Math.PI) / 2;
      var blade = new THREE.Mesh(new THREE.BoxGeometry(r, 0.018, 0.14), woodMat);
      blade.position.set(r * 0.5 + 0.08, 0, 0);
      blade.rotation.x = 0.18;
      pivot.add(blade);
      this.spinner.add(pivot);
    }
    g.add(this.spinner);

    // Warm downlight globe
    var globe = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), bulbMat);
    globe.position.y = -0.09;
    g.add(globe);

    this.el.setObject3D('mesh', g);
  },
  tick: function (time, dt) {
    if (this.spinner) {
      this.spinner.rotation.y += ((dt || 16) * 0.001) * this.data.speed;
    }
  }
});

AFRAME.registerComponent('building-weathering', {
  init: function () {
    var g = new THREE.Group();
    var rustMat = new THREE.MeshStandardMaterial({ color: '#6e422b', roughness: 0.96, transparent: true, opacity: 0.52 });
    var crackMat = new THREE.MeshStandardMaterial({ color: '#2b2622', roughness: 0.98, transparent: true, opacity: 0.48 });
    var ventMat = new THREE.MeshStandardMaterial({ color: '#474f55', roughness: 0.55, metalness: 0.65 });
    var slatMat = new THREE.MeshStandardMaterial({ color: '#262b2f', roughness: 0.72, metalness: 0.5 });
    var pipeMat = new THREE.MeshStandardMaterial({ color: '#53595e', roughness: 0.62, metalness: 0.68 });

    function addVent(x, y, z, ry) {
      var v = new THREE.Group();
      v.position.set(x, y, z);
      v.rotation.y = ry || 0;
      var box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.28), ventMat);
      v.add(box);
      for (var s = -0.2; s <= 0.21; s += 0.13) {
        var slat = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.04, 0.06), slatMat);
        slat.position.set(0, s, 0.15);
        v.add(slat);
      }
      g.add(v);
    }

    function addCrack(x, y, z, ry, sc) {
      var c = new THREE.Group();
      c.position.set(x, y, z);
      c.rotation.y = ry || 0;
      var l1 = new THREE.Mesh(new THREE.BoxGeometry(0.03 * sc, 0.85 * sc, 0.01), crackMat);
      l1.rotation.z = 0.28;
      c.add(l1);
      var l2 = new THREE.Mesh(new THREE.BoxGeometry(0.024 * sc, 0.45 * sc, 0.01), crackMat);
      l2.position.set(0.09 * sc, -0.45 * sc, 0);
      l2.rotation.z = -0.35;
      c.add(l2);
      g.add(c);
    }

    function addDownspout(x, h, z) {
      var p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, h, 8), pipeMat);
      p.position.set(x, h * 0.5, z);
      g.add(p);
      // Rust stain patch at base
      var rust = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.06), rustMat);
      rust.position.set(x, 0.28, z + 0.06);
      g.add(rust);
    }

    // Reception AC vents, edge cracks & corner drainage downspouts
    addVent(-7.28, 3.6, 12.2, -Math.PI / 2);
    addVent(7.28, 3.6, 16.0, Math.PI / 2);
    addDownspout(-7.28, 4.4, 9.75);
    addDownspout(7.28, 4.4, 9.75);
    addCrack(-4.8, 2.2, 29.07, 0, 1.2); // weathered crack on Entrance Arch pier
    addCrack(4.9, 1.8, 29.07, 0, 0.9);

    // Restaurant kitchen vents & downspouts
    addVent(26.95, 3.1, -3.5, Math.PI / 2);
    addVent(26.95, 3.1, 1.2, Math.PI / 2);
    addDownspout(26.95, 4.0, -8.0);
    addDownspout(26.95, 4.0, 4.0);

    // Event Centre side vents & subtle weathering streaks
    addVent(-17.0, 6.4, -33.5, Math.PI / 2);
    addVent(-17.0, 6.4, -16.5, Math.PI / 2);
    addDownspout(-17.15, 7.6, -35.6);
    addDownspout(-17.15, 7.6, -14.4);
    addCrack(-24.2, 2.0, -13.75, 0, 1.45);

    // Fitness Pavilion rooftop AC condenser & edge downspout
    addVent(23.2, 4.3, -29.0, Math.PI);
    addDownspout(27.6, 3.8, -23.6);

    // Rust stains on older pier bollards
    [[-1.45, -4.0], [1.45, -9.0], [-1.45, -14.0]].forEach(function (bp) {
      var st = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.35, 8), rustMat);
      st.position.set(bp[0], 0.12, -54 + bp[1]);
      g.add(st);
    });

    this.el.setObject3D('mesh', g);
  }
});

AFRAME.registerComponent('maintenance-zone', {
  init: function () {
    var g = new THREE.Group();
    var orangeMat = new THREE.MeshStandardMaterial({ color: '#e8661d', roughness: 0.45 });
    var whiteMat = new THREE.MeshStandardMaterial({ color: '#f3f1ec', roughness: 0.55 });
    var woodMat = new THREE.MeshStandardMaterial({ color: '#8a623c', roughness: 0.88 });
    var darkMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', roughness: 0.72 });

    // Striped sawhorse barricade
    function addBarricade(x, z, ry) {
      var b = new THREE.Group();
      b.position.set(x, 0, z);
      b.rotation.y = ry || 0;
      [-0.62, 0.62].forEach(function (lx) {
        var leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.06), woodMat);
        leg1.position.set(lx, 0.44, -0.14);
        leg1.rotation.x = 0.24;
        b.add(leg1);
        var leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.06), woodMat);
        leg2.position.set(lx, 0.44, 0.14);
        leg2.rotation.x = -0.24;
        b.add(leg2);
      });
      var rail = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, 0.05), orangeMat);
      rail.position.set(0, 0.74, 0);
      b.add(rail);
      for (var sx = -0.5; sx <= 0.51; sx += 0.5) {
        var stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.222, 0.054), whiteMat);
        stripe.position.set(sx, 0.74, 0);
        stripe.rotation.z = 0.25;
        b.add(stripe);
      }
      g.add(b);
    }
    addBarricade(0, 0.45, 0.1);
    addBarricade(-0.7, -0.55, -0.35);

    // 3 Traffic safety cones
    [[0.95, 0.65], [-1.05, 0.35], [0.55, -0.68]].forEach(function (cp) {
      var base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.32), darkMat);
      base.position.set(cp[0], 0.02, cp[1]);
      g.add(base);
      var cone = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 10), orangeMat);
      cone.position.set(cp[0], 0.28, cp[1]);
      g.add(cone);
      var band = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.072, 0.08, 10), whiteMat);
      band.position.set(cp[0], 0.34, cp[1]);
      g.add(band);
    });

    // Wooden maintenance crate
    var crate = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.48), woodMat);
    crate.position.set(0.15, 0.22, -0.25);
    g.add(crate);

    // Tall warning sign post
    var post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 8), darkMat);
    post.position.set(-0.25, 0.75, 0.2);
    g.add(post);
    var sign = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.38, 0.04), new THREE.MeshStandardMaterial({ color: '#f2b705', roughness: 0.45 }));
    sign.position.set(-0.25, 1.48, 0.2);
    g.add(sign);

    this.el.setObject3D('mesh', g);
  }
});

AFRAME.registerComponent('island-lighthouse', {
  init: function () {
    var g = new THREE.Group();
    var rockMat = new THREE.MeshStandardMaterial({ color: '#4d5250', roughness: 0.96 });
    var foamMat = new THREE.MeshBasicMaterial({ color: '#e6f7fb', transparent: true, opacity: 0.55, depthWrite: false });
    var whiteMat = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.72 });
    var redMat = new THREE.MeshStandardMaterial({ color: '#a82b24', roughness: 0.62 });
    var roofMat = new THREE.MeshStandardMaterial({ color: '#3b4f4a', roughness: 0.52, metalness: 0.35 });
    var darkMat = new THREE.MeshStandardMaterial({ color: '#21262b', roughness: 0.42, metalness: 0.7 });
    var brassMat = new THREE.MeshStandardMaterial({ color: '#d4a437', roughness: 0.25, metalness: 0.85 });
    var glassPaneMat = new THREE.MeshStandardMaterial({
      color: '#cfe9f7',
      emissive: '#ffcf66',
      emissiveIntensity: 0.45,
      roughness: 0.08,
      metalness: 0.6,
      transparent: true,
      opacity: 0.58
    });
    var glowCoreMat = new THREE.MeshBasicMaterial({ color: '#fff5c8' });

    // Layered rocky sea reef base + white surf foam ring
    var mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(4.2, 1), rockMat);
    mainRock.scale.set(1.35, 0.55, 1.25);
    mainRock.position.y = 0.25;
    g.add(mainRock);
    [[-3.6, 0.1, 1.8, 1.4], [3.5, 0.05, -1.6, 1.6], [1.8, 0.1, 3.3, 1.2], [-2.2, 0.05, -3.2, 1.3]].forEach(function (rk) {
      var b = new THREE.Mesh(new THREE.DodecahedronGeometry(rk[3], 0), rockMat);
      b.scale.set(1.2, 0.55, 1.0);
      b.position.set(rk[0], rk[1], rk[2]);
      g.add(b);
    });
    this.foam = new THREE.Mesh(new THREE.RingGeometry(4.8, 6.2, 24), foamMat);
    this.foam.rotation.x = -Math.PI / 2;
    this.foam.position.y = -0.05;
    g.add(this.foam);

    // Small Keeper's Cottage tucked beside tower base
    var cottage = new THREE.Group();
    cottage.position.set(2.5, 1.35, 0.9);
    var cWalls = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.85, 2.2), whiteMat);
    cWalls.castShadow = true;
    cottage.add(cWalls);
    var cRoof = new THREE.Mesh(new THREE.ConeGeometry(2.15, 1.15, 4), redMat);
    cRoof.rotation.y = Math.PI / 4;
    cRoof.position.y = 1.48;
    cottage.add(cRoof);
    var cWin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 0.08), new THREE.MeshStandardMaterial({ color: '#ffd985', emissive: '#ffbc42', emissiveIntensity: 0.75 }));
    cWin.position.set(0.35, 0.12, 1.12);
    cottage.add(cWin);
    var cDoor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.18, 0.08), darkMat);
    cDoor.position.set(-0.55, -0.32, 1.12);
    cottage.add(cDoor);
    g.add(cottage);

    // Tapered Stone Entry Plinth + Red & White Banded Tower
    var plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.25, 1.6, 16), new THREE.MeshStandardMaterial({ color: '#6b706d', roughness: 0.88 }));
    plinth.position.y = 1.5;
    g.add(plinth);
    var entryDoor = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.5, 0.12), darkMat);
    entryDoor.position.set(0, 1.55, 2.12);
    g.add(entryDoor);

    var bands = [
      { y: 3.6, h: 2.8, r1: 1.98, r2: 1.76, mat: whiteMat },
      { y: 6.3, h: 2.6, r1: 1.76, r2: 1.56, mat: redMat },
      { y: 8.9, h: 2.6, r1: 1.56, r2: 1.38, mat: whiteMat },
      { y: 11.4, h: 2.4, r1: 1.38, r2: 1.24, mat: redMat },
      { y: 13.7, h: 2.2, r1: 1.24, r2: 1.12, mat: whiteMat }
    ];
    bands.forEach(function (b) {
      var seg = new THREE.Mesh(new THREE.CylinderGeometry(b.r2, b.r1, b.h, 16), b.mat);
      seg.position.y = b.y;
      seg.castShadow = true;
      g.add(seg);
    });

    // Recessed narrow spiral-stair windows climbing up the tower
    [4.4, 7.6, 10.6].forEach(function (wy, idx) {
      var ang = idx * 1.1;
      var rad = 1.72 - idx * 0.16;
      var win = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.12), new THREE.MeshStandardMaterial({ color: '#1b384c', roughness: 0.15, metalness: 0.75 }));
      win.position.set(Math.sin(ang) * rad, wy, Math.cos(ang) * rad);
      win.rotation.y = ang;
      g.add(win);
    });

    // Cantilevered Steel Gallery Deck + Vertical Railing Balusters
    var deck = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.48, 0.42, 16), darkMat);
    deck.position.y = 14.95;
    g.add(deck);
    var railRing = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.045, 6, 20), darkMat);
    railRing.rotation.x = Math.PI / 2;
    railRing.position.y = 15.85;
    g.add(railRing);
    for (var p = 0; p < 12; p++) {
      var pa = (p / 12) * Math.PI * 2;
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 6), darkMat);
      post.position.set(Math.cos(pa) * 1.68, 15.48, Math.sin(pa) * 1.68);
      g.add(post);
    }

    // Transparent Glass Lantern Room + Mullions + Brass Fresnel Lens Core
    var lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.06, 1.65, 14), glassPaneMat);
    lanternGlass.position.y = 15.95;
    g.add(lanternGlass);
    for (var m = 0; m < 6; m++) {
      var ma = (m / 6) * Math.PI * 2;
      var mullion = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.72, 6), darkMat);
      mullion.position.set(Math.cos(ma) * 1.08, 15.95, Math.sin(ma) * 1.08);
      g.add(mullion);
    }
    var fresnel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 12), brassMat);
    fresnel.position.y = 15.92;
    g.add(fresnel);
    var core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), glowCoreMat);
    core.position.y = 15.95;
    g.add(core);

    // Copper Cupola Dome + Lightning Rod Finial
    var cupola = new THREE.Mesh(new THREE.SphereGeometry(1.18, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), roofMat);
    cupola.position.y = 16.72;
    g.add(cupola);
    var finial = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 1.35, 8), brassMat);
    finial.position.y = 18.35;
    g.add(finial);
    var tip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), brassMat);
    tip.position.y = 18.0;
    g.add(tip);

    // Realistic GLSL volumetric Fresnel dual beacon light beams (soft radial + distance fade!)
    this.beamPivot = new THREE.Group();
    this.beamPivot.position.y = 15.95;
    var beamMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#ffefb0') },
        uOpacity: { value: 0.24 }
      },
      vertexShader: [
        'varying vec2 vUv;',
        'varying vec3 vNormal;',
        'varying vec3 vViewDir;',
        'void main() {',
        '  vUv = uv;',
        '  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);',
        '  vNormal = normalize(normalMatrix * normal);',
        '  vViewDir = normalize(-mvPos.xyz);',
        '  gl_Position = projectionMatrix * mvPos;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 uColor;',
        'uniform float uOpacity;',
        'varying vec2 vUv;',
        'varying vec3 vNormal;',
        'varying vec3 vViewDir;',
        'void main() {',
        '  float edgeFade = pow(abs(dot(vNormal, vViewDir)), 1.75);',
        '  float distFade = smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.65);',
        '  float alpha = uOpacity * edgeFade * distFade;',
        '  gl_FragColor = vec4(uColor, alpha);',
        '}'
      ].join('\n'),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    var beamGeo = new THREE.CylinderGeometry(1.7, 0.25, 36, 20, 1, true); // narrow at the lantern
    var pivot = this.beamPivot;
    [25, -25, 155, 205].forEach(function (deg) {
      var arm = new THREE.Group();
      arm.rotation.z = THREE.MathUtils.degToRad(deg);
      var beam = new THREE.Mesh(beamGeo, beamMat);
      beam.rotation.z = -Math.PI / 2;
      beam.position.x = 18;
      arm.add(beam);
      pivot.add(arm);
    });
    this.camPos = new THREE.Vector3();

    // Bright Fresnel lens core halo
    var haloMat = new THREE.MeshBasicMaterial({
      color: '#fff6cc', transparent: true, opacity: 0.72,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var halo = new THREE.Mesh(new THREE.SphereGeometry(0.72, 16, 16), haloMat);
    this.beamPivot.add(halo);
    this.beaconHalo = haloMat;

    // Real dynamic rotating warm maritime point light
    var beaconPt = new THREE.PointLight('#ffe499', 1.2, 48, 1.6);
    beaconPt.position.set(1.2, 0, 0);
    this.beamPivot.add(beaconPt);
    this.beaconLight = beaconPt;
    g.add(this.beamPivot);

    this.beamMat = beamMat;
    this.el.setObject3D('mesh', g);
    window.lighthouseCtrl = this;
  },
  setBeamOpacity: function (val) {
    if (this.beamMat && this.beamMat.uniforms) {
      this.beamMat.uniforms.uOpacity.value = val * 1.45;
    }
    if (this.beaconHalo) this.beaconHalo.opacity = Math.min(0.95, 0.35 + val * 2.8);
    if (this.beaconLight) this.beaconLight.intensity = val * 8.0;
  },
  tick: function (time, dt) {
    if (this.beamPivot) this.beamPivot.rotation.y += (dt || 16) * 0.0005; // sweeping beacon
    if (this.foam) {
      var s = 1.0 + Math.sin((time || 0) * 0.0018) * 0.05;
      this.foam.scale.set(s, s, 1);
    }
  }
});

/* Reusable Architectural Multi-Pane Glass Window (deep frame, mullions, sill & reflective glass!) */
AFRAME.registerComponent('real-window', {
  schema: {
    width: { type: 'number', default: 2.2 },
    height: { type: 'number', default: 1.5 },
    panesX: { type: 'number', default: 2 },
    panesY: { type: 'number', default: 1 }
  },
  init: function () {
    var g = new THREE.Group();
    var w = this.data.width;
    var h = this.data.height;
    var frameMat = new THREE.MeshStandardMaterial({ color: '#1e2429', roughness: 0.32, metalness: 0.78 });
    var sillMat = new THREE.MeshStandardMaterial({ color: '#535a5f', roughness: 0.72, metalness: 0.15 });
    var backMat = new THREE.MeshStandardMaterial({ color: '#0d202e', roughness: 0.15, metalness: 0.55 });
    var glassMat = new THREE.MeshStandardMaterial({
      color: '#6ec6e8',
      roughness: 0.04,
      metalness: 0.88,
      transparent: true,
      opacity: 0.52
    });
    var sheenMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.14,
      depthWrite: false
    });

    // Dark recessed interior depth backing (stops flat wall color from bleeding through!)
    var backing = new THREE.Mesh(new THREE.BoxGeometry(w - 0.08, h - 0.08, 0.04), backMat);
    backing.position.z = -0.025;
    g.add(backing);

    // Glossy tinted glass pane
    var glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.02), glassMat);
    glass.position.z = 0.01;
    g.add(glass);

    // Subtle diagonal specular sky sheen strip
    var sheen = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.24, h * 0.82), sheenMat);
    sheen.position.set(-w * 0.18, 0.02, 0.025);
    sheen.rotation.z = -0.32;
    g.add(sheen);

    // Deep anodized outer perimeter frame
    var ft = 0.09, fd = 0.12;
    var topBar = new THREE.Mesh(new THREE.BoxGeometry(w + ft, ft, fd), frameMat);
    topBar.position.set(0, h / 2, 0.02);
    g.add(topBar);
    var botBar = new THREE.Mesh(new THREE.BoxGeometry(w + ft, ft, fd), frameMat);
    botBar.position.set(0, -h / 2, 0.02);
    g.add(botBar);
    var leftBar = new THREE.Mesh(new THREE.BoxGeometry(ft, h + ft, fd), frameMat);
    leftBar.position.set(-w / 2, 0, 0.02);
    g.add(leftBar);
    var rightBar = new THREE.Mesh(new THREE.BoxGeometry(ft, h + ft, fd), frameMat);
    rightBar.position.set(w / 2, 0, 0.02);
    g.add(rightBar);

    // Projecting slate stone windowsill
    var sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.075, 0.22), sillMat);
    sill.position.set(0, -h / 2 - 0.05, 0.06);
    g.add(sill);

    // Crisp vertical & horizontal mullions
    for (var px = 1; px < this.data.panesX; px++) {
      var mx = -w / 2 + (w / this.data.panesX) * px;
      var vm = new THREE.Mesh(new THREE.BoxGeometry(0.055, h, 0.085), frameMat);
      vm.position.set(mx, 0, 0.02);
      g.add(vm);
    }
    for (var py = 1; py < this.data.panesY; py++) {
      var my = -h / 2 + (h / this.data.panesY) * py;
      var hm = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.085), frameMat);
      hm.position.set(0, my, 0.02);
      g.add(hm);
    }

    this.el.setObject3D('mesh', g);
  }
});


/* =========================================================================
 * v25 REALISTIC FRACTAL HIGHLANDS & ALPHA-CUTOUT GRASS CLUMPS:
 *   1. highland-terrain — Displaced heightfield ridges with slope vertex colors
 *   2. ground-grass     — 2,600 real feathered grass clumps (NO cones/pyramids!)
 * ========================================================================= */

AFRAME.registerComponent('highland-terrain', {
  init: function () {
    var g = new THREE.Group();
    var grassTex = getResortTex('assets/textures/grass.jpg', 5, 5);

    function fbm(x, z) {
      return (
        Math.sin(x * 0.14 + 0.7) * Math.cos(z * 0.13 + 0.2) * 0.50 +
        Math.sin(x * 0.29 - z * 0.24 + 1.4) * 0.28 +
        Math.cos(x * 0.53 + z * 0.47 - 0.8) * 0.14 +
        Math.sin(x * 0.92 - z * 0.81 + 2.1) * 0.08
      );
    }

    function smoothstep(a, b, x) {
      var t = Math.max(0.0, Math.min(1.0, (x - a) / (b - a)));
      return t * t * (3.0 - 2.0 * t);
    }

    function makeRidge(cx, cz, width, depth, maxHeight, rotY, seedOff) {
      var segX = 28, segZ = 24;
      var geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
      geo.rotateX(-Math.PI / 2);

      var pos = geo.attributes.position;
      var colors = new Float32Array(pos.count * 3);
      var tmpColor = new THREE.Color();

      for (var i = 0; i < pos.count; i++) {
        var lx = pos.getX(i);
        var lz = pos.getZ(i);
        var nx = lx / (width * 0.5);
        var nz = lz / (depth * 0.5);
        var r = Math.sqrt(nx * nx + nz * nz);
        // Very gentle squared-smoothstep skirt reaching -0.06 so edges melt seamlessly into flat lawn!
        var edge = 1.0 - smoothstep(0.18, 0.98, r);
        var falloff = edge * edge;

        var n = fbm(lx * 0.85 + seedOff, lz * 0.85 - seedOff * 0.6);
        var ridge = (0.64 + 0.36 * (1.0 - Math.abs(Math.sin(nx * 1.25 + n * 0.85))));
        var h = falloff * maxHeight * (0.68 + 0.45 * n) * ridge - (1.0 - edge) * 0.06;
        pos.setY(i, h);
      }

      geo.computeVertexNormals();
      var norm = geo.attributes.normal;

      for (var j = 0; j < pos.count; j++) {
        var y = pos.getY(j);
        var slopeUp = Math.max(0.0, Math.min(1.0, norm.getY(j))); // 1=flat, 0=vertical cliff
        var hFrac = Math.max(0.0, Math.min(1.0, y / Math.max(0.1, maxHeight)));

        // Base lawn tint = 1.0, 1.0, 1.0 (exact match to flat #ground grass!)
        var rCol = 1.0, gCol = 1.0, bCol = 1.0;

        // Subtle warm olive variation higher up on slopes
        var elevBlend = smoothstep(0.12, 0.65, hFrac);
        rCol += elevBlend * 0.06;
        gCol += elevBlend * 0.04;
        bCol -= elevBlend * 0.04;

        // Blend gently to rocky granite ONLY on genuinely steep upper faces
        var cliffBlend = (1.0 - smoothstep(0.66, 0.82, slopeUp)) * smoothstep(0.18, 0.45, hFrac);
        var rockR = 0.72, rockG = 0.69, rockB = 0.63;
        rCol = rCol * (1.0 - cliffBlend) + rockR * cliffBlend;
        gCol = gCol * (1.0 - cliffBlend) + rockG * cliffBlend;
        bCol = bCol * (1.0 - cliffBlend) + rockB * cliffBlend;

        tmpColor.setRGB(rCol, gCol, bCol);
        colors[j * 3] = tmpColor.r;
        colors[j * 3 + 1] = tmpColor.g;
        colors[j * 3 + 2] = tmpColor.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      var mat = new THREE.MeshStandardMaterial({
        map: grassTex,
        bumpMap: grassTex,
        bumpScale: 0.035,
        vertexColors: true,
        roughness: 0.96,
        metalness: 0.0
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(cx, 0, cz);
      mesh.rotation.y = rotY;
      mesh.receiveShadow = true;
      g.add(mesh);
    }

    // Natural sculpted highland ridges framing outer West & East edges (blending cleanly into the lawn!)
    makeRidge(-48, -18, 30, 36, 8.2, 0.18, 1.2);
    makeRidge(-44, 12, 26, 30, 5.8, -0.22, 4.7);
    makeRidge(-46, -38, 24, 26, 6.4, 0.35, 9.1);
    makeRidge(47, -22, 28, 38, 7.8, -0.15, 13.4);
    makeRidge(45, 12, 26, 32, 5.4, 0.28, 17.8);
    makeRidge(36, 34, 24, 24, 4.2, -0.4, 22.3);

    // Subtle rocky strata outcrops anchoring steeper ridge slopes
    var rockMat = new THREE.MeshStandardMaterial({ color: '#78746a', roughness: 0.96 });
    [
      [-39, 0.9, -18, 2.5, 1.3, 1.9],
      [-37, 0.65, 8, 2.0, 1.0, 1.6],
      [39, 0.85, -24, 2.4, 1.2, 2.0],
      [37, 0.7, 10, 2.1, 1.1, 1.7],
      [29, 0.45, 31, 1.8, 0.85, 1.4]
    ].forEach(function (rk) {
      var m = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 0), rockMat);
      m.position.set(rk[0], rk[1], rk[2]);
      m.scale.set(rk[3], rk[4], rk[5]);
      g.add(m);
    });

    this.el.setObject3D('mesh', g);
  }
});

AFRAME.registerComponent('ground-grass', {
  schema: {
    count: { type: 'number', default: 2600 }
  },
  init: function () {
    var count = this.data.count;
    // Build a 3-plane crossed alpha-cutout grass clump geometry (zero cones/pyramids!)
    var p1 = new THREE.PlaneGeometry(0.68, 0.50);
    p1.translate(0, 0.23, 0);
    var p2 = p1.clone();
    p2.rotateY(Math.PI / 3);
    var p3 = p1.clone();
    p3.rotateY((2 * Math.PI) / 3);

    // Manually merge p1, p2, p3 buffers cleanly with zero external dependency
    function mergePlanes(list) {
      var vCount = 0, iCount = 0;
      list.forEach(function (g) {
        vCount += g.attributes.position.count;
        iCount += g.index.count;
      });
      var pos = new Float32Array(vCount * 3);
      var norm = new Float32Array(vCount * 3);
      var uv = new Float32Array(vCount * 2);
      var idx = new Uint16Array(iCount);
      var vOff = 0, iOff = 0;
      list.forEach(function (g) {
        pos.set(g.attributes.position.array, vOff * 3);
        norm.set(g.attributes.normal.array, vOff * 3);
        uv.set(g.attributes.uv.array, vOff * 2);
        for (var k = 0; k < g.index.count; k++) {
          idx[iOff + k] = g.index.array[k] + vOff;
        }
        vOff += g.attributes.position.count;
        iOff += g.index.count;
      });
      var out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
      out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      out.setIndex(new THREE.BufferAttribute(idx, 1));
      return out;
    }

    var clumpGeo = mergePlanes([p1, p2, p3]);
    var tex = getResortTex('assets/textures/grass_tuft.png', 1, 1);
    var clumpMat = new THREE.MeshStandardMaterial({
      map: tex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.90,
      metalness: 0.0
    });

    var inst = new THREE.InstancedMesh(clumpGeo, clumpMat, count);
    inst.castShadow = false;
    inst.receiveShadow = false;

    var dummy = new THREE.Object3D();
    var color = new THREE.Color();
    var palette = ['#ffffff', '#e6f2d8', '#d4e8c4', '#eef7e2', '#c8e0b8'];
    var seed = 808;
    function rand() {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    }

    var placed = 0;
    var attempts = 0;
    while (placed < count && attempts < count * 5) {
      attempts++;
      var x = (rand() - 0.5) * 102;
      var z = (rand() - 0.5) * 102 - 3;
      if (x * x / (52 * 52) + (z + 3) * (z + 3) / (55 * 55) > 0.96) continue;
      if (z < -42.5) continue;
      if (Math.abs(x) < 3.6 && z > -44 && z < 44) continue;
      if (Math.abs(z + 2) < 2.2 && Math.abs(x) < 20) continue;
      if (Math.abs(z + 25) < 2.2 && Math.abs(x) < 20) continue;
      if (Math.abs(x) < 8.4 && z > 8.6 && z < 19.6) continue;
      if (Math.abs(x) < 8.5 && z > -20.5 && z < -9.5) continue;
      if (x * x + (z - 47.2) * (z - 47.2) < 46) continue;
      if (x > -21.5 && x < -14.5 && z > -9.8 && z < -3.8) continue;
      if (x > -21.5 && x < -14.5 && z > -0.2 && z < 5.8) continue;
      if (x > -33.0 && x < -26.0 && z > 7.5 && z < 13.5) continue;
      if (x > -33.0 && x < -26.0 && z > -2.5 && z < 3.5) continue;
      if (x > -22.5 && x < -15.5 && z > 9.5 && z < 15.5) continue;
      if (x > 9.0 && x < 28.0 && z > -10.5 && z < 6.5) continue;
      if (x > -42.0 && x < -16.5 && z > -36.5 && z < -13.5) continue;
      if (x > 18.6 && x < 29.0 && z > -32.6 && z < -23.8) continue;
      if (x > 11.8 && x < 21.8 && z > -23.2 && z < -16.0) continue;

      var s = 0.68 + rand() * 0.85;
      dummy.position.set(x, -0.02, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(s * (0.9 + rand() * 0.35), s * (0.8 + rand() * 0.4), s * (0.9 + rand() * 0.35));
      dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);
      color.set(palette[placed % palette.length]);
      inst.setColorAt(placed, color);
      placed++;
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.el.setObject3D('mesh', inst);
  }
});


/* Curved Sweeping Entrance Pathways branching West & East around the Helipad */
AFRAME.registerComponent('curved-pathways', {
  init: function () {
    var g = new THREE.Group();
    // 1x1 repeat on texture; geometry UVs use true arc-length so stone pavers are crisp & realistic!
    var stoneTex = getResortTex('assets/textures/pavers.jpg', 1, 1);
    stoneTex.wrapS = THREE.RepeatWrapping;
    stoneTex.wrapT = THREE.RepeatWrapping;
    var pathMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      bumpMap: stoneTex,
      bumpScale: 0.032,
      roughness: 0.82,
      metalness: 0.04,
      side: THREE.DoubleSide
    });
    var curbMat = new THREE.MeshStandardMaterial({ color: '#4d5359', roughness: 0.84 });
    var goldTrimMat = new THREE.MeshStandardMaterial({ color: '#c7a04a', roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide });
    var postMat = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 0.55, metalness: 0.4 });
    var lampMat = new THREE.MeshStandardMaterial({ color: '#ffe5a3', emissive: '#ffbf47', emissiveIntensity: 0.8 });

    function makeCurvePath(pts, width) {
      var curve = new THREE.CatmullRomCurve3(pts);
      var steps = 36;
      var hw = width * 0.5;
      var pos = [];
      var uv = [];
      var idx = [];
      var trimPos = [];
      var trimUv = [];
      var trimIdx = [];
      var arcLen = 0;
      var prevP = curve.getPoint(0);

      for (var i = 0; i <= steps; i++) {
        var t = i / steps;
        var p = curve.getPoint(t);
        if (i > 0) arcLen += p.distanceTo(prevP);
        prevP = p;

        var tan = curve.getTangent(t).normalize();
        // Right-hand side vector perpendicular to path direction on XZ plane
        var side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

        // Main stone paver ribbon (slightly raised above grass at y=0.036, zero z-fighting)
        pos.push(p.x - side.x * hw, 0.036, p.z - side.z * hw);
        pos.push(p.x + side.x * hw, 0.036, p.z + side.z * hw);
        var v = arcLen / 2.6; // ~2.6m per stone tile repeat (matches main boulevard!)
        uv.push(0, v);
        uv.push(1.25, v);

        // Winding fixed so cross-product normal faces STRICTLY UP (+Y)!
        if (i < steps) {
          var a = i * 2, b = a + 1, c = a + 2, d = a + 3;
          idx.push(a, b, c, b, d, c);
        }

        // Architectural flat slate curbs + warm bollard lights along both outer edges
        if (i < steps) {
          var pNext = curve.getPoint((i + 1) / steps);
          var segLen = p.distanceTo(pNext) + 0.06;
          var mid = p.clone().add(pNext).multiplyScalar(0.5);
          var segDir = pNext.clone().sub(p).normalize();
          var angleY = Math.atan2(segDir.x, segDir.z);
          var segSide = new THREE.Vector3(-segDir.z, 0, segDir.x).normalize();

          [-hw - 0.11, hw + 0.11].forEach(function (off) {
            var curbGeo = new THREE.BoxGeometry(0.22, 0.13, segLen);
            var curb = new THREE.Mesh(curbGeo, curbMat);
            curb.position.set(mid.x + segSide.x * off, 0.065, mid.z + segSide.z * off);
            curb.rotation.y = angleY;
            curb.receiveShadow = true;
            g.add(curb);
          });

          // Subtle gold edge inlay strip matching the main entrance spine
          [-hw + 0.18, hw - 0.18].forEach(function (off) {
            var stripGeo = new THREE.BoxGeometry(0.08, 0.012, segLen);
            var strip = new THREE.Mesh(stripGeo, goldTrimMat);
            strip.position.set(mid.x + segSide.x * off, 0.044, mid.z + segSide.z * off);
            strip.rotation.y = angleY;
            g.add(strip);
          });
        }

        // Low resort bollard lights every 9 segments
        if (i > 0 && i < steps && i % 9 === 0) {
          var bOff = (i % 18 === 0) ? (hw + 0.38) : (-hw - 0.38);
          var bx = p.x + side.x * bOff;
          var bz = p.z + side.z * bOff;
          var post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.62, 8), postMat);
          post.position.set(bx, 0.31, bz);
          g.add(post);
          var glow = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.11, 8), lampMat);
          glow.position.set(bx, 0.56, bz);
          g.add(glow);
        }
      }

      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      var m = new THREE.Mesh(geo, pathMat);
      m.receiveShadow = true;
      g.add(m);

      // Clean circular stone landing pad at the outer start of each path
      var endPt = pts[pts.length - 1];
      var padGeo = new THREE.CylinderGeometry(hw + 0.32, hw + 0.32, 0.072, 20);
      var pad = new THREE.Mesh(padGeo, pathMat);
      pad.position.set(endPt.x, 0.036, endPt.z);
      pad.receiveShadow = true;
      g.add(pad);
    }

    // West sweeping curved paved path branching from entrance spine around left side of Helipad
    makeCurvePath([
      new THREE.Vector3(-3.0, 0, 36.2),
      new THREE.Vector3(-9.5, 0, 37.8),
      new THREE.Vector3(-14.2, 0, 44.5),
      new THREE.Vector3(-15.5, 0, 52.5)
    ], 3.0);

    // East sweeping curved paved path branching from entrance spine around right side of Helipad (spawn starts at outer end!)
    makeCurvePath([
      new THREE.Vector3(3.0, 0, 36.2),
      new THREE.Vector3(9.5, 0, 37.8),
      new THREE.Vector3(14.5, 0, 44.5),
      new THREE.Vector3(16.2, 0, 52.5)
    ], 3.0);

    this.el.setObject3D('mesh', g);
  }
});

/* ======================== V28: PROCEDURAL TEXTURES (CanvasTexture PBR) ======================== */
AFRAME.registerComponent('procedural-textures', {
  init: function () {
    function makeCanvasTex(size, drawFn, rx, ry) {
      var canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      var ctx = canvas.getContext('2d');
      drawFn(ctx, size);
      var tex = new THREE.CanvasTexture(canvas);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx || 1, ry || 1);
      tex.needsUpdate = true;
      return tex;
    }

    // 1. Procedural Sand Ripple Bump Map (wind-swept coastal ripples + fine quartz grain)
    var sandRippleTex = makeCanvasTex(256, function (ctx, s) {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, s, s);
      for (var y = 0; y < s; y++) {
        var wave = Math.sin((y / s) * Math.PI * 16) * 0.5 + 0.5;
        var v = Math.round(108 + wave * 42);
        ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
        ctx.fillRect(0, y, s, 1);
      }
      for (var i = 0; i < 2400; i++) {
        var x = (i * 73) % s;
        var py = (i * 137) % s;
        var g = 110 + ((i * 29) % 45);
        ctx.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')';
        ctx.fillRect(x, py, 2, 1);
      }
    }, 18, 12);

    // 2. Procedural Plaster Stucco Micro-Relief Bump Map
    var stuccoTex = makeCanvasTex(256, function (ctx, s) {
      ctx.fillStyle = '#828282';
      ctx.fillRect(0, 0, s, s);
      for (var i = 0; i < 1600; i++) {
        var x = (i * 97) % s;
        var y = (i * 53) % s;
        var rad = 2 + (i % 5);
        var c = 112 + ((i * 19) % 36);
        ctx.fillStyle = 'rgba(' + c + ',' + c + ',' + c + ',0.35)';
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 3, 3);

    // 3. Procedural Ashlar Stone Mortar Bump/Roughness Map
    var stoneBumpTex = makeCanvasTex(256, function (ctx, s) {
      ctx.fillStyle = '#b4b4b4';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#3d3d3d';
      ctx.lineWidth = 4;
      var rows = 4;
      var rowH = s / rows;
      for (var r = 0; r < rows; r++) {
        var y = r * rowH;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(s, y);
        ctx.stroke();
        var off = (r % 2) * 32;
        for (var x = off; x < s; x += 64) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + rowH);
          ctx.stroke();
        }
      }
    }, 4, 4);

    // Expose for inspection & apply to matching scene materials after load
    window.SankofaProceduralTex = {
      sandRipple: sandRippleTex,
      plasterStucco: stuccoTex,
      stoneBump: stoneBumpTex
    };

    var sceneEl = this.el;
    setTimeout(function () {
      var applied = 0;
      sceneEl.object3D.traverse(function (node) {
        if (!node.isMesh || !node.material || !node.material.isMeshStandardMaterial) return;
        var name = (node.el && node.el.getAttribute && node.el.getAttribute('mixin')) || '';
        if (name.indexOf('mat-sand') !== -1 && !node.material.bumpMap) {
          node.material.bumpMap = sandRippleTex;
          node.material.bumpScale = 0.04;
          node.material.needsUpdate = true;
          applied++;
        } else if (name.indexOf('mat-plaster') !== -1 && !node.material.bumpMap) {
          node.material.bumpMap = stuccoTex;
          node.material.bumpScale = 0.022;
          node.material.needsUpdate = true;
          applied++;
        } else if (name.indexOf('mat-pavers') !== -1 && !node.material.bumpMap) {
          node.material.bumpMap = stoneBumpTex;
          node.material.bumpScale = 0.03;
          node.material.needsUpdate = true;
          applied++;
        }
      });
      window.SankofaProceduralTex.appliedCount = applied;
    }, 450);
  }
});

/* ======================== V28: EXTRA GPU INSTANCING (Pebbles & Wildflowers) ======================== */
AFRAME.registerComponent('instanced-details', {
  init: function () {
    var g = new THREE.Group();
    var dummy = new THREE.Object3D();
    var color = new THREE.Color();

    function rand(seed) {
      var s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
      return s - Math.floor(s);
    }

    // 1. 320 GPU-instanced coastal beach pebbles (1 single draw call!)
    var pebbleCount = 320;
    var pebbleGeo = new THREE.DodecahedronGeometry(0.18, 0);
    var pebbleMat = new THREE.MeshStandardMaterial({ roughness: 0.88, metalness: 0.04 });
    var pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
    pebbles.receiveShadow = true;
    var pCols = ['#8e8577', '#746f67', '#a89d8b', '#5e5b56', '#b8ae9c'];
    for (var i = 0; i < pebbleCount; i++) {
      var ang = rand(i * 3.1) * Math.PI * 2;
      var rad = 52.5 + rand(i * 5.7) * 11.2;
      var px = Math.cos(ang) * rad * 1.02;
      var pz = -4 + Math.sin(ang) * rad * 1.11;
      // Keep north pier corridor clear
      if (Math.abs(px) < 4.5 && pz < -48) pz += 8;
      dummy.position.set(px, 0.02 + rand(i * 7.3) * 0.04, pz);
      dummy.rotation.set(rand(i) * 3, rand(i * 2) * 3, rand(i * 4) * 3);
      var sx = 0.65 + rand(i * 9.1) * 1.35;
      dummy.scale.set(sx, sx * (0.45 + rand(i * 11.3) * 0.35), sx * (0.7 + rand(i * 13.7) * 0.5));
      dummy.updateMatrix();
      pebbles.setMatrixAt(i, dummy.matrix);
      color.set(pCols[i % pCols.length]);
      pebbles.setColorAt(i, color);
    }
    pebbles.instanceMatrix.needsUpdate = true;
    if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
    g.add(pebbles);

    // 2. 220 GPU-instanced lawn wildflowers (1 single draw call!)
    var flowerCount = 220;
    var flowerGeo = new THREE.DodecahedronGeometry(0.11, 0);
    var flowerMat = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.0, emissive: '#332200', emissiveIntensity: 0.12 });
    var flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
    var fCols = ['#f6d04d', '#f28b50', '#fff4df', '#e86f92', '#f7be4f'];
    var placed = 0;
    for (var k = 0; k < 600 && placed < flowerCount; k++) {
      var a2 = rand(k * 4.3 + 91) * Math.PI * 2;
      var r2 = 16.0 + rand(k * 6.1 + 17) * 32.0;
      var fx = Math.cos(a2) * r2;
      var fz = -2 + Math.sin(a2) * r2;
      // Avoid walkways, helipad, and core building footprints
      if (Math.abs(fx) < 5.2 && fz > -48 && fz < 42) continue;
      if (fx * fx + (fz - 47.2) * (fz - 47.2) < 9.5 * 9.5) continue;
      if (fx > 8 && fx < 29 && fz > -11 && fz < 7) continue;
      if (fx > -42 && fx < -16 && fz > -37 && fz < -13) continue;
      dummy.position.set(fx, 0.14 + rand(k * 2.9) * 0.12, fz);
      dummy.rotation.set(0, rand(k) * 6, 0);
      var fs = 0.75 + rand(k * 8.3) * 0.65;
      dummy.scale.set(fs, fs * 0.7, fs);
      dummy.updateMatrix();
      flowers.setMatrixAt(placed, dummy.matrix);
      color.set(fCols[placed % fCols.length]);
      flowers.setColorAt(placed, color);
      placed++;
    }
    flowers.count = placed;
    flowers.instanceMatrix.needsUpdate = true;
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
    g.add(flowers);

    this.el.setObject3D('mesh', g);
  }
});

/* ======================== V28: OPTICAL DEPTH OF FIELD (Custom GLSL Shader Pass) ======================== */

/* ======================== V28: SCROLL-DRIVEN SPLINE TOUR ANIMATION ======================== */


/* ======================== V29: HIGHLAND HEIGHTFIELD COLLISION HELPER ======================== */
window.getSankofaHighlandHeight = function (wx, wz) {
  var ridges = [
    [-48, -18, 30, 36, 8.2, 0.18, 1.2],
    [-44, 12, 26, 30, 5.8, -0.22, 4.7],
    [-46, -38, 24, 26, 6.4, 0.35, 9.1],
    [47, -22, 28, 38, 7.8, -0.15, 13.4],
    [45, 12, 26, 32, 5.4, 0.28, 17.8],
    [36, 34, 24, 24, 4.2, -0.4, 22.3]
  ];
  function smoothstep(a, b, x) {
    var t = Math.max(0.0, Math.min(1.0, (x - a) / (b - a)));
    return t * t * (3.0 - 2.0 * t);
  }
  function fbm(x, z) {
    return (
      Math.sin(x * 0.14 + 0.7) * Math.cos(z * 0.13 + 0.2) * 0.50 +
      Math.sin(x * 0.29 - z * 0.24 + 1.4) * 0.28 +
      Math.cos(x * 0.53 + z * 0.47 - 0.8) * 0.14 +
      Math.sin(x * 0.92 - z * 0.81 + 2.1) * 0.08
    );
  }
  var best = 0;
  for (var i = 0; i < ridges.length; i++) {
    var rk = ridges[i];
    var dx = wx - rk[0], dz = wz - rk[1];
    var c = Math.cos(-rk[5]), s = Math.sin(-rk[5]);
    var lx = dx * c - dz * s;
    var lz = dx * s + dz * c;
    var nx = lx / (rk[2] * 0.5);
    var nz = lz / (rk[3] * 0.5);
    var r = Math.sqrt(nx * nx + nz * nz);
    if (r >= 0.98) continue;
    var edge = 1.0 - smoothstep(0.18, 0.98, r);
    var falloff = edge * edge;
    var n = fbm(lx * 0.85 + rk[6], lz * 0.85 - rk[6] * 0.6);
    var ridge = 0.64 + 0.36 * (1.0 - Math.abs(Math.sin(nx * 1.25 + n * 0.85)));
    var h = falloff * rk[4] * (0.68 + 0.45 * n) * ridge;
    if (h > best) best = h;
  }
  return best;
};

/* ======================== V29: REAL SOARING COASTAL BIRDS ======================== */
AFRAME.registerComponent('sky-birds', {
  schema: { count: { type: 'number', default: 14 } },
  init: function () {
    this.birds = [];
    var wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.08);
    wingShape.quadraticCurveTo(0.45, 0.22, 0.95, 0.04);
    wingShape.lineTo(1.22, -0.06);
    wingShape.quadraticCurveTo(0.6, -0.02, 0, -0.14);
    wingShape.closePath();
    var wingGeoR = new THREE.ShapeGeometry(wingShape);
    wingGeoR.rotateX(-Math.PI / 2);
    var wingGeoL = wingGeoR.clone();
    wingGeoL.scale(-1, 1, 1);

    var bodyGeo = new THREE.ConeGeometry(0.08, 0.58, 7);
    bodyGeo.rotateX(Math.PI / 2);

    var whiteMat = new THREE.MeshStandardMaterial({ color: '#f6f7f9', roughness: 0.78, side: THREE.DoubleSide });
    var tipMat = new THREE.MeshStandardMaterial({ color: '#6b7785', roughness: 0.82, side: THREE.DoubleSide });

    for (var i = 0; i < this.data.count; i++) {
      var g = new THREE.Group();
      var sc = 0.75 + (i % 4) * 0.16;
      g.scale.setScalar(sc);

      var body = new THREE.Mesh(bodyGeo, whiteMat);
      g.add(body);

      var wingLPivot = new THREE.Group();
      wingLPivot.position.set(-0.04, 0.01, 0);
      wingLPivot.add(new THREE.Mesh(wingGeoL, i % 3 === 0 ? tipMat : whiteMat));
      g.add(wingLPivot);

      var wingRPivot = new THREE.Group();
      wingRPivot.position.set(0.04, 0.01, 0);
      wingRPivot.add(new THREE.Mesh(wingGeoR, i % 3 === 0 ? tipMat : whiteMat));
      g.add(wingRPivot);

      this.el.object3D.add(g);
      this.birds.push({
        group: g,
        wl: wingLPivot,
        wr: wingRPivot,
        cx: (i % 3 === 0 ? -18 : (i % 3 === 1 ? 14 : 0)),
        cz: -18 - (i % 4) * 14,
        radius: 16 + (i % 5) * 6.5,
        height: 17 + (i % 6) * 3.4,
        speed: 0.16 + (i % 4) * 0.035,
        flapSpeed: 4.4 + (i % 3) * 0.9,
        phase: (i / this.data.count) * Math.PI * 2
      });
    }
  },
  tick: function (time) {
    var t = (time || 0) * 0.001;
    this.birds.forEach(function (b) {
      var a = t * b.speed + b.phase;
      var x = b.cx + Math.cos(a) * b.radius;
      var z = b.cz + Math.sin(a) * b.radius * 0.86;
      var y = b.height + Math.sin(t * 0.8 + b.phase) * 1.4;
      b.group.position.set(x, y, z);
      b.group.rotation.y = Math.atan2(-Math.sin(a) * b.radius, Math.cos(a) * b.radius * 0.86);
      b.group.rotation.z = 0.18; // Graceful bank into turn
      // Alternate rhythmic wingbeats and brief gliding!
      var glideMask = Math.sin(t * 0.45 + b.phase) > 0.25 ? 0.12 : 1.0;
      var flap = Math.sin(t * b.flapSpeed + b.phase) * 0.58 * glideMask;
      b.wl.rotation.z = flap;
      b.wr.rotation.z = -flap;
    });
  }
});

/* ======================== V29: PERIODIC SEA ANIMALS (Breaching Dolphins & Turtle) ======================== */

/* ======================== V29: PROCEDURAL GEOMETRY ACCENTS (Buildings, Vehicles, Furniture) ======================== */
AFRAME.registerComponent('procedural-details', {
  init: function () {
    var g = new THREE.Group();
    var brassMat = new THREE.MeshStandardMaterial({ color: '#c49a38', roughness: 0.28, metalness: 0.85 });
    var ceramicMat = new THREE.MeshStandardMaterial({ color: '#e6dcc8', roughness: 0.34, metalness: 0.08 });
    var terraMat = new THREE.MeshStandardMaterial({ color: '#a85a38', roughness: 0.78 });

    // 1. Turned LatheGeometry decorative amphora vases at Reception & Entrance
    var vasePts = [
      new THREE.Vector2(0.01, 0.0), new THREE.Vector2(0.18, 0.0),
      new THREE.Vector2(0.28, 0.28), new THREE.Vector2(0.24, 0.52),
      new THREE.Vector2(0.12, 0.66), new THREE.Vector2(0.18, 0.78)
    ];
    var vaseGeo = new THREE.LatheGeometry(vasePts, 16);
    [[-3.6, 0.32, 16.5], [3.6, 0.32, 16.5], [-4.8, 1.0, 28.0], [4.8, 1.0, 28.0]].forEach(function (pos, i) {
      var v = new THREE.Mesh(vaseGeo, i < 2 ? ceramicMat : terraMat);
      v.position.set(pos[0], pos[1], pos[2]);
      v.castShadow = true;
      g.add(v);
    });

    // 2. Sculpted brass finial spires atop Reception & Entrance corner plinths (LatheGeometry)
    var finialPts = [
      new THREE.Vector2(0.01, 0.0), new THREE.Vector2(0.22, 0.08),
      new THREE.Vector2(0.12, 0.25), new THREE.Vector2(0.18, 0.42),
      new THREE.Vector2(0.06, 0.68), new THREE.Vector2(0.01, 0.92)
    ];
    var finialGeo = new THREE.LatheGeometry(finialPts, 12);
    [[-9.0, 5.15, 14.4], [9.0, 5.15, 14.4], [-6.1, 7.65, 28.0], [6.1, 7.65, 28.0]].forEach(function (pos) {
      var f = new THREE.Mesh(finialGeo, brassMat);
      f.position.set(pos[0], pos[1], pos[2]);
      g.add(f);
    });

    // 3. Turned ceramic bowl centerpieces on Restaurant dining tables (furniture procedural detail!)
    var bowlPts = [
      new THREE.Vector2(0.01, 0.0), new THREE.Vector2(0.12, 0.02),
      new THREE.Vector2(0.22, 0.12), new THREE.Vector2(0.24, 0.16)
    ];
    var bowlGeo = new THREE.LatheGeometry(bowlPts, 14);
    [[13.3, 1.38, -5.9], [13.3, 1.38, -2.0], [13.3, 1.38, 1.9],
     [17.7, 1.38, -5.9], [17.7, 1.38, -2.0], [17.7, 1.38, 1.9]].forEach(function (pos) {
      var b = new THREE.Mesh(bowlGeo, ceramicMat);
      b.position.set(pos[0], pos[1], pos[2]);
      g.add(b);
    });

    // 4. Sculpted brass nose cone & rotor cap accent on Helicopter (vehicle procedural detail!)
    var conePts = [
      new THREE.Vector2(0.01, 0.0), new THREE.Vector2(0.26, 0.06),
      new THREE.Vector2(0.18, 0.24), new THREE.Vector2(0.01, 0.36)
    ];
    var cap = new THREE.Mesh(new THREE.LatheGeometry(conePts, 14), brassMat);
    cap.position.set(0, 2.38, 47.2);
    g.add(cap);

    this.el.setObject3D('mesh', g);
  }
});

/* mesh-collision (camera component, listed after player-collision)
 * Builds solid boxes from the visible geometry, so rails, glass, walls and chairs block the visitor. */
AFRAME.registerComponent('mesh-collision', {
  schema: { radius: { default: 0.28 }, eye: { default: 1.65 }, step: { default: 0.55 } },

  init: function () {
    this.boxes = null;
    this.doors = [];
    this.pos = new THREE.Vector3();
    this.last = null;
    var self = this;
    // Build several times: some models appear after the scene first loads.
    [1500, 5000, 10000].forEach(function (ms) {
      window.setTimeout(function () { self.build(); }, ms);
    });
  },

  // Meshes that belong to a moving door leaf are measured live.
  doorMeshes: function () {
    var set = new Set();
    document.querySelectorAll('[sliding-door],[push-door],[swing-door]').forEach(function (el) {
      ['sliding-door', 'push-door', 'swing-door'].forEach(function (name) {
        var d = el.getAttribute(name);
        if (!d) return;
        [d.leftId, d.rightId, d.pivotId].forEach(function (id) {
          var leaf = id && document.getElementById(id);
          if (leaf) leaf.object3D.traverse(function (n) { if (n.isMesh) set.add(n); });
        });
      });
    });
    return set;
  },

  build: function () {
    this.doors = [];
    var self = this, boxes = [], doorSet = this.doorMeshes();
    var up = new THREE.Vector3(), m = new THREE.Matrix4(), world = new THREE.Matrix4();
    var root = this.el.sceneEl.object3D;
    root.updateMatrixWorld(true);

    function add(geometry, matrix) {
      // Ignore ramps and sloped stair parts: their boxes would wall off the stairs.
      up.setFromMatrixColumn(matrix, 1).normalize();
      var tilt = Math.abs(up.y);
      if (tilt < 0.996 && tilt > 0.17) return;
      var b = geometry.boundingBox.clone().applyMatrix4(matrix);
      // Very wide pieces are floors, roofs or terrain.
      var wide = Math.min(b.max.x - b.min.x, b.max.z - b.min.z);
      // Seating tiers are about 1.6 m deep and must stay solid.
      if (wide > 1.7 || (wide > 1.5 && b.max.y - b.min.y < 0.6)) return;
      if (!isFinite(b.min.x + b.max.x + b.min.z + b.max.z)) return;
      boxes.push(b);
    }

    root.traverseVisible(function (n) {
      if (!n.isMesh || !n.material || Array.isArray(n.material)) return;
      var mat = n.material;
      if (n.userData.noCollide) return; // water drops
      // alphaTest marks foliage and nets; near-zero opacity marks click targets.
      if (!mat.visible || mat.alphaTest > 0 || mat.opacity < 0.1) return;
      if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
      if (doorSet.has(n)) { self.doors.push(n); return; }
      if (n.isInstancedMesh) {
        for (var i = 0; i < n.count; i++) {
          n.getMatrixAt(i, m);
          add(n.geometry, world.multiplyMatrices(n.matrixWorld, m));
        }
      } else {
        add(n.geometry, n.matrixWorld);
      }
    });
    this.boxes = boxes;
    console.info('mesh-collision: ' + boxes.length + ' solid boxes');
  },

  // True if moving from (ax, az) to (x, z) enters a box at body height.
  blocked: function (boxes, x, z, ax, az, feet) {
    var r = this.data.radius, low = feet + this.data.step, high = feet + this.data.eye;
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      if (b.max.y < low || b.min.y > high) continue;
      if (x < b.min.x - r || x > b.max.x + r || z < b.min.z - r || z > b.max.z + r) continue;
      // Never trap someone who is already inside this box.
      if (ax >= b.min.x - r && ax <= b.max.x + r && az >= b.min.z - r && az <= b.max.z + r) continue;
      return true;
    }
    return false;
  },

  // An open sliding or push door always leaves a clear passage.
  inDoorway: function (x, y, z) {
    var doors = document.querySelectorAll('[sliding-door],[push-door]');
    for (var i = 0; i < doors.length; i++) {
      var c = doors[i].components['sliding-door'] || doors[i].components['push-door'];
      if (!c || c.progress < 0.6) continue;
      var v = doors[i].object3D.worldToLocal(new THREE.Vector3(x, y, z));
      if (Math.abs(v.x) < 1.4 && Math.abs(v.z) < 0.9) return true;
    }
    return false;
  },

  tick: function () {
    if (!this.boxes) return;
    var obj = this.el.object3D, p = this.pos;
    obj.getWorldPosition(p);
    var a = this.last;
    // Jump buttons and teleports are not walking.
    if (!a || window.resortJumping || Math.hypot(p.x - a.x, p.z - a.z) > 2) {
      this.last = p.clone();
      return;
    }
    var live = this.doors.map(function (n) {
      n.updateWorldMatrix(true, false);
      return n.geometry.boundingBox.clone().applyMatrix4(n.matrixWorld);
    });
    var self = this, feet = p.y - this.data.eye;
    function hit(x, z) {
      if (self.inDoorway(x, p.y, z)) return false;
      return self.blocked(self.boxes, x, z, a.x, a.z, feet) || self.blocked(live, x, z, a.x, a.z, feet);
    }
    // Check in small steps so a slow frame cannot skip through a thin rail.
    var steps = Math.max(1, Math.ceil(Math.hypot(p.x - a.x, p.z - a.z) / 0.15));
    var x = a.x, z = a.z, dx = (p.x - a.x) / steps, dz = (p.z - a.z) / steps;
    for (var i = 0; i < steps; i++) {
      if (!hit(x + dx, z)) x += dx;   // separate axes let you slide along a wall
      if (!hit(x, z + dz)) z += dz;
    }
    a.set(x, p.y, z);
    if (x !== p.x || z !== p.z) {
      p.x = x; p.z = z;
      obj.position.copy(obj.parent.worldToLocal(p));
    }
  }
});

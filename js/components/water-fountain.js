/* real-fountain: hundreds of droplets on true ballistic paths, stretched along their motion,
 * with spreading ripples. One InstancedMesh, so the drops cost a single draw call. */
AFRAME.registerComponent('real-fountain', {
  schema: { streams: { default: 12 }, dropsPerStream: { default: 36 } },
  init: function () {
    var mat = new THREE.MeshStandardMaterial({ color: '#e8fbff', emissive: '#5f8f9c', roughness: 0.1,
      metalness: 0.3, transparent: true, opacity: 0.7, depthWrite: false });
    this.drops = [];
    var self = this;
    function jet(count, angle, reach, rise, width) {
      for (var i = 0; i < count; i++) {
        self.drops.push({ angle: angle + (Math.random() - 0.5) * width, offset: (i + Math.random()) / count,
          reach: reach * (0.93 + Math.random() * 0.14), rise: rise * (0.94 + Math.random() * 0.12),
          size: 0.6 + Math.random() * 0.8 });
      }
    }
    for (var s = 0; s < this.data.streams; s++) {
      jet(this.data.dropsPerStream, s / this.data.streams * Math.PI * 2, 1.5, 1.1, 0.07);
    }
    for (var c = 0; c < 8; c++) jet(24, c / 8 * Math.PI * 2, 0.35, 1.8, 0.8); // centre plume

    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 5, 4), mat, this.drops.length);
    this.mesh.frustumCulled = false;
    this.mesh.userData.noCollide = true;
    this.el.object3D.add(this.mesh);

    var ringGeo = new THREE.RingGeometry(0.9, 1, 40);
    this.ripples = [0, 1, 2].map(function () {
      var r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#f2fdff', transparent: true, depthWrite: false }));
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.04;
      r.userData.noCollide = true;
      self.el.object3D.add(r);
      return r;
    });
    this.dummy = new THREE.Object3D();
    this.up = new THREE.Vector3(0, 1, 0);
    this.dir = new THREE.Vector3();
  },
  tick: function (time) {
    var t = time / 1000, o = this.dummy;
    for (var i = 0; i < this.drops.length; i++) {
      var d = this.drops[i];
      var u = (t * 0.85 + d.offset) % 1;
      var cos = Math.cos(d.angle), sin = Math.sin(d.angle), r = 0.08 + u * d.reach;
      // Height follows gravity: a parabola from the nozzle down to the water.
      o.position.set(cos * r, 0.95 + 4 * d.rise * u * (1 - u) - 0.85 * u * u, sin * r);
      this.dir.set(cos * d.reach, 4 * d.rise * (1 - 2 * u) - 1.7 * u, sin * d.reach);
      var speed = this.dir.length();
      o.quaternion.setFromUnitVectors(this.up, this.dir.normalize());
      o.scale.set(d.size, d.size * (1 + speed * 0.7), d.size);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.ripples.forEach(function (ring, k) {
      var u = (t * 0.6 + k / 3) % 1;
      ring.scale.setScalar(1.2 + u * 0.8);
      ring.material.opacity = 0.45 * (1 - u);
    });
  }
});

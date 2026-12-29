/* gradient-sky (scene component)
 * Graded skies for sunset and night, plus sky reflections on glass, metal and water. */
AFRAME.registerComponent('gradient-sky', {
  init: function () {
    this.cache = {};
    var self = this;
    this.el.addEventListener('preset-change', function (e) { self.apply(e.detail.name); });
  },
  make: function (name) {
    var stops = {
      Day: ['#3f7fc4', '#8fc1e8', '#e4f0f6', '#6b7a5a'],
      Sunset: ['#2e3a6e', '#b06a86', '#ffc27a', '#6e5140'],
      Night: ['#040818', '#0d1a36', '#26395c', '#0a0f18']
    }[name];
    var c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    var ctx = c.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 256);
    [0, 0.3, 0.5, 0.62].forEach(function (at, i) { g.addColorStop(at, stops[i]); });
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
    if (name === 'Night') {
      ctx.fillStyle = '#dfe8ff';
      for (var k = 0; k < 260; k++) ctx.fillRect((k * 197) % 512, (k * 83) % 112, 1, 1);
    } else {
      // Soft layered clouds, then a hazy sun.
      var tint = name === 'Day' ? '255,255,255' : '255,214,190';
      for (var n = 0; n < 160; n++) {
        var cluster = n % 16;
        this.puff(ctx, (cluster * 97 + (n * 13) % 46) % 512, 40 + (cluster * 29) % 62 + (n % 5) * 2,
          7 + (n * 7) % 12, tint, 0.16);
      }
      this.puff(ctx, 140, name === 'Day' ? 45 : 108, 34, '255,238,200', 0.95);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.encoding = THREE.sRGBEncoding;
    var pmrem = new THREE.PMREMGenerator(this.el.renderer);
    var env = pmrem.fromEquirectangular(tex).texture;
    pmrem.dispose();
    return { env: env, sky: new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false }) };
  },
  puff: function (ctx, x, y, r, rgb, alpha) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  },
  // Point particles draw as squares unless given a round texture.
  softenParticles: function () {
    if (!this.dot) {
      var c = document.createElement('canvas');
      c.width = c.height = 32;
      this.puff(c.getContext('2d'), 16, 16, 16, '255,255,255', 1);
      this.dot = new THREE.CanvasTexture(c);
    }
    var dot = this.dot;
    this.el.object3D.traverse(function (n) {
      var m = n.isPoints && n.material;
      if (!m || !m.isPointsMaterial || m.map) return;
      m.map = dot;
      m.transparent = true;
      m.depthWrite = false;
      m.needsUpdate = true;
    });
  },
  apply: function (name) {
    this.softenParticles();
    var set = this.cache[name] || (this.cache[name] = this.make(name));
    var sky = document.getElementById('resort-sky').getObject3D('mesh');
    sky.material = set.sky;
    this.el.object3D.traverse(function (n) {
      var m = n.isMesh && n.material;
      if (!m || !m.isMeshStandardMaterial || m.metalness < 0.3) return;
      if (!m.envMap) m.needsUpdate = true;
      m.envMap = set.env;
      m.envMapIntensity = 0.9;
    });
  }
});

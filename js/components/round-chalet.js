/* round-chalet: circular walls, windows, deck rail and conical thatch roof for one hut.
 * The doorway faces +X. Uses getResortTex and instanceRepeats from resort-effects.js. */
AFRAME.registerComponent('round-chalet', {
  schema: { radius: { default: 2.6 } },
  init: function () {
    var R = this.data.radius, parts = new THREE.Group(), shell = new THREE.Group();
    function mat(tex, x, y, color) {
      return new THREE.MeshStandardMaterial({ map: getResortTex('assets/textures/' + tex, x, y), color: color || '#ffffff', roughness: 0.9 });
    }
    var plaster = mat('plaster.jpg', 1, 1), teak = mat('teak.jpg', 1, 1);
    var glass = new THREE.MeshStandardMaterial({ color: '#8fbfd0', roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.4 });

    // A flat piece tangent to a circle of radius r at the given angle.
    function piece(material, r, deg, width, height, depth, y) {
      var a = THREE.MathUtils.degToRad(deg);
      var m = new THREE.Mesh(new THREE.BoxGeometry(depth, height, width), material);
      m.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      m.rotation.y = -a;
      parts.add(m);
    }
    var step = 9, w = 2 * R * Math.tan(THREE.MathUtils.degToRad(step / 2)) + 0.02;
    for (var deg = 0; deg < 360; deg += step) {
      var off = Math.min(deg, 360 - deg); // degrees away from the door
      if (off < 18) {
        piece(plaster, R, deg, w, 0.56, 0.2, 3.93); // lintel
      } else if ([90, 180, 270].some(function (c) { return Math.abs(deg - c) <= 18; })) {
        piece(plaster, R, deg, w, 0.75, 0.2, 1.87);
        piece(glass, R, deg, w, 1.45, 0.05, 2.97);
        piece(plaster, R, deg, w, 0.52, 0.2, 3.95);
        piece(teak, R, deg, w, 0.07, 0.26, 2.28);
        piece(teak, R, deg, 0.06, 1.45, 0.14, 2.97);
      } else {
        piece(plaster, R, deg, w, 2.72, 0.2, 2.85);
      }
    }
    // Porch rail, open at the stairs
    for (var p = 30; p <= 330; p += 15) {
      piece(teak, 3.1, p, 0.08, 0.95, 0.08, 1.96);
      if (p < 330) piece(teak, 3.075, p + 7.5, 0.83, 0.08, 0.08, 2.44);
    }
    function add(geometry, material, y) {
      var m = new THREE.Mesh(geometry, material);
      m.position.y = y;
      shell.add(m);
      return m;
    }
    add(new THREE.CylinderGeometry(3.2, 3.2, 0.22, 48), teak, 1.38);
    add(new THREE.CircleGeometry(R - 0.1, 48), mat('teak.jpg', 3, 3, '#b08a6a'), 1.505).rotation.x = -Math.PI / 2;
    add(new THREE.CircleGeometry(1.4, 40), mat('fabric_linen.jpg', 2, 2, '#334d7a'), 1.52).rotation.x = -Math.PI / 2;
    add(new THREE.ConeGeometry(4.1, 2.5, 48, 1, true), mat('thatch.jpg', 8, 2), 5.35).material.side = THREE.DoubleSide;
    add(new THREE.ConeGeometry(2.3, 1.5, 40, 1, true), mat('thatch.jpg', 5, 1, '#d9c39a'), 6.2);
    add(new THREE.SphereGeometry(0.16, 12, 8), teak, 7.0);

    shell.add(instanceRepeats(parts));
    this.el.setObject3D('mesh', shell);
  }
});

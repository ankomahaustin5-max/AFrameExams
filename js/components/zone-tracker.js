/* zone-tracker (scene component)
 * One source of truth for "where am I": updates the info panel and the active nav button.
 * Uses the CAMERA's world position, because wasd-controls moves the camera, not the rig. */
(function () {
  // name: [centre x, centre z, radius, title, subtitle, description]
  var ZONES = {
    'Helipad': [0, 47, 9, 'Private Helipad', 'Island arrival', 'Landing pad with amber perimeter beacons and the resort helicopter.'],
    'Entrance': [0, 28, 10, 'Entrance Arch', 'Inspired by Black Star Gate, Accra', 'Ceremonial gateway with plaster piers, teak plinths and the resort sign.'],
    'Reception': [0, 14, 9, 'Glass Reception', 'Guest welcome pavilion', 'Lobby with sliding doors, Ghanaian artwork, a directory board and lounge seating.'],
    'Chalets': [-23, 3, 14, 'Guest Chalets', 'Five stilted thatched rooms', 'Climb the timber steps and walk in: each chalet has a furnished bedroom.'],
    'Restaurant': [18, -2, 11, 'Restaurant and Dining', 'Open-air terrace', 'Thatched dining pavilion with table settings, serving bar and string lights.'],
    'Lagoon Pool': [0, -15, 10, 'Lagoon Pool and Nsu Bar', 'Poolside', 'Rippling pool with koi, fountain, loungers and the Nsu Bar.'],
    'Conference': [-29, -25, 16, 'Grand Event Centre', 'Inspired by the National Theatre of Ghana', 'Auditorium with a stage, screen and tiered seating.'],
    'Gym & Court': [23, -28, 10, 'Fitness Pavilion and Court', 'Sports zone', 'Glass-walled gym beside the basketball court.'],
    'Canopy Walk': [26, -30, 14, 'Canopy Walkway', 'Inspired by Kakum National Park', 'Timber walkway above the forest.'],
    'Beach': [0, -55, 15, 'Beachfront and Pier', 'Atlantic shoreline', 'Sand, pier lanterns, kayak, campfire and lighthouse.'],
    'Aerial View': [0, 0, 0, 'Aerial Overview', 'Master plan', 'The whole island from above. Pick a place below to go there.']
  };

  AFRAME.registerComponent('zone-tracker', {
    init: function () {
      this.pos = new THREE.Vector3();
      this.current = null;
      this.held = null;
      this.tick = AFRAME.utils.throttleTick(this.tick, 300, this);
    },
    // Keep the chosen destination shown until the visitor walks 3 m away from it.
    hold: function (name, target) {
      this.held = target;
      this.show(name);
    },
    show: function (name) {
      var z = ZONES[name];
      if (!z || name === this.current) return;
      this.current = name;
      document.getElementById('info-title').textContent = z[3];
      document.getElementById('info-inspiration').textContent = z[4];
      document.getElementById('info-desc').textContent = z[5];
      document.querySelectorAll('.hud-chip').forEach(function (chip) {
        chip.classList.toggle('is-active', chip.textContent.trim() === name);
      });
    },
    tick: function () {
      var cam = this.el.camera;
      if (!cam) return;
      cam.getWorldPosition(this.pos);
      var p = this.pos;
      if (this.held) {
        if (Math.hypot(p.x - this.held.x, p.z - this.held.z) < 3) return;
        this.held = null;
      }
      var best = null, bestScore = 1;
      for (var name in ZONES) {
        var z = ZONES[name];
        // The canopy deck sits above the gym area, so height separates the two.
        if (name === 'Canopy Walk' && p.y < 4) continue;
        var score = Math.hypot(p.x - z[0], p.z - z[1]) / (z[2] || 0.001);
        if (name === 'Canopy Walk') score *= 0.1;
        if (score <= bestScore) { bestScore = score; best = name; }
      }
      if (best) this.show(best);
    }
  });
})();

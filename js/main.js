/*
 * Sankofa Horizons — HUD & Scene Controller (v3)
 * Real pathway point lights, backlit glowing signs, fireflies, Day/Sunset/Night + Auto Cycle
 */
(function () {
  var scene = document.getElementById('resort-scene');
  var sky = document.getElementById('resort-sky');
  var sun = document.getElementById('sun-light');
  var ambient = document.getElementById('ambient-light');
  var cameraRig = document.getElementById('camera-rig');
  var lampBulbs = document.querySelectorAll('.lamp-bulb');
  var warmLights = document.querySelectorAll('.window-glow');
  var pathLights = document.querySelectorAll('.path-light');
  var glowSigns = document.querySelectorAll('.sign-glow');
  var clouds = document.querySelectorAll('.cloud-card');
  var halos = document.querySelectorAll('.ground-halo');

  var btnTime = document.getElementById('btn-time');
  var btnCycle = document.getElementById('btn-cycle');
  var btnWind = document.getElementById('btn-wind');
  var btnHelp = document.getElementById('btn-help');
  var helpPanel = document.getElementById('help-panel');
  var btnInfo = document.getElementById('btn-info');
  var infoPanel = document.getElementById('info-panel');
  var btnInfoClose = document.getElementById('btn-info-close');
  var infoTitle = document.getElementById('info-title');
  var infoSub = document.getElementById('info-inspiration');
  var infoBody = document.getElementById('info-desc');

  var navChips = document.querySelectorAll('.hud-chip');

  var presets = [
    {
      name: 'Day',
      useTex: true,
      sky: '#ffffff',
      fogColor: '#cfe4f2',
      fogDensity: 0.0045,
      sunColor: '#fff3dc',
      sunIntensity: 1.05,
      sunPos: '32 44 26',
      ambientColor: '#fff7e8',
      groundColor: '#4d6641',
      ambientIntensity: 0.72,
      lampGlow: 0.25,
      windowGlow: 0.14,
      pointIntensity: 0.0,
      signGlow: 0.08,
      haloOpacity: 0.0,
      cloudOpacity: 0.85,
      cloudColor: '#ffffff'
    },
    {
      name: 'Sunset',
      useTex: false,
      sky: '#e08655',
      fogColor: '#d9936a',
      fogDensity: 0.0062,
      sunColor: '#ffbe82',
      sunIntensity: 0.88,
      sunPos: '-40 15 -16',
      ambientColor: '#ffe0be',
      groundColor: '#8e806c',
      ambientIntensity: 0.82,
      lampGlow: 1.35,
      windowGlow: 0.9,
      pointIntensity: 1.15,
      signGlow: 0.85,
      haloOpacity: 0.65,
      cloudOpacity: 0.68,
      cloudColor: '#ffd4b5'
    },
    {
      name: 'Night',
      useTex: false,
      sky: '#0c1528',
      fogColor: '#101b33',
      fogDensity: 0.0085,
      sunColor: '#9db8ff',
      sunIntensity: 0.48,
      sunPos: '-24 30 -18',
      ambientColor: '#5670a3',
      groundColor: '#30414f',
      ambientIntensity: 0.62,
      lampGlow: 2.0,
      windowGlow: 1.4,
      pointIntensity: 1.65,
      signGlow: 1.35,
      haloOpacity: 0.9,
      cloudOpacity: 0.22,
      cloudColor: '#8ba2c7'
    }
  ];

  var presetIndex = 1;
  var cycleTimer = null;

  function applyPreset(index) {
    var p = presets[index];
    btnTime.textContent = 'Time: ' + p.name;
    btnTime.setAttribute('aria-pressed', String(index !== 0));

    if (p.useTex) {
      sky.setAttribute('src', '#tex-sky-day');
      sky.setAttribute('color', '#ffffff');
    } else {
      sky.removeAttribute('src');
      sky.setAttribute('color', p.sky);
    }

    scene.setAttribute('fog', 'type: exponential; color: ' + p.fogColor + '; density: ' + p.fogDensity);
    sun.setAttribute('light', 'color: ' + p.sunColor + '; intensity: ' + p.sunIntensity);
    sun.setAttribute('position', p.sunPos);
    ambient.setAttribute('light', 'color: ' + p.ambientColor + '; groundColor: ' + p.groundColor + '; intensity: ' + p.ambientIntensity);

    lampBulbs.forEach(function (bulb) {
      bulb.setAttribute('material', 'emissiveIntensity', p.lampGlow);
    });
    warmLights.forEach(function (win) {
      win.setAttribute('material', 'emissiveIntensity', p.windowGlow);
    });
    pathLights.forEach(function (pl) {
      pl.setAttribute('light', 'intensity', p.pointIntensity);
    });
    glowSigns.forEach(function (sg) {
      sg.setAttribute('material', 'emissiveIntensity', p.signGlow);
    });
    clouds.forEach(function (card) {
      card.setAttribute('material', 'color', p.cloudColor);
      card.setAttribute('material', 'opacity', p.cloudOpacity);
    });
    halos.forEach(function (h) {
      h.setAttribute('material', 'opacity', p.haloOpacity);
    });
    scene.emit('preset-change', { name: p.name });
    if (window.skyAtmosphereCtrl) {
      window.skyAtmosphereCtrl.setMode(p.name);
    }
    if (window.firefliesCtrl) {
      window.firefliesCtrl.setVisible(p.name === 'Day' ? 0.0 : (p.name === 'Sunset' ? 0.45 : 0.92));
    }
    if (window.pierLanternsCtrl) {
      window.pierLanternsCtrl.setIntensity(p.name === 'Day' ? 0.35 : (p.name === 'Sunset' ? 1.4 : 2.1));
    }
    if (window.lighthouseCtrl) {
      window.lighthouseCtrl.setBeamOpacity(p.name === 'Day' ? 0.0 : (p.name === 'Sunset' ? 0.3 : 0.45));
    }
  }

  btnTime.addEventListener('click', function () {
    presetIndex = (presetIndex + 1) % presets.length;
    applyPreset(presetIndex);
  });

  btnCycle.addEventListener('click', function () {
    if (cycleTimer === null) {
      cycleTimer = window.setInterval(function () {
        presetIndex = (presetIndex + 1) % presets.length;
        applyPreset(presetIndex);
      }, 7000);
      btnCycle.textContent = 'Auto Cycle: On';
      btnCycle.setAttribute('aria-pressed', 'true');
    } else {
      window.clearInterval(cycleTimer);
      cycleTimer = null;
      btnCycle.textContent = 'Auto Cycle: Off';
      btnCycle.setAttribute('aria-pressed', 'false');
    }
  });


  // Toggle Strong Coastal Wind (whips trees, palms, flags, clouds, campfire & helicopter rotors!)
  var windStrong = false;
  if (btnWind) {
    btnWind.addEventListener('click', function () {
      windStrong = !windStrong;
      window.resortWindMultiplier = windStrong ? 3.2 : 1.0;
      btnWind.textContent = windStrong ? 'Wind: Strong' : 'Wind: Calm';
      btnWind.setAttribute('aria-pressed', String(windStrong));
    });
  }

  btnHelp.addEventListener('click', function () {
    var opening = helpPanel.hasAttribute('hidden');
    if (opening) helpPanel.removeAttribute('hidden');
    else helpPanel.setAttribute('hidden', '');
    btnHelp.setAttribute('aria-expanded', String(opening));
  });

  if (btnInfo && infoPanel) {
    btnInfo.addEventListener('click', function () {
      var opening = infoPanel.hasAttribute('hidden');
      if (opening) infoPanel.removeAttribute('hidden');
      else infoPanel.setAttribute('hidden', '');
      btnInfo.setAttribute('aria-expanded', String(opening));
    });
  }
  if (btnInfoClose && infoPanel && btnInfo) {
    btnInfoClose.addEventListener('click', function () {
      infoPanel.setAttribute('hidden', '');
      btnInfo.setAttribute('aria-expanded', 'false');
    });
  }

  var moveAnim = null;
  function parseVec(str) {
    var parts = (str || '0 0 0').trim().split(/\s+/).map(Number);
    return { x: parts[0] || 0, y: parts[1] || 0, z: parts[2] || 0 };
  }

  var camEl = cameraRig.querySelector('a-camera');
  function resetCameraLocal() {
    if (!camEl) return;
    camEl.setAttribute('position', '0 1.65 0');
    var lc = camEl.components && camEl.components['look-controls'];
    if (lc) {
      if (lc.pitchObject) lc.pitchObject.rotation.set(0, 0, 0);
      if (lc.yawObject) lc.yawObject.rotation.set(0, 0, 0);
    }
  }

  function jumpToView(pos, rot, zoneLabel) {
    var tracker = scene.components['zone-tracker'];
    if (zoneLabel && tracker) tracker.hold(zoneLabel, parseVec(pos));
    if (!pos) return;
    if (moveAnim) cancelAnimationFrame(moveAnim);

    // ALWAYS reset local camera offset & mouse-drag angle so every tab gives the exact fresh view!
    resetCameraLocal();

    var curP = cameraRig.getAttribute('position');
    var curR = cameraRig.getAttribute('rotation');
    var startP = { x: curP.x, y: curP.y, z: curP.z };
    var startR = { x: curR.x, y: curR.y, z: curR.z };
    var endP = parseVec(pos);
    var endR = rot ? parseVec(rot) : startR;
    var startTime = performance.now();
    var duration = 680;

    function step(now) {
      var t = Math.min(1, (now - startTime) / duration);
      var ease = 1 - Math.pow(1 - t, 3);
      cameraRig.setAttribute('position', {
        x: startP.x + (endP.x - startP.x) * ease,
        y: startP.y + (endP.y - startP.y) * ease,
        z: startP.z + (endP.z - startP.z) * ease
      });
      cameraRig.setAttribute('rotation', {
        x: startR.x + (endR.x - startR.x) * ease,
        y: startR.y + (endR.y - startR.y) * ease,
        z: startR.z + (endR.z - startR.z) * ease
      });
      if (t < 1) moveAnim = requestAnimationFrame(step);
      else { moveAnim = null; window.resortJumping = false; }
    }
    moveAnim = requestAnimationFrame(step);
    window.resortJumping = true;
  }

  // Apply Sunset preset automatically as soon as scene loads!
  var sceneEl = document.getElementById('resort-scene');
  if (sceneEl && sceneEl.hasLoaded) {
    applyPreset(1);
  } else if (sceneEl) {
    sceneEl.addEventListener('loaded', function () { applyPreset(1); });
  } else {
    applyPreset(1);
  }

  window.jumpResortView = jumpToView;

  navChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      jumpToView(chip.getAttribute('data-pos'), chip.getAttribute('data-rot'), chip.textContent.trim());
    });
  });
})();

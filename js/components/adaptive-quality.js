/* adaptive-quality (scene component)
 * Picks a rendering level once at load. Force it with ?quality=low or ?quality=high.
 * low: pixel ratio 1, no shadows, no point lights. high: pixel ratio capped at 1.5. */
AFRAME.registerComponent('adaptive-quality', {
  init: function () {
    var forced = new URLSearchParams(location.search).get('quality');
    var weak = AFRAME.utils.device.isMobile() || (navigator.hardwareConcurrency || 8) <= 4;
    this.low = forced ? forced === 'low' : weak;
    if (this.el.hasLoaded) this.apply();
    else this.el.addEventListener('loaded', this.apply.bind(this), { once: true });
  },
  apply: function () {
    var scene = this.el;
    scene.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.low ? 1 : 1.5));
    scene.resize();
    if (!this.low) return;
    scene.renderer.shadowMap.enabled = false;
    // Hidden lights are skipped by the renderer, so every material gets cheaper.
    scene.object3D.traverse(function (node) {
      if (node.isPointLight) node.visible = false;
      if (node.isLight) node.castShadow = false;
    });
  }
});

(() => {
  const proto = window.LevelObject.prototype;

  proto._levelFontKey = function () {
    const id = parseInt(window.settingsMap?.kA18 ?? "0", 10) || 0;
    return id > 0 ? "gjFont" + String(Math.min(59, id)).padStart(2, "0") : "bigFont";
  };

  proto._applyTextStyle = function (sprite, levelObj, baseSize) {
    if (!sprite?.setLetterSpacing) return;
    const spacing = parseInt(levelObj?._raw?.[488] ?? 0, 10) || 0;
    if (spacing) sprite.setLetterSpacing(spacing);
    sprite._levelFontSize = baseSize / 64;
    this._useLevelFont(sprite);
  };

  proto._useLevelFont = function (sprite) {
    const key = this._levelFontKey();
    if (key === "bigFont" || !sprite.scene) return;
    const scene = this._scene;
    const font = scene.cache.bitmapFont.get(key);
    if (font) {
      sprite.setFont(key, font.data.size * sprite._levelFontSize);
      return;
    }
    if (this._fontWaiting) {
      this._fontWaiting.push(sprite);
      return;
    }
    const waiting = this._fontWaiting = [sprite];
    const base = "assets/fonts/level/" + key;
    const ready = () => {
      if (!scene.textures.exists(key) || !scene.cache.text.exists(key)) return;
      if (!scene.cache.bitmapFont.has(key)) loadFont(scene, key, scene.cache.text.get(key));
      if (this._fontWaiting === waiting) this._fontWaiting = null;
      for (const s of waiting) if (s.scene) this._useLevelFont(s);
    };
    scene.load.once("complete", ready);
    if (!scene.textures.exists(key)) scene.load.image(key, base + ".png");
    if (!scene.cache.text.exists(key)) scene.load.text(key, base + ".fnt");
    if (!scene.load.isLoading()) scene.load.start();
  };
})();

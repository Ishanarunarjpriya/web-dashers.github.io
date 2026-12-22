(() => {
  const proto = window.LevelObject.prototype;
  const sceneProto = GameScene.prototype;
  const MG_BASE_Y = { 1: 25, 2: 30, 3: 30 };
  const MG_DEPTH = -9.85;

  proto._fireMiddlegroundTrigger = function (trig) {
    if (trig.duration <= 0) {
      this._mgOffsetY = trig.offsetY;
      this._mgOffsetTween = null;
      return;
    }
    this._mgOffsetTween = { from: this._mgOffsetY || 0, to: trig.offsetY, elapsed: 0, trig };
  };

  proto._stepMiddleground = function (dt) {
    const tween = this._mgOffsetTween;
    if (!tween) return;
    tween.elapsed += dt;
    const progress = Math.min(tween.elapsed / tween.trig.duration, 1);
    const sample = Easing.sample(tween.trig.easingType, tween.trig.easingRate, progress);
    this._mgOffsetY = tween.from + (tween.to - tween.from) * sample;
    if (progress >= 1) this._mgOffsetTween = null;
  };

  sceneProto._setMiddleground = function (id) {
    const art = Math.min(3, Math.max(0, parseInt(id, 10) || 0));
    if (this._mg?.id === art) return;
    this._mg?.layers.forEach(layer => layer.sprite.destroy());
    this._mg = null;
    if (!art) return;
    const mg = this._mg = { id: art, layers: [], scroll: 0 };
    const files = [`fg_0${art}_001`, `fg_0${art}_2_001`];
    const ready = () => {
      if (this._mg !== mg || mg.layers.length || !files.every(key => this.textures.exists(key))) return;
      const heights = files.map(key => this.textures.get(key).source[0].height);
      files.forEach((key, i) => {
        const source = this.textures.get(key).source[0];
        const padded = key + "__pad";
        if (!this.textures.exists(padded)) {
          const canvas = this.textures.createCanvas(padded, source.width, source.height + 4);
          canvas.getContext().drawImage(source.image, 0, 4);
          canvas.refresh();
        }
        const sprite = this.add.tileSprite(0, 0, screenWidth, source.height + 4, padded)
          .setOrigin(0, 1).setScrollFactor(0).setDepth(MG_DEPTH + i * 0.01).setVisible(false);
        sprite._mgLayer = true;
        mg.layers.push({ sprite, channel: 1013 + i, height: source.height, lift: heights[0] - source.height });
      });
      this._updateMiddleground(0, 0);
    };
    const missing = files.filter(key => !this.textures.exists(key));
    if (!missing.length) return ready();
    for (const key of missing) this.load.image(key, "assets/game-sprites/middleground/" + key + ".png");
    this.load.once("complete", ready);
    if (!this.load.isLoading()) this.load.start();
  };

  sceneProto._updateMiddleground = function (deltaX, mirrorP) {
    const mg = this._mg;
    const level = this._level;
    if (!mg || !level) return;
    const zoom = level.cameraZoom || 1;
    const speedY = level.mgSpeedModY ?? 0.5;
    mg.scroll += deltaX * (level.mgSpeedModX ?? 0.3) * zoom * (1 - 2 * mirrorP);
    const scale = 1.2 * (1 - 0.3 * (1 - zoom));
    const px = scale * 0.5;
    const cameraBottom = this._cameraY - o + (screenHeight / 2) * (1 - 1 / zoom);
    const base = (MG_BASE_Y[mg.id] * 2 + (level._mgOffsetY || 0)) * (1 - speedY + zoom * speedY) - cameraBottom * speedY;
    for (const { sprite, channel, height, lift } of mg.layers) {
      const alpha = this._colorManager.getOpacity(channel);
      const visible = !this._menuActive && alpha > 0;
      sprite.setVisible(visible);
      if (!visible) continue;
      sprite.setSize(screenWidth, (height + 4) * px);
      sprite.setTileScale(px, px);
      sprite.tilePositionX = (mg.scroll - screenWidth / 2) / px;
      sprite.y = screenHeight - base - lift * px;
      sprite.setTint(this._colorManager.getHex(channel));
      sprite.setAlpha(alpha);
      sprite.setBlendMode(level._channelBlending?.[channel] ? S : Phaser.BlendModes.NORMAL);
    }
  };
})();

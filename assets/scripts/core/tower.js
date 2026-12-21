(() => {
  if (typeof GameScene === "undefined") return;
  const proto = GameScene.prototype;
  const TOWER_LEVELS = [
    ["", "The Tower", "level_5001", ["RobTop", ""]],
    ["", "The Sewers", "level_5002", ["RobTop", ""]],
    ["", "The Cellar", "level_5003", ["RobTop", ""]],
    ["", "The Secret Hollow", "level_5004", ["RobTop", ""]]
  ];
  window.towerLevels = TOWER_LEVELS;
  window.isTowerLevelId = (id) => TOWER_LEVELS.some(l => l[2] === id);

  proto._openTowerScreen = function () {
    if (this._towerObjs) return;
    const build = () => this._buildTowerScreen();
    const needSheet = !this.textures.exists("TowerSheet");
    const needMusic = !this.cache.audio.exists("tower01");
    if (!needSheet && !needMusic) return build();
    if (needSheet) this.load.atlas("TowerSheet", "assets/ui-graphics/sheets/TowerSheet.png", "assets/ui-graphics/sheets/TowerSheet.json");
    if (needMusic) this.load.audio("tower01", "assets/sound/music/tower01.mp3");
    this.load.once("complete", build);
    this.load.start();
  };

  proto._buildTowerScreen = function () {
    const sw = screenWidth;
    const sh = screenHeight;
    const cx = sw / 2;
    const objs = [];
    const add = (o) => { objs.push(o); return o.setScrollFactor(0); };
    this._towerObjs = objs;
    this._audio.stopMusic();
    this._towerMusic = this.sound.add("tower01", { loop: true, volume: this._audio._effectiveVolume?.() ?? 1 });
    this._towerMusic.play();

    add(this.add.rectangle(cx, sh / 2, sw, sh, 0x07040f).setDepth(300).setInteractive());
    const bg = add(this.add.image(cx, sh / 2, "TowerSheet", "towerBG_01_001.png").setDepth(301));
    bg.setScale(Math.max(sw / bg.width, sh / bg.height));
    bg.setTint(0x8a7aa8);

    add(this.add.bitmapText(cx, 50, "goldFont", "The Tower", 52).setOrigin(0.5).setDepth(305));

    const cols = 2;
    const gapX = Math.min(360, sw * 0.32);
    const rowY = [sh * 0.38, sh * 0.72];
    TOWER_LEVELS.forEach((lvl, i) => {
      const x = cx + (i % cols === 0 ? -gapX / 2 : gapX / 2);
      const y = rowY[Math.floor(i / cols)];
      const door = add(this.add.image(x, y, "TowerSheet", "towerDoor_open_001.png").setDepth(303).setInteractive());
      add(this.add.image(x - 105, y - 10, "TowerSheet", "towerTorch_001.png").setDepth(303));
      add(this.add.image(x + 105, y - 10, "TowerSheet", "towerTorch_001.png").setDepth(303));
      add(this.add.bitmapText(x, y - 78, "bigFont", lvl[1], 28).setOrigin(0.5).setDepth(305));
      const best = parseFloat(localStorage.getItem("bestPercent_" + lvl[2]) || "0");
      if (best >= 100) add(this.add.bitmapText(x, y + 70, "goldFont", "Complete", 22).setOrigin(0.5).setDepth(305));
      this._makeBouncyButton(door, 1, () => this._startTowerLevel(lvl));
    });

    const back = add(this.add.image(50, 48, "GJ_GameSheet03", "GJ_arrow_01_001.png").setDepth(306).setFlipX(true).setScale(1, -1).setRotation(Math.PI).setInteractive());
    this._makeBouncyButton(back, 1, () => this._closeTowerScreen(true));
    this._towerEscHandler = () => this._closeTowerScreen(true);
    this.input.keyboard?.once("keydown-ESC", this._towerEscHandler);
  };

  proto._closeTowerScreen = function (reopenSelect) {
    if (!this._towerObjs) return;
    for (const o of this._towerObjs) { this.tweens.killTweensOf(o); o.destroy(); }
    this._towerObjs = null;
    if (this._towerEscHandler) this.input.keyboard?.off("keydown-ESC", this._towerEscHandler);
    this._towerEscHandler = null;
    if (this._towerMusic) { this._towerMusic.stop(); this._towerMusic.destroy(); this._towerMusic = null; }
    if (reopenSelect) {
      this._audio.startMenuMusic();
      window._levelSelectTowerReturn = true;
      this._openLevelSelect();
    }
  };

  proto._startTowerLevel = function (lvl) {
    if (this._towerStarting) return;
    this._towerStarting = true;
    window.currentlevel = [...lvl];
    window.settingsMap = null;
    const key = lvl[2];
    const go = () => {
      this._towerStarting = false;
      this._audio.playEffect("playSound_01", { volume: 1 });
      this._closeTowerScreen(false);
      this._audio.stopMusic();
      this.game.registry.set("autoStartGame", true);
      this.scene.restart();
    };
    if (this.cache.text.exists(key)) return go();
    this.load.text(key, "assets/levels/" + key.split("_")[1] + ".txt");
    this.load.once("complete", go);
    this.load.start();
  };
})();

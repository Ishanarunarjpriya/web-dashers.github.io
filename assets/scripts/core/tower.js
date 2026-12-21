(() => {
  if (typeof GameScene === "undefined") return;
  const proto = GameScene.prototype;
  const TOWER_LEVELS = [
    ["", "The Tower", "level_5001", ["RobTop", ""]],
    ["", "The Sewers", "level_5002", ["RobTop", ""]],
    ["", "The Cellar", "level_5003", ["RobTop", ""]],
    ["", "The Secret Hollow", "level_5004", ["RobTop", ""]]
  ];
  const DOOR_POS = [[-191, 178.5], [207.5, 67], [-191, -42.5], [115, -151]];
  const COIN_OFFSETS = [[24, -64], [64, -80], [104, -64]];
  const GODRAYS = [
    [50, 0, 125, 5.0, 4.0, 13],
    [25, 125, 0, 3.0, 2.5, 23],
    [125, 25, 125, 4.0, 3.0, 33],
    [75, 0, 100, 6.0, 2.5, -7],
    [0, 100, 25, 5.0, 3.5, 3],
    [0, 75, 25, 4.5, 2.5, 23]
  ];
  window.towerLevels = TOWER_LEVELS;
  window.isTowerLevelId = (id) => TOWER_LEVELS.some(l => l[2] === id);

  const completed = (id) => parseFloat(localStorage.getItem("bestPercent_" + id) || "0") >= 100;
  const coinSlots = (id) => {
    try {
      const s = JSON.parse(localStorage.getItem("gd_secretCoins_" + id + "_slots") || "[]");
      return Array.isArray(s) ? s : [];
    } catch (_e) {
      return [];
    }
  };

  proto._ensureFireAnims = function () {
    for (const name of ["Fire_01_looped", "Fire_02_looped", "Fire_01_2_looped", "Fire_02_2_looped"]) {
      if (this.anims.exists(name)) continue;
      this.anims.create({
        key: name,
        frames: Array.from({ length: 9 }, (_, i) => ({ key: "FireSheet_01-hd", frame: `${name}_00${i + 1}.png` })),
        frameRate: 1 / 0.08,
        repeat: -1
      });
    }
  };

  proto._openTowerScreen = function (inside = false) {
    if (this._towerObjs) return;
    this._towerObjs = [];
    const build = () => {
      if (!inside) return this._buildTowerOutside();
      this._playTowerMusic();
      this._buildTowerInside(false);
    };
    const loads = [];
    if (!this.textures.exists("TowerSheet")) loads.push(() => this.load.atlas("TowerSheet", "assets/ui-graphics/sheets/TowerSheet.png", "assets/ui-graphics/sheets/TowerSheet.json"));
    if (!this.textures.exists("game_bg_22")) loads.push(() => this.load.image("game_bg_22", "assets/game-sprites/game-bg/game_bg_23_001-hd.png"));
    if (!this.cache.audio.exists("tower01")) loads.push(() => this.load.audio("tower01", "assets/sound/music/tower01.mp3"));
    if (!this.cache.audio.exists("door01")) loads.push(() => this.load.audio("door01", "assets/sound/sfx/door01.ogg"));
    if (!this.cache.audio.exists("door02")) loads.push(() => this.load.audio("door02", "assets/sound/sfx/door02.ogg"));
    if (!loads.length) return build();
    for (const l of loads) l();
    this.load.once("complete", build);
    this.load.start();
  };

  proto._towerAdd = function (o, depth) {
    this._towerObjs.push(o);
    if (o.setScrollFactor) o.setScrollFactor(0);
    if (depth !== undefined && o.setDepth) o.setDepth(depth);
    return o;
  };

  proto._clearTowerObjs = function () {
    for (const o of this._towerObjs || []) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
    this._towerObjs = [];
  };

  proto._playTowerMusic = function () {
    if (this._towerMusic?.isPlaying) return;
    this._audio.stopMusic();
    this._towerMusic?.destroy();
    this._towerMusic = this.sound.add("tower01", { loop: true, volume: 0 });
    this._towerMusic.play();
    this.tweens.add({ targets: this._towerMusic, volume: this._audio._effectiveVolume?.() ?? 1, duration: 1000 });
  };

  proto._stopTowerMusic = function (fadeMs = 0) {
    const m = this._towerMusic;
    if (!m) return;
    this._towerMusic = null;
    if (!fadeMs) {
      m.stop();
      m.destroy();
      return;
    }
    this.tweens.add({ targets: m, volume: 0, duration: fadeMs, onComplete: () => { m.stop(); m.destroy(); } });
  };

  proto._towerBackButton = function (depth, onClick, fadeIn) {
    const back = this._towerAdd(this.add.image(48, 46, "GJ_GameSheet03", "GJ_arrow_03_001.png").setInteractive(), depth);
    if (fadeIn) {
      back.setAlpha(0);
      this.tweens.add({ targets: back, alpha: 1, duration: 300 });
    }
    this._makeBouncyButton(back, 1, onClick);
    return back;
  };

  proto._towerFire = function (x, y, kind, scale) {
    this._ensureFireAnims();
    const inner = kind.replace("_looped", "_2_looped");
    const outer = this.add.sprite(0, 0, "FireSheet_01-hd", `${kind}_001.png`).setTint(0xff5a00).play(kind);
    const core = this.add.sprite(0, 0, "FireSheet_01-hd", `${inner}_001.png`).setTint(0xffd200).play(inner);
    return this.add.container(x, y, [outer, core]).setScale(scale);
  };

  proto._buildTowerOutside = function () {
    const W = screenWidth;
    const H = screenHeight;
    this._clearTowerObjs();
    this._towerBusy = false;
    this._playTowerMusic();
    this._towerAdd(this.add.rectangle(W / 2, H / 2, W, H, 0x00143c).setInteractive(), 300);
    const bg = this._towerAdd(this.add.image(0, H + 100, "game_bg_22").setOrigin(0, 1).setTint(0x003cb4), 300);
    bg.setScale(W / bg.width);
    const glow = this._towerAdd(this.add.graphics(), 302);
    glow.fillGradientStyle(0x00ffff, 0x00ffff, 0x00ffff, 0x00ffff, 0, 0, 150 / 255, 150 / 255);
    glow.fillRect(0, 0, W, H);
    glow.setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: 150 / 255, duration: 3000, ease: "Quad.InOut", yoyo: true, repeat: -1 });

    const shines = [];
    for (const [p1, p2, p3, dur, sy, dy] of GODRAYS) {
      const x = W / 2;
      const y = H / 2 - dy * 2;
      const ray = this._towerAdd(this.add.image(x, y, "TowerSheet", "godray01_001.png").setOrigin(1, 0.5), 301);
      ray.setScale((W * 0.75) / ray.width, sy).setAngle(30).setTint(0xffc800).setBlendMode(Phaser.BlendModes.ADD).setAlpha(p1 / 255);
      const loopRay = () => {
        if (!ray.active) return;
        this.tweens.chain({
          targets: ray,
          tweens: [
            { alpha: p2 / 255, duration: dur * 1000, ease: "Quad.InOut" },
            { alpha: p3 / 255, duration: dur * 1000, ease: "Quad.InOut" }
          ],
          onComplete: () => this.time.delayedCall(Math.random() * 1000, loopRay)
        });
      };
      loopRay();
      const shine = this._towerAdd(this.add.image(x, y, "TowerSheet", "towerShine.png"), 305);
      shine.setScale(1.2, 1.44).setTint(0xffc800).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9 * p1 / 255);
      this.tweens.chain({
        targets: shine,
        loop: -1,
        tweens: [
          { alpha: 0.9 * p2 / 255, duration: dur * 1000, ease: "Quad.InOut" },
          { alpha: 0.9 * p3 / 255, duration: dur * 1000, ease: "Quad.InOut" }
        ]
      });
      shines.push(shine, ray);
    }

    const tower = this._towerAdd(this.add.container(W / 2, H / 2), 303);
    tower.add(this.add.image(0, 0, "TowerSheet", "theTower_01_001.png"));
    const fx = 70, fy = 139;
    const torchShine = this.add.image(fx, fy + 20, "TowerSheet", "towerShine.png").setScale(0.96).setTint(0xff3200).setBlendMode(Phaser.BlendModes.ADD).setAlpha(140 / 255);
    this.tweens.add({ targets: torchShine, scale: 0.8, duration: 1000, ease: "Quad.InOut", yoyo: true, repeat: -1 });
    const fire = this._towerFire(fx, fy, "Fire_01_looped", 0.4);
    const torchBase = this.add.image(fx + 1, fy + 36, "TowerSheet", "towerTorch_001.png");
    tower.add([torchShine, fire, torchBase]);

    this._towerBackButton(310, () => this._leaveTowerToSelect());
    const door = this._towerAdd(this.add.zone(W / 2, H / 2 + 150, 120, 132).setInteractive({ useHandCursor: true }), 309);
    door.on("pointerup", () => this._enterTower(tower, shines));
    this._towerEscHandler = () => this._leaveTowerToSelect();
    this.input.keyboard?.on("keydown-ESC", this._towerEscHandler);
  };

  proto._enterTower = function (tower, shines) {
    if (this._towerBusy) return;
    this._towerBusy = true;
    this.sound.play("door02", { volume: this._sfxVolume ?? 1 });
    this.tweens.add({ targets: tower, scale: 20, duration: 1400, ease: "Expo.In" });
    this.tweens.add({ targets: tower, y: tower.y - 3100, duration: 1400, ease: "Expo.In" });
    for (const s of shines) {
      this.tweens.killTweensOf(s);
      this.tweens.add({ targets: s, alpha: 0, duration: 1000 });
    }
    const black = this._towerAdd(this.add.rectangle(screenWidth / 2, screenHeight / 2, screenWidth, screenHeight, 0x000000).setAlpha(0), 400);
    this.time.delayedCall(1100, () => {
      this.tweens.add({ targets: black, alpha: 1, duration: 300, onComplete: () => this._buildTowerInside(true) });
    });
  };

  proto._buildTowerInside = function (animate) {
    const W = screenWidth;
    const H = screenHeight;
    this._clearTowerObjs();
    this._towerBusy = false;
    if (animate) this.sound.play("door01", { volume: this._sfxVolume ?? 1 });
    this._towerAdd(this.add.rectangle(W / 2, H / 2, W, H, 0x000000).setInteractive(), 300);
    const C = this._towerAdd(this.add.container(W / 2, H / 2), 301);
    C.add(this.add.image(0, 0, "TowerSheet", "towerBG_01_001.png"));
    for (const sx of [-1, 1]) {
      C.add(this.add.image(390 * sx, -8, "TowerSheet", "towerTorchInner_001.png"));
      const glow = this.add.image(390 * sx, -80, "TowerSheet", "towerShine.png").setTint(0xff6400).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.55);
      this.tweens.add({ targets: glow, alpha: 0.4, scale: 0.85, duration: 1600, ease: "Quad.InOut", yoyo: true, repeat: -1 });
      C.add(glow);
      C.add(this._towerFire(390 * sx, -74, "Fire_02_looped", 1));
    }
    TOWER_LEVELS.forEach((lvl, k) => {
      const [dx, dy] = DOOR_POS[k];
      const done = completed(lvl[2]);
      const open = k === 0 || completed(TOWER_LEVELS[k - 1][2]);
      const frame = done ? "towerDoor_open_001.png" : open ? "towerDoor_unlocked_001.png" : "towerDoor_locked_001.png";
      const door = this.add.image(dx, dy, "TowerSheet", frame);
      C.add(door);
      if (!done && !open) door.setTint(0xd1e5ff);
      if (done || open) {
        door.setInteractive({ useHandCursor: true });
        this._makeBouncyButton(door, 1, () => this._startTowerLevel(lvl));
      }
      if (done) {
        const got = coinSlots(lvl[2]);
        COIN_OFFSETS.forEach(([ox, oy], i) => {
          const has = got.includes(i);
          C.add(this.add.image(dx + ox, dy + oy, "GJ_GameSheet03", has ? "GJ_coinsIcon_001.png" : "GJ_coinsIcon_gray_001.png").setScale(0.7).setTint(has ? 0xffffff : 0xe1e1e1));
        });
      }
    });
    if (TOWER_LEVELS.every(l => completed(l[2]))) {
      const arrow = this.add.image(-192, -216, "TowerSheet", "towerLockedArrow_001.png").setInteractive({ useHandCursor: true });
      C.add(arrow);
      this._makeBouncyButton(arrow, 1, () => this._towerToast("The Tower Second Floor is... Coming Soon"));
    }
    if (animate) {
      C.setScale(0.2);
      this.tweens.add({ targets: C, scale: 1, duration: 1000, ease: "Expo.Out" });
    }
    this._towerBackButton(310, () => this._towerFadeTo(() => this._buildTowerOutside()), true);
    if (this._towerEscHandler) this.input.keyboard?.off("keydown-ESC", this._towerEscHandler);
    this._towerEscHandler = () => this._towerFadeTo(() => this._buildTowerOutside());
    this.input.keyboard?.on("keydown-ESC", this._towerEscHandler);
  };

  proto._towerToast = function (text) {
    const t = this._towerAdd(this.add.bitmapText(screenWidth / 2, screenHeight / 2, "goldFont", text, 30).setOrigin(0.5), 420);
    this.tweens.add({ targets: t, alpha: 0, delay: 1500, duration: 400, onComplete: () => t.destroy() });
  };

  proto._towerFadeTo = function (next) {
    if (this._towerBusy) return;
    this._towerBusy = true;
    if (this._towerEscHandler) this.input.keyboard?.off("keydown-ESC", this._towerEscHandler);
    this._towerEscHandler = null;
    const black = this.add.rectangle(screenWidth / 2, screenHeight / 2, screenWidth, screenHeight, 0x000000).setScrollFactor(0).setDepth(450).setAlpha(0);
    this.tweens.add({
      targets: black, alpha: 1, duration: 250, onComplete: () => {
        next();
        this.tweens.add({ targets: black, alpha: 0, duration: 250, onComplete: () => black.destroy() });
      }
    });
  };

  proto._closeTowerScreen = function () {
    if (this._towerEscHandler) this.input.keyboard?.off("keydown-ESC", this._towerEscHandler);
    this._towerEscHandler = null;
    this._clearTowerObjs();
    this._towerObjs = null;
    this._towerBusy = false;
  };

  proto._leaveTowerToSelect = function () {
    this._towerFadeTo(() => {
      this._closeTowerScreen();
      this._stopTowerMusic();
      this._audio.startMenuMusic();
      window._levelSelectTowerReturn = true;
      this._openLevelSelect();
    });
  };

  proto._startTowerLevel = function (lvl) {
    if (this._towerBusy) return;
    this._towerBusy = true;
    window.currentlevel = [...lvl];
    window.settingsMap = null;
    window._towerReturnInside = true;
    this._audio.playEffect("playSound_01", { volume: 0.3 });
    const black = this._towerAdd(this.add.rectangle(screenWidth / 2, screenHeight / 2, screenWidth, screenHeight, 0x000000).setAlpha(0), 450);
    this.tweens.add({ targets: black, alpha: 1, duration: 500 });
    this._stopTowerMusic(500);
    const key = lvl[2];
    let ready = this.cache.text.exists(key);
    let waited = false;
    const go = () => {
      if (!ready || !waited) return;
      this._closeTowerScreen();
      this._audio.stopMusic();
      this.game.registry.set("autoStartGame", true);
      this.scene.restart();
    };
    this.time.delayedCall(500, () => { waited = true; go(); });
    if (!ready) {
      this.load.text(key, "assets/levels/" + key.split("_")[1] + ".txt");
      this.load.once("complete", () => { ready = true; go(); });
      this.load.start();
    }
  };
})();

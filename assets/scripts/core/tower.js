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
  const COIN_OFFSETS = [[-40, -64], [0, -80], [40, -64]];
  const GODRAYS = [
    [50, 0, 125, 5.0, 4.0, 13],
    [25, 125, 0, 3.0, 2.5, 23],
    [125, 25, 125, 4.0, 3.0, 33],
    [75, 0, 100, 6.0, 2.5, -7],
    [0, 100, 25, 5.0, 3.5, 3],
    [0, 75, 25, 4.5, 2.5, 23]
  ];
  const TOWER_AUDIO = {"level_5001":{"songs":[10002867],"sfx":[288,458,459,520,537,566,599,1032,1076,1078,1374,1375,1377,1528,1548,1618,2195,2271,2297,2366,2441,2508,2516,2552,2581,2582,2590,2612,2614,2785,2974,3016,3376,3448,4272,4273,4274,4290,4292,4328,4348,4349,4394,4397,4400,4401,4404,4821,4829,4831,4848,4849,4857,4888,4921,5035,5043,5219]},"level_5002":{"songs":[10000104,10002875],"sfx":[520,537,566,567,599,740,766,783,886,994,1065,1072,1200,1202,1313,1375,1619,2195,2235,2237,2238,2265,2267,2268,2269,2270,2271,2297,2367,2529,2530,2588,2590,2591,2597,2612,2782,2853,2981,3116,3533,4273,4274,4290,4292,4328,4394,4397,4400,4401,4404,4451,4467,4538,4846,5107,5212,5223,6769,6897,9465,10117,12863,13341]},"level_5003":{"songs":[10005829],"sfx":[458,520,536,566,567,1076,1372,1375,1558,1611,1740,1837,2031,2075,2195,2235,2237,2238,2270,2271,2282,2283,2284,2286,2297,2326,2454,2588,2590,2591,2597,2612,2707,2708,2714,2847,2858,3125,3376,4055,4158,4274,4290,4292,4295,4328,4394,4397,4400,4401,4404,4550,4811,4881,4882,5143,5170,5218,7295,7580,7731,7798,7975,8191,9483,9484,9623,9702,10117,10162,10163,10271,10322,10335,10362,10775,13575,13587,13844,14011,14013]},"level_5004":{"songs":[10000748,10002875,10006086,10006555],"sfx":[458,462,463,470,474,500,520,537,566,567,715,767,788,996,998,1064,1065,1076,1274,1552,1553,1554,1564,1573,1601,1739,2079,2195,2235,2237,2238,2265,2267,2268,2269,2270,2271,2297,2367,2588,2590,2591,2597,2612,2842,2849,2853,2975,2981,3120,3121,3122,3125,3335,4261,4278,4290,4292,4293,4295,4328,4329,4332,4394,4397,4400,4401,4404,4504,6018,6019,6026,6883,6892,7220,7243,7245,7250,7309,7310,7326,7342,7359,7360,7361,7376,7383,7387,7391,7645,7647,7657,7688,7838,7841,7940,8039,8191,8386,9483,9485,9489,9877,10412,12863,12911,12912,12913,12918,12919,13143,13231,13585,13700,13702,14046,14061]}};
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
        frameRate: 1 / 0.05,
        repeat: -1
      });
    }
  };

  proto._openTowerFromSelect = function () {
    if (this._towerBusy || this._towerObjs) return;
    this._towerBusy = true;
    const black = this.add.rectangle(screenWidth / 2, screenHeight / 2, screenWidth, screenHeight, 0x000000).setScrollFactor(0).setDepth(1200).setAlpha(0).setInteractive();
    this.tweens.add({
      targets: black, alpha: 1, duration: 250, onComplete: () => {
        this._closeLevelSelect(true);
        this._openTowerScreen(false, () => {
          this.tweens.add({ targets: black, alpha: 0, duration: 250, onComplete: () => black.destroy() });
        });
      }
    });
  };

  proto._openTowerScreen = function (inside = false, onBuilt = null) {
    if (this._towerObjs) return;
    this._towerObjs = [];
    const build = () => {
      if (!inside) {
        this._buildTowerOutside();
        onBuilt?.();
        return;
      }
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
    this._towerAdd(this.add.rectangle(screenWidth / 2, screenHeight / 2, screenWidth, screenHeight, 0x000000).setInteractive(), 299);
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
    this.tweens.killTweensOf(m);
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

  proto._towerTorch = function (x, y, kind, scale, baseFrame, baseOffsetX, baseOffsetY) {
    this._ensureFireAnims();
    const inner = kind.replace("_looped", "_2_looped");
    const s2 = scale * 2;
    const core = this.add.sprite(x, y, "FireSheet_01-hd", `${inner}_001.png`).setTint(0xffff00).setScale(s2).play(inner);
    const outer = this.add.sprite(x, y, "FireSheet_01-hd", `${kind}_001.png`).setTint(0xff3200).setScale(scale).play(kind);
    const glow1 = this.add.image(x, y + 20, "TowerSheet", "towerShine.png").setScale(s2 * 1.2).setTint(0xffc800).setBlendMode(Phaser.BlendModes.ADD).setAlpha(140 / 255);
    this.tweens.add({ targets: glow1, alpha: { from: 112 / 255, to: 157 / 255 }, duration: 1300, ease: "Quad.InOut", yoyo: true, repeat: -1 });
    this.tweens.add({ targets: glow1, scale: { from: s2, to: s2 * 1.2 }, duration: 1500, ease: "Quad.InOut", yoyo: true, repeat: -1 });
    const base = this.add.image(x + baseOffsetX, y + baseOffsetY, "TowerSheet", baseFrame);
    const glow2 = this.add.image(x, y + 28, "TowerSheet", "towerShine.png").setScale(s2 * 0.6).setTint(0xff9600).setBlendMode(Phaser.BlendModes.ADD).setAlpha(122 / 255);
    return [core, outer, glow1, base, glow2];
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
    glow.fillRect(0, H * 0.3, W, H * 0.7);
    glow.setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: glow, alpha: { from: 1, to: 150 / 255 }, duration: 3000, ease: "Quad.InOut", yoyo: true, repeat: -1 });

    const edgeRay = (x, y, angle, sx, sy) => {
      const r = this._towerAdd(this.add.image(x, y, "TowerSheet", "godray01_001.png"), 300);
      r.setScale(sx, sy).setAngle(angle).setTint(0x000032).setAlpha(125 / 255);
      return r;
    };
    const gw = 120;
    edgeRay(0, H / 2, 90, H / gw, 3);
    edgeRay(W, H / 2, 90, H / gw, 3);
    edgeRay(W / 2, H, 0, W / gw, 1);

    const shines = [];
    for (const [p1, p2, p3, dur, sy, dy] of GODRAYS) {
      const x = W / 2;
      const y = H / 2 - dy * 2;
      const ray = this._towerAdd(this.add.image(x, y, "TowerSheet", "godray01_001.png").setOrigin(1, 0.5), 301);
      ray.setScale((W * 0.75) / ray.width, sy).setAngle(30).setTint(0xffc800).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.22 * p1 / 255);
      const loopRay = () => {
        if (!ray.active) return;
        this.tweens.chain({
          targets: ray,
          tweens: [
            { alpha: 0.22 * p2 / 255, duration: dur * 1000, ease: "Quad.InOut" },
            { alpha: 0.22 * p3 / 255, duration: dur * 1000, ease: "Quad.InOut" }
          ],
          onComplete: () => this.time.delayedCall(Math.random() * 1000, loopRay)
        });
      };
      loopRay();
      const shine = this._towerAdd(this.add.image(x, y, "TowerSheet", "towerShine.png"), 305);
      shine.setScale(1.2, 1.44).setTint(0xffc800).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.18 * p1 / 255);
      this.tweens.chain({
        targets: shine,
        loop: -1,
        tweens: [
          { alpha: 0.18 * p2 / 255, duration: dur * 1000, ease: "Quad.InOut" },
          { alpha: 0.18 * p3 / 255, duration: dur * 1000, ease: "Quad.InOut" }
        ]
      });
      shines.push(shine, ray);
    }

    if (!this.textures.exists("_towerDust")) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffffff, 1);
      g.fillRect(0, 0, 6, 6);
      g.generateTexture("_towerDust", 6, 6);
      g.destroy();
    }
    this._towerAdd(this.add.particles(W / 2 - 200, H / 2 - 120, "_towerDust", {
      x: { min: -180, max: 180 },
      y: { min: -140, max: 140 },
      speedX: { min: -35, max: -5 },
      speedY: { min: -25, max: 15 },
      lifespan: { min: 2500, max: 5000 },
      scale: { start: 0.7, end: 0 },
      alpha: { start: 0.75, end: 0 },
      tint: [0xffe26a, 0xe2b444, 0xb48d3a],
      blendMode: Phaser.BlendModes.ADD,
      frequency: 180,
      quantity: 1
    }), 304);

    const tower = this._towerAdd(this.add.container(W / 2, H / 2 + 4), 303);
    tower.add(this.add.image(0, 0, "TowerSheet", "theTower_01_001.png"));
    tower.add(this._towerTorch(70, 139, "Fire_01_looped", 0.4, "towerTorch_001.png", 1, 36));
    this.tweens.add({ targets: tower, y: tower.y - 8, duration: 2000, ease: "Quad.InOut", yoyo: true, repeat: -1 });

    this._towerBackButton(310, () => this._leaveTowerToSelect());
    const door = this._towerAdd(this.add.zone(W / 2, H / 2 + 150, 120, 132).setInteractive({ useHandCursor: true }), 309);
    door.on("pointerup", () => this._enterTower(tower, shines));
    this._towerEscHandler = (event) => { if (!event?.repeat) this._leaveTowerToSelect(); };
    this.input.keyboard?.on("keydown-ESC", this._towerEscHandler);
  };

  proto._enterTower = function (tower, shines) {
    if (this._towerBusy) return;
    this._towerBusy = true;
    this.sound.play("door02", { volume: this._sfxVolume ?? 1 });
    this.tweens.killTweensOf(tower);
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
    const C = this._towerAdd(this.add.container(W / 2, H / 2 + 4), 301);
    C.add(this.add.image(0, 0, "TowerSheet", "towerBG_01_001.png"));
    for (const sx of [-1, 1]) {
      C.add(this._towerTorch(390 * sx, -74, "Fire_02_looped", 1, "towerTorchInner_001.png", 0, 66));
    }
    TOWER_LEVELS.forEach((lvl, k) => {
      const [dx, dy] = DOOR_POS[k];
      const done = completed(lvl[2]);
      const open = k === 0 || completed(TOWER_LEVELS[k - 1][2]);
      const frame = done ? "towerDoor_open_001.png" : open ? "towerDoor_unlocked_001.png" : "towerDoor_locked_001.png";
      const door = this.add.image(dx, dy, "TowerSheet", frame);
      C.add(door);
      if (!done && !open) door.setTint(0xd1e5ff).setFlipY(true).setAngle(90);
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
    this.tweens.add({ targets: C, y: C.y - 8, duration: 2000, ease: "Quad.InOut", yoyo: true, repeat: -1 });
    this._towerBackButton(310, () => this._towerFadeTo(() => this._buildTowerOutside()), true);
    const infoBtn = this._towerAdd(this.add.image(W - 40, 40, "GJ_GameSheet03", "GJ_infoIcon_001.png").setScale(0.8).setAlpha(0).setInteractive({ useHandCursor: true }), 310);
    this.tweens.add({ targets: infoBtn, alpha: 200 / 255, delay: 100, duration: 1000 });
    this._makeBouncyButton(infoBtn, 0.8, () => this._towerToast("Clear all levels to unlock the next floor!"));
    const vaultBtn = this._towerAdd(this.add.image(W - 44, H - 46, "GJ_GameSheet03", "GJ_secretLock4_small_001.png").setAlpha(0).setInteractive({ useHandCursor: true }), 310);
    this.tweens.add({ targets: vaultBtn, alpha: 200 / 255, delay: 500, duration: 2000 });
    this._makeBouncyButton(vaultBtn, 1, () => this._towerToast("Locked"));
    if (this._towerEscHandler) this.input.keyboard?.off("keydown-ESC", this._towerEscHandler);
    this._towerEscHandler = (event) => { if (!event?.repeat) this._towerFadeTo(() => this._buildTowerOutside()); };
    this.input.keyboard?.on("keydown-ESC", this._towerEscHandler);
  };

  proto._towerToast = function (text) {
    if (this._towerToastText) {
      this.tweens.killTweensOf(this._towerToastText);
      this._towerToastText.destroy();
    }
    const t = this._towerAdd(this.add.bitmapText(screenWidth / 2, screenHeight / 2, "goldFont", text, 30).setOrigin(0.5), 420);
    this._towerToastText = t;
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
      this._menuOpeningFromBlack = true;
      this._openLevelSelect();
    });
  };

  proto._startTowerLevel = function (lvl) {
    if (this._towerBusy) return;
    this._towerBusy = true;
    window.currentlevel = [...lvl];
    window.settingsMap = null;
    this._audio.playEffect("playSound_01", { volume: 0.3 });
    const black = this._towerAdd(this.add.rectangle(screenWidth / 2, screenHeight / 2, screenWidth, screenHeight, 0x000000).setAlpha(0), 450);
    this.tweens.add({ targets: black, alpha: 1, duration: 500 });
    this._stopTowerMusic(500);
    const key = lvl[2];
    let ready = false;
    let waited = false;
    const go = () => {
      if (!ready || !waited) return;
      this._closeTowerScreen();
      this._audio.stopMusic();
      this.game.registry.set("autoStartGame", true);
      this.scene.restart();
    };
    this.time.delayedCall(500, () => { waited = true; go(); });
    if (!this.cache.text.exists(key)) this.load.text(key, "assets/levels/" + key.split("_")[1] + ".txt");
    const audio = TOWER_AUDIO[key] || { songs: [], sfx: [] };
    for (const id of audio.songs) if (!this.cache.audio.exists("song_" + id)) this.load.audio("song_" + id, `assets/sound/library/songs/${id}.ogg`);
    for (const id of audio.sfx) if (!this.cache.audio.exists("sfx_" + id)) this.load.audio("sfx_" + id, `assets/sound/library/sfx/s${id}.ogg`);
    this.load.once("complete", () => { ready = true; go(); });
    this.load.start();
  };
})();

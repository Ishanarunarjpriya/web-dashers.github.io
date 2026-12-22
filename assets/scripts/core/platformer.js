(() => {
  if (typeof GameScene === "undefined") return;
  const proto = GameScene.prototype;

  const PLATFORMER_CAM_REST = 79;
  const PLATFORMER_CAM_LOOKAHEAD = 10.5;
  const PLATFORMER_CAM_EASE = 0.089;
  const isPlatformerLevel = () => String(window.settingsMap?.kA22 ?? "0") === "1";

  proto._isPlatformerActive = function () {
    return !this._menuActive && isPlatformerLevel();
  };

  proto._resetPlatformer = function () {
    this._platEnd = null;
    this._cpOrder = 0;
    for (const o of this._level?._checkpointObjs || []) o.active = false;
    this._plat = { camX: NaN, vx: 0, fricRamp: 0, facingLeft: false, lastDir: 0, airTurnTime: -1, time: 0, leftAt: 0, rightAt: 0, leftWas: false, rightWas: false };
    if (this._player) this._player._platformerFacingLeft = false;
  };

  proto._readPlatformerInput = function () {
    const kb = window._kbDown;
    const left = !!(this._leftKey?.isDown || this._aKey?.isDown || kb?.has("ArrowLeft") || kb?.has("KeyA") || this._touchLeft);
    const right = !!(this._rightKey?.isDown || this._dKey?.isDown || kb?.has("ArrowRight") || kb?.has("KeyD") || this._touchRight);
    return { left, right };
  };

  proto._stepPlatformer = function (subStepDelta, maxSpeedWorld, state) {
    if (!this._plat) this._resetPlatformer();
    const total = subStepDelta;
    const chunks = Math.max(1, Math.ceil(total / 0.25 - 1e-9));
    let moved = 0;
    for (let i = 0; i < chunks; i++) moved += this._stepPlatformerTick(total / chunks, maxSpeedWorld, state);
    return moved;
  };

  proto._carryOnPlatform = function (state) {
    const plat = this._plat;
    const col = this._player?._groundCol;
    let standing = false;
    if (col && state.onGround && Number.isFinite(col.x) && Number.isFinite(col.y)) {
      const half = state.isMini ? 18 : 30;
      const r = (Number(col.rotationDegrees) || 0) * Math.PI / 180;
      const ex = Math.abs(col.w / 2 * Math.cos(r)) + Math.abs(col.h / 2 * Math.sin(r));
      const ey = Math.abs(col.w / 2 * Math.sin(r)) + Math.abs(col.h / 2 * Math.cos(r));
      const surface = state.gravityFlipped ? col.y - ey - half : col.y + ey + half;
      standing = Math.abs(this._playerWorldX - col.x) <= ex + half && Math.abs(state.y - surface) < 12;
    }
    if (!standing) {
      plat.carryCol = null;
      return;
    }
    if (plat.carryCol === col) {
      const dx = col.x - plat.carryX;
      const dy = col.y - plat.carryY;
      if (Math.abs(dx) < 200) this._playerWorldX += dx;
      if (Math.abs(dy) < 200) state.y += dy;
    }
    plat.carryCol = col;
    plat.carryX = col.x;
    plat.carryY = col.y;
  };

  proto._stepPlatformerTick = function (dt, maxSpeedWorld, state) {
    const plat = this._plat;
    this._carryOnPlatform(state);
    plat.time += dt / 60;
    const input = this._readPlatformerInput();
    if (input.left && !plat.leftWas) plat.leftAt = plat.time;
    if (input.right && !plat.rightWas) plat.rightAt = plat.time;
    plat.leftWas = input.left;
    plat.rightWas = input.right;
    let goLeft = input.left;
    let goRight = input.right;
    if (goLeft && goRight) {
      if (plat.leftAt >= plat.rightAt) goRight = false;
      else goLeft = false;
    }
    const dir = goLeft ? -1 : goRight ? 1 : 0;
    const max = maxSpeedWorld * d / 2;
    const onGround = !!state.onGround;
    const v0 = plat.vx;
    let v = v0;
    let applyFriction;
    let friction;
    if (dir !== 0) {
      let accelMult = 1;
      if (!onGround && plat.lastDir !== 0 && dir !== plat.lastDir) plat.airTurnTime = plat.time;
      if (!onGround && plat.airTurnTime >= 0) {
        const t = plat.time - plat.airTurnTime;
        if (t < 0.5) accelMult = t * 2 * 0.8 + 0.2;
      }
      if (onGround) plat.airTurnTime = -1;
      let accel = dt * 0.5 * accelMult;
      if ((dir < 0 && v > 0) || (dir > 0 && v < 0)) accel *= 1.5;
      plat.fricRamp = 0;
      if ((dir < 0 && v > -max) || (dir > 0 && v < max)) v += dir * accel;
      friction = 0.05;
      applyFriction = Math.abs(v) > max;
      plat.lastDir = dir;
    } else {
      let ramp = 0.2;
      if (!onGround) {
        if (state.isFlying || state.isBall || state.isUfo) ramp = 0.02;
        else if (state.isRobot || state.isSpider) ramp = 0.1;
        else ramp = 0.05;
      }
      friction = Math.min(plat.fricRamp + 0.2, 1);
      plat.fricRamp += ramp * dt;
      applyFriction = true;
    }
    if (applyFriction) {
      v += -(friction * v) * dt;
      if (Math.abs(v) < 0.01 || (v0 > 0 && v < 0) || (v0 < 0 && v > 0)) v = 0;
    }
    plat.vx = v;
    if (dir < 0) plat.facingLeft = true;
    else if (dir > 0) plat.facingLeft = false;
    if (this._player) this._player._platformerFacingLeft = plat.facingLeft;
    return v * 2 * dt;
  };

  proto._platformerCameraX = function (lockedX, dtFrames) {
    const plat = this._plat || (this._resetPlatformer(), this._plat);
    const target = lockedX + centerX - screenWidth / 2 + PLATFORMER_CAM_REST + plat.vx * 2 * PLATFORMER_CAM_LOOKAHEAD;
    if (!Number.isFinite(plat.camX)) plat.camX = lockedX;
    const a = 1 - Math.pow(1 - PLATFORMER_CAM_EASE, Math.max(0, dtFrames));
    plat.camX += (target - plat.camX) * a;
    return plat.camX;
  };

  proto._platformerEndTarget = function (trig) {
    const level = this._level;
    const sprites = [...new Set(level?._groupSprites?.[trig.centerGroup] || [])].filter(s => s && s.active);
    if (trig.centerGroup > 0 && sprites.length) {
      let x = 0, y = 0;
      for (const s of sprites) { x += s.x; y += s.y; }
      return { x: x / sprites.length, y: T - y / sprites.length };
    }
    return { x: trig.x, y: trig.y };
  };

  proto._startPlatformerEnd = function (trig) {
    const E = this._platformerEndTarget(trig);
    const S = { x: this._playerWorldX, y: this._state.y };
    this._platEnd = { t: 0, S, E, M: { x: S.x + (E.x - S.x) * 0.5, y: S.y + (E.y - S.y) * 0.5 }, rot0: this._player._rotation || 0 };
    this._player._particleEmitter?.stop();
  };

  proto._stepPlatformerEnd = function (dt) {
    const e = this._platEnd;
    e.t = Math.min(1, e.t + Math.max(0, dt));
    const k = Math.pow(e.t, 1.8);
    const u = 1 - k;
    const bez = (a, b, c, d) => u * u * u * a + 3 * u * u * k * b + 3 * u * k * k * c + k * k * k * d;
    this._playerWorldX = bez(e.S.x, e.S.x, e.M.x, e.E.x);
    this._state.y = bez(e.S.y, e.S.y, e.M.y, e.E.y);
    this._player._rotation = e.rot0 + Math.PI * 2 * k;
    this._player.syncSprites(this._cameraX, this._cameraY, dt, this._getMirrorXOffset(this._playerWorldX - this._cameraX));
    if (e.t >= 1) {
      this._platEnd = null;
      this._levelComplete();
    }
  };

  proto._hasObjectCheckpoint = function () {
    return !!this._practicedMode?.checkpoints?.some(c => c.fromObject);
  };

  proto._checkpointSprites = function (cp) {
    if (cp.sprites) return cp.sprites;
    const out = [];
    const sy = T - cp.y;
    const visit = (list) => {
      for (const o of list || []) {
        if (o?.list) visit(o.list);
        else if (o?.frame && /^checkpoint_/.test(o.frame.name) && Math.abs(o.x - cp.x) < 3 && Math.abs(o.y - sy) < 5) out.push(o);
      }
    };
    visit(this._level.container?.list);
    visit(this._level.additiveContainer?.list);
    visit(this._level.topContainer?.list);
    cp.sprites = out;
    return out;
  };

  proto._applyCheckpointVisual = function (cp) {
    const sprites = this._checkpointSprites(cp);
    if (!sprites.length) return;
    cp.shown = cp.active;
    for (const s of sprites) {
      const lit = /^checkpoint_01_/.test(s.frame.name);
      s.setVisible(lit ? cp.active : !cp.active);
    }
    if (cp.active && !cp.shine) {
      const base = sprites[0];
      const shine = this.add.image(cp.x, T - cp.y, base.texture.key, "checkpoint_01_shine_001.png").setBlendMode(Phaser.BlendModes.ADD).setDepth(base.depth + 1);
      base.parentContainer?.add(shine);
      shine.setScale(0.5).setAlpha(0);
      this.tweens.add({ targets: shine, alpha: 0.8, scale: 1, duration: 250, ease: "Quad.Out", onComplete: () => {
        this.tweens.add({ targets: shine, alpha: 0.35, scale: 0.85, duration: 900, ease: "Quad.InOut", yoyo: true, repeat: -1 });
      } });
      cp.shine = shine;
    } else if (!cp.active && cp.shine) {
      this.tweens.killTweensOf(cp.shine);
      cp.shine.destroy();
      cp.shine = null;
    }
  };

  proto._checkObjectCheckpoints = function () {
    for (const cp of this._level._checkpointObjs) if (cp.shown !== cp.active) this._applyCheckpointVisual(cp);
    if (this._state.isDead || this._levelWon) return;
    const px = this._playerWorldX;
    const py = this._state.y;
    const reach = this._state.isMini ? 33 : 45;
    for (const cp of this._level._checkpointObjs) {
      if (cp.active || Math.abs(px - cp.x) > reach || Math.abs(py - cp.y) > reach) continue;
      cp.active = true;
      cp.order = (this._cpOrder = (this._cpOrder || 0) + 1);
      if (cp.spawnGroup > 0) this._level._spawnGroupNow?.(cp.spawnGroup);
      let pos = { x: cp.x, y: cp.y };
      if (cp.usePlayerPos) pos = { x: px, y: py };
      else if (cp.targetGroup > 0) pos = this._platformerEndTarget({ centerGroup: cp.targetGroup, x: cp.x, y: cp.y });
      const saved = this._practicedMode.saveCheckpoint(this._state, pos.x, this._cameraX, this, true);
      if (saved && saved !== true) {
        saved.y = pos.y;
        saved.yVelocity = 0;
        saved.fromObject = true;
        saved.cpOrder = cp.order;
        saved.respawnGroup = cp.respawnGroup;
        saved.levelState = this._level._snapshotTriggerState();
      }
    }
  };

  const LEVEL_STATE_KEY = /^_active(?!StartPosIndex|InvisibleBlocks)|TriggerIdx$|^_touch\w*Activated$|^_genericFired$|^_genericTouching$|^_collectedItems$|^_spawnFiredUids$|^_orderedSpawnQueue$|^_armedOnDeathTriggers$|^_keyframeAnims$|^_advFollows$|^_advFollowAcc$|^_advHistory$|^_areaEffects$|^_enterEffects$|^_group(Offsets|Rotations|Opacity|Scales|ToggledOff)$|^_hasGroupScales$|^_itemCounts$|^_timers$|^_points$|^_levelTime$|^staticCamera$|^cameraEdges$|^camera(OffsetX|OffsetY|Zoom|Angle)$|^gameplayOffset[XY]$|^_cameraAngleTarget$|^_camera\w*Tweens?$|^_sequenceStates$|^_eventStamps$|^playerHidden$|^p[12]GravityScale$|^_?timeWarp$|^_genericTriggerIdx$|^_reverseIdx$|^_shakeState$|^_persistent(Items|Timers)$|^_mgOffset|^mgSpeedMod/;
  const COLOR_STATE = ["_colors", "_copies", "_opacity", "_opacityActions", "_pulses", "_coloredChannels", "_actions"];
  const isPlain = (v) => v && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype && !("touchHalfW" in v);
  const cloneState = (v, depth = 0) => {
    if (!v || typeof v !== "object" || depth > 4) return v;
    if (Array.isArray(v)) {
      if (depth > 0 && v.some(e => e && typeof e === "object" && "touchHalfW" in e)) return v;
      return v.map(e => cloneState(e, depth + 1));
    }
    if (v instanceof Map) return new Map([...v].map(([k, e]) => [k, cloneState(e, depth + 1)]));
    if (v instanceof Set) return new Set(v);
    if (!isPlain(v)) return v;
    const out = {};
    for (const k of Object.keys(v)) out[k] = cloneState(v[k], depth + 1);
    return out;
  };

  window.LevelObject.prototype._snapshotTriggerState = function () {
    const state = {};
    for (const k of Object.keys(this)) if (LEVEL_STATE_KEY.test(k)) state[k] = cloneState(this[k]);
    const colors = {};
    for (const k of COLOR_STATE) colors[k] = cloneState(this._scene._colorManager[k]);
    return { state, colors };
  };

  window.LevelObject.prototype._restoreTriggerState = function ({ state, colors }) {
    for (const g of Object.keys(this._groupToggledOff || {})) {
      if (this._groupToggledOff[g] && !state._groupToggledOff?.[g]) this._executeToggleTrigger?.({ targetGroup: Number(g), activate: true });
    }
    for (const k of Object.keys(state)) this[k] = cloneState(state[k]);
    for (const k of COLOR_STATE) this._scene._colorManager[k] = cloneState(colors[k]);
    const groups = new Set();
    for (const src of [this._groupOffsets, this._groupRotations, this._groupScales]) for (const g of Object.keys(src || {})) groups.add(Number(g));
    this._syncCollected();
    this._groupCenterCache = null;
    if (groups.size) this._applyGroupTransforms(groups);
    for (const g of Object.keys(this._groupToggledOff || {})) this._executeToggleTrigger?.({ targetGroup: Number(g), activate: false });
    this._alphaForceApply = true;
    this.resetVisibility?.();
  };

  const baseRespawn = proto._respawnFromCheckpoint;
  proto._respawnFromCheckpoint = function () {
    const cp = this._practicedMode?.loadLastCheckpoint?.();
    const result = baseRespawn.apply(this, arguments);
    if (cp?.levelState) this._level._restoreTriggerState(cp.levelState);
    if (cp?.fromObject) {
      for (const o of this._level?._checkpointObjs || []) if (o.active && o.order > cp.cpOrder) o.active = false;
      this._plat && (this._plat.vx = 0, this._plat.camX = NaN);
      if (cp.respawnGroup > 0) this._level._spawnGroupNow?.(cp.respawnGroup);
    }
    return result;
  };

  proto._applyPlatformerWallPush = function (player) {
    const push = player?._platformerPushX || 0;
    if (!push) return;
    player._platformerPushX = 0;
    this._playerWorldX += push;
    if (this._plat && ((push < 0 && this._plat.vx > 0) || (push > 0 && this._plat.vx < 0))) this._plat.vx = 0;
  };
})();

(() => {
  if (typeof GameScene === "undefined") return;
  const proto = GameScene.prototype;

  const PLATFORMER_CAM_REST = 79;
  const PLATFORMER_CAM_LOOKAHEAD = 10.5;
  const PLATFORMER_CAM_EASE = 0.089;
  const PLATFORMER_CAM_MIN_X = -93;
  const isPlatformerLevel = () => String(window.settingsMap?.kA22 ?? "0") === "1";

  proto._isPlatformerActive = function () {
    return !this._menuActive && isPlatformerLevel();
  };

  proto._resetPlatformer = function () {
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

  proto._stepPlatformerTick = function (dt, maxSpeedWorld, state) {
    const plat = this._plat;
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
    if (!Number.isFinite(plat.camX)) plat.camX = Math.max(PLATFORMER_CAM_MIN_X, target);
    const a = 1 - Math.pow(1 - PLATFORMER_CAM_EASE, Math.max(0, dtFrames));
    plat.camX += (target - plat.camX) * a;
    plat.camX = Math.max(PLATFORMER_CAM_MIN_X, plat.camX);
    return plat.camX;
  };

  proto._applyPlatformerWallPush = function (player) {
    const push = player?._platformerPushX || 0;
    if (!push) return;
    player._platformerPushX = 0;
    this._playerWorldX += push;
    if (this._plat && ((push < 0 && this._plat.vx > 0) || (push > 0 && this._plat.vx < 0))) this._plat.vx = 0;
  };
})();

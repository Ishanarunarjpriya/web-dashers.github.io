(() => {
  const proto = window.LevelObject.prototype;
  const sceneProto = GameScene.prototype;
  const num = (raw, key) => parseFloat(raw?.[key] ?? 0) || 0;
  const flag = (raw, key) => String(raw?.[key] ?? "0") === "1";
  const spread = range => range * (Math.random() * 2 - 1);
  const STANDALONE_TELEPORTS = { 2902: { gridW: 0.8333333, gridH: 3 } };

  proto._parseTeleportSettings = function (raw) {
    return {
      staticForce: flag(raw, 345),
      force: num(raw, 346) * 2,
      redirect: flag(raw, 347),
      redirectMin: num(raw, 348) * 2,
      redirectMax: num(raw, 349) * 2,
      redirectMod: num(raw, 350),
      saveOffset: flag(raw, 351),
      usePlayerX: flag(raw, 352),
      usePlayerY: flag(raw, 353),
      gravityMode: parseInt(raw?.[354] ?? 0, 10) || 0,
      additiveForce: flag(raw, 443),
      rot: num(raw, 6),
      flipX: flag(raw, 4)
    };
  };

  proto._parseStandaloneTeleport = function (levelObj, triggerBase) {
    const size = STANDALONE_TELEPORTS[levelObj.id];
    const targetGroup = parseInt(levelObj._raw?.[51] ?? 0, 10) || 0;
    if (!size || !(targetGroup > 0)) return;
    const scale = gdObjectScale(levelObj);
    const turned = Math.abs(Math.round((levelObj.rot || 0) / 90)) % 2 === 1;
    const halfW = size.gridW * 30 * Math.abs(scale.x);
    const halfH = size.gridH * 30 * Math.abs(scale.y);
    this._genericTriggers.push({
      ...triggerBase,
      kind: "teleport",
      x: levelObj.x * 2,
      y: levelObj.y * 2,
      spawnTriggered: false,
      touchTriggered: true,
      multiTrigger: flag(levelObj._raw, 99),
      targetGroup,
      centerGroup: 0,
      touchHalfW: turned ? halfH : halfW,
      touchHalfH: turned ? halfW : halfH,
      ...this._parseTeleportSettings(levelObj._raw)
    });
  };

  proto._teleportAngle = function (settings, targetGroup) {
    const target = targetGroup > 0 && this._sourceLevelObjects?.find(obj => this._getLevelObjectGroupIds(obj).includes(targetGroup));
    if (!target) return (settings.flipX ? 180 : 0) - settings.rot;
    const base = [38, 747, 749, 2064, 2902].includes(parseInt(target.id, 10)) ? 180 : 90;
    return base - (parseFloat(target._raw?.[6]) || 0) + (flag(target._raw, 4) ? 180 : 0);
  };

  sceneProto._applyTeleportSettings = function (player, state, settings, angle) {
    if (settings.gravityMode > 0 && settings.gravityMode < 4) {
      const flipped = settings.gravityMode === 1 ? false : settings.gravityMode === 2 ? true : !state.gravityFlipped;
      if (!!state.gravityFlipped !== flipped) player.flipGravity(flipped);
    }
    if (!settings.redirect && !settings.staticForce) return;
    const plat = this._platformerMode && state === this._state ? this._plat : null;
    const sideways = !!this._level?.gameplaySideways;
    const radians = angle() * Math.PI / 180;
    let along = (plat?.vx || 0) * 2;
    let up = state.yVelocity;
    let dirX = Math.cos(radians);
    let dirY = Math.sin(radians);
    if (sideways) [dirX, dirY] = [dirY, dirX];
    if (settings.redirect) {
      let speed = Math.hypot(along, up) * settings.redirectMod;
      if (settings.redirectMax > 0 && speed > settings.redirectMax) speed = settings.redirectMax;
      else if (settings.redirectMin > 0 && speed < settings.redirectMin) speed = settings.redirectMin;
      along = dirX * speed;
      up = dirY * speed;
    } else {
      along = (settings.additiveForce ? along : 0) + dirX * settings.force;
      up = (settings.additiveForce ? up : 0) + dirY * settings.force;
    }
    state.yVelocity = up;
    state.pendingVelocity = null;
    if (plat) plat.vx = along / 2;
  };

  proto._parseMoveTarget = function (raw) {
    const aim = flag(raw, 100);
    const directional = flag(raw, 394);
    return {
      targeted: aim || directional,
      aim,
      directional,
      dynamic: (aim || directional) && flag(raw, 397),
      silent: flag(raw, 544),
      aimAxis: num(raw, 101),
      aimGroup: num(raw, 71),
      refGroup: num(raw, 395),
      aimDistance: num(raw, 396) * 2,
      aimP1: flag(raw, 138),
      aimP2: flag(raw, 200)
    };
  };

  proto._parseRotateTarget = function (raw) {
    const aim = flag(raw, 100);
    const follow = flag(raw, 394);
    return {
      targeted: aim || follow,
      aim,
      dynamic: (aim || follow) && flag(raw, 397) && num(raw, 10) !== 0,
      aimGroup: num(raw, 401),
      aimOffset: num(raw, 402),
      aimEasing: Math.max(1, num(raw, 403)),
      aimMinX: num(raw, 516),
      aimMinY: num(raw, 517),
      aimMaxX: num(raw, 518),
      aimMaxY: num(raw, 519),
      aimP1: flag(raw, 138),
      aimP2: flag(raw, 200)
    };
  };

  proto._mainObject = function (group) {
    if (!(group > 0)) return null;
    const sprites = (this._groupSprites?.[group] || []).filter(spr => spr?.active);
    const parent = sprites.find(spr => spr._eeParentGroups?.includes(group));
    const main = parent || sprites[0];
    if (main) {
      if (!parent && sprites.some(spr => spr._eeObjectId !== main._eeObjectId)) return null;
      this._applyGroupedSpriteTransform(main);
      let rotation = parseFloat(this._resetobject?.[main._eeObjectId]?.rot) || 0;
      for (const id of new Set(this._getObjectGroupIds(main))) {
        const rot = this._groupRotations?.[id];
        if (rot && !rot.lockRotation) rotation += rot.totalRad * 180 / Math.PI;
      }
      return { key: main._eeObjectId, x: main._eeWorldX, y: main._eeBaseY, rotation };
    }
    const guide = this._cameraGuides?.get(group);
    if (!guide) return null;
    const off = this._groupOffsets?.[group];
    return { key: `guide${group}`, x: guide.x + (off?.x || 0), y: b(guide.y) + (off?.y || 0), rotation: 0 };
  };

  proto._aimTarget = function (trig) {
    if (!trig.aimP1 && !trig.aimP2) return this._mainObject(trig.aimGroup);
    const scene = this._scene;
    if (!scene) return null;
    const second = !trig.aimP1 && scene._isDual;
    const player = second ? scene._player2 : scene._player;
    const state = second ? scene._state2 : scene._state;
    return { key: "player", x: scene._playerWorldX, y: b(state.y), rotation: (player?._rotation || 0) * 180 / Math.PI };
  };

  proto._moveTargetOffset = function (trig) {
    const from = this._mainObject(trig.refGroup > 0 ? trig.refGroup : trig.targetGroup);
    const to = this._aimTarget(trig);
    let x = 0;
    let y = 0;
    if (from && to && from.key !== to.key) {
      x = to.x - from.x;
      y = from.y - to.y;
    }
    if (trig.directional) {
      const length = Math.hypot(x, y) || 1;
      x = x / length * trig.aimDistance;
      y = y / length * trig.aimDistance;
    }
    if (trig.aim && !trig.dynamic) {
      if (trig.aimAxis === 1) y = 0;
      else if (trig.aimAxis === 2) x = 0;
    }
    return { x, y };
  };

  proto._stepDynamicMove = function (anim, dt) {
    const { trig } = anim;
    const duration = trig.duration;
    anim.elapsed += dt;
    const progress = duration > 0 ? Math.min(anim.elapsed / duration, 1) : 0;
    const eased = duration > 0 ? Easing.sample(trig.easingType, trig.easingRate, progress) : 0;
    const left = 1 - anim.prevProgress;
    const portion = duration > 0 ? (left === 0 ? 0 : (eased - anim.prevProgress) / left) : 1;
    const remaining = duration > 0 ? left : 1;
    anim.prevProgress = eased;
    const delta = this._moveTargetOffset(trig);
    const amount = portion * (trig.directional ? remaining : 1);
    const offset = this._groupOffsets[trig.targetGroup];
    offset.x += delta.x * amount;
    offset.y -= delta.y * amount;
    return duration >= 0 && progress >= (duration > 0 ? 1 : 0);
  };

  proto._rotateTargetAngle = function (trig) {
    const object = this._mainObject(trig.targetGroup);
    const center = trig.centerGroup > 0 ? this._mainObject(trig.centerGroup) : object;
    const target = this._aimTarget(trig);
    if (!object || !center || !target) return null;
    const heading = (from, x, y) => 90 - Math.atan2(from.y - y, x - from.x) * 180 / Math.PI;
    const far = (from, x, y) => Math.hypot(x - from.x, y - from.y) >= 0.02;
    const current = center.key !== object.key && far(center, object.x, object.y)
      ? heading(center, object.x, object.y)
      : object.rotation;
    let wanted = 0;
    if (center.key !== target.key) {
      if (trig.aim) {
        const minX = this._mainObject(trig.aimMinX);
        const minY = this._mainObject(trig.aimMinY);
        const maxX = this._mainObject(trig.aimMaxX);
        const maxY = this._mainObject(trig.aimMaxY);
        let { x, y } = target;
        if (minX && x < minX.x) x = minX.x;
        if (minY && y > minY.y) y = minY.y;
        if (maxX && x > maxX.x) x = maxX.x;
        if (maxY && y < maxY.y) y = maxY.y;
        if (far(center, x, y)) wanted = heading(center, x, y);
      } else {
        wanted = target.rotation;
      }
    }
    const angle = wanted - current + trig.aimOffset;
    return angle - 360 * Math.ceil((angle - 180) / 360);
  };

  proto._checkTouchEffectTriggers = function (px, py) {
    const total = this._rotateTriggers.length + this._pulseTriggers.length;
    if (this._touchEffectTotal !== total) {
      this._touchEffectTotal = total;
      const usable = trig => trig.touchTriggered && !trig.spawnTriggered;
      this._touchEffectLists = [this._rotateTriggers.filter(usable), this._pulseTriggers.filter(usable)];
    }
    const [rotates, pulses] = this._touchEffectLists;
    this._touchRotateTriggerActivated ||= new Set();
    this._touchPulseTriggerActivated ||= new Set();
    const reach = this._touchPlayerHalf();
    const run = (list, activated, fire) => {
      for (const trig of list) {
        if (Math.abs(px - trig.x) > reach + trig.touchHalfW || Math.abs(py - trig.y) > reach + trig.touchHalfH) continue;
        if (activated.has(trig.uid) || !this._isTriggerSaveObjectLive(trig.uid)) continue;
        activated.add(trig.uid);
        fire.call(this, trig);
      }
    };
    run(rotates, this._touchRotateTriggerActivated, this._startRotateTriggerTween);
    if (!window.enableLDM) run(pulses, this._touchPulseTriggerActivated, this._startPulseTrigger);
  };

  proto._parseSpawnParticle = function (trig, raw) {
    trig.offsetX = num(raw, 547) * 2;
    trig.offsetY = num(raw, 548) * 2;
    trig.offsetVarX = num(raw, 549) * 2;
    trig.offsetVarY = num(raw, 550) * 2;
    trig.matchRotation = flag(raw, 551);
    trig.rotation = num(raw, 552);
    trig.rotationVar = num(raw, 553);
    trig.scale = num(raw, 554);
    trig.scaleVar = num(raw, 555);
  };

  proto._fireSpawnParticle = function (trig) {
    const systems = (this._particleObjects || []).filter(system => system.sprite._eeGroups?.includes(trig.targetGroup));
    if (!systems.length) return;
    let x = trig.x;
    let y = b(trig.y);
    let rotation = trig.rotation + spread(trig.rotationVar);
    if (trig.centerGroup > 0) {
      const center = this._getGroupCenter(trig.centerGroup);
      x = center.cx;
      y = center.cy;
      if (trig.matchRotation) rotation += (this._groupSprites[trig.centerGroup]?.[0]?.rotation || 0) * 180 / Math.PI;
    }
    x += trig.offsetX + spread(trig.offsetVarX);
    y -= trig.offsetY + spread(trig.offsetVarY);
    const scale = trig.scale + spread(trig.scaleVar) || 1;
    const hasPivot = systems.length > 1 && this._groupSprites[trig.targetGroup]?.some(sprite => sprite._eeParentGroups?.includes(trig.targetGroup));
    const pivot = hasPivot ? this._getGroupCenter(trig.targetGroup) : null;
    const radians = rotation * Math.PI / 180;
    for (const system of systems) {
      const dx = pivot ? ((system.sprite._eeWorldX ?? pivot.cx) - pivot.cx) * scale : 0;
      const dy = pivot ? ((system.sprite._eeBaseY ?? pivot.cy) - pivot.cy) * scale : 0;
      system.spawnAt(
        x + dx * Math.cos(radians) - dy * Math.sin(radians),
        y + dx * Math.sin(radians) + dy * Math.cos(radians),
        radians,
        scale
      );
    }
  };

  proto._setEnterEffect = function (trig) {
    if (trig.enterSide !== 2) this._activeEnterEffect[trig.enterChannel] = trig.effect;
    if (trig.enterSide !== 1) this._activeExitEffect[trig.enterChannel] = trig.effect;
  };

  proto._pickEnterShift = function (spr, effect) {
    const above = spr._eeBaseY + this._scene._cameraY < screenHeight / 2;
    let angle = 0;
    if (effect === 7) angle = ((Math.sin((spr._eeObjectId || 0) * 12.9898 + this._scene._attempts) * 43758.5453) % 1) * 180;
    else if (effect === 8) angle = above ? -135 : -45;
    else if (effect === 9) angle = above ? 135 : 45;
    else if (effect === 10) angle = above ? 180 : 0;
    else if (effect === 11) angle = above ? 360 : 180;
    const radians = (angle - 90) * Math.PI / 180;
    spr._eeShiftEffect = effect;
    spr._eeShiftX = Math.cos(radians);
    spr._eeShiftY = Math.sin(radians);
  };
})();

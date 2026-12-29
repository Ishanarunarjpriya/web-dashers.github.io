(() => {
  const FIELDS = ("maxParticles duration life lifeVar emission angle angleVar speed speedVar posVarX posVarY gravityX gravityY " +
    "accelRad accelRadVar accelTan accelTanVar startSize startSizeVar startSpin startSpinVar startR startRVar startG startGVar " +
    "startB startBVar startA startAVar endSize endSizeVar endSpin endSpinVar endR endRVar endG endGVar endB endBVar endA endAVar " +
    "fadeIn fadeInVar fadeOut fadeOutVar startRad startRadVar endRad endRadVar rotPerSec rotPerSecVar emitterMode positionType " +
    "additive spinEqual rotIsDir dynRot texture uniformColor frictionP frictionPVar respawn respawnVar orderSensitive sizeEqual " +
    "radEqual startRGBSync endRGBSync frictionS frictionSVar frictionR frictionRVar").split(" ");
  const DEG = Math.PI / 180;
  const rand = (base, variance) => base + variance * (Math.random() * 2 - 1);
  const clamp01 = value => Math.max(0, Math.min(1, value));
  const rawValue = (raw, key) => raw?.[key] ?? raw?.[String(key)];

  const parseParticleString = str => {
    if (!str) return null;
    const tokens = String(str).split("a");
    if (tokens.length < 50) return null;
    const cfg = {};
    FIELDS.forEach((name, i) => {
      const value = parseFloat(tokens[i]);
      cfg[name] = Number.isFinite(value) ? value : 0;
    });
    return cfg;
  };

  const randomColor = (r, rv, g, gv, b, bv, a, av, sync, out) => {
    const shared = rv * (Math.random() * 2 - 1);
    out[0] = clamp01(r + shared);
    out[1] = clamp01(sync ? g + shared : rand(g, gv));
    out[2] = clamp01(sync ? b + shared : rand(b, bv));
    out[3] = clamp01(rand(a, av));
    return out;
  };

  class GDParticle extends Phaser.GameObjects.Particles.Particle {
    fire(x, y) {
      const result = super.fire(x, y);
      const gd = this.emitter._gd;
      if (gd) gd.initParticle(this);
      return result;
    }
    update(delta, step, processors) {
      const dead = super.update(delta, step, processors);
      const gd = this.emitter._gd;
      if (gd && !dead) gd.stepParticle(this, delta / 1000);
      return dead;
    }
  }

  class GDParticleSystem {
    constructor(level, sprite, levelObj, cfg) {
      this.level = level;
      this.sprite = sprite;
      this.cfg = cfg;
      const raw = levelObj._raw || {};
      this.flipX = String(rawValue(raw, 4) ?? "0") === "1";
      this.flipY = String(rawValue(raw, 5) ?? "0") === "1";
      this.useObjColor = String(rawValue(raw, 146) ?? "0") === "1";
      this.uniformObjColor = String(rawValue(raw, 147) ?? "0") === "1";
      this.quickStart = String(rawValue(raw, 211) ?? "0") === "1";
      this.animateOnTrigger = String(rawValue(raw, 123) ?? "0") === "1";
      this.triggered = false;
      this.grouped = cfg.positionType === 2;
      this.detailChannel = Number(levelObj.color2) || 0;
      this.detailHsv = String(rawValue(raw, 42) ?? "0") === "1" && rawValue(raw, 44) ? parseChannelHsv(rawValue(raw, 44)) : null;
      this.emitter = null;
      this.started = false;
      this.nextPlay = -1;
      this.firstPlay = true;
      this.frameName = `particle_${String(Math.max(0, cfg.texture | 0)).padStart(2, "0")}_001.png`;
    }

    create() {
      const scene = this.level._scene;
      const info = getAtlasFrame(scene, this.frameName) || getAtlasFrame(scene, "particle_00_001.png");
      if (!info) return false;
      const cfg = this.cfg;
      const life = Math.max(0.01, cfg.life);
      const max = Math.max(1, cfg.maxParticles | 0);
      const config = {
        frame: info.frame,
        lifespan: { min: Math.max(10, (life - cfg.lifeVar) * 1000), max: Math.max(10, (life + cfg.lifeVar) * 1000) },
        speed: 0,
        frequency: cfg.emission > 0 ? 1000 / cfg.emission : 0,
        quantity: cfg.emission > 0 ? 1 : max,
        maxAliveParticles: max,
        blendMode: cfg.additive ? "ADD" : "NORMAL",
        emitting: false,
        particleClass: GDParticle
      };
      if (cfg.duration > 0) config.duration = cfg.duration * 1000;
      const emitter = scene.add.particles(0, 0, info.atlas, config);
      emitter._gd = this;
      const container = this.sprite.parentContainer;
      emitter.setDepth(this.sprite.depth);
      emitter._eeSpawnOrder = this.sprite._eeSpawnOrder;
      if (container) {
        const index = container.getIndex(this.sprite);
        container.addAt(emitter, index < 0 ? container.length : index + 1);
        if (this.level._flatDepth) this.level._flatNeedsSort = true;
      }
      const frame = scene.textures.getFrame(info.atlas, info.frame);
      this.frameWidth = Math.max(1, frame?.realWidth || 32);
      this.trimX = frame ? frame.x + frame.width / 2 - frame.realWidth / 2 : 0;
      this.trimY = frame ? frame.y + frame.height / 2 - frame.realHeight / 2 : 0;
      this.emitter = emitter;
      return true;
    }

    objectColors() {
      const tint = this.sprite.tintTopLeft ?? 0xffffff;
      const out = this._objColors || (this._objColors = [0, 0, 0, 0, 0, 0]);
      out[0] = out[3] = ((tint >> 16) & 255) / 255;
      out[1] = out[4] = ((tint >> 8) & 255) / 255;
      out[2] = out[5] = (tint & 255) / 255;
      const colors = this.level._scene._colorManager;
      if (this.detailChannel > 0 && colors) {
        let detail = colors.getColor(this.detailChannel);
        if (this.detailHsv) detail = applyChannelHsv(detail, this.detailHsv);
        out[3] = detail.r / 255;
        out[4] = detail.g / 255;
        out[5] = detail.b / 255;
      }
      return out;
    }

    baseAngle() {
      const cfg = this.cfg;
      if (this.grouped) return cfg.angle;
      const source = this.angleSource || this.sprite;
      const rotation = source.rotation || 0;
      if (!this.flipX && !this.flipY) return cfg.angle - rotation / DEG;
      const x = Math.cos(cfg.angle * DEG) * Math.abs(source.scaleX || 1) * (this.flipX ? -1 : 1);
      const y = Math.sin(cfg.angle * DEG) * Math.abs(source.scaleY || 1) * (this.flipY ? -1 : 1);
      const cos = Math.cos(rotation), sin = Math.sin(rotation);
      return Math.atan2(-x * sin + y * cos, x * cos + y * sin) / DEG;
    }

    initParticle(p) {
      const cfg = this.cfg;
      const scale = this.nodeMode ? 1 : Math.abs(this.sprite.scaleX || 1);
      p._ox = p.x;
      p._oy = p.y;
      p._cx = this.level.container?.x || 0;
      p._cy = this.level.container?.y || 0;
      p.velocityX = 0;
      p.velocityY = 0;
      p._age = 0;
      p._lx = rand(0, cfg.posVarX) * scale;
      p._ly = rand(0, cfg.posVarY) * scale;
      const life = p._life = Math.max(0.0001, (p.life || 1) / 1000);
      const angle = rand(this.baseAngle(), cfg.angleVar);
      p._chase = false;
      p._spin = rand(cfg.startSpin, cfg.startSpinVar);
      const endSpin = rand(cfg.endSpin, cfg.endSpinVar);
      p._dSpin = (cfg.spinEqual ? endSpin : endSpin - p._spin) / life;
      if (cfg.emitterMode === 1) {
        p._radius = rand(cfg.startRad, cfg.startRadVar);
        const endRadius = rand(cfg.endRad, cfg.endRadVar);
        p._dRadius = (cfg.radEqual ? endRadius : endRadius - p._radius) / life;
        p._radAngle = angle * DEG;
        p._radSpeed = rand(cfg.rotPerSec, cfg.rotPerSecVar) * DEG;
      } else {
        const speed = rand(cfg.speed, cfg.speedVar) * scale;
        p._vx = Math.cos(angle * DEG) * speed;
        p._vy = Math.sin(angle * DEG) * speed;
        p._accelRad = rand(cfg.accelRad, cfg.accelRadVar);
        p._accelTan = rand(cfg.accelTan, cfg.accelTanVar);
      }
      if (cfg.rotIsDir || cfg.dynRot) {
        const direction = cfg.emitterMode !== 1 && (p._vx || p._vy) ? Math.atan2(p._vy, p._vx) / DEG : angle;
        if (cfg.dynRot) {
          p._chase = cfg.emitterMode !== 1 || p._radSpeed !== 0;
          p._chaseOffset = p._spin + 90;
          p._dSpin = 0;
        }
        p._spin += 90 - direction;
      }
      p._size = Math.max(0, rand(cfg.startSize, cfg.startSizeVar) * scale);
      const endSize = cfg.endSize * scale + rand(0, cfg.endSizeVar);
      p._dSize = (cfg.sizeEqual ? Math.max(endSize, -p._size) : Math.max(0, endSize) - p._size) / life;
      p._frictionP = rand(cfg.frictionP, cfg.frictionPVar);
      p._frictionS = rand(cfg.frictionS, cfg.frictionSVar);
      p._frictionR = rand(cfg.frictionR, cfg.frictionRVar);
      const start = randomColor(cfg.startR, cfg.startRVar, cfg.startG, cfg.startGVar, cfg.startB, cfg.startBVar, cfg.startA, cfg.startAVar, cfg.startRGBSync, this._colorScratch0 || (this._colorScratch0 = [0, 0, 0, 0]));
      const end = randomColor(cfg.endR, cfg.endRVar, cfg.endG, cfg.endGVar, cfg.endB, cfg.endBVar, cfg.endA, cfg.endAVar, cfg.endRGBSync, this._colorScratch1 || (this._colorScratch1 = [0, 0, 0, 0]));
      if (this.useObjColor) {
        const colors = this.objectColors();
        const startShared = rand(0, cfg.startRVar), endShared = rand(0, cfg.endRVar);
        start[0] = clamp01(colors[0] + startShared);
        start[1] = clamp01(colors[1] + (cfg.startRGBSync ? startShared : rand(0, cfg.startGVar)));
        start[2] = clamp01(colors[2] + (cfg.startRGBSync ? startShared : rand(0, cfg.startBVar)));
        start[3] = clamp01(rand(this.opacity, cfg.startAVar));
        end[0] = clamp01(colors[3] + endShared);
        end[1] = clamp01(colors[4] + (cfg.endRGBSync ? endShared : rand(0, cfg.endGVar)));
        end[2] = clamp01(colors[5] + (cfg.endRGBSync ? endShared : rand(0, cfg.endBVar)));
      }
      p._r0 = start[0];
      p._g0 = start[1];
      p._b0 = start[2];
      p._a0 = start[3];
      p._dr = end[0] - start[0];
      p._dg = end[1] - start[1];
      p._db = end[2] - start[2];
      p._da = end[3] - start[3];
      p._fadeIn = Math.max(0, Math.min(life, rand(cfg.fadeIn, cfg.fadeInVar)));
      p._fadeOut = Math.max(0, Math.min(life - p._fadeIn, rand(cfg.fadeOut, cfg.fadeOutVar)));
      this.stepParticle(p, 0);
    }

    stepParticle(p, dt) {
      const cfg = this.cfg;
      const px = p._lx, py = p._ly;
      p._spin += p._dSpin * dt;
      if (cfg.emitterMode === 1) {
        p._radAngle += p._radSpeed * dt;
        p._radius += p._dRadius * dt;
        p._lx = -Math.cos(p._radAngle) * p._radius;
        p._ly = -Math.sin(p._radAngle) * p._radius;
      } else if (dt > 0) {
        const len = Math.hypot(px, py) || 1;
        const rx = px / len, ry = py / len;
        p._vx += (rx * p._accelRad - ry * p._accelTan + cfg.gravityX) * dt;
        p._vy += (ry * p._accelRad + rx * p._accelTan + cfg.gravityY) * dt;
        p._lx += p._vx * dt;
        p._ly += p._vy * dt;
      }
      if (p._chase && dt > 0 && (p._lx !== px || p._ly !== py)) {
        let diff = (p._chaseOffset - Math.atan2(p._ly - py, p._lx - px) / DEG - p._spin) % 360;
        if (diff > 180) diff -= 360;
        else if (diff < -180) diff += 360;
        p._spin += cfg.emitterMode === 1 && p._age < 0.1 ? diff : diff * Math.min(1, dt * 10);
      }
      p._age += dt;
      p._size = Math.max(0, p._size + p._dSize * dt);
      if (dt > 0) {
        if (p._frictionP && cfg.emitterMode !== 1) {
          p._vx *= 1 - p._frictionP * dt;
          p._vy *= 1 - p._frictionP * dt;
        }
        if (p._frictionS) p._dSize *= 1 - p._frictionS * dt;
        if (p._frictionR) p._dSpin *= 1 - p._frictionR * dt;
      }
      p.x = p._ox + p._lx * 2;
      p.y = p._oy - p._ly * 2;
      if (cfg.positionType === 0 && !this.nodeMode) {
        p.x += p._cx - (this.level.container?.x || 0);
        p.y += p._cy - (this.level.container?.y || 0);
      }
      const size = p._size * 2 / this.frameWidth;
      p.scaleX = size;
      p.scaleY = size;
      p.rotation = p._spin * DEG;
      if (this.trimX || this.trimY) {
        const cos = Math.cos(p.rotation) * size, sin = Math.sin(p.rotation) * size;
        p.x += this.trimX * cos - this.trimY * sin;
        p.y += this.trimX * sin + this.trimY * cos;
      }
      const t = clamp01(p._age / p._life);
      let r = p._r0 + p._dr * t, g = p._g0 + p._dg * t, b = p._b0 + p._db * t;
      if (cfg.uniformColor) {
        const c = this.uniformColors;
        r = c[0] + (c[3] - c[0]) * t;
        g = c[1] + (c[4] - c[1]) * t;
        b = c[2] + (c[5] - c[2]) * t;
      }
      p.tint = (Math.round(255 * r) << 16) | (Math.round(255 * g) << 8) | Math.round(255 * b);
      let alpha = p._a0 + p._da * t;
      if (p._age < p._fadeIn) alpha *= p._age / p._fadeIn;
      else if (p._life - p._age < p._fadeOut) alpha *= Math.max(0, p._life - p._age) / p._fadeOut;
      p.alpha = clamp01(alpha * this.opacity);
    }

    isActive() {
      const sprite = this.sprite;
      const container = sprite.parentContainer;
      const pad = 200 + (this.level.getViewPad?.() || 0);
      const screenX = sprite.x + (this.level.container?.x || 0);
      if (screenX <= -pad || screenX >= screenWidth + pad) return false;
      return (!this.animateOnTrigger || this.triggered) && sprite.visible && sprite.active !== false && (container ? container.visible : true);
    }

    checkReplay() {
      const cfg = this.cfg;
      const now = this.level._levelTime || 0;
      if (this.nextPlay < 0) {
        this.nextPlay = now + Math.max(0, rand(cfg.respawn, cfg.respawnVar)) + (this.firstPlay ? 0 : cfg.life + cfg.lifeVar + cfg.duration);
        this.firstPlay = false;
      }
      if (this.nextPlay <= now) {
        this.nextPlay = -1;
        this.restartPending = true;
      }
    }

    play() {
      const emitter = this.emitter;
      const cfg = this.cfg;
      this.started = true;
      if (cfg.duration === 0) emitter.explode(cfg.emission < 0 ? Math.max(1, cfg.maxParticles | 0) : 1, emitter.particleX || 0, emitter.particleY || 0);
      else emitter.start();
      if (this.quickStart) {
        const time = Math.min(2, Math.max(0.01, cfg.life)) * 1000;
        const timeScale = emitter.timeScale;
        emitter.timeScale = 1;
        emitter.fastForward(time * 0.99, time / 10);
        emitter.timeScale = timeScale;
      }
    }

    update() {
      const sprite = this.sprite;
      const cfg = this.cfg;
      const active = this.isActive();
      const finite = cfg.duration >= 0;
      if (!active) {
        this.nextPlay = -1;
        this.firstPlay = true;
        if (this.spawned && !this.started) this.dropped = true;
        const alive = this.emitter?.alive.length;
        if (!alive) {
          if (!finite) this.started = false;
          if (!this.emitter?.emitting) return;
        }
      } else if (!this.emitter && !this.create()) {
        return;
      }
      const emitter = this.emitter;
      emitter.timeScale = (window.speedHack || 1) * (this.level.timeWarp || 1);
      this.opacity = clamp01(sprite.alpha ?? 1);
      if (cfg.uniformColor) {
        this.uniformColors = this.uniformObjColor ? this.objectColors() : [cfg.startR, cfg.startG, cfg.startB, cfg.endR, cfg.endG, cfg.endB].map(clamp01);
      }
      if (this.nodeMode) {
        emitter.setPosition(sprite.x, sprite.y);
        emitter.setRotation(sprite.rotation || 0);
        emitter.setScale(Math.abs(sprite.scaleX || 1) * (this.flipX ? -1 : 1), Math.abs(sprite.scaleY || 1) * (this.flipY ? -1 : 1));
      } else {
        emitter.particleX = sprite.x;
        emitter.particleY = sprite.y;
      }
      if (!active) {
        if (emitter.emitting) emitter.stop();
        return;
      }
      if (finite && !this.animateOnTrigger && !this.spawned) this.checkReplay();
      if (this.restartPending) {
        this.restartPending = false;
        emitter.stop();
        emitter.killAll();
        this.play();
      } else if (!finite && !emitter.emitting) {
        if (this.started) emitter.start();
        else this.play();
      }
    }

    spawnAt(x, y, rotation, scale) {
      const source = this.sprite;
      const level = this.level;
      let container = source.parentContainer;
      if (container && source._eeLayer !== 2) {
        if (level._flatDepth) container = level._getFlatContainers().normal;
        else {
          const home = level._ensureSectionContainer(level._getSectionIndexForWorldX(x));
          container = source._eeLayer === 0 ? home.additive : home.normal;
        }
      }
      const sprite = {
        x, y,
        rotation: (source.rotation || 0) + rotation,
        scaleX: (source.scaleX || 1) * scale,
        scaleY: (source.scaleY || 1) * scale,
        alpha: source.alpha,
        tintTopLeft: source.tintTopLeft,
        depth: source.depth,
        _eeSpawnOrder: source._eeSpawnOrder,
        parentContainer: container,
        visible: true
      };
      const copy = Object.assign(Object.create(GDParticleSystem.prototype), this, {
        sprite,
        angleSource: source,
        cfg: this.cfg.duration < 0 ? { ...this.cfg, duration: 0 } : this.cfg,
        emitter: null,
        spawned: true,
        quickStart: false,
        started: false,
        triggered: true,
        restartPending: true,
        _objColors: null
      });
      (level._spawnedParticles ||= []).push(copy);
    }

    get nodeMode() {
      return this.grouped || !!this.spawned;
    }

    finished() {
      return this.dropped || this.started && this.emitter && !this.emitter.emitting && this.emitter.getAliveParticleCount() === 0;
    }

    destroy() {
      this.emitter?.destroy();
      this.emitter = null;
    }

    activate() {
      this.triggered = true;
      this.restartPending = true;
    }

    reset() {
      this.triggered = false;
      this.restartPending = false;
      this.nextPlay = -1;
      this.firstPlay = true;
      if (!this.emitter) return;
      this.emitter.stop();
      this.emitter.killAll();
      this.started = false;
    }
  }

  if (allObjects[2065]) {
    allObjects[2065].type = "deco";
    allObjects[2065].children = [];
  }
  const proto = window.LevelObject.prototype;

  proto._registerParticleObject = function (sprite, levelObj) {
    if (window.isEditor || !sprite) return;
    const cfg = parseParticleString(rawValue(levelObj?._raw, 145));
    if (!cfg || !cfg.emission) return;
    sprite.renderWebGL = () => {};
    sprite.renderCanvas = () => {};
    const system = new GDParticleSystem(this, sprite, levelObj, cfg);
    sprite._particleSystem = system;
    (this._particleObjects ||= []).push(system);
  };

  proto.updateParticleObjects = function () {
    if (!this._particleObjects) return;
    for (const system of this._particleObjects) system.update();
    if (this._spawnedParticles?.length) {
      this._spawnedParticles = this._spawnedParticles.filter(system => {
        system.update();
        if (!system.finished()) return true;
        system.destroy();
        return false;
      });
    }
  };

  proto.resetParticleObjects = function () {
    if (!this._particleObjects) return;
    for (const system of this._particleObjects) system.reset();
    for (const system of this._spawnedParticles || []) system.destroy();
    this._spawnedParticles = [];
  };
})();

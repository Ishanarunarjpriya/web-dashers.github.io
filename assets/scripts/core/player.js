class PlayerState {
  constructor() {
    this.reset();
  }
  reset() {
    this._gdFallStartY = null;
    this._gdLandFlag = true;
    this._gdPrevFallVel = undefined;
    this._gdWasFalling = false;
    this._gdPrevHeld = undefined;
    this._gdPrevCeiling = false;
    this.y = 30;
    this.lastY = 30;
    this.lastGroundPosY = 30;
    this.yVelocity = 0;
    this.onGround = true;
    this.canJump = true;
    this.isJumping = false;
    this.gravityFlipped = false;
    this.gravityScale = 1;
    this.isFlying = false;
    this.isBall = false;
    this.isWave = false;
    this.isUfo = false;
    this.isSpider = false;
    this.isBird = false;
    this.isDart = false;
    this.isRobot = false;
    this.isSwing = false;
    this._swingFlipPending = false;
    this.isJetpack = false;
    this.isMini = false;
    this.wasBoosted = false;
    this.gdAccel = false;
    this.robotAccel = 0;
    this.robotTouchedPad = false;
    this._slopeBounceActive = false;
    this.pendingVelocity = null;
    this.collideTop = 0;
    this.collideBottom = 0;
    this.onCeiling = false;
    this.upKeyDown = false;
    this.upKeyPressed = false;
    this.queuedHold = false;
    this._orbActivationConsumedForPress = false;
    this._spiderOrbInputLocked = false;
    this.isDead = false;
    this.mirrored = false;
    this.isDashing = false;
    this.dashYVelocity = 0;
    this.isDual = false;
    this.ignorePortals = false;
    this._robotHold = false;
    this._robotHoldTimer = 0;
    this._spiderTeleportNoclipDeathPending = false;
    this._spiderOrbHold = false;
    this.ballShouldRotate = false;
    this.ballRotateOpposite = false;
    this.ballNormalRotate = 0.86;
    this.ballHitPad = false;
    this.ballRotation2 = 0.86;
    this.ballrollspeed = null;
    this.ballWasOnSurface = false;
    this.ballFallSlowdownFrames = 0;
    this.ballFallSpeed = null;
    this.ballRollSpeedChangedTick = undefined;
  }
}

class StreakManager {
  constructor(scene, texture, life, minSeg, stroke, maxSeg, color = 0xffffff, opacity = 1) {
    this._scene = scene;
    this._styleID = 0;
    this._color = color || 0xffffff;
    this._opacity = opacity;
    this._baseLife = life;
    this._stroke = stroke;
    this._maxSeg = maxSeg;
    this._pts = [];
    this._ropes = [];
    this._posR = { x: 0, y: 0 };
    this._posInit = false;
    this._active = false;
    this._distance = 0;
    this._gfx = scene.add.graphics();
    const settings = window.performanceOptimizer?.getGraphicsSettings();
    this._baseBlend = settings?.blendMode ?? Phaser.BlendModes.ADD;
    this._gfx.setBlendMode(this._baseBlend);
  }
  addToContainer(container, depth) {
    this._container = container;
    container.addAt(this._gfx, 0);
    this._gfx.setDepth(depth);
  }
  setStyle(id) {
    id = Number(id);
    if (!Number.isInteger(id) || id < 1 || id > 7) id = 1;
    if (this._styleID === id) return;
    this._styleID = id;
    const styles = [null, [0.231, 17], [0.35, 24], [0.55, 13], [0.4, 18], [2.4, 8], [2.4, 6], [0.38, 24]];
    [this._baseLife, this._stroke] = styles[id];
    this._long = id === 5 || id === 6;
    this._gfx.setBlendMode(this._long ? Phaser.BlendModes.ADD : this._baseBlend);
    this._textureName = window.iconEffectTextureNames("trail", id)[0];
    this._rainbowTextureName = null;
    window.loadIconEffectTextures(this._scene, "trail", id);
    this.reset();
  }
  setColor(color) { this._color = color || 0xffffff; }
  setPosition(x, y) {
    this._posR.x = x;
    this._posR.y = y;
    this._posInit = Number.isFinite(x) && Number.isFinite(y);
  }
  start() {
    if (!this._active) this._breakNext = true;
    this._active = true;
  }
  stop() {
    if (this._active) this._breakNext = true;
    this._active = false;
  }
  reset() {
          this._pts.length = 0;
    this._posInit = false;
    this._breakNext = true;
    this._distance = 0;
    this._gfx.clear();
    for (const rope of this._ropes) rope.setVisible(false);
  }
  breakPath() { this._breakNext = true; }
  resetForModeChange() {
    if (!this._long) this.reset();
  }
  _pointColor(pt) {
    if (this._styleID === 2) return Phaser.Display.Color.HSVToRGB((pt.distance / 180) % 1, 1, 1).color;
    if (this._styleID === 7) return 0xffffff;
    return this._color;
  }
  _alpha(pt) {
    const alpha = Math.max(0, Math.min(1, pt.state));
    if (!this._long) return alpha * this._opacity;
    const zoom = this._scene._editorPlaytestActive ? Math.max(0.1, this._scene._editorZoom || 1) : 1;
    const cameraX = this._scene._cameraX;
    const fallback = screenWidth / zoom * 0.5;
    const visibleLength = Number.isFinite(cameraX) ? this._posR.x - cameraX / zoom : fallback;
    const progress = Math.max(0, Math.min(1, (this._posR.x - pt.x) / Math.max(1, visibleLength > 0 ? visibleLength : fallback)));
    return alpha * (1 - 0.35 * progress);
  }
  _edges(pts, width, taper = false, offset = 0) {
    const normals = [];
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x, dy = pts[i].y - pts[i - 1].y;
      const len = Math.hypot(dx, dy) || 1;
      normals.push({ x: -dy / len, y: dx / len });
    }
    return pts.map((pt, i) => {
      const a = normals[Math.max(0, i - 1)], b = normals[Math.min(i, normals.length - 1)];
      let nx = a.x + b.x, ny = a.y + b.y;
      const n = Math.hypot(nx, ny);
      if (n < 0.01) { nx = b.x; ny = b.y; }
      else { nx /= n; ny /= n; }
      const miter = 1 / Math.max(0.5, nx * b.x + ny * b.y);
      const size = pt.size ?? 1;
      let shrink = 1;
      if (this._styleID === 5) {
        const zoom = this._scene._editorPlaytestActive ? Math.max(0.1, this._scene._editorZoom || 1) : 1;
        const cameraX = this._scene._cameraX;
        const fallback = screenWidth / zoom * 0.5;
        const visibleLength = Number.isFinite(cameraX) ? this._posR.x - cameraX / zoom : fallback;
        const progress = Math.max(0, Math.min(1, (this._posR.x - pt.x) / Math.max(1, visibleLength > 0 ? visibleLength : fallback)));
        shrink = 1 - 0.9 * progress;
      }
      const half = width * size * 0.5 * (taper ? Math.max(0.02, pt.state) : 1) * shrink;
      const center = offset * size * miter;
      return {
        ax: pt.x + nx * (center + half * miter), ay: pt.y + ny * (center + half * miter),
        bx: pt.x + nx * (center - half * miter), by: pt.y + ny * (center - half * miter)
      };
    });
  }
  _drawRibbon(pts, width, color, taper = false, offset = 0) {
    const edges = this._edges(pts, width, taper, offset);
    const lerp = (a, b, t) => a + (b - a) * t;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], e = edges[i - 1], f = edges[i];
      const alpha = (this._alpha(a) + this._alpha(b)) * 0.5;
      if (alpha <= 0.001) continue;
      const c = color ?? this._pointColor(a);
      const draw = (lo, hi) => {
        const ax = lerp(e.ax, f.ax, lo), ay = lerp(e.ay, f.ay, lo);
        const bx = lerp(e.bx, f.bx, lo), by = lerp(e.by, f.by, lo);
        const cx = lerp(e.ax, f.ax, hi), cy = lerp(e.ay, f.ay, hi);
        const dx = lerp(e.bx, f.bx, hi), dy = lerp(e.by, f.by, hi);
        this._gfx.fillStyle(c, alpha);
        this._gfx.fillTriangle(ax, ay, bx, by, cx, cy);
        this._gfx.fillTriangle(bx, by, dx, dy, cx, cy);
      };
      if (this._styleID === 6) {
        const span = b.distance - a.distance;
        if (span <= 0) continue;
        const period = 40, dash = 24;
        for (let d = a.distance; d < b.distance - 1e-6;) {
          const phase = ((d % period) + period) % period;
          const on = phase < dash - 1e-6;
          const next = Math.min(b.distance, d + Math.max(1e-5, on ? dash - phase : period - phase));
          if (on) draw((d - a.distance) / span, (next - a.distance) / span);
          d = next;
        }
      } else draw(0, 1);
      }
    }
  _drawTextured(pts, slot) {
    const scene = this._scene;
    const name = this._textureName;
    if (this._long || !name || !scene.textures.exists(name) || scene.sys.game.renderer.type !== Phaser.WEBGL || !scene.add.rope || !this._container) return false;
    let rope = this._ropes[slot];
    if (!rope || !rope.scene) {
      rope = this._ropes[slot] = scene.add.rope(0, 0, name, undefined, 2, false);
      rope.setBlendMode(this._gfx.blendMode).setDepth(this._gfx.depth);
      this._container.addAt(rope, this._container.getIndex(this._gfx) + 1);
    }
    if (rope.texture.key !== name) rope.setTexture(name);
    rope.setBlendMode(this._gfx.blendMode);
    const end = pts[pts.length - 1];
    const edges = this._edges(pts, this._stroke);
    const span = Math.max(0.001, end.distance - pts[0].distance);
    rope.setPosition(end.x, end.y).setScale(1).setVisible(true);
    rope.setPoints(pts.map(pt => ({ x: pt.x - end.x, y: pt.y - end.y })), pts.map(pt => this._pointColor(pt)), pts.map(pt => this._alpha(pt)));
    const frame = rope.frame;
    if (this._styleID === 2) {
      if (this._rainbowTextureName !== name) {
        this._rainbowTextureName = name;
        this._rainbowTextureColored = false;
        try {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 32;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(frame.source.image, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, 32, 32);
          const rgba = ctx.getImageData(0, 0, 32, 32).data;
          for (let i = 0; i < rgba.length; i += 4) {
            if (rgba[i + 3] > 64 && Math.max(rgba[i], rgba[i + 1], rgba[i + 2]) - Math.min(rgba[i], rgba[i + 1], rgba[i + 2]) > 30) {
              this._rainbowTextureColored = true;
              break;
            }
          }
        } catch (_) {}
      }
      if (this._rainbowTextureColored) rope.setColors(0xffffff);
    }
    for (let i = 0; i < pts.length; i++) {
      const e = edges[i], k = i * 4;
      const v = frame.v0 + (frame.v1 - frame.v0) * (pts[i].distance - pts[0].distance) / span;
      rope.vertices[k] = e.bx - end.x; rope.vertices[k + 1] = e.by - end.y;
      rope.vertices[k + 2] = e.ax - end.x; rope.vertices[k + 3] = e.ay - end.y;
      rope.uv[k] = frame.u1; rope.uv[k + 1] = v;
      rope.uv[k + 2] = frame.u0; rope.uv[k + 3] = v;
    }
    rope.dirty = false;
    return true;
  }
  _renderStreak() {
    this._gfx.clear();
    let slot = 0;
    let run = [];
    const drawRun = () => {
      if (run.length < 2) return;
      if (this._drawTextured(run, slot)) { slot++; return; }
      if (this._styleID === 3) {
        this._drawRibbon(run, this._stroke * 0.28, null, false, -this._stroke * 0.35);
        this._drawRibbon(run, this._stroke * 0.28, null, false, this._stroke * 0.35);
      } else if (this._styleID === 4) {
        this._drawRibbon(run, this._stroke, null, true);
      } else if (this._styleID === 7) {
        this._drawRibbon(run, this._stroke, 0xff4511, true);
        this._drawRibbon(run, this._stroke * 0.45, 0xffdb42, true);
      } else this._drawRibbon(run, this._stroke, null);
    };
    for (const pt of this._pts) {
      if (pt.breakBefore) { drawRun(); run = []; }
      run.push(pt);
    }
    drawRun();
    for (let i = slot; i < this._ropes.length; i++) this._ropes[i].setVisible(false);
  }
  update(dt) {
    dt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    if (!this._posInit) { this._gfx.clear(); for (const rope of this._ropes) rope.setVisible(false); return; }
    const life = this._baseLife;
    for (const pt of this._pts) {
      if (!this._long || !this._active) pt.state -= dt / life;
    }
    let alive = 0;
    for (const pt of this._pts) if (pt.state > 0) this._pts[alive++] = pt;
    this._pts.length = alive;
    if (this._suppress) this._breakNext = true;
    if (this._active && !this._suppress) {
      const pos = this._posR;
      const size = this._mini ? 0.6 : 1;
      const last = this._pts[this._pts.length - 1];
      const dist = last ? Math.hypot(pos.x - last.x, pos.y - last.y) : 0;
      const maxStep = Math.max(this._maxSeg, Math.abs(Number(playerSpeed) || 11.54) * 60 * dt * 3);
      if (!last || this._breakNext || dist > maxStep) {
        this._pts.push({ x: pos.x, y: pos.y, distance: this._distance, state: 1, size, breakBefore: true });
        this._breakNext = false;
      } else if (dist > 0.001) {
        const pieces = Math.min(128, Math.max(1, Math.ceil(dist / 8)));
        const startDistance = this._distance;
        for (let j = 1; j <= pieces; j++) {
          const t = j / pieces;
          this._pts.push({ x: last.x + (pos.x - last.x) * t, y: last.y + (pos.y - last.y) * t,
            distance: startDistance + dist * t, state: this._long ? 1 : Math.max(0, 1 - dt * (1 - t) / life), size: last.size + (size - last.size) * t });
        }
        this._distance += dist;
      } else {
        last.state = 1;
        last.size = size;
      }
    }
    if (this._long) {
      const zoom = this._scene._editorPlaytestActive ? Math.max(0.1, this._scene._editorZoom || 1) : 1;
      const reach = screenWidth / zoom + 240;
      const x = this._posR.x;
      let drop = 0;
      while (drop + 1 < this._pts.length && this._pts[drop + 1].x < x - reach) drop++;
      if (drop) this._pts.splice(0, drop);
    }
    if (this._pts.length > 2048) this._pts.splice(0, this._pts.length - 2048);
    this._renderStreak();
  }
}
class WaveTrail {
  constructor(scene, color, glowColor) {
    this._scene = scene;
    this._color = color;
    this._glowColor = glowColor;
    this._pts = [];
    this._active = false;
    this._posInit = false;
    this._pos = { x: 0, y: 0 };
    this._maxAge = 0.6;
    this._minSegSq = 1.5 * 1.5;
    this._baseHalfW = 7;
    this._baseGlowHalfW = 14;
    this._halfW = this._baseHalfW;
    this._glowHalfW = this._baseGlowHalfW;
    this._gfx = scene.add.graphics();
    this._gfx.setBlendMode(Phaser.BlendModes.NORMAL);
    this._glowGfx = scene.add.graphics();
    this._glowGfx.setBlendMode(Phaser.BlendModes.ADD);
  }
  addToContainer(container, depth) {
    container.addAt(this._glowGfx, 0);
    this._glowGfx.setDepth(depth - 1);
    container.addAt(this._gfx, 1);
    this._gfx.setDepth(depth);
  }
  setPosition(x, y) { this._pos.x = x; this._pos.y = y; this._posInit = true; }
  setColor(color, glowColor = color) { this._color = color; this._glowColor = glowColor; }
  setMiniScale(isMini) {
    const scale = isMini ? 0.6 : 1;
    this._halfW = this._baseHalfW * scale;
    this._glowHalfW = this._baseGlowHalfW * scale;
  }
  start() { this._active = true; }
  stop()  { this._active = false; }
  reset() { this._pts = []; this._posInit = false; this._gfx.clear(); this._glowGfx.clear(); }

  _intersectInto(xs, ys, idx, p1x, p1y, p2x, p2y, p3x, p3y, p4x, p4y) {
    const d1x = p2x - p1x, d1y = p2y - p1y;
    const d2x = p4x - p3x, d2y = p4y - p3y;
    const denom = d1x * d2y - d1y * d2x;
    if (Math.abs(denom) < 1e-6) {
      xs[idx] = p2x;
      ys[idx] = p2y;
      return;
    }
    const t = ((p3x - p1x) * d2y - (p3y - p1y) * d2x) / denom;
    const tc = Math.max(-3, Math.min(3, t));
    xs[idx] = p1x + d1x * tc;
    ys[idx] = p1y + d1y * tc;
  }

  _edgeBuffers(n) {
    let buf = this._edgeBuf;
    if (!buf || buf.size < n) {
      const size = Math.max(n, buf ? buf.size * 2 : 64);
      buf = this._edgeBuf = {
        size,
        ux: new Float64Array(size), uy: new Float64Array(size),
        lx: new Float64Array(size), ly: new Float64Array(size),
        nx: new Float64Array(size), ny: new Float64Array(size)
      };
    }
    return buf;
  }

  _buildEdges(pts, halfW) {
    const n = pts.length;
    const buf = this._edgeBuffers(n);
    const { ux, uy, lx, ly } = buf;
    const segNx = buf.nx;
    const segNy = buf.ny;

    for (let i = 0; i < n - 1; i++) {
      const dx = pts[i + 1].x - pts[i].x;
      const dy = pts[i + 1].y - pts[i].y;
      const len = Math.sqrt(dx * dx + dy * dy) || 1;
      segNx[i] = -dy / len;
      segNy[i] = dx / len;
    }

    for (let i = 0; i < n; i++) {
      const p = pts[i];
      let nx, ny;

      if (i === 0) {
        nx = segNx[0]; ny = segNy[0];
      } else if (i === n - 1) {
        nx = segNx[n - 2]; ny = segNy[n - 2];
      } else {
        const n1x = segNx[i - 1], n1y = segNy[i - 1];
        const n2x = segNx[i],     n2y = segNy[i];
        const prev = pts[i - 1];
        const next = pts[i + 1];

        this._intersectInto(ux, uy, i,
          prev.x + n1x * halfW, prev.y + n1y * halfW,
          p.x + n1x * halfW, p.y + n1y * halfW,
          p.x + n2x * halfW, p.y + n2y * halfW,
          next.x + n2x * halfW, next.y + n2y * halfW);

        this._intersectInto(lx, ly, i,
          prev.x - n1x * halfW, prev.y - n1y * halfW,
          p.x - n1x * halfW, p.y - n1y * halfW,
          p.x - n2x * halfW, p.y - n2y * halfW,
          next.x - n2x * halfW, next.y - n2y * halfW);
        continue;
      }

      ux[i] = p.x + nx * halfW;
      uy[i] = p.y + ny * halfW;
      lx[i] = p.x - nx * halfW;
      ly[i] = p.y - ny * halfW;
    }
    return buf;
  }

  _drawRibbon(gfx, pts, halfW, color, baseAlpha, antialias = false) {
    const n = pts.length;
    if (n < 2) return;

    if (antialias) {
      this._drawRibbon(gfx, pts, halfW + 0.5, color, baseAlpha * 0.5, false);
    }
    const { ux, uy, lx, ly } = this._buildEdges(pts, halfW);

    for (let i = 0; i < n - 1; i++) {
      const alpha = Math.max(0, (1 - (pts[i].age + pts[i+1].age) * 0.5)) * baseAlpha;
      if (alpha <= 0.01) continue;

      gfx.fillStyle(color, alpha);
      
      gfx.fillTriangle(
        ux[i], uy[i],
        ux[i+1], uy[i+1],
        lx[i], ly[i]
      );
      gfx.fillTriangle(
        ux[i+1], uy[i+1],
        lx[i+1], ly[i+1],
        lx[i], ly[i]
      );
    }
  }

  update(delta) {
    if (!this._posInit) { this._gfx.clear(); this._glowGfx.clear(); return; }
    const decay = (delta / 1000) / this._maxAge;

    let alive = 0;
    const pool = this._ptPool || (this._ptPool = []);
    for (let i = 0; i < this._pts.length; i++) {
      const pt = this._pts[i];
      pt.age += decay;
      if (pt.age < 1) this._pts[alive++] = pt;
      else pool.push(pt);
    }
    this._pts.length = alive;

    const cameraX = this._scene ? this._scene._cameraX : undefined;
    if (Number.isFinite(cameraX)) {
      const cutoff = cameraX - 200;
      let drop = 0;
      while (this._pts.length - drop > 2 && this._pts[drop + 1].x < cutoff) drop++;
      if (drop) {
        for (let i = 0; i < drop; i++) pool.push(this._pts[i]);
        for (let i = drop; i < this._pts.length; i++) this._pts[i - drop] = this._pts[i];
        this._pts.length -= drop;
      }
    }

    if (this._active) {
      const n = this._pts.length;
      let add = true;
      if (n > 0) {
        const last = this._pts[n - 1];
        const dx = this._pos.x - last.x, dy = this._pos.y - last.y;
        if (dx*dx + dy*dy < this._minSegSq) add = false;
      }
      if (add) {
        const pt = pool.pop() || { x: 0, y: 0, age: 0 };
        pt.x = this._pos.x;
        pt.y = this._pos.y;
        pt.age = 0;
        this._pts.push(pt);
      }
    }

    this._gfx.clear();
    this._glowGfx.clear();
    if (this._pts.length < 2) return;

    const solid = window.solidWave === true;
    if (solid) {
      this._drawRibbon(this._gfx, this._pts, this._halfW, this._color, 1.0);
    } else {
      this._drawRibbon(this._glowGfx, this._pts, this._glowHalfW, this._glowColor, 0.22);
      this._drawRibbon(this._gfx, this._pts, this._halfW, this._color, 0.95);
      this._drawRibbon(this._gfx, this._pts, Math.round(this._halfW * 0.32), 0xffffff, 0.5);
    }
  }
}
function ds(scene, x, y, frameName, depth, isVisible, fallbackFrame) {
  const frame = getAtlasFrame(scene, frameName);
  const atlasData = frame || (fallbackFrame && getAtlasFrame(scene, fallbackFrame));
  if (!atlasData) {
    return null;
  }
  let image = scene.add.image(x, y, atlasData.atlas, atlasData.frame);
  image.setDepth(depth);
  image.setVisible(isVisible && (!fallbackFrame || !!frame));
  return fallbackFrame
    ? { sprite: image, kind: "extra", _hasIconFrame: !!frame }
    : { sprite: image, kind: _layerKindForFrame(frameName) };
}

function _layerKindForFrame(frameName) {
  if (/_glow_001\.png$/.test(frameName)) return "glow";
  if (/_2_001\.png$/.test(frameName)) return "overlay";
  if (/_extra_001\.png$/.test(frameName)) return "extra";
  return "base";
}

function _textureHasFrameSafe(scene, textureKey, frameName) {
  try {
    const texture = scene?.textures?.get(textureKey);
    return !!(texture && typeof texture.has === "function" && texture.has(frameName));
  } catch (err) {
    return false;
  }
}
function _iconTexKeyFor(scene, frameName) {
  const k = typeof iconAtlasKey === "function" ? iconAtlasKey(frameName) : null;
  if (k && scene.textures.exists(k)) return k;
  return "GJ_GameSheetIcons";
}
function _makeAtlasLayer(scene, x, y, textureKey, frameName, depth, isVisible, tint = null, kind = "base") {
  if (!_textureHasFrameSafe(scene, textureKey, frameName)) {
    return null;
  }
  const image = scene.add.image(x, y, textureKey, frameName);
  image.setDepth(depth);
  image.setVisible(isVisible);
  if (tint !== null && tint !== undefined) image.setTint(tint);
  if (kind === "glow") image._glowEnabled = !!window.iconGlowEnabled;
  return {
    sprite: image,
    kind,
    frameName,
    textureKey
  };
}
function _parseAnimPair(value, fallbackX = 0, fallbackY = 0) {
  const match = String(value ?? "").match(/\{\s*([-+]?\d*\.?\d+)\s*,\s*([-+]?\d*\.?\d+)\s*\}/);
  if (!match) return { x: fallbackX, y: fallbackY };
  const x = parseFloat(match[1]);
  const y = parseFloat(match[2]);
  return {
    x: Number.isFinite(x) ? x : fallbackX,
    y: Number.isFinite(y) ? y : fallbackY
  };
}
function _spiderVariantFrameName(frameName, variant) {
  if (!frameName) return frameName;
  if (variant === "glow") return frameName.replace(/_001\.png$/, "_glow_001.png");
  if (variant === "overlay") return frameName.replace(/_001\.png$/, "_2_001.png");
  if (variant === "extra") return frameName.replace(/_001\.png$/, "_extra_001.png");
  return frameName;
}
function _mixTintTowardWhite(baseColor, amount) {
  const clamped = Math.max(0, Math.min(1, Number(amount) || 0));
  const color = Number.isFinite(Number(baseColor)) ? Number(baseColor) : 0xffffff;
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  const rr = Math.round(r + (255 - r) * clamped);
  const gg = Math.round(g + (255 - g) * clamped);
  const bb = Math.round(b + (255 - b) * clamped);
  return (rr << 16) | (gg << 8) | bb;
}
function _mixColors(colorA, colorB, amount) {
  const t = Math.max(0, Math.min(1, Number(amount) || 0));
  const a = Number.isFinite(Number(colorA)) ? Number(colorA) : 0xffffff;
  const b = Number.isFinite(Number(colorB)) ? Number(colorB) : 0xffffff;
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const rr = Math.round(ar + (br - ar) * t);
  const gg = Math.round(ag + (bg - ag) * t);
  const rb = Math.round(ab + (bb - ab) * t);
  return (rr << 16) | (gg << 8) | rb;
}

const PAD_EVENTS = { 35: 45, 140: 46, 1332: 47, 67: 48, 3005: 49 };
const ORB_EVENTS = { 36: 34, 141: 35, 1333: 36, 84: 37, 1022: 38, 1330: 39, 1594: 40, 1704: 41, 1751: 42, 3004: 43, 3027: 44 };
const PORTAL_EVENTS = {
  portal_cube: 26, portal_fly: 27, portal_ball: 28, portal_robot: 31, portal_spider: 32, portal_swing: 33,
  portal_gravity_toggle: 50, portal_gravity_down: 52, portal_gravity_up: 51, portal_mirror_on: 53, portal_mirror_off: 54,
  portal_mini_off: 55, portal_mini_on: 56, portal_dual_on: 57, portal_dual_off: 58, portal_teleport: 59
};

class PlayerObject {
  constructor(scene, _0x3f50cc, _0x2811e1) {
    this._scene = scene;
    this.p = _0x3f50cc;
    this._gameLayer = _0x2811e1;
    this._rotation = 0;
    this._onSlopeAngle = null;
    this._activeSlopeObj = null;
    this._activeSlopeAngle = null;
    this._prevSlopeObj = null;
    this._prevSlopeAngle = null;
    this._slopeEntryX = null;
    this._slopeRiding = false;
    this._slopeContactFrames = 0;
    this._slopeExitVel = null;
    this._slopeExitGrace = 0;
    this._slopeRidePush = false;
    this._skipSlopeExit = false;
    this._shipHeadSlopeContact = null;
    this._prevShipHeadSlopeContact = null;
    this.rotateActionActive = false;
    this.rotateActionTime = 0;
    this.rotateActionDuration = 0;
    this.rotateActionStart = 0;
    this.rotateActionTotal = 0;
    this._lastLandObject = null;
    this._lastXOffset = 0;
    this._lastCameraX = 0;
    this._lastCameraY = 0;
    this._dashAnimationFrame = 0;
    this._dashAnimationTimer = 0;
    this._dashAnimationSprite = null;
    this._dashFlashDuration = 0.25;
    this._dashFlashTimer = 0;
    this._spiderDashEffectSprite = null;
    this._spiderDashEffectTimer = 0;
    this._spiderDashEffectDuration = 0.5;
    this._spiderTeleportCircles = [];
    this._robotJumpFlameSprite = null;
    this._swingFires = null;
    this._robotJumpFlamePulse = 0;
    this._robotJumpFlameFadeInTimer = 0;
    this._robotJumpFlameActive = false;
    this._robotJumpFlameAnchorX = centerX;
    this._robotJumpFlameAnchorY = b(this.p.y);
    this._lastScreenX = centerX;
    this._lastScreenY = b(this.p.y);
    this._hitboxTrail = [];
    this._lastCollisionWorldX = null;
    this._lastCollisionWorldY = null;
    this._touchingOrbObjects = new Set();
    this._multiContacts = new Set();
    this._ignoreTeleportUntilClear = false;
    this._invertPlayerColors = false;
    this._deathBurstEmitter = null;
    this._deathFlashGraphics = null;
    this._deathFlashTween = null;
    this._deathAnimationPaused = false;
    this._deathEffectPlayback = null;
    this._createSprites();
    this._hitboxGraphics = scene.add.graphics().setScrollFactor(0).setDepth(20);
    this._initParticles(scene);
    scene.events.once("shutdown", () => this._cleanupExplosion());
    this.noclipStats = {
      totalFrames: 0,
      deathFrames: 0,
      accuracy: 100,
      deaths: 0
    };
  }
  _primaryColor() {
    return this._invertPlayerColors ? window.secondaryColor : window.mainColor;
  }
  _secondaryColor() {
    return this._invertPlayerColors ? window.mainColor : window.secondaryColor;
  }
  _glowColor() {
    return window.glowColor ?? this._secondaryColor();
  }
  _initGlowLayer(layer) {
    if (!layer) return;
    layer.sprite.setTint(this._glowColor());
    layer.sprite._glowEnabled = !!window.glowEnabled;
  }
  setGlowEnabled(on) {
    on = !!on;
    const groups = [this._playerLayers, this._shipLayers, this._ballLayers, this._waveLayers, this._swingLayers, this._spiderLayers, this._robotLayers, this._birdLayers];
    for (const group of groups) {
      if (!group) continue;
      const base = group.find(layer => layer?.sprite && layer.kind !== "glow");
      for (const layer of group) {
        if (!layer?.sprite || layer.kind !== "glow") continue;
        layer.sprite._glowEnabled = on;
        layer.sprite.setTint(this._glowColor());
        layer.sprite.setVisible(on && !!base?.sprite?.visible);
      }
    }
  }
  _tintForLayerKind(kind) {
    if (kind === "base") return this._primaryColor();
    if (kind === "glow") return window.iconGlowColor;
    if (kind === "overlay") return this._secondaryColor();
    return null;
  }
  setInvertedColors(inverted) {
    this._invertPlayerColors = !!inverted;
    this._applyPlayerTints();
  }
  _applyPlayerTints() {
    const applyLayer = (layer) => {
      if (!layer?.sprite) return;
      if (layer.sprite._customCubeIcon) {
        layer.sprite.setTint(0xffffff);
        return;
      }
      if (layer.kind === "glow") layer.sprite._glowEnabled = !!window.iconGlowEnabled;
      const tint = this._tintForLayerKind(layer.kind || "base");
      if (tint !== null && tint !== undefined) layer.sprite.setTint(tint);
      else if (layer.sprite.clearTint) layer.sprite.clearTint();
    };
    for (const layer of (this._allLayers || [])) applyLayer(layer);
    if (this._playerSpriteLayer?.sprite && !this._playerSpriteLayer.sprite._customCubeIcon) this._playerSpriteLayer.sprite.setTint(this._primaryColor());
    if (this._playerGlowLayer?.sprite) {
        this._playerGlowLayer.sprite.setTint(window.iconGlowColor);
        if (this._playerSpriteLayer?.sprite._customCubeIcon) {
            this._playerGlowLayer.sprite.setVisible(
                !!window.iconGlowEnabled &&
                this._playerSpriteLayer.sprite.visible
            );
        }
    }
    if (this._playerOverlayLayer?.sprite) this._playerOverlayLayer.sprite.setTint(this._secondaryColor());
    if (this._shipSpriteLayer?.sprite) this._shipSpriteLayer.sprite.setTint(this._primaryColor());
    if (this._shipGlowLayer?.sprite) this._shipGlowLayer.sprite.setTint(window.iconGlowColor);
    if (this._shipOverlayLayer?.sprite) this._shipOverlayLayer.sprite.setTint(this._secondaryColor());
    if (this._swingSpriteLayer?.sprite) this._swingSpriteLayer.sprite.setTint(this._primaryColor());
    if (this._swingOverlayLayer?.sprite) this._swingOverlayLayer.sprite.setTint(this._secondaryColor());
    if (this._ballSpriteLayer?.sprite) this._ballSpriteLayer.sprite.setTint(this._primaryColor());
    if (this._ballGlowLayer?.sprite) this._ballGlowLayer.sprite.setTint(window.iconGlowColor);
    if (this._ballOverlayLayer?.sprite) this._ballOverlayLayer.sprite.setTint(this._secondaryColor());
    if (this._waveSpriteLayer?.sprite) this._waveSpriteLayer.sprite.setTint(this._primaryColor());
    if (this._waveGlowLayer?.sprite) this._waveGlowLayer.sprite.setTint(window.iconGlowColor);
    if (this._waveOverlayLayer?.sprite) this._waveOverlayLayer.sprite.setTint(this._secondaryColor());
    if (this._birdSpriteLayer?.sprite) this._birdSpriteLayer.sprite.setTint(this._primaryColor());
    if (this._birdGlowLayer?.sprite) this._birdGlowLayer.sprite.setTint(window.iconGlowColor);
    if (this._birdSecondaryLayer?.sprite) this._birdSecondaryLayer.sprite.setTint(this._secondaryColor());
    if (this._birdOverlayLayer?.sprite) this._birdOverlayLayer.sprite.setTint(this._secondaryColor());
    if (this._particleEmitter) this._particleEmitter.tint = this._primaryColor();
    if (this._landEmitter1) this._landEmitter1.tint = this._primaryColor();
    if (this._landEmitter2) this._landEmitter2.tint = this._primaryColor();
    if (this._streak?.setColor) this._streak.setColor(this._secondaryColor());
    if (this._waveTrail?.setColor) this._waveTrail.setColor(this._primaryColor(), this._primaryColor());
  }
	  _makeportalguide(gameObj) {
	    if (!gameObj) return;
	    if (typeof this._activatePortalGuideGlow === "function") {
	        this._activatePortalGuideGlow(gameObj);
	    }
	  }
  _getActivationKey() {
    return this._activationKey || (this.p === this._scene?._state2 ? "dual" : "main");
  }
  _usesIndependentActivation(gameObj) {
    const type = String(gameObj?.type || "");
    return type.startsWith("portal_") || type === speedType || type === "speed" || type === jumpRingType;
  }
  _canMultiActivate(gameObj) {
    gameObj = gameObj._sidewaysSource || gameObj;
    return this._scene._player?._platformerMode ? !gameObj.noMultiActivate : !!gameObj.multiActivate;
  }
  _pressToggleOrb(gameObj) {
    gameObj._eeTogglePress = this.p._pressCount;
    this._setObjectActivated(gameObj, true);
    if (gameObj.claimTouch) this._consumeOrbActivationInput();
    if (gameObj.orbId === 1594) {
      this._orbpadHitEffect(gameObj);
      this._objectGameEvent(gameObj, jumpRingType);
      this._markActivatedOrbSprites(gameObj);
    }
    this._scene?._level?.activateToggleBlock?.(gameObj);
  }
  _claimTouchedOrb() {
    for (const gameObj of this._touchingOrbObjects) {
      if (!gameObj.claimTouch || (!this._canMultiActivate(gameObj) && this._isObjectActivated(gameObj))) continue;
      this._pressToggleOrb(gameObj);
      this.p.upKeyDown = false;
      return true;
    }
    return false;
  }
  _rearmLeftObjects(contacts) {
    for (const gameObj of this._multiContacts) {
      if (contacts.has(gameObj)) continue;
      this._setObjectActivated(gameObj, false);
      this._setDashHoldTicks(gameObj, 0);
    }
    this._multiContacts = contacts;
  }
  _isObjectActivated(gameObj) {
    if (!gameObj) return false;
    gameObj = gameObj._sidewaysSource || gameObj;
    if (!this._usesIndependentActivation(gameObj)) return !!gameObj.activated;
    return !!gameObj._activatedByPlayer?.[this._getActivationKey()];
  }
  _setObjectActivated(gameObj, activated = true) {
    if (!gameObj) return;
    gameObj = gameObj._sidewaysSource || gameObj;
    if (!this._usesIndependentActivation(gameObj)) {
      gameObj.activated = !!activated;
      return;
    }
    if (!gameObj._activatedByPlayer) gameObj._activatedByPlayer = {};
    gameObj._activatedByPlayer[this._getActivationKey()] = !!activated;
    gameObj.activated = Object.values(gameObj._activatedByPlayer).some(Boolean);
  }
  _syncOtherDualGravityForBlueBoost() {
    const scene = this._scene;
    if (!scene?._isDual) return;
    const otherState = this.p === scene._state ? scene._state2 : scene._state;
    const previousGravity = otherState.gravityFlipped;
    if (this.p === scene._state && typeof scene._syncDualGlobalsFromPrimary === "function") {
      scene._syncDualGlobalsFromPrimary({ forceGravitySync: true });
    } else if (this.p === scene._state2 && typeof scene._syncDualGlobalsFromSecondary === "function") {
      scene._syncDualGlobalsFromSecondary({ forceGravitySync: true });
    }
    if (this.p.isBall && otherState.gravityFlipped !== previousGravity) {
        otherState.yVelocity *= 0.5;
    }
  }
  _markActivatedOrbSprites(gameObj) {
    if (!gameObj) return;
    const objectId = Number.isInteger(gameObj._eeObjectId) ? gameObj._eeObjectId : -1;
    const targetY = typeof b === "function" ? b(gameObj.y) : gameObj.y;
    const now = Date.now();
    try {
      for (let _orbSpr of (this._gameLayer._orbSprites || [])) {
        if (!_orbSpr) continue;
        const sameObject = objectId >= 0 && _orbSpr._eeObjectId === objectId;
        const samePosition = _orbSpr._eeWorldX !== undefined &&
          Math.abs(_orbSpr._eeWorldX - gameObj.x) < 10 &&
          (_orbSpr._eeBaseY === undefined || Math.abs(_orbSpr._eeBaseY - targetY) < 10);
        if (sameObject || (objectId < 0 && samePosition)) {
          _orbSpr._hitTime = now;
        }
      }
    } catch(e) {}
  }
  _consumeOrbActivationInput() {
    this.p._orbActivationConsumedForPress = true;
    this.p.upKeyPressed = false;
    this.p.queuedHold = false;
  }
  _getDashHoldTicks(gameObj) {
    if (!gameObj) return 0;
    if (!gameObj._dashHoldTicksByPlayer) gameObj._dashHoldTicksByPlayer = {};
    return gameObj._dashHoldTicksByPlayer[this._getActivationKey()] || 0;
  }
  _setDashHoldTicks(gameObj, ticks) {
    if (!gameObj) return;
    if (!gameObj._dashHoldTicksByPlayer) gameObj._dashHoldTicksByPlayer = {};
    gameObj._dashHoldTicksByPlayer[this._getActivationKey()] = ticks;
    gameObj._dashHoldTicks = Math.max(0, ...Object.values(gameObj._dashHoldTicksByPlayer).map(Number).filter(Number.isFinite));
  }
	  _getSpiderIconBase() {
    const rawBase = String(window.currentSpider || "spider_01");
    const match = rawBase.match(/^spider_\d+/);
    return match ? match[0] : "spider_01";
  }
  _resolveSpiderIconFrame(frameName) {
    const base = this._getSpiderIconBase();
    const resolved = String(frameName || "").replace(/^spider_\d+/, base);
    if (_textureHasFrameSafe(this._scene, _iconTexKeyFor(this._scene, resolved), resolved)) return resolved;
    if (_textureHasFrameSafe(this._scene, _iconTexKeyFor(this._scene, frameName), frameName)) return frameName;
    return resolved;
  }
  _getSpiderAnimDesc() {
    if (this._spiderAnimDesc !== undefined) return this._spiderAnimDesc;
    let data = null;
    try {
      data = this._scene?.cache?.json?.get?.("Spider_AnimDesc") || null;
    } catch (err) {
      data = null;
    }
    if (!data && typeof window !== "undefined") data = window.Spider_AnimDesc || null;
    if (!data || !data.animationContainer) {
      this._spiderFrameGroups = {};
      return null;
    }
    this._spiderAnimDesc = data;
    this._spiderFrameGroups = {};
    if (this._spiderAnimDesc?.animationContainer) {
      const frameKeys = Object.keys(this._spiderAnimDesc.animationContainer);
      const sortBySuffix = (a, b) => {
        const aa = parseInt((String(a).match(/_(\d+)\.png$/) || [0, 0])[1], 10) || 0;
        const bb = parseInt((String(b).match(/_(\d+)\.png$/) || [0, 0])[1], 10) || 0;
        return aa - bb;
      };
      this._spiderFrameGroups.run = frameKeys.filter(k => /^Spider_run_\d+\.png$/.test(k)).sort(sortBySuffix);
      this._spiderFrameGroups.run2 = frameKeys.filter(k => /^Spider_run2_\d+\.png$/.test(k)).sort(sortBySuffix);
      this._spiderFrameGroups.walk = frameKeys.filter(k => /^Spider_walk_\d+\.png$/.test(k)).sort(sortBySuffix);
      this._spiderFrameGroups.fall = frameKeys.filter(k => /^Spider_fall_loop_\d+\.png$/.test(k)).sort(sortBySuffix);
      this._spiderFrameGroups.idle = frameKeys.filter(k => /^Spider_idle01_\d+\.png$/.test(k)).sort(sortBySuffix);
      this._spiderFrameGroups.idle2 = frameKeys.filter(k => /^Spider_idle02_\d+\.png$/.test(k)).sort(sortBySuffix);
    }
    return this._spiderAnimDesc;
  }
  _createSpiderLayerSet(scene, x, y, textureName, tag) {
    const resolvedBase = this._resolveSpiderIconFrame(textureName);
    const layers = [];
    const makeLayer = (variant, tint, depthOffset) => {
      const frame = this._resolveSpiderIconFrame(_spiderVariantFrameName(resolvedBase, variant));
      const layer = _makeAtlasLayer(scene, x, y, _iconTexKeyFor(scene, frame), frame, 8 + tag * 0.1 + depthOffset, false, tint, variant);
      if (layer) layers.push(layer);
      return layer;
    };
    const glow = makeLayer("glow", window.iconGlowColor, -0.04);
    const base = makeLayer("base", this._primaryColor(), 0);
    const overlay = makeLayer("overlay", this._secondaryColor(), -0.02);
    const extra = makeLayer("extra", null, 0.08);
    return { tag, textureName, layers, glow, base, overlay, extra };
  }
  _initSpiderAnimationParts(scene, x, y) {
    this._spiderAnimTimer = 0;
    this._spiderAnimDesc = undefined;
    this._spiderPartsByTag = {};
    this._spiderLayers = [];
    const desc = this._getSpiderAnimDesc();
    const usedTextures = desc?.usedTextures || null;
    let entries = [];
    if (usedTextures) {
      entries = Object.values(usedTextures).slice().sort((a, b) => (parseInt(a.tag || "0", 10) || 0) - (parseInt(b.tag || "0", 10) || 0));
    }
    if (!entries.length) {
      entries = [
        { tag: "0", texture: "spider_01_02_001.png" },
        { tag: "1", texture: "spider_01_02_001.png" },
        { tag: "2", texture: "spider_01_04_001.png" },
        { tag: "3", texture: "spider_01_01_001.png" },
        { tag: "4", texture: "spider_01_03_001.png" },
        { tag: "5", texture: "spider_01_02_001.png" }
      ];
    }
    for (const entry of entries) {
      const tag = parseInt(entry.tag || "0", 10) || 0;
      const part = this._createSpiderLayerSet(scene, x, y, entry.texture, tag);
      if (!part.layers.length) continue;
      this._spiderPartsByTag[tag] = part;
      this._spiderLayers.push(...part.layers);
    }
  }
  _selectSpiderFrameKey(dt) {
    const desc = this._getSpiderAnimDesc();
    if (!desc?.animationContainer) return null;
    if (this.p._spiderTeleportAnimTimer > 0 && desc.animationContainer["Spider_jump_001.png"]) {
      this.p._spiderTeleportAnimTimer = Math.max(0, this.p._spiderTeleportAnimTimer - dt);
      return "Spider_jump_001.png";
    }
    const _speedPortalRef = (typeof SpeedPortal !== "undefined" && SpeedPortal) ? SpeedPortal : null;
    const _oneSpeed = Number(_speedPortalRef?.ONE_TIMES ?? 11.540004) || 11.540004;
    const _halfSpeed = Number(_speedPortalRef?.HALF ?? (_oneSpeed * 0.8)) || (_oneSpeed * 0.8);
    const _fourSpeed = Number(_speedPortalRef?.FOUR_TIMES ?? (_oneSpeed * 1.85)) || (_oneSpeed * 1.85);
    const _activeSpeed = Number.isFinite(Number(playerSpeed)) ? Number(playerSpeed) : _oneSpeed;
    let spiderAnimationSpeed = 1.75;
    if (_activeSpeed >= _oneSpeed) {
      const _fastT = Math.max(0, Math.min(1, (_activeSpeed - _oneSpeed) / Math.max(1e-6, _fourSpeed - _oneSpeed)));
      spiderAnimationSpeed = 1.75 + _fastT * 0.35;
    } else {
      const _slowT = Math.max(0, Math.min(1, (_oneSpeed - _activeSpeed) / Math.max(1e-6, _oneSpeed - _halfSpeed)));
      spiderAnimationSpeed = 1.75 - _slowT * 0.15;
    }
    const idleKey = this._platformerIdleKey(this.p.onGround || this.p.onCeiling, this._spiderFrameGroups?.idle, this._spiderFrameGroups?.idle2, 0.065, 0.07, dt);
    if (idleKey) {
      this._spiderAnimTimer = 0;
      return idleKey;
    }
    this._spiderAnimTimer = (this._spiderAnimTimer || 0) + Math.max(0, dt || 0) * spiderAnimationSpeed;
    let group = null;
    if (!this.p.onGround && !this.p.onCeiling) {
      group = this._spiderFrameGroups?.fall;
    } else {
      const fast = window.iconFastSpiderRun && _activeSpeed >= Number(_speedPortalRef?.THREE_TIMES ?? 17.3333393414) - 0.001;
      group = fast && this._spiderFrameGroups?.run2?.length ? this._spiderFrameGroups.run2 : this._spiderFrameGroups?.run;
    }
    if (!group || !group.length) group = this._spiderFrameGroups?.walk;
    if (!group || !group.length) group = this._spiderFrameGroups?.idle;
    if (!group || !group.length) return desc.animationContainer["Spider_idle_001.png"] ? "Spider_idle_001.png" : null;
    const fps = this.p.onGround || this.p.onCeiling ? 16 : 12;
    const idx = Math.floor(this._spiderAnimTimer * fps) % group.length;
    return group[idx];
  }
  _applySpiderFrame(frameKey, baseX, baseY, dt) {
    const desc = this._getSpiderAnimDesc();
    const frame = frameKey && desc?.animationContainer ? desc.animationContainer[frameKey] : null;
    if (!frame || !this._spiderPartsByTag) return false;
    const miniScale = this.p.isMini ? 0.6 : 1;
    const mirrorSign = this.p.mirrored ? -1 : 1;
    const gravitySign = this.p.gravityFlipped ? -1 : 1;
    const positionYSign = this.p.gravityFlipped ? 1 : -1;
    const seenTags = new Set();
    const robotFootTags = [2, 6];
    const robotFootPoints = [];
    const robotLegPoints = [];

    for (const spriteKey of Object.keys(frame)) {
      if (!spriteKey.startsWith("sprite_")) continue;
      const spriteData = frame[spriteKey];
      const tag = parseInt(spriteData.tag || "0", 10) || 0;
      const part = this._spiderPartsByTag[tag];
      if (!part) continue;
      seenTags.add(tag);
      const pos = _parseAnimPair(spriteData.position, 0, 0);
      const spiderLegTags = [0, 1, 4, 5];
      const isSpiderLegTag = spiderLegTags.includes(tag);
      const spiderLocalYOffset = tag === 3 ? 5 : (isSpiderLegTag ? -9 : 0);
      const spiderLocalXScale = isSpiderLegTag ? 1.8 : 1;
      const sc = _parseAnimPair(spriteData.scale, 1, 1);
      const fl = _parseAnimPair(spriteData.flipped, 0, 0);
      const zValue = parseFloat(spriteData.zValue || tag || "0") || 0;
      const rotDeg = parseFloat(spriteData.rotation || "0") || 0;
      const baseTexture = this._resolveSpiderIconFrame(spriteData.texture || part.textureName);
      const resolvedFrames = {
        glow: this._resolveSpiderIconFrame(_spiderVariantFrameName(baseTexture, "glow")),
        base: this._resolveSpiderIconFrame(baseTexture),
        overlay: this._resolveSpiderIconFrame(_spiderVariantFrameName(baseTexture, "overlay")),
        extra: this._resolveSpiderIconFrame(_spiderVariantFrameName(baseTexture, "extra"))
      };
      const commonX = baseX + pos.x * spiderLocalXScale * mirrorSign * miniScale;
      const commonY = baseY + (pos.y + spiderLocalYOffset) * positionYSign * miniScale;
      let commonRot = rotDeg * Math.PI / 180;
      if (this.p.mirrored) commonRot = -commonRot;
      if (this.p.gravityFlipped) commonRot = -commonRot;
      const baseScaleX = sc.x * (fl.x ? -1 : 1) * mirrorSign * miniScale;
      const baseScaleY = sc.y * (fl.y ? -1 : 1) * gravitySign * miniScale;

      const flashDuration = Math.max(0.001, Number(this.p._spiderFlashDuration || 0.5));
      const flashTime = (!this._scene?._editorPlaytestActive && this.p._spiderFlashTimer > 0)
        ? Math.max(0, Math.min(1, this.p._spiderFlashTimer / flashDuration))
        : 0;
      const flashAmount = flashTime * flashTime;

      const applyLayer = (layer, kind, depthOffset) => {
        if (!layer?.sprite) return;
        const frameName = resolvedFrames[kind];
        if (!_textureHasFrameSafe(this._scene, _iconTexKeyFor(this._scene, frameName), frameName)) {
          layer.sprite.setVisible(false);
          return;
        }
        layer.sprite.setTexture(_iconTexKeyFor(this._scene, frameName), frameName);
        layer.sprite.x = commonX;
        layer.sprite.y = commonY;
        layer.sprite.rotation = commonRot;
        layer.sprite.scaleX = baseScaleX;
        layer.sprite.scaleY = baseScaleY;
        layer.sprite.setDepth(8 + zValue * 0.1 + depthOffset);

        const normalTint = this._tintForLayerKind(kind);
        if (flashAmount > 0) {
          layer.sprite.setTint(_mixTintTowardWhite(normalTint ?? 0xffffff, flashAmount));
        } else if (normalTint !== null && normalTint !== undefined) {
          layer.sprite.setTint(normalTint);
        } else if (typeof layer.sprite.clearTint === "function") {
          layer.sprite.clearTint();
        }

        layer.sprite.setVisible(kind === "glow" ? !!layer.sprite._glowEnabled : true);
      };
      if (!part.extra && _textureHasFrameSafe(this._scene, _iconTexKeyFor(this._scene, resolvedFrames.extra), resolvedFrames.extra)) {
        part.extra = _makeAtlasLayer(this._scene, commonX, commonY, _iconTexKeyFor(this._scene, resolvedFrames.extra), resolvedFrames.extra, 8 + zValue * 0.1 + 0.08, false, null, "extra");
        if (part.extra) {
          part.layers.push(part.extra);
          this._spiderLayers.push(part.extra);
          this._allLayers.push(part.extra);
        }
      }
      applyLayer(part.glow, "glow", -0.04);
      applyLayer(part.base, "base", 0);
      applyLayer(part.overlay, "overlay", -0.02);
      applyLayer(part.extra, "extra", 0.08);
    }

    for (const tag of Object.keys(this._spiderPartsByTag)) {
      if (seenTags.has(parseInt(tag, 10))) continue;
      const part = this._spiderPartsByTag[tag];
      for (const layer of part.layers) layer?.sprite?.setVisible(false);
    }
    if (this.p._spiderFlashTimer > 0) {
      this.p._spiderFlashTimer = Math.max(0, this.p._spiderFlashTimer - Math.max(0, dt || 0));
    }
    return true;
  }
  _frameDelta(dx, dy) {
    const level = this._scene?._level;
    if ((level?.direction < 0) !== this._platformerLeft()) dx = -dx;
    if (level?.gameplaySideways) return [-dy, -dx];
    return [dx, dy];
  }
  _frameAngleRange(min, max) {
    const level = this._scene?._level;
    let lo = min, hi = max;
    if ((level?.direction < 0) !== this._platformerLeft()) [lo, hi] = [180 - hi, 180 - lo];
    if (level?.gameplaySideways) [lo, hi] = [270 - hi, 270 - lo];
    return { min: lo, max: hi };
  }
  _framePointToScreen(frameX, gameY) {
    if (this._scene?._inSidewaysStep) return [gameY, b(frameX)];
    return [frameX, b(gameY)];
  }
  _applyParticleFrame() {
    const setup = [
      [this._particleEmitter, 225, 315, 600],
      [this._flyParticleEmitter, 225, 315, 600],
      [this._flyParticle2Emitter, 180, 360, 600],
      [this._landEmitter1, 210, 330, 1000],
      [this._landEmitter2, 210, 330, 1000]
    ];
    for (const [emitter, min, max, gravity] of setup) {
      if (!emitter) continue;
      emitter.particleAngle = this._frameAngleRange(min, max);
      const [gx, gy] = this._frameDelta(0, gravity);
      emitter.gravityX = gx;
      emitter.gravityY = gy;
    }
  }
  _spawnSpiderTeleportEffects(oldGameY, newGameY) {
    this._streak?.breakPath();
    if (this._scene?._editorPlaytestActive) return;
    const duration = 0.5;
    const circleDuration = 0.4;
    const teleportTint = _mixColors(0xffffff, this._primaryColor(), 0.42);
    const frameX = Number.isFinite(Number(this._scene?._playerWorldX)) ? Number(this._scene._playerWorldX) : 0;
    const [oldX, oldWorldY] = this._framePointToScreen(frameX, oldGameY);
    const [newX, newWorldY] = this._framePointToScreen(frameX, newGameY);
    const midX = (oldX + newX) * 0.5;
    const midWorldY = (oldWorldY + newWorldY) * 0.5;
    const goingUpInFrame = b(newGameY) < b(oldGameY);
    const oldCircle = this._scene.add.circle(oldX, oldWorldY, 30, teleportTint, 0.45);
    oldCircle.setDepth(7.5);
    oldCircle.setBlendMode(S);
    oldCircle.setScale(0.85);
    this._gameLayer?.container?.add?.(oldCircle);
    this._spiderTeleportCircles.push(oldCircle);
    this._scene.tweens.add({
      targets: oldCircle,
      scaleX: 0.03,
      scaleY: 0.03,
      alpha: 0,
      duration: circleDuration * 750,
      ease: "Cubic.easeOut",
      onComplete: () => {
        const idx = this._spiderTeleportCircles.indexOf(oldCircle);
        if (idx >= 0) this._spiderTeleportCircles.splice(idx, 1);
        if (oldCircle?.destroy) oldCircle.destroy();
      }
    });

    const circle = this._scene.add.circle(newX, newWorldY, 44, teleportTint, 1);
    const [trailX, trailY] = this._frameDelta(this.p.mirrored ? 28 : -28, 0);
    circle.setDepth(7.55);
    circle.setBlendMode(S);
    circle.setScale(1.25);
    this._gameLayer?.container?.add?.(circle);
    this._spiderTeleportCircles.push(circle);
    this._scene.tweens.add({
      targets: circle,
      x: newX + trailX,
      y: newWorldY + trailY,
      scaleX: 0.05,
      scaleY: 0.05,
      alpha: 0,
      duration: circleDuration * 1000,
      ease: "Cubic.easeOut",
      onComplete: () => {
        const idx = this._spiderTeleportCircles.indexOf(circle);
        if (idx >= 0) this._spiderTeleportCircles.splice(idx, 1);
        if (circle?.destroy) circle.destroy();
      }
    });

    if (this._spiderDashEffectSprite && _textureHasFrameSafe(this._scene, "GJ_GameSheet04", "spiderDash_001.png")) {
      this._spiderDashEffectTimer = duration;
      this._spiderDashEffectDuration = duration;
      this._spiderDashEffectSprite.setTexture("GJ_GameSheet04", "spiderDash_001.png");
      this._spiderDashEffectSprite.x = midX;
      this._spiderDashEffectSprite.y = midWorldY;
      const dashAngle = goingUpInFrame ? 90 : -90;
      const framedAngle = this._frameAngleRange(dashAngle, dashAngle).min;
      this._spiderDashEffectSprite.rotation = Phaser.Math.DegToRad(framedAngle);
      const baseLength = 400;
      const teleportDistance = Math.abs(newGameY - oldGameY);
      const dashLength = Math.max(0.12, teleportDistance / baseLength);
      const level = this._scene?._level;
      const reflections = (level?.direction < 0 ? 1 : 0) + (level?.gameplaySideways ? 1 : 0);
      this._spiderDashEffectSprite.scaleX = dashLength;
      this._spiderDashEffectSprite.scaleY = reflections % 2 ? -0.8 : 0.8;
      this._spiderDashEffectSprite.setTint(teleportTint);
      this._spiderDashEffectSprite.setAlpha(1);
      this._spiderDashEffectSprite.setVisible(true);
    }
  }

  _updateSpiderTeleportEffects(dt) {
    if (this._scene?._editorPlaytestActive) {
      if (this._spiderDashEffectSprite) this._spiderDashEffectSprite.setVisible(false);
      if (this._spiderTeleportCircles?.length) {
        for (const circle of this._spiderTeleportCircles) if (circle?.destroy) circle.destroy();
        this._spiderTeleportCircles = [];
      }
      this._spiderDashEffectTimer = 0;
      return;
    }
    if (this.p.isDead && this._spiderTeleportCircles?.length) {
      for (const circle of this._spiderTeleportCircles) if (circle?.destroy) circle.destroy();
      this._spiderTeleportCircles = [];
    }
    if (!this._spiderDashEffectSprite || this._spiderDashEffectTimer <= 0) {
      if (this._spiderDashEffectSprite) this._spiderDashEffectSprite.setVisible(false);
      return;
    }
    const duration = Math.max(0.001, Number(this._spiderDashEffectDuration || 0.5));
    this._spiderDashEffectTimer = Math.max(0, this._spiderDashEffectTimer - Math.max(0, dt || 0));
    const progress = Math.max(0, Math.min(1, (duration - this._spiderDashEffectTimer) / duration));
    const frameIndex = Math.min(8, Math.max(1, Math.floor(progress * 8) + 1));
      const frameName = `spiderDash_${String(frameIndex).padStart(3, "0")}.png`;
    if (_textureHasFrameSafe(this._scene, "GJ_GameSheet04", frameName)) {
      this._spiderDashEffectSprite.setTexture("GJ_GameSheet04", frameName);
    }
    this._spiderDashEffectSprite.setAlpha(Math.max(0, 1 - progress));
    this._spiderDashEffectSprite.setVisible(this._spiderDashEffectTimer > 0);
  }

  _syncSpiderAnimation(baseX, baseY, dt) {
    if (this.p.isDead || !this.p.isSpider || !this._spiderLayers?.length) {
      this.setSpiderVisible(false);
      return;
    }
    const frameKey = this._selectSpiderFrameKey(dt);
    const applied = this._applySpiderFrame(frameKey, baseX, baseY, dt);
    if (!applied) {
      for (const layer of this._spiderLayers) {
        if (!layer?.sprite) continue;
        layer.sprite.x = baseX;
        layer.sprite.y = baseY;
        layer.sprite.rotation = this.p.mirrored ? -this._rotation : this._rotation;
        const miniScale = this.p.isMini ? 0.6 : 1;
        layer.sprite.scaleX = (this.p.mirrored ? -miniScale : miniScale);
        layer.sprite.scaleY = (this.p.gravityFlipped ? -miniScale : miniScale);
        layer.sprite.setVisible(layer.kind === "glow" ? !!layer.sprite._glowEnabled : true);
      }
    }
  }
  _getRobotIconBase() {
    const rawBase = String(window.currentRobot || "robot_01");
    const match = rawBase.match(/^robot_\d+/);
    return match ? match[0] : "robot_01";
  }
  _resolveRobotIconFrame(frameName) {
    const base = this._getRobotIconBase();
    const resolved = String(frameName || "").replace(/^robot_\d+/, base);
    if (_textureHasFrameSafe(this._scene, _iconTexKeyFor(this._scene, resolved), resolved)) return resolved;
    if (_textureHasFrameSafe(this._scene, _iconTexKeyFor(this._scene, frameName), frameName)) return frameName;
    return resolved;
  }
  _getRobotAnimDesc() {
    if (this._robotAnimDesc !== undefined) return this._robotAnimDesc;
    let data = null;
    try {
      data = this._scene?.cache?.json?.get?.("Robot_AnimDesc") || null;
    } catch (err) {
      data = null;
    }
    if (!data && typeof window !== "undefined") data = window.Robot_AnimDesc || null;
    if (!data || !data.animationContainer) {
      this._robotFrameGroups = {};
      return null;
    }
    this._robotAnimDesc = data;
    this._robotFrameGroups = {};
    const frameKeys = Object.keys(data.animationContainer);
    const sortBySuffix = (a, b) => {
      const aa = parseInt((String(a).match(/_(\d+)\.png$/) || [0, 0])[1], 10) || 0;
      const bb = parseInt((String(b).match(/_(\d+)\.png$/) || [0, 0])[1], 10) || 0;
      return aa - bb;
    };
    this._robotFrameGroups.run = frameKeys.filter(k => /^Robot_run_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.run2 = frameKeys.filter(k => /^Robot_run2_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.run3 = frameKeys.filter(k => /^Robot_run3_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.skip = frameKeys.filter(k => /^Robot_skip_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.jumpStart = frameKeys.filter(k => /^Robot_jump_start_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.jumpLoop = frameKeys.filter(k => /^Robot_jump_loop_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.fallStart = frameKeys.filter(k => /^Robot_fall_start_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.fallLoop = frameKeys.filter(k => /^Robot_fall_loop_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.idle = frameKeys.filter(k => /^Robot_idle_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.idle1 = frameKeys.filter(k => /^Robot_idle01_\d+\.png$/.test(k)).sort(sortBySuffix);
    this._robotFrameGroups.idle2 = frameKeys.filter(k => /^Robot_idle02_\d+\.png$/.test(k)).sort(sortBySuffix);
    return this._robotAnimDesc;
  }
  _createRobotLayerSet(scene, x, y, textureName, tag) {
    const resolvedBase = this._resolveRobotIconFrame(textureName);
    const layers = [];
    const makeLayer = (variant, tint, depthOffset) => {
      const frame = this._resolveRobotIconFrame(_spiderVariantFrameName(resolvedBase, variant));
      const layer = _makeAtlasLayer(scene, x, y, _iconTexKeyFor(scene, frame), frame, 8 + tag * 0.1 + depthOffset, false, tint, variant);
      if (layer) layers.push(layer);
      return layer;
    };
    const glow = makeLayer("glow", window.iconGlowColor, -0.04);
    const base = makeLayer("base", this._primaryColor(), 0);
    const overlay = makeLayer("overlay", this._secondaryColor(), -0.02);
    const extra = makeLayer("extra", null, 0.08);
    return { tag, textureName, layers, glow, base, overlay, extra };
  }
  _initRobotAnimationParts(scene, x, y) {
    this._robotAnimTimer = 0;
    this._robotAnimState = "run";
    this._robotAnimDesc = undefined;
    this._robotPartsByTag = {};
    this._robotLayers = [];
    const desc = this._getRobotAnimDesc();
    const usedTextures = desc?.usedTextures || null;
    let entries = [];
    if (usedTextures) {
      entries = Object.values(usedTextures).slice().sort((a, b) => (parseInt(a.tag || "0", 10) || 0) - (parseInt(b.tag || "0", 10) || 0));
    }
    if (!entries.length) {
      entries = [
        { tag: "0", texture: "robot_01_03_001.png" },
        { tag: "1", texture: "robot_01_02_001.png" },
        { tag: "2", texture: "robot_01_04_001.png" },
        { tag: "3", texture: "robot_01_01_001.png" },
        { tag: "4", texture: "robot_01_03_001.png" },
        { tag: "5", texture: "robot_01_02_001.png" },
        { tag: "6", texture: "robot_01_04_001.png" }
      ];
    }
    for (const entry of entries) {
      const tag = parseInt(entry.tag || "0", 10) || 0;
      const part = this._createRobotLayerSet(scene, x, y, entry.texture, tag);
      if (!part.layers.length) continue;
      this._robotPartsByTag[tag] = part;
      this._robotLayers.push(...part.layers);
    }
  }
  _selectRobotFrameKey(dt) {
    const desc = this._getRobotAnimDesc();
    if (!desc?.animationContainer) return null;
    const _speedPortalRef = (typeof SpeedPortal !== "undefined" && SpeedPortal) ? SpeedPortal : null;
    const _oneSpeed = Number(_speedPortalRef?.ONE_TIMES ?? 11.540004) || 11.540004;
    const _halfSpeed = Number(_speedPortalRef?.HALF ?? (_oneSpeed * 0.8)) || (_oneSpeed * 0.8);
    const _fourSpeed = Number(_speedPortalRef?.FOUR_TIMES ?? (_oneSpeed * 1.85)) || (_oneSpeed * 1.85);
    const _activeSpeed = Number.isFinite(Number(playerSpeed)) ? Number(playerSpeed) : _oneSpeed;
    let robotAnimationSpeed = 1.75;
    if (_activeSpeed >= _oneSpeed) {
      const _fastT = Math.max(0, Math.min(1, (_activeSpeed - _oneSpeed) / Math.max(1e-6, _fourSpeed - _oneSpeed)));
      robotAnimationSpeed = 1.75 + _fastT * 0.35;
    } else {
      const _slowT = Math.max(0, Math.min(1, (_oneSpeed - _activeSpeed) / Math.max(1e-6, _oneSpeed - _halfSpeed)));
      robotAnimationSpeed = 1.75 - _slowT * 0.15;
    }
    robotAnimationSpeed *= 1.2;

    const grounded = this.p.onGround || this.p.onCeiling;
    const idleKey = this._platformerIdleKey(grounded, this._robotFrameGroups?.idle1, this._robotFrameGroups?.idle2, 0.06, 0.06, dt);
    if (idleKey) {
      this._robotAnimState = "idle";
      return idleKey;
    }
    const goingUp = this.p.gravityFlipped ? this.p.yVelocity < 0 : this.p.yVelocity > 0;
    const nextState = grounded ? "run" : (goingUp ? "jump" : "fall");
    if (this._robotAnimState !== nextState) {
      this._robotAnimState = nextState;
      this._robotAnimTimer = 0;
    }
    this._robotAnimTimer = (this._robotAnimTimer || 0) + Math.max(0, dt || 0) * robotAnimationSpeed;

    const pickFromStartThenLoop = (startGroup, loopGroup, fps) => {
      const start = startGroup || [];
      const loop = loopGroup || [];
      if (start.length) {
        const startDuration = start.length / fps;
        if (this._robotAnimTimer < startDuration || !loop.length) {
          return start[Math.min(start.length - 1, Math.floor(this._robotAnimTimer * fps))];
        }
        const loopTime = this._robotAnimTimer - startDuration;
        return loop[Math.floor(loopTime * fps) % loop.length];
      }
      if (loop.length) return loop[Math.floor(this._robotAnimTimer * fps) % loop.length];
      return null;
    };

    if (this.p.isDashing) {
      const group = this._robotFrameGroups.fallLoop;
      return group[Math.floor(this._robotAnimTimer * 16) % group.length];
    }
    if (nextState === "run") {
      const slow = window.iconSlowRobotRun && _activeSpeed <= _halfSpeed + 0.001;
      const fast = window.iconFastRobotRun && _activeSpeed >= Number(_speedPortalRef?.THREE_TIMES ?? 17.3333393414) - 0.001;
      const alternate = slow ? this._robotFrameGroups?.skip : fast ? this._robotFrameGroups?.run2 : null;
      const group = alternate?.length ? alternate : this._robotFrameGroups?.run?.length ? this._robotFrameGroups.run : (this._robotFrameGroups?.idle1 || this._robotFrameGroups?.idle || []);
      if (group?.length) return group[Math.floor(this._robotAnimTimer * 16) % group.length];
    } else if (nextState === "jump") {
      const frame = pickFromStartThenLoop(this._robotFrameGroups?.jumpStart, this._robotFrameGroups?.jumpLoop, 15);
      if (frame) return frame;
    } else {
      const frame = pickFromStartThenLoop(this._robotFrameGroups?.fallStart, this._robotFrameGroups?.fallLoop, 15);
      if (frame) return frame;
    }
    return desc.animationContainer["Robot_idle_001.png"] ? "Robot_idle_001.png" : null;
  }
  _applyRobotFrame(frameKey, baseX, baseY, dt) {
    const desc = this._getRobotAnimDesc();
    const frame = frameKey && desc?.animationContainer ? desc.animationContainer[frameKey] : null;
    if (!frame || !this._robotPartsByTag) return false;
    const miniScale = this.p.isMini ? 0.6 : 1;
    const mirrorSign = this.p.mirrored ? -1 : 1;
    const gravitySign = this.p.gravityFlipped ? -1 : 1;
    const positionYSign = this.p.gravityFlipped ? 1 : -1;
    const seenTags = new Set();
    const robotFootTags = [2, 6];
    const robotFootPoints = [];
    const robotLegPoints = [];

    for (const spriteKey of Object.keys(frame)) {
      if (!spriteKey.startsWith("sprite_")) continue;
      const spriteData = frame[spriteKey];
      const tag = parseInt(spriteData.tag || "0", 10) || 0;
      const part = this._robotPartsByTag[tag];
      if (!part) continue;
      seenTags.add(tag);
      const pos = _parseAnimPair(spriteData.position, 0, 0);
      const robotLegTags = [0, 2, 4, 6];
      const robotArmTags = [1, 5];
      const isRobotLegTag = robotLegTags.includes(tag);
      const isRobotArmTag = robotArmTags.includes(tag);
      const robotLocalYOffset = tag === 3 ? 5 : (isRobotArmTag ? -1 : (isRobotLegTag ? -9 : 0));
      const robotLocalXScale = (isRobotLegTag || isRobotArmTag) ? 1.8 : 1;
      const sc = _parseAnimPair(spriteData.scale, 1, 1);
      const fl = _parseAnimPair(spriteData.flipped, 0, 0);
      const zValue = parseFloat(spriteData.zValue || tag || "0") || 0;
      const rotDeg = parseFloat(spriteData.rotation || "0") || 0;
      const baseTexture = this._resolveRobotIconFrame(spriteData.texture || part.textureName);
      const resolvedFrames = {
        glow: this._resolveRobotIconFrame(_spiderVariantFrameName(baseTexture, "glow")),
        base: this._resolveRobotIconFrame(baseTexture),
        overlay: this._resolveRobotIconFrame(_spiderVariantFrameName(baseTexture, "overlay")),
        extra: this._resolveRobotIconFrame(_spiderVariantFrameName(baseTexture, "extra"))
      };
      const commonX = baseX + pos.x * robotLocalXScale * mirrorSign * miniScale;
      const commonY = baseY + (pos.y + robotLocalYOffset) * positionYSign * miniScale;
      let commonRot = rotDeg * Math.PI / 180;
      if (this.p.mirrored) commonRot = -commonRot;
      if (this.p.gravityFlipped) commonRot = -commonRot;
      const baseScaleX = sc.x * (fl.x ? -1 : 1) * mirrorSign * miniScale;
      const baseScaleY = sc.y * (fl.y ? -1 : 1) * gravitySign * miniScale;

      const applyLayer = (layer, kind, depthOffset) => {
        if (!layer?.sprite) return;
        const frameName = resolvedFrames[kind];
        if (!_textureHasFrameSafe(this._scene, _iconTexKeyFor(this._scene, frameName), frameName)) {
          layer.sprite.setVisible(false);
          return;
        }
        layer.sprite.setTexture(_iconTexKeyFor(this._scene, frameName), frameName);
        layer.sprite.x = commonX;
        layer.sprite.y = commonY;
        layer.sprite.rotation = commonRot;
        layer.sprite.scaleX = baseScaleX;
        layer.sprite.scaleY = baseScaleY;
        layer.sprite.setDepth(8 + zValue * 0.1 + depthOffset);

        const normalTint = this._tintForLayerKind(kind);
        if (normalTint !== null && normalTint !== undefined) {
          layer.sprite.setTint(normalTint);
        } else if (typeof layer.sprite.clearTint === "function") {
          layer.sprite.clearTint();
        }
        layer.sprite.setVisible(kind === "glow" ? !!layer.sprite._glowEnabled : true);
      };
      if (!part.extra && _textureHasFrameSafe(this._scene, _iconTexKeyFor(this._scene, resolvedFrames.extra), resolvedFrames.extra)) {
        part.extra = _makeAtlasLayer(this._scene, commonX, commonY, _iconTexKeyFor(this._scene, resolvedFrames.extra), resolvedFrames.extra, 8 + zValue * 0.1 + 0.08, false, null, "extra");
        if (part.extra) {
          part.layers.push(part.extra);
          this._robotLayers.push(part.extra);
          this._allLayers.push(part.extra);
        }
      }
      applyLayer(part.glow, "glow", -0.04);
      applyLayer(part.base, "base", 0);
      applyLayer(part.overlay, "overlay", -0.02);
      applyLayer(part.extra, "extra", 0.08);

      const footSprite = part.base?.sprite || part.overlay?.sprite || part.extra?.sprite || part.glow?.sprite;
      if (footSprite && (robotFootTags.includes(tag) || isRobotLegTag)) {
        const footHalfHeight = Math.max(6 * miniScale, Math.abs(footSprite.displayHeight || (footSprite.height || 0) * baseScaleY) * 0.5);
        const footEdgeY = commonY + (this.p.gravityFlipped ? -footHalfHeight : footHalfHeight);
        const point = { x: commonX, y: footEdgeY };
        if (robotFootTags.includes(tag)) {
          robotFootPoints.push(point);
        } else if (isRobotLegTag) {
          robotLegPoints.push(point);
        }
      }
    }

    const flameAnchorPoints = robotFootPoints.length ? robotFootPoints : robotLegPoints;
    if (flameAnchorPoints.length) {
      let attachedFoot = flameAnchorPoints[0];
      for (const pt of flameAnchorPoints) {
        if (this.p.gravityFlipped ? pt.y < attachedFoot.y : pt.y > attachedFoot.y) {
          attachedFoot = pt;
        }
      }
      this._robotJumpFlameAnchorX = attachedFoot.x;
      this._robotJumpFlameAnchorY = attachedFoot.y;
    }
    for (const tag of Object.keys(this._robotPartsByTag)) {
      if (seenTags.has(parseInt(tag, 10))) continue;
      const part = this._robotPartsByTag[tag];
      for (const layer of part.layers) layer?.sprite?.setVisible(false);
    }
    return true;
  }
  _hideRobotJumpFlame() {
    if (!this._robotJumpFlameSprite) return;
    this._robotJumpFlameSprite.setVisible(false);
    this._robotJumpFlameSprite.setAlpha(0);
  }
  _updateRobotJumpFlame(dt) {
    if (!this._robotJumpFlameSprite) return;
    const goingUp = this.p.gravityFlipped ? this.p.yVelocity < -0.01 : this.p.yVelocity > 0.01;
    if (!this._robotJumpFlameActive || this.p.isDead || !this.p.isRobot || !goingUp || this.p.onGround || this._endAnimating) {
      this._robotJumpFlameActive = false;
      this._hideRobotJumpFlame();
      return;
    }
    const upwardVelocity = Math.max(0, this.p.gravityFlipped ? -this.p.yVelocity : this.p.yVelocity);
    const fadeThreshold = this.p.isMini ? 7 : 10;
    const fade = Math.max(0, Math.min(1, upwardVelocity / Math.max(0.001, fadeThreshold)));
    if (fade <= 0.02) {
      this._robotJumpFlameActive = false;
      this._hideRobotJumpFlame();
      return;
    }
    const miniScale = this.p.isMini ? 0.8 : 1.2;
    this._robotJumpFlameFadeInTimer = (this._robotJumpFlameFadeInTimer || 0) + Math.max(0, dt || 0);
    const fadeIn = Math.max(0, Math.min(1, this._robotJumpFlameFadeInTimer / 0.24));
    const visibleFade = Math.min(fade, fadeIn);
    this._robotJumpFlamePulse = (this._robotJumpFlamePulse || 0) + Math.max(0, dt || 0) * (Math.PI * 4);
    const pulse = (Math.sin(this._robotJumpFlamePulse) + 1) * 0.5;
    const stretchY = 0.7 + 0.4 * pulse;
    const overallScale = 0.82 * miniScale * visibleFade;
    this._robotJumpFlameSprite.setPosition(
      this._robotJumpFlameAnchorX,
      this._robotJumpFlameAnchorY
    );
    this._robotJumpFlameSprite.setScale(overallScale, overallScale * stretchY * (this.p.gravityFlipped ? -1 : 1));
    this._robotJumpFlameSprite.setAlpha(Math.max(0, Math.min(1, visibleFade)));
    this._robotJumpFlameSprite.setVisible(true);
  }
  _syncRobotAnimation(baseX, baseY, dt) {
    if (this.p.isDead || !this.p.isRobot || !this._robotLayers?.length) {
      this.setRobotVisible(false);
      return;
    }
    const frameKey = this._selectRobotFrameKey(dt);
    const applied = this._applyRobotFrame(frameKey, baseX, baseY, dt);
    if (!applied) {
      for (const layer of this._robotLayers) {
        if (!layer?.sprite) continue;
        layer.sprite.x = baseX;
        layer.sprite.y = baseY;
        layer.sprite.rotation = this.p.mirrored ? -this._rotation : this._rotation;
        const miniScale = this.p.isMini ? 0.6 : 1;
        layer.sprite.scaleX = (this.p.mirrored ? -miniScale : miniScale);
        layer.sprite.scaleY = (this.p.gravityFlipped ? -miniScale : miniScale);
        layer.sprite.setVisible(layer.kind === "glow" ? !!layer.sprite._glowEnabled : true);
      }
      this._robotJumpFlameAnchorX = baseX;
      this._robotJumpFlameAnchorY = baseY + (this.p.gravityFlipped ? (-8 * (this.p.isMini ? 0.6 : 1)) : (8 * (this.p.isMini ? 0.6 : 1)));
    }
  }

  _defaultMiniIcon() {
    if (this._playerSpriteLayer && this._playerSpriteLayer.sprite._customCubeIcon) return;
    const usedefaultMiniIcon = window.enableMiniIcon === true && this.p.isMini;
    const updateFrame = (layer, frameName) => {
      if (!layer?.sprite || layer.sprite._defaultMiniIconFrame === frameName) return;
      if (layer.sprite._customCubeIcon) return;
      const atlasData = getAtlasFrame(this._scene, frameName);
      if (!atlasData) return;
      layer.sprite.setTexture(atlasData.atlas, atlasData.frame);
      layer.sprite._defaultMiniIconFrame = frameName;
    };

    updateFrame(this._playerSpriteLayer, usedefaultMiniIcon ? "player_00_001.png" : `${window.currentPlayer}_001.png`);
    updateFrame(this._playerGlowLayer, usedefaultMiniIcon ? "player_00_glow_001.png" : `${window.currentPlayer}_glow_001.png`);
    updateFrame(this._playerOverlayLayer, usedefaultMiniIcon ? "player_00_2_001.png" : `${window.currentPlayer}_2_001.png`);
    updateFrame(this._ballSpriteLayer, usedefaultMiniIcon ? "player_ball_00_001.png" : `${window.currentBall}_001.png`);
    updateFrame(this._ballGlowLayer, usedefaultMiniIcon ? "player_ball_00_glow_001.png" : `${window.currentBall}_glow_001.png`);
    updateFrame(this._ballOverlayLayer, usedefaultMiniIcon ? "player_ball_00_2_001.png" : `${window.currentBall}_2_001.png`);
  }

  _createSprites() {
    const spriteY = this._scene;
    const spriteX = b(this.p.y);
    const particleY = centerX;
    this._playerGlowLayer = ds(spriteY, particleY, spriteX, `${window.currentPlayer}_glow_001.png`, 9, false);
    this._playerSpriteLayer = ds(spriteY, particleY, spriteX, `${window.currentPlayer}_001.png`, 10, true);
    this._playerOverlayLayer = ds(spriteY, particleY, spriteX, `${window.currentPlayer}_2_001.png`, 8, true);
    this._playerExtraLayer = ds(spriteY, particleY, spriteX, `${window.currentPlayer}_extra_001.png`, 12, true, `${window.currentPlayer}_001.png`);
    if (this._playerGlowLayer) {
      this._playerGlowLayer.kind = "glow";
      this._playerGlowLayer.sprite.setTint(window.iconGlowColor);
      this._playerGlowLayer.sprite._glowEnabled = !!window.iconGlowEnabled;
    }
    if (this._playerSpriteLayer) {
      this._playerSpriteLayer.sprite.setTint(this._primaryColor());
    } else {
      let _0x3aecd9 = spriteY.add.rectangle(particleY, spriteX, g, g, this._primaryColor());
      _0x3aecd9.setDepth(10);
      this._playerSpriteLayer = {
        sprite: _0x3aecd9
      };
    }
    if (this._playerOverlayLayer) {
      this._playerOverlayLayer.sprite.setTint(this._secondaryColor());
    }
    this._shipGlowLayer = ds(spriteY, particleY, spriteX, `${window.currentShip}_glow_001.png`, 12.2, false);
    this._shipSpriteLayer = ds(spriteY, particleY, spriteX, `${window.currentShip}_001.png`, 12.3, false);
    this._shipOverlayLayer = ds(spriteY, particleY, spriteX, `${window.currentShip}_2_001.png`, 12.1, false);
    this._shipExtraLayer = ds(spriteY, particleY, spriteX, `${window.currentShip}_extra_001.png`, 12.4, false, `${window.currentShip}_001.png`);
    if (this._shipGlowLayer) {
      this._shipGlowLayer.kind = "glow";
      this._shipGlowLayer.sprite.setTint(window.iconGlowColor);
      this._shipGlowLayer.sprite._glowEnabled = !!window.iconGlowEnabled;
    }
    if (this._shipSpriteLayer) {
      this._shipSpriteLayer.sprite.setTint(this._primaryColor());
    } else {
      let _0x100643 = spriteY.add.polygon(particleY, spriteX, [{
        x: -72,
        y: 40
      }, {
        x: 72,
        y: 0
      }, {
        x: -72,
        y: -40
      }, {
        x: -40,
        y: 0
      }], this._primaryColor());
      _0x100643.setDepth(12.3).setVisible(false);
      this._shipSpriteLayer = {
        sprite: _0x100643
      };
    }
    if (this._shipOverlayLayer) {
      this._shipOverlayLayer.sprite.setTint(this._secondaryColor());
    }
    this._ballGlowLayer = ds(spriteY, particleY, spriteX, `${window.currentBall}_glow_001.png`, 9, false);
    this._ballSpriteLayer = ds(spriteY, particleY, spriteX, `${window.currentBall}_001.png`, 10, false);
    this._ballOverlayLayer = ds(spriteY, particleY, spriteX, `${window.currentBall}_2_001.png`, 8, false);
    this._ballExtraLayer = ds(spriteY, particleY, spriteX, `${window.currentBall}_extra_001.png`, 12, false, `${window.currentBall}_001.png`);
    if (this._ballGlowLayer) {
      this._ballGlowLayer.kind = "glow";
      this._ballGlowLayer.sprite.setTint(window.iconGlowColor);
      this._ballGlowLayer.sprite._glowEnabled = !!window.iconGlowEnabled;
    }
    if (this._ballSpriteLayer) {
      this._ballSpriteLayer.sprite.setTint(this._primaryColor());
    }
    if (this._ballOverlayLayer) {
      this._ballOverlayLayer.sprite.setTint(this._secondaryColor());
    }
    this._waveGlowLayer = ds(spriteY, particleY, spriteX, `${window.currentWave}_glow_001.png`, 9, false);
    this._waveOverlayLayer = ds(spriteY, particleY, spriteX, `${window.currentWave}_2_001.png`, 8, false);
    this._waveExtraLayer = ds(spriteY, particleY, spriteX, `${window.currentWave}_extra_001.png`, 12, false, `${window.currentWave}_001.png`);
    this._waveSpriteLayer = ds(spriteY, particleY, spriteX, `${window.currentWave}_001.png`, 10, false);
    if (this._waveGlowLayer) {
      this._waveGlowLayer.kind = "glow";
      this._waveGlowLayer.sprite.setTint(window.iconGlowColor);
      this._waveGlowLayer.sprite._glowEnabled = !!window.iconGlowEnabled;
    }
    if (this._waveSpriteLayer) {
      this._waveSpriteLayer.sprite.setTint(this._primaryColor());
    }
    if (this._waveOverlayLayer) {
      this._waveOverlayLayer.sprite.setTint(this._secondaryColor());
    }
    this.playerSprite = this._playerSpriteLayer.sprite;
    this.shipSprite = this._shipSpriteLayer.sprite;
    this._playerLayers = [this._playerSpriteLayer, this._playerGlowLayer, this._playerOverlayLayer, this._playerExtraLayer];
    this._shipLayers = [this._shipSpriteLayer, this._shipGlowLayer, this._shipOverlayLayer, this._shipExtraLayer];
    this._ballLayers = [this._ballSpriteLayer, this._ballGlowLayer, this._ballOverlayLayer, this._ballExtraLayer].filter(_0x37ad93 => !!_0x37ad93);
    this._waveLayers = [this._waveSpriteLayer, this._waveOverlayLayer, this._waveExtraLayer, this._waveGlowLayer].filter(_0x37ad93 => !!_0x37ad93);
    this._initSpiderAnimationParts(spriteY, particleY, spriteX);
    this._spiderSpriteLayer = this._spiderLayers.find(layer => layer.kind === "base") || null;
    this._spiderGlowLayer = this._spiderLayers.find(layer => layer.kind === "glow") || null;
    this._spiderOverlayLayer = this._spiderLayers.find(layer => layer.kind === "overlay") || null;
    this._spiderExtraLayer = this._spiderLayers.find(layer => layer.kind === "extra") || null;
    this._initRobotAnimationParts(spriteY, particleY, spriteX);
    this._robotSpriteLayer = this._robotLayers.find(layer => layer.kind === "base") || null;
    this._robotGlowLayer = this._robotLayers.find(layer => layer.kind === "glow") || null;
    this._robotOverlayLayer = this._robotLayers.find(layer => layer.kind === "overlay") || null;
    this._robotExtraLayer = this._robotLayers.find(layer => layer.kind === "extra") || null;
    this._birdSpriteLayer = ds(spriteY, particleY, spriteX, `${window.currentBird}_001.png`, 12.3, false);
    this._birdSecondaryLayer = ds(spriteY, particleY, spriteX, `${window.currentBird}_2_001.png`, 12.2, false);
    this._birdGlowLayer = ds(spriteY, particleY, spriteX, `${window.currentBird}_glow_001.png`, 12.05, false);
    this._birdOverlayLayer = ds(spriteY, particleY, spriteX, `${window.currentBird}_3_001.png`, 12.1, false);
    this._birdExtraLayer = ds(spriteY, particleY, spriteX, `${window.currentBird}_extra_001.png`, 12.4, false, `${window.currentBird}_001.png`);
    if (this._birdSpriteLayer) {
      this._birdSpriteLayer.sprite.setTint(this._primaryColor());
    }
    if (this._birdGlowLayer) {
      this._birdGlowLayer.kind = "glow";
      this._birdGlowLayer.sprite.setTint(window.iconGlowColor);
      this._birdGlowLayer.sprite._glowEnabled = !!window.iconGlowEnabled;
    }
    if (this._birdOverlayLayer) {
      this._birdOverlayLayer.sprite.setTint(this._secondaryColor());
    }
    this._birdLayers = [this._birdSpriteLayer, this._birdGlowLayer, this._birdSecondaryLayer, this._birdOverlayLayer, this._birdExtraLayer].filter(x => !!x);
    this._swingLayers = [
      ["_glow_001.png", 9, "glow"], ["_2_001.png", 8, "overlay"],
      ["_001.png", 10, "base"], ["_extra_001.png", 12, "extra"]
    ].map(([suffix, depth, kind]) => {
      const layer = ds(spriteY, particleY, spriteX, `${window.currentSwing}${suffix}`, depth, false, `swing_01${suffix}`);
      if (layer) { layer.kind = kind; layer.suffix = suffix; }
      return layer;
    }).filter(Boolean);
    this._swingGlowLayer = this._swingLayers.find(layer => layer.kind === "glow");
    this._swingOverlayLayer = this._swingLayers.find(layer => layer.kind === "overlay");
    this._swingSpriteLayer = this._swingLayers.find(layer => layer.kind === "base");
    this._swingExtraLayer = this._swingLayers.find(layer => layer.kind === "extra");
    if (this._swingGlowLayer) {
      this._swingGlowLayer.sprite.setTint(window.iconGlowColor);
      this._swingGlowLayer.sprite._glowEnabled = !!window.iconGlowEnabled;
    }

    this._allLayers = [...this._playerLayers, ...this._ballLayers, ...this._waveLayers, ...this._shipLayers, ...this._spiderLayers, ...this._robotLayers, ...this._birdLayers, ...this._swingLayers];
    this._applyPlayerTints();
    if (this._playerGlowLayer) this._playerGlowLayer.sprite.setVisible(!!window.iconGlowEnabled && this._playerSpriteLayer.sprite.visible);    

    this._swingFlames = [];
    if (_textureHasFrameSafe(spriteY, "GJ_GameSheetIcons", "fireBoost_001.png")) {
      for (let i = 0; i < 3; i++) {
        const flame = spriteY.add.image(particleY, spriteX, "GJ_GameSheetIcons", "fireBoost_001.png").setDepth(7.75).setOrigin(0.5, 0).setBlendMode("ADD").setVisible(false);
        this._swingFlames.push(flame);
      }
    }
    this._dashAnimationSprite = spriteY.add.image(particleY, spriteX, "GJ_GameSheetGlow", "playerDash2_001.png");
    this._dashAnimationSprite.setDepth(7);
    this._dashAnimationSprite.setVisible(false);
    this._dashAnimationSprite.setTint(0xffffff);
    this._dashAnimationSprite.setBlendMode('ADD');
    this._spiderDashEffectSprite = null;
    if (_textureHasFrameSafe(spriteY, "GJ_GameSheet04", "spiderDash_001.png")) {
      this._spiderDashEffectSprite = spriteY.add.image(particleY, spriteX, "GJ_GameSheet04", "spiderDash_001.png");
      this._spiderDashEffectSprite.setDepth(7.7);
      this._spiderDashEffectSprite.setVisible(false);
      this._spiderDashEffectSprite.setAlpha(0);
      this._gameLayer?.container?.add?.(this._spiderDashEffectSprite);
      this._spiderDashEffectSprite.setBlendMode('ADD');
    }
    if (_textureHasFrameSafe(spriteY, "GJ_GameSheetIcons", "fireBoost_001.png")) {
      this._robotJumpFlameSprite = spriteY.add.image(particleY, spriteX, "GJ_GameSheetIcons", "fireBoost_001.png");
      this._robotJumpFlameSprite.setDepth(7.75);
      this._robotJumpFlameSprite.setVisible(false);
      this._robotJumpFlameSprite.setAlpha(0);
      this._robotJumpFlameSprite.setOrigin(0.5, 0);
      this._robotJumpFlameSprite.setBlendMode('ADD');
    }
    if (_textureHasFrameSafe(spriteY, "GJ_GameSheetIcons", "fireBoost_001.png")) {
      const makeFire = (x, y, angle, base) => {
        const sprite = spriteY.add.image(particleY, spriteX, "GJ_GameSheetIcons", "fireBoost_001.png");
        sprite.setDepth(7.75);
        sprite.setVisible(false);
        sprite.setOrigin(0.5, 0);
        sprite.setBlendMode('ADD');
        return { sprite, x, y, angle: angle * Math.PI / 180, base, sx: 0.01, sy: 0.01, tween: null, loop: false };
      };
      this._swingFires = {
        middle: makeFire(-14, 0, 90, 0.96),
        bottom: makeFire(-9.5, 10, 45, 0.72),
        top: makeFire(-9.5, -10, 135, 0.72)
      };
    }
  }
  _updateDashAnimation(deltaTime) {
    if (!this._dashAnimationSprite) return;
    if (this.p.isDashing) {
      this._dashAnimationSprite.setVisible(true);
      this._dashAnimationTimer += deltaTime;
      if (this._dashAnimationTimer >= 16.67) {
        this._dashAnimationTimer = 0;
        this._dashAnimationFrame = (this._dashAnimationFrame % 12) + 1;
        const frameName = `playerDash2_${String(this._dashAnimationFrame).padStart(3, '0')}.png`;
        this._dashAnimationSprite.setFrame(frameName);
      }
    } else {
      this._dashAnimationSprite.setVisible(false);
      this._dashAnimationFrame = 0;
      this._dashAnimationTimer = 0;
    }
  }
  _applyDashFlash(amount) {
    const flashAmount = Math.max(0, Math.min(1, amount));
    const secondaryLayers = new Set([
      this._playerOverlayLayer,
      this._shipOverlayLayer,
      this._ballOverlayLayer,
      this._waveOverlayLayer,
      this._birdSecondaryLayer,
      this._birdOverlayLayer
    ]);
    for (const layer of this._allLayers || []) {
      if (!layer?.sprite) continue;
      if (layer.sprite._customCubeIcon) {
        layer.sprite.setTint(0xffffff);
        continue;
      }
      const tint = secondaryLayers.has(layer)
        ? this._secondaryColor()
        : this._tintForLayerKind(layer.kind || "base");
      if (tint !== null && tint !== undefined) {
        layer.sprite.setTint(_mixTintTowardWhite(tint, flashAmount));
      }
    }
  }
  _updateDashFlash(deltaTime) {
    if (this._dashFlashTimer <= 0) return;
    this._dashFlashTimer = Math.max(0, this._dashFlashTimer - Math.max(0, deltaTime || 0));
    if (this._dashFlashTimer === 0) {
      this._applyPlayerTints();
    } else {
      this._applyDashFlash(this._dashFlashTimer / this._dashFlashDuration);
    }
  }
  _initParticles(scene) {
    this._particleEmitter = scene.add.particles(0, 0, "GJ_WebSheet", {
      frame: "square.png",
      speed: {
        min: 135,
        max: 225
      },
      angle: {
        min: 225,
        max: 315
      },
      lifespan: {
        min: 180,
        max: 500
      },
      scale: {
        start: 0.5,
        end: 0
      },
      gravityY: 600,
      frequency: 1000 / 30,
      blendMode: "ADD",
      alpha: {
        start: 1,
        end: 0
      },
      tint: this._primaryColor()
    });
    this._particleEmitter.stop();
    this._particleEmitter.setDepth(9);
    this._gameLayer.container.add(this._particleEmitter);
    this._flyParticleEmitter = scene.add.particles(0, 0, "GJ_WebSheet", {
      frame: "square.png",
      speed: {
        min: 22,
        max: 38
      },
      angle: {
        min: 225,
        max: 315
      },
      lifespan: {
        min: 150,
        max: 450
      },
      scale: {
        start: 0.5,
        end: 0
      },
      gravityY: 600,
      frequency: 1000 / 30,
      blendMode: "ADD",
      tint: {
        start: 16737280,
        end: 16711680
      },
      alpha: {
        start: 1,
        end: 0
      }
    });
    this._flyParticleEmitter.stop();
    this._flyParticleEmitter.setDepth(9);
    this._gameLayer.container.add(this._flyParticleEmitter);
    this._flyParticle2Emitter = scene.add.particles(0, 0, "GJ_WebSheet", {
      frame: "square.png",
      speed: {
        min: 220,
        max: 380
      },
      angle: {
        min: 180,
        max: 360
      },
      lifespan: {
        min: 150,
        max: 450
      },
      scale: {
        start: 0.75,
        end: 0
      },
      gravityY: 600,
      frequency: 1000 / 30,
      blendMode: "ADD",
      tint: {
        start: 16760320,
        end: 16711680
      },
      alpha: {
        start: 1,
        end: 0
      }
    });
    this._flyParticle2Emitter.stop();
    this._flyParticle2Emitter.setDepth(9);
    this._gameLayer.container.add(this._flyParticle2Emitter);
    this._shipDragEmitter = scene.add.particles(0, 0, "GJ_WebSheet", {
      frame: "square.png",
      x: {
        min: -18,
        max: 18
      },
      speed: {
        min: 223.79999999999998,
        max: 343.79999999999995
      },
      angle: {
        min: 205,
        max: 295
      },
      lifespan: {
        min: 80,
        max: 220
      },
      scale: {
        start: 0.375,
        end: 0
      },
      gravityX: -700,
      gravityY: 600,
      frequency: 25,
      blendMode: "ADD",
      alpha: {
        start: 1,
        end: 0
      }
    });
    this._shipDragEmitter.stop();
    this._shipDragEmitter.setDepth(22);
    this._gameLayer.container.add(this._shipDragEmitter);
    this._shipDragActive = false;
    this._swingBurstEmitters = [-10, 10].map(offsetY => {
      const emitter = scene.add.particles(0, 0, "GJ_WebSheet", {
        frame: "square.png",
        speed: { min: 150, max: 250 },
        lifespan: { min: 100, max: 180 },
        scale: { start: 0.125, end: 0 },
        color: [0xff6400, 0xff0000],
        x: { min: -2, max: 2 },
        y: { min: -2, max: 2 },
        frequency: 14,
        blendMode: "ADD"
      });
      emitter.stop();
      emitter.setDepth(9);
      this._gameLayer.container.add(emitter);
      return { emitter, offsetY, baseAngle: offsetY < 0 ? -135 : 135, active: false };
    });
    this._particleActive = false;
    this._flyParticle2Active = false;
    this._flyParticleActive = false;
    const _0x57911a = {
      frame: "square.png",
      speed: {
        min: 250,
        max: 350
      },
      angle: {
        min: 210,
        max: 330
      },
      lifespan: {
        min: 50,
        max: 600
      },
      scale: {
        start: 0.625,
        end: 0
      },
      gravityY: 1000,
      blendMode: "ADD",
      alpha: {
        start: 1,
        end: 0
      },
      tint: this._primaryColor(),
      emitting: false
    };
    this._landEmitter1 = scene.add.particles(0, 0, "GJ_WebSheet", {
      ..._0x57911a
    });
    this._landEmitter2 = scene.add.particles(0, 0, "GJ_WebSheet", {
      ..._0x57911a
    });
    this._aboveContainer = scene.add.container(0, 0);
    this._aboveContainer.setDepth(13);
    this._gameLayer.topContainer.add(this._landEmitter1);
    this._gameLayer.topContainer.add(this._landEmitter2);
    this._landIdx = false;
    this._streak = new StreakManager(this._scene, "streak_01", 0.231, 10, 8, 100, this._secondaryColor(), 0.7);
    this._streak.setStyle(window.currentTrail);
    window.loadIconEffectTextures(this._scene, "fire", window.currentShipFire);
    window.loadIconDeathEffect(this._scene, window.currentDeathEffect);
    this._waveTrail = new WaveTrail(this._scene, this._primaryColor(), this._primaryColor());
    this._waveTrail.addToContainer(this._gameLayer.container, 9);
    this._streak.addToContainer(this._gameLayer.container, 8);
  }
  _stopSwingBurst() {
    for (const burst of this._swingBurstEmitters || []) {
      if (burst.active) burst.emitter.stop();
      burst.active = false;
    }
  }
  _updateSwingBurst(worldX, worldY) {
    if (!this._swingBurstEmitters) return;
    if (!this.p.isSwing || this.p.isDead || this._hidden) {
      this._stopSwingBurst();
      return;
    }
    const mini = this.p.isMini ? 0.6 : 1;
    const mirror = this.p.mirrored ? -1 : 1;
    const rotation = this.p.mirrored ? -this._rotation : this._rotation;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    for (const burst of this._swingBurstEmitters) {
      const lit = this.p.gravityFlipped ? burst.offsetY > 0 : burst.offsetY < 0;
      const lx = -9.5 * mini * mirror;
      const ly = burst.offsetY * mini;
      const [bx, by] = this._frameDelta(lx * cos - ly * sin, lx * sin + ly * cos);
      burst.emitter.particleX = worldX + bx;
      burst.emitter.particleY = worldY + by;
      const angle = (this.p.mirrored ? 180 - burst.baseAngle : burst.baseAngle) + rotation * 180 / Math.PI;
      burst.emitter.particleAngle = this._frameAngleRange(angle - 10, angle + 10);
      if (lit && !burst.active) burst.emitter.start();
      else if (!lit && burst.active) burst.emitter.stop();
      burst.active = lit;
    }
  }
  _updateParticles(_0xc43238, _0x52b718, _0x5af874) {
    this._updateSwingBurst(this._scene._playerWorldX, b(this.p.y));
    if (this._scene?._editorPlaytestActive) {
      this._particleEmitter.stop();
      this._particleActive = false;
      this._flyParticleEmitter.stop();
      this._flyParticleActive = false;
      this._flyParticle2Emitter.stop();
      this._flyParticle2Active = false;
      this._shipDragEmitter.stop();
      this._shipDragActive = false;
      this._streak.stop();
      this._streak.reset();
      this._waveTrail.stop();
      this._waveTrail.reset();
      return;
    }

    if (window.enableLDM) {
      if (this._particleEmitter) this._particleEmitter.stop();
      this._particleActive = false;
      if (this._flyParticleEmitter) this._flyParticleEmitter.stop();
      this._flyParticleActive = false;
      if (this._flyParticle2Emitter) this._flyParticle2Emitter.stop();
      this._flyParticle2Active = false;
      if (this._shipDragEmitter) this._shipDragEmitter.stop();
      this._shipDragActive = false;
      this._streak.stop();
      this._streak.reset();
      this._waveTrail.stop();
      this._waveTrail.reset();
      return;
    }

    if (this.p.isDead) {
      return;
    }
    this._streak.setStyle(window.currentTrail);
    this._streak._mini = this.p.isMini;
    const _0x119eb7 = this._scene._playerWorldX;
    const _0x519d38 = b(this.p.y);
    const facingLeft = this._platformerLeft();
    const rx = facingLeft ? -1 : 1;
    const frameKey = ((this._scene?._level?.direction < 0) !== facingLeft ? 1 : 0) + (this._scene?._level?.gameplaySideways ? 2 : 0);
    if (frameKey !== this._particleFrameKey) {
      this._particleFrameKey = frameKey;
      this._applyParticleFrame();
    }
    const [dustX, dustY] = this._frameDelta(-20, this.p.gravityFlipped ? (-26 + (this.p.isUfo ? -5 : 0)) : (26 + (this.p.isUfo ? 5 : 0)));
    this._particleEmitter.particleX = _0x119eb7 + dustX;
    this._particleEmitter.particleY = _0x519d38 + dustY;
    const _0x4436ac = this.p.onGround && !this.p.isFlying && !this.p.isWave && !this.p.isSwing && (!this._platformerMode || Math.abs(this._scene._plat?.vx || 0) > 2.5);
    if (_0x4436ac && !this._particleActive) {
      this._particleEmitter.start();
      this._particleActive = true;
    } else if (!_0x4436ac && this._particleActive) {
      this._particleEmitter.stop();
      this._particleActive = false;
    }
    {
      const _0xe76a85 = Math.cos(this._rotation);
      const _0x26ec65 = Math.sin(this._rotation);
      const _0x216018 = this.p.isWave || this.p.isUfo ? 0 : ((this.p.isFlying && this.p.isMini && this.p.gravityFlipped) ? -24 * 0.6 : -24);
      const _0x2baeac = (this.p.isFlying && this.p.isMini && this.p.gravityFlipped) ? 10 + (-18 - 10) * 0.6 : (this.p.isWave ? 4 : (this.p.isUfo ? 5 : 18)) * (this.p.gravityFlipped ? -1 : 1);
      const _0x75c380 = _0x119eb7 + rx * (_0x216018 * _0xe76a85 - _0x2baeac * _0x26ec65);
      const _0x2b31d7 = _0x519d38 + _0x216018 * _0x26ec65 + _0x2baeac * _0xe76a85;
      const _0x5d66f4 = (Math.random() * 2 - 1) * 2 * 2;
      this._flyParticleEmitter.particleX = _0x75c380;
      this._flyParticleEmitter.particleY = _0x2b31d7 + _0x5d66f4;
      this._flyParticle2Emitter.particleX = _0x75c380;
      this._flyParticle2Emitter.particleY = _0x2b31d7 + _0x5d66f4;
      this._waveTrail.setPosition(_0x119eb7, _0x519d38);
    }
    this._waveTrail.setMiniScale(this.p.isMini);
    this._waveTrail.update(_0x5af874);
    if (this.p.isSwing) {
      this._swingParticleAngles = true;
      const size = this.p.isMini ? 0.6 : 1;
      const rotation = this._rotation;
      const mirror = this.p.mirrored ? -1 : 1;
      const rearX = -23 * size * mirror;
      const thrustY = (this.p.gravityFlipped ? 23 : -23) * size;
      this._flyParticleEmitter.particleX = _0x119eb7 + rearX * Math.cos(rotation);
      this._flyParticleEmitter.particleY = _0x519d38 + rearX * Math.sin(rotation);
      this._flyParticle2Emitter.particleX = _0x119eb7 - thrustY * Math.sin(rotation);
      this._flyParticle2Emitter.particleY = _0x519d38 + thrustY * Math.cos(rotation);
      this._flyParticleEmitter.setAngle({ min: mirror > 0 ? 155 : -25, max: mirror > 0 ? 205 : 25 });
      const angle = (this.p.gravityFlipped ? 90 : 270) + rotation * 180 / Math.PI;
      this._flyParticle2Emitter.setAngle({ min: angle - 30, max: angle + 30 });
    } else if (this._swingParticleAngles) {
      this._swingParticleAngles = false;
      this._flyParticleEmitter.setAngle({ min: 225, max: 315 });
      this._flyParticle2Emitter.setAngle({ min: 180, max: 360 });
    }
    const flight = this.p.isFlying || this.p.isUfo || this.p.isSwing;
    const longTrail = window.currentTrail === 5 || window.currentTrail === 6;
    const airborne = !this.p.onGround && !this.p.onCeiling;
    if (this.p.isFlying) {
      const size = this.p.isMini ? 0.6 : 1;
      const gravity = this.p.gravityFlipped ? -1 : 1;
      const ox = -24 * size;
      const oy = 10 + 8 * size * gravity;
      const rotation = this._rotation;
      this._streak.setPosition(
        _0x119eb7 + rx * (ox * Math.cos(rotation) - oy * Math.sin(rotation)),
        _0x519d38 + ox * Math.sin(rotation) + oy * Math.cos(rotation) - (this.p.gravityFlipped ? 20 * size : 0)
      );
    } else if (this.p.isSwing) {
      const ox = -23 * (this.p.isMini ? 0.6 : 1);
      this._streak.setPosition(_0x119eb7 + ox * Math.cos(this._rotation), _0x519d38 + ox * Math.sin(this._rotation));
    } else if (this.p.isUfo) {
      const size = this.p.isMini ? 0.6 : 1;
      const offset = 15 * size * (this.p.gravityFlipped ? -1 : 1);
      const rotation = this._rotation;

      this._streak.setPosition(
        _0x119eb7 - rx * offset * Math.sin(rotation),
        _0x519d38 + offset * Math.cos(rotation)
      );
    } else if (!flight) {
      this._streak.setPosition(_0x119eb7, _0x519d38);
    }
    this._streak._suppress = this.p.isWave;
    if (!this._hidden && (!this._scene._menuActive || this._scene._editorPlaytestActive) && (longTrail || (!this.p.isWave && (flight || (airborne && this._iconEffectBoostTrail) || this.p.isDashing)))) this._streak.start();
    else this._streak.stop();
    this._streak.update(_0x5af874);
    const _0x3d69d2 = this.p.isFlying || this.p.isUfo || this.p.isSwing;
    if (_0x3d69d2 && !this._flyParticleActive) {
      this._flyParticleEmitter.start();
      this._flyParticleActive = true;
    } else if (!_0x3d69d2 && this._flyParticleActive) {
      this._flyParticleEmitter.stop();
      this._flyParticleActive = false;
    }
    const _0x169e30 = (this.p.isFlying && this.p.upKeyDown) || (this.p.isUfo && this.p.isJumping) || this.p.isSwing;
    if (_0x169e30 && !this._flyParticle2Active) {
      this._flyParticle2Emitter.start();
      this._flyParticle2Active = true;
    } else if (!_0x169e30 && this._flyParticle2Active) {
      this._flyParticle2Emitter.stop();
      this._flyParticle2Active = false;
    }
    const _0x2e5643 = _0xc43238 + this._scene._getMirrorXOffset(_0x119eb7 - _0xc43238);
    this._shipDragEmitter.x = _0x2e5643;
    this._shipDragEmitter.particleY = this.p.gravityFlipped ? b(this.p.y) + _0x52b718 + 10 : b(this.p.y) + _0x52b718 + 30;
    const dragLeft = this.p.mirrored !== facingLeft;
    this._shipDragEmitter.setAngle(dragLeft ? {
      min: 245,
      max: 335
    } : {
      min: 205,
      max: 295
    });
    this._shipDragEmitter.gravityX = dragLeft ? 700 : -700;
    this._shipDragEmitter.setScale(1, 1);
    const _0x2ac9d0 = this.p.isFlying && this.p.onGround && (this.p.gravityFlipped ? this.p.onCeiling : !this.p.onCeiling) && (!this._platformerMode || this._hasPlatformerInput());
    if (_0x2ac9d0 && !this._shipDragActive) {
      this._shipDragEmitter.start();
      this._shipDragActive = true;
    } else if (!_0x2ac9d0 && this._shipDragActive) {
      this._shipDragEmitter.stop();
      this._shipDragActive = false;
    }
  }
  setHidden(hidden) {
    hidden = !!hidden;
    if (!!this._hidden === hidden) return;
    this._hidden = hidden;
    if (hidden) {
      this._applyHidden();
      return;
    }
    const p = this.p;
    if (p.isDead) return;
    this.setCubeVisible(!p.isBall && !p.isWave && !p.isSpider && !p.isRobot && !p.isSwing);
    this.setShipVisible(!!p.isFlying);
    this.setBirdVisible(!!p.isUfo);
    this.setBallVisible(!!p.isBall);
    this.setWaveVisible(!!p.isWave);
    this.setSpiderVisible(!!p.isSpider);
    this.setRobotVisible(!!p.isRobot);
    this.setSwingVisible(!!p.isSwing);
    if (p.isFlying || p.isUfo || p.isWave || p.isSwing) {
      this._streak.reset();
      this._streak.start();
    }
    if (p.isWave) {
      this._waveTrail.reset();
      this._waveTrail.start();
    }
  }
  _applyHidden() {
    this.setCubeVisible(false);
    this.setShipVisible(false);
    this.setBirdVisible(false);
    this.setSwingVisible(false);
    this.setBallVisible(false);
    this.setWaveVisible(false);
    this.setSpiderVisible(false);
    this.setRobotVisible(false);
    this.setSwingVisible(false);
    this._hideRobotJumpFlame?.();
    if (this._dashAnimationSprite) this._dashAnimationSprite.setVisible(false);
    if (this._spiderDashEffectSprite) this._spiderDashEffectSprite.setVisible(false);
    this._particleEmitter?.stop();
    this._particleActive = false;
    this._flyParticleEmitter?.stop();
    this._flyParticleActive = false;
    this._flyParticle2Emitter?.stop();
    this._flyParticle2Active = false;
    this._shipDragEmitter?.stop();
    this._shipDragActive = false;
    this._streak?.stop();
    this._streak?.reset();
    this._waveTrail?.stop();
    this._waveTrail?.reset();
  }
  _syncModeIcons() {
    if (this._hidden || this.p.isDead) return;
    const p = this.p;
    this.setCubeVisible(!p.isBall && !p.isWave && !p.isSpider && !p.isRobot && !p.isSwing);
    this.setShipVisible(!!p.isFlying);
    this.setBirdVisible(!!p.isUfo);
    this.setBallVisible(!!p.isBall);
    this.setWaveVisible(!!p.isWave);
    this.setSpiderVisible(!!p.isSpider);
    this.setRobotVisible(!!p.isRobot);
    this.setSwingVisible(!!p.isSwing);
  }
  setCubeVisible(_0x411813) {
    const isCustom = this._playerSpriteLayer && this._playerSpriteLayer.sprite._customCubeIcon;
    this._playerSpriteLayer.sprite.setVisible(_0x411813);
    if (this._playerGlowLayer) {
      this._playerGlowLayer.sprite.setVisible(_0x411813 && this._playerGlowLayer.sprite._glowEnabled);
    }
    if (this._playerOverlayLayer) {
      this._playerOverlayLayer.sprite.setVisible(isCustom ? false : _0x411813);
    }
    if (this._playerExtraLayer) {
      this._playerExtraLayer.sprite.setVisible(this._playerExtraLayer._hasIconFrame !== false && (isCustom ? false : _0x411813));
    }
  }
  setShipVisible(_0x1c5620) {
    if (!_0x1c5620) this._shipFireSprite?.setVisible(false);
    this._shipSpriteLayer.sprite.setVisible(_0x1c5620);
    if (this._shipGlowLayer) {
      this._shipGlowLayer.sprite.setVisible(_0x1c5620 && this._shipGlowLayer.sprite._glowEnabled);
    }
    if (this._shipOverlayLayer) {
      this._shipOverlayLayer.sprite.setVisible(_0x1c5620);
    }
    if (this._shipExtraLayer) {
      this._shipExtraLayer.sprite.setVisible(this._shipExtraLayer._hasIconFrame !== false && (_0x1c5620));
    }
  }
  setSwingVisible(_0x9b2d71) {
    for (const layer of (this._swingLayers || [])) {
      if (!layer?.sprite) continue;
      layer.sprite.setVisible(layer._hasIconFrame !== false && (layer.kind === "glow" ? _0x9b2d71 && !!window.iconGlowEnabled : _0x9b2d71));
    }
    if (!_0x9b2d71 && this._swingFires) {
      for (const fire of Object.values(this._swingFires)) fire.sprite.setVisible(false);
    }
  }
  setBirdVisible(v) {
    for (const layer of (this._birdLayers || [])) {
      if (layer === this._birdGlowLayer) {
        layer.sprite.setVisible(v && layer.sprite._glowEnabled);
      } else {
        layer.sprite.setVisible(v && (layer.kind !== "extra" || layer._hasIconFrame !== false));
      }
    }
  }
  setBallVisible(_0x5685cf) {
    if (this._ballSpriteLayer) {
      this._ballSpriteLayer.sprite.setVisible(_0x5685cf);
    }
    if (this._ballGlowLayer) {
      this._ballGlowLayer.sprite.setVisible(_0x5685cf && this._ballGlowLayer.sprite._glowEnabled);
    }
    if (this._ballOverlayLayer) {
      this._ballOverlayLayer.sprite.setVisible(_0x5685cf);
    }
    if (this._ballExtraLayer) {
      this._ballExtraLayer.sprite.setVisible(this._ballExtraLayer._hasIconFrame !== false && (_0x5685cf));
    }
  }
  setWaveVisible(_0x2d078b) {
    if (this._waveSpriteLayer) {
      this._waveSpriteLayer.sprite.setVisible(_0x2d078b);
    }
    if (this._waveOverlayLayer) {
      this._waveOverlayLayer.sprite.setVisible(_0x2d078b);
    }
    if (this._waveExtraLayer) {
      this._waveExtraLayer.sprite.setVisible(this._waveExtraLayer._hasIconFrame !== false && (_0x2d078b));
    }
    if (this._waveGlowLayer) {
      this._waveGlowLayer.sprite.setVisible(_0x2d078b && this._waveGlowLayer.sprite._glowEnabled);
    }
  }
  _refreshSwingIcon() {
    for (const layer of this._swingLayers || []) {
      const info = getAtlasFrame(this._scene, `${window.currentSwing}${layer.suffix}`);
      layer._hasIconFrame = !!info;
      if (info) layer.sprite.setTexture(info.atlas, info.frame);
      else layer.sprite.setVisible(false);
    }
    this._applyPlayerTints();
    const visible = this._swingLayers?.some(layer => layer.kind === "base" && layer.sprite.visible);
    this.setSwingVisible(!!visible && this.p.isSwing && !this.p.isDead && !this._hidden);
  }
  _syncShipFire(dt) {
    const ship = this._shipSpriteLayer?.sprite;
    const id = window.currentShipFire || 1;
    if (id !== this._shipFireID) {
      this._shipFireID = id;
      this._shipFireTime = 0;
      this._shipFireMaxHeight = 0;
      this._shipFireFrames = window.iconEffectTextureNames("fire", id);
      window.loadIconEffectTextures(this._scene, "fire", id);
    }
    const names = this._shipFireFrames || [];
    if (id === 1 || !this.p.isFlying || this.p.isJetpack || this.p.isDead || this._hidden || window.enableLDM || !ship?.visible || !names.length || !names.every(name => this._scene.textures.exists(name))) {
      this._shipFireSprite?.setVisible(false);
      this._shipFireTime = 0;
      return;
    }
    this._shipFireTime += Math.max(0, dt || 0);
    const frame = names[Math.floor(this._shipFireTime * 24) % names.length];
    if (!this._shipFireSprite || !this._shipFireSprite.scene) {
      this._shipFireSprite = this._scene.add.image(0, 0, frame).setOrigin(0.5, 1)
        .setScrollFactor(ship.scrollFactorX, ship.scrollFactorY).setDepth(ship.depth - 0.2);
    }
    const flame = this._shipFireSprite;
    flame.setTexture(frame);
    const mini = this.p.isMini ? 0.6 : 1;
    const mirror = this.p.mirrored ? -1 : 1;
    const gravity = this.p.gravityFlipped ? -1 : 1;
    const angle = ship.rotation;
    const ox = -24 * mini * mirror, oy = 8 * mini * gravity;
    flame.setPosition(ship.x + ox * Math.cos(angle) - oy * Math.sin(angle), ship.y + ox * Math.sin(angle) + oy * Math.cos(angle));
    flame.setRotation(angle - Math.PI / 2 * mirror);
    if (!this._shipFireMaxHeight) {
      this._shipFireMaxHeight = Math.max(1, ...names.map(name => this._scene.textures.getFrame(name).height));
    }
    const scale = 63 * mini / this._shipFireMaxHeight;
    const maxSpeed = 16 * (this.p.isMini ? 1.176470588 : 1);
    const speedRatio = Math.min(1, Math.abs(Number(this.p.yVelocity) || 0) / maxSpeed);
    flame.setScale(scale, scale * 0.8 * (1 + 0.5 * speedRatio)).setFlipX(gravity < 0).setVisible(true);
    const zoom = this._scene._editorPlaytestActive ? (this._scene._editorZoom || 1) : 1;
    if (zoom !== 1 && Number.isFinite(this._lastScreenX) && Number.isFinite(this._lastScreenY)) {
      flame.setPosition(this._lastScreenX + (flame.x - this._lastScreenX) * zoom,
        this._lastScreenY + (flame.y - this._lastScreenY) * zoom);
      flame.setScale(flame.scaleX * zoom, flame.scaleY * zoom);
    }
  }
  _syncSwingFlames(x, y, dt) {
    const flames = this._swingFlames || [];
    const visible = this.p.isSwing && !this.p.isDead && !this._hidden && !window.enableLDM && this._swingLayers.some(layer => layer.kind === "base" && layer.sprite.visible);

    const size = this.p.isMini ? 0.6 : 1;
    const angle = this.p.mirrored ? -this._rotation : this._rotation;
    const mirror = this.p.mirrored ? -1 : 1;
    const growDuration = 0.2;
    const shrinkDuration = 0.5;

    this._swingFlameTime = (this._swingFlameTime || 0) + dt;

    flames.forEach((flame, i) => {
      const active = i === 0 || (i === 1 ? !this.p.gravityFlipped : this.p.gravityFlipped);
      const target = active ? 1 : 0;

      if (!visible) {
        flame._growth = target;
        flame.setVisible(false);
        return;
      }

      if (flame._growth === undefined) {
        flame._growth = target;
      }

      if (flame._growth < target) {
        flame._growth = Math.min(target, flame._growth + dt / growDuration);
      } else {
        flame._growth = Math.max(target, flame._growth - dt / shrinkDuration);
      }

      const t = flame._growth;
      const growth = t * t * (3 - 2 * t);

      const ox = (i === 0 ? -33 : -28) * size * mirror * growth;
      const oy = (i === 0 ? 0 : i === 1 ? -23 : 23) * size * growth;

      flame.setPosition(
        x + ox * Math.cos(angle) - oy * Math.sin(angle),
        y + ox * Math.sin(angle) + oy * Math.cos(angle)
      );

      flame.setRotation(angle + (
        i === 0 ? Math.PI / 2 * mirror :
        i === 1 ? Math.PI - Math.PI / 4 * mirror :
        Math.PI / 4 * mirror
      ));

      flame.setScale(
        size * 0.825 * growth,
        size * (0.975 + 0.195 * Math.sin(this._swingFlameTime * (65 / 1.5) + i)) * growth
      );

      flame.setAlpha(0.9).setVisible(growth > 0);
    });
  }
  setSpiderVisible(v) {
    for (const layer of (this._spiderLayers || [])) {
      if (!layer?.sprite) continue;
      if (layer.kind === "glow") {
        layer.sprite.setVisible(v && !!layer.sprite._glowEnabled);
      } else {
        layer.sprite.setVisible(v);
      }
    }
  }
  setRobotVisible(v) {
    for (const layer of (this._robotLayers || [])) {
      if (!layer?.sprite) continue;
      if (layer.kind === "glow") {
        layer.sprite.setVisible(v && !!layer.sprite._glowEnabled);
      } else {
        layer.sprite.setVisible(v);
      }
    }
    if (!v) {
      this._hideRobotJumpFlame();
    }
  }
  _primeRobotAnimationFrame(dt = 1 / 30) {
    if (!this.p.isRobot || this.p.isDead || !this._robotLayers?.length) return;
    const screenX = Number.isFinite(this._lastScreenX) ? this._lastScreenX : centerX;
    const screenY = Number.isFinite(this._lastScreenY) ? this._lastScreenY : b(this.p.y) + (this._scene?._cameraY || 0);
    const frameKey = this._selectRobotFrameKey(dt);
    const applied = this._applyRobotFrame(frameKey, screenX, screenY, dt);
    if (!applied) {
      const miniScale = this.p.isMini ? 0.6 : 1;
      for (const layer of (this._robotLayers || [])) {
        if (!layer?.sprite) continue;
        layer.sprite.x = screenX;
        layer.sprite.y = screenY;
        layer.sprite.rotation = this.p.mirrored ? -this._rotation : this._rotation;
        layer.sprite.scaleX = this.p.mirrored ? -miniScale : miniScale;
        layer.sprite.scaleY = this.p.gravityFlipped ? -miniScale : miniScale;
      }
    }
    this.setRobotVisible(true);
  }
  _primeSpiderAnimationFrame(dt = 1 / 30) {
    if (!this.p.isSpider || this.p.isDead || !this._spiderLayers?.length) return;
    const screenX = Number.isFinite(this._lastScreenX) ? this._lastScreenX : centerX;
    const screenY = Number.isFinite(this._lastScreenY) ? this._lastScreenY : b(this.p.y) + (this._scene?._cameraY || 0);
    const frameKey = this._selectSpiderFrameKey(dt);
    const applied = this._applySpiderFrame(frameKey, screenX, screenY, dt);
    if (!applied) {
      const miniScale = this.p.isMini ? 0.6 : 1;
      for (const layer of (this._spiderLayers || [])) {
        if (!layer?.sprite) continue;
        layer.sprite.x = screenX;
        layer.sprite.y = screenY;
        layer.sprite.rotation = this.p.mirrored ? -this._rotation : this._rotation;
        layer.sprite.scaleX = this.p.mirrored ? -miniScale : miniScale;
        layer.sprite.scaleY = this.p.gravityFlipped ? -miniScale : miniScale;
      }
    }
    this.setSpiderVisible(true);
  }
  syncSprites(cameraX, cameraY, _0x3afedf, mirrorOffset) {
    const result = this._syncSpritesInner(cameraX, cameraY, _0x3afedf, mirrorOffset);
    const level = this._scene?._level;
    this._applyPlatformerSquash();
    if ((level?.direction < 0) !== !!(this._platformerMode && this._platformerFacingLeft)) this._reflectReversedSprites();
    if (level?.gameplaySideways) this._reflectSidewaysSprites();
    return result;
  }
  _framedSprites() {
    const sprites = (this._allLayers || []).map(layer => layer?.sprite);
    if (this._swingFires) for (const fire of Object.values(this._swingFires)) sprites.push(fire.sprite);
    if (this._robotJumpFlameSprite) sprites.push(this._robotJumpFlameSprite);
    return sprites;
  }
  _reflectReversedSprites() {
    const px = this._lastScreenX;
    if (!Number.isFinite(px)) return;
    for (const sprite of this._framedSprites()) {
      if (!sprite || !sprite.visible) continue;
      sprite.x = 2 * px - sprite.x;
      sprite.rotation = -sprite.rotation;
      sprite.scaleX = -sprite.scaleX;
    }
  }
  _isPlatformerMoving() {
    const scene = this._scene;
    const input = scene?._readPlatformerInput?.();
    return !!(input?.left || input?.right || (scene?._plat && scene._plat.vx !== 0));
  }
  _animatePlatformerJump() {
    const p = this.p;
    if (this._isPlatformerMoving() || p.isFlying || p.isUfo || p.isWave || p.isSwing || p.isBall || p.isRobot || p.isSpider) return;
    const a = Math.abs(Math.trunc(this._rotation * 180 / Math.PI)) % 360;
    const side = (a >= 46 && a <= 134) || (a >= 226 && a <= 314);
    const g = p.gravityScale > 0 ? p.gravityScale : 1;
    const steps = side ? [[0.1 / g, 1.35, 0.8], [0.25 / g, 0.9, 1.1], [0.15 / g, 1, 1]] : [[0.1 / g, 0.8, 1.35], [0.25 / g, 1.1, 0.9], [0.15 / g, 1, 1]];
    this._startPlatformerSquash(steps, false);
  }
  _startPlatformerSquash(steps, exiting) {
    const cur = this._platSquash;
    const sx = cur ? cur.sx : 1;
    const sy = cur ? cur.sy : 1;
    this._platSquash = { steps, i: 0, t: 0, fromX: sx, fromY: sy, sx, sy, exiting, last: performance.now() };
  }
  _applyPlatformerSquash() {
    const s = this._platSquash;
    if (!s) return;
    if (!this._platformerMode || this.p.isDead) {
      this._platSquash = null;
      return;
    }
    if (!s.exiting && this._isPlatformerMoving()) {
      this._startPlatformerSquash([[0.1, 1, 1]], true);
      return this._applyPlatformerSquash();
    }
    const now = performance.now();
    const warp = this._scene?._level?.timeWarp || 1;
    s.t += Math.min(0.1, Math.max(0, (now - s.last) / 1000)) * warp;
    s.last = now;
    while (s.i < s.steps.length && s.t >= s.steps[s.i][0]) {
      s.t -= s.steps[s.i][0];
      s.fromX = s.steps[s.i][1];
      s.fromY = s.steps[s.i][2];
      s.i++;
    }
    if (s.i >= s.steps.length) {
      this._platSquash = null;
      return;
    }
    const [dur, tx, ty] = s.steps[s.i];
    let k = dur > 0 ? s.t / dur : 1;
    k = k < 0.5 ? 0.5 * Math.pow(k * 2, 2) : 1 - 0.5 * Math.pow((1 - k) * 2, 2);
    s.sx = s.fromX + (tx - s.fromX) * k;
    s.sy = s.fromY + (ty - s.fromY) * k;
    const px = this._lastScreenX;
    const py = this._lastScreenY;
    for (const sprite of this._framedSprites()) {
      if (!sprite || !sprite.visible) continue;
      sprite.scaleX *= s.sx;
      sprite.scaleY *= s.sy;
      if (Number.isFinite(px) && Number.isFinite(py)) {
        const dx = sprite.x - px, dy = sprite.y - py;
        const c = Math.cos(sprite.rotation), si = Math.sin(sprite.rotation);
        const lx = (dx * c + dy * si) * s.sx, ly = (-dx * si + dy * c) * s.sy;
        sprite.x = px + lx * c - ly * si;
        sprite.y = py + lx * si + ly * c;
      }
    }
  }
  _platformerSolidHit(gameObj, x, y, lastY, left, right, top, bottom, size, landBot, landTop) {
    const flipped = !!this.p.gravityFlipped;
    const eps = 0.5;
    if (!(x + size > left && x - size < right && y + size > top + eps && y - size < bottom - eps)) return null;
    const lands = flipped ? landTop : landBot;
    if (lands) return null;
    const flier = this.p.isFlying || this.p.isWave || this.p.isSwing || this.p.isUfo;
    const headHit = flipped ? landBot : landTop;
    if (!headHit && Math.min(y + size, bottom) - Math.max(y - size, top) <= 10) return "skip";
    if (headHit) {
      if (flier) return null;
      if (!flipped && this.p.yVelocity > 0) {
        this.p.y = top - size;
        this.p.yVelocity = 0;
      } else if (flipped && this.p.yVelocity < 0) {
        this.p.y = bottom + size;
        this.p.yVelocity = 0;
      }
      return "skip";
    }
    const nx = x < (left + right) / 2 ? left - size : right + size;
    this._platformerPushX = (this._platformerPushX || 0) + (nx - x);
    return nx;
  }
  _reflectSidewaysSprites() {
    const px = this._lastScreenX;
    const py = this._lastScreenY;
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;
    const sprites = this._framedSprites();
    for (const sprite of sprites) {
      if (!sprite || !sprite.visible) continue;
      const dx = sprite.x - px;
      const dy = sprite.y - py;
      sprite.x = px - dy;
      sprite.y = py - dx;
      sprite.rotation = Math.PI / 2 - sprite.rotation;
      sprite.scaleX = -sprite.scaleX;
    }
  }
  _syncSpritesInner(cameraX, cameraY, _0x3afedf, mirrorOffset) {
    if (this._endAnimating) {
      return;
    }
    this._defaultMiniIcon();
    const _0x7f0705 = mirrorOffset !== undefined ? mirrorOffset : centerX;
    const _0x1a433c = b(this.p.y) + cameraY;
    const playerRotation = this._rotation;
    this._lastCameraX = cameraX;
    this._lastCameraY = cameraY;
    this._lastScreenX = _0x7f0705;
    this._lastScreenY = _0x1a433c;
    this._aboveContainer.x = -cameraX;
    this._aboveContainer.y = cameraY;
if (this.p.isFlying || this.p.isUfo || this.p.isSwing) {
      const _miniS = this.p.isMini ? 0.6 : 1;
      const _0x3904f8 = this.p.isUfo ? (this.p.gravityFlipped ? -10 : 10) * _miniS : 10;
      const playerOffset = (this.p.gravityFlipped ? -10 : 10) * _miniS;
      const cosRotation = Math.cos(playerRotation);
      const sinRotation = Math.sin(playerRotation);
	    const mirrored = this.p.mirrored ? -1 : 1;
      const _0x1b1d28 = -_0x3904f8 * sinRotation * mirrored;
      const _0x185f91 = _0x3904f8 * cosRotation; 
      const shipXOffset = _0x1b1d28;
      const shipYOffset = _0x185f91;
      const _0x562424 = playerOffset * sinRotation * mirrored;
      const _0x3011c9 = -playerOffset * cosRotation;
      const _ufoMode = this.p.isUfo && !this.p.isFlying;
      this._syncJetpack();
      if (this.p.isFlying) {
        for (const layer of this._shipLayers) {
          if (layer) {
            const _miniS = this.p.isMini ? 0.6 : 1;
            layer.sprite.x = this.p.isJetpack ? _0x7f0705 : _0x7f0705 + shipXOffset;
            layer.sprite.y = this.p.isJetpack ? _0x1a433c : _0x1a433c + shipYOffset + (this.p.gravityFlipped ? (-20 * _miniS) : 0);
            layer.sprite.rotation = this.p.mirrored ? -playerRotation : playerRotation;
            layer.sprite.scaleY = this.p.gravityFlipped ? -_miniS : _miniS;
            layer.sprite.scaleX = this.p.mirrored ? -_miniS : _miniS;
          }
        }
      }
      if (this.p.isSwing) {
        this.setCubeVisible(false);
        for (const layer of this._swingLayers) {
          if (layer) {
            layer.sprite.x = _0x7f0705;
            layer.sprite.y = _0x1a433c;
            layer.sprite.rotation = this.p.mirrored ? -playerRotation : playerRotation;
            layer.sprite.scaleY = _miniS;
            layer.sprite.scaleX = this.p.mirrored ? -_miniS : _miniS;
          }
        }
        this._syncSwingFire(_0x3afedf || 0, _0x7f0705, _0x1a433c, this.p.mirrored ? -playerRotation : playerRotation);
      }
	if (this.p.isUfo && !this.p.isDead) {
        for (const layer of this._birdLayers) {
          if (layer) {
            layer.sprite.setVisible(layer === this._birdGlowLayer
              ? layer.sprite._glowEnabled
              : layer.kind !== "extra" || layer._hasIconFrame !== false);
            layer.sprite.x = _0x7f0705 + _0x1b1d28;
            layer.sprite.y = _0x1a433c + _0x185f91 + (this.p.gravityFlipped ? -5 : 5) * _miniS;
            layer.sprite.rotation = this.p.mirrored ? -playerRotation : playerRotation;
            layer.sprite.scaleY = this.p.gravityFlipped ? -_miniS : _miniS;
            layer.sprite.scaleX = this.p.mirrored ? -_miniS : _miniS;
          }
        }
      }
      
      for (const playerLayerItem of this._playerLayers) {
        if (playerLayerItem) {
          const _miniS = this.p.isMini ? 0.6 : 1;
          if (this.p.isJetpack) {
            const jetX = 12 * _miniS;
            const jetY = (this.p.gravityFlipped ? 8 : -8) * _miniS;
            playerLayerItem.sprite.x = _0x7f0705 + (jetX * cosRotation - jetY * sinRotation) * mirrored;
            playerLayerItem.sprite.y = _0x1a433c + jetX * sinRotation + jetY * cosRotation;
          } else if (this.p.isFlying) {
            const cubeSide = this.p.gravityFlipped ? -1 : 1;
            playerLayerItem.sprite.x = _0x7f0705 + shipXOffset + cubeSide * 20 * _miniS * sinRotation * mirrored;
            playerLayerItem.sprite.y = _0x1a433c + shipYOffset + (this.p.gravityFlipped ? (-20 * _miniS) : 0) - cubeSide * 20 * _miniS * cosRotation;
          } else {
          playerLayerItem.sprite.x = _0x7f0705 + _0x562424;
            playerLayerItem.sprite.y = _0x1a433c + _0x3011c9;
          }
          playerLayerItem.sprite.rotation = this.p.mirrored ? -playerRotation : playerRotation;
          const _shipCubeS = _miniS * (this.p.isJetpack ? 0.6 : 0.55);
          playerLayerItem.sprite.scaleY = this.p.gravityFlipped ? -_shipCubeS : _shipCubeS;
          playerLayerItem.sprite.scaleX = this.p.mirrored ? -_shipCubeS : _shipCubeS;
        }
      }
      if (_ufoMode) {
        const _ufoX = this._scene?._playerWorldX ?? 0;
        const _ufoLast = this._ufoLastPos || (this._ufoLastPos = { x: _ufoX, y: this.p.y });
        const _ufoDx = _ufoX - _ufoLast.x;
        const _ufoDy = this.p.y - _ufoLast.y;
        if (_ufoDx * _ufoDx + _ufoDy * _ufoDy >= 4.8) {
          let _ufoAim = 0.4 * Math.atan2(_ufoDy, Math.abs(_ufoDx));
          _ufoAim = this.p.gravityFlipped ? Math.min(_ufoAim, 0.1) : Math.max(_ufoAim, -0.1);
          this._ufoTiltTarget = _ufoAim;
          _ufoLast.x = _ufoX;
          _ufoLast.y = this.p.y;
        }
        const _platUfo = !!this._platformerMode;
        if (_platUfo && (this.p.onGround || Math.abs(this._scene?._plat?.vx || 0) <= 0.5)) this._ufoTiltTarget = 0;
        const _ufotilt = this._ufoTiltTarget || 0;
        const targetuforotation = this.p.mirrored ? -_ufotilt : _ufotilt;
        if (!Number.isFinite(this._uforotation)) this._uforotation = targetuforotation;
        if (this._onSlopeAngle !== null && this._onSlopeAngle !== undefined) {
          const _ufoSlopeTarget = this.p.mirrored ? -this._onSlopeAngle : this._onSlopeAngle;
          const _ufoGdSpeed = playerSpeed === SpeedPortal.HALF ? 0.7
            : playerSpeed === SpeedPortal.TWO_TIMES ? 1.1
            : playerSpeed === SpeedPortal.THREE_TIMES ? 1.3
            : playerSpeed === SpeedPortal.FOUR_TIMES ? 1.6 : 0.9;
          const _ufoFrames = (_0x3afedf || 0) * 60;
          const _ufoSlopeMix = Math.min(1, _ufoGdSpeed * 0.175 * _ufoFrames);
          this._uforotation += (_ufoSlopeTarget - this._uforotation) * _ufoSlopeMix;
        } else {
          const rotationmix = 1 - Math.pow(_platUfo ? 0.93 : 0.85, Math.max(0, (_0x3afedf || 0) * 60));
          this._uforotation += (targetuforotation - this._uforotation) * rotationmix;
          if (!_platUfo) this._uforotation = Math.max(-0.11, Math.min(3, this._uforotation));
        }
        const uforotation = this._uforotation;
        const currentRotation = this.p.mirrored ? -playerRotation : playerRotation;
        const birdX = _0x7f0705 + _0x1b1d28;
        const birdY = _0x1a433c + _0x185f91 + (this.p.gravityFlipped ? -5 : 5) * _miniS;
        const cubeX = _0x7f0705 + _0x562424;
        const cubeY = _0x1a433c + _0x3011c9;
        const offsetX = cubeX - birdX;
        const offsetY = cubeY - birdY;
        const rotationDelta = uforotation - currentRotation;
        const cosDelta = Math.cos(rotationDelta);
        const sinDelta = Math.sin(rotationDelta);
        const attachedCubeX = birdX + offsetX * cosDelta - offsetY * sinDelta;
        const attachedCubeY = birdY + offsetX * sinDelta + offsetY * cosDelta;
        for (const layer of this._birdLayers) {
          if (layer) {
            layer.sprite.rotation = uforotation;
          }
        }
		  for (const playerLayerItem of this._playerLayers) {
          if (playerLayerItem) {
            playerLayerItem.sprite.x = attachedCubeX;
            playerLayerItem.sprite.y = attachedCubeY;
            playerLayerItem.sprite.rotation = uforotation;
          }
        }
      }
    } else {
      for (const layer of this._spiderLayers) {
        if (layer) {
          layer.sprite.setVisible(false);
        }
      }
      
      for (const playerLayer of this._allLayers) {
        if (playerLayer && !this._swingLayers.includes(playerLayer)) {
            playerLayer.sprite.x = _0x7f0705;
            playerLayer.sprite.y = _0x1a433c;
            const isBallLayer = this._ballLayers.includes(playerLayer);
            const isSwingLayer = this._swingLayers.includes(playerLayer);
            playerLayer.sprite.rotation = isBallLayer ? playerRotation : (this.p.mirrored ? -playerRotation : playerRotation);
            let _miniS = this.p.isMini ? 0.6 : 1;
            if (this.p.isWave && this._waveLayers.includes(playerLayer)) {
              _miniS *= 0.94; //fix wave size
            }
            playerLayer.sprite.scaleY = (isBallLayer || isSwingLayer) ? _miniS : (this.p.gravityFlipped ? -_miniS : _miniS);
            playerLayer.sprite.scaleX = (this.p.mirrored ? -_miniS : _miniS);
        }
      }
      for (const layer of this._spiderLayers) {
        if (layer) {
          layer.sprite.setVisible(false);
        }
      }
      
      for (const playerLayer of this._allLayers) {
        if (playerLayer && !this._swingLayers.includes(playerLayer)) {
            playerLayer.sprite.x = _0x7f0705;
            playerLayer.sprite.y = _0x1a433c;
            const isBallLayer = this._ballLayers.includes(playerLayer);
            const isSwingLayer = this._swingLayers.includes(playerLayer);
            playerLayer.sprite.rotation = isBallLayer ? playerRotation : (this.p.mirrored ? -playerRotation : playerRotation);
            let _miniS = this.p.isMini ? 0.6 : 1;
            if (this.p.isWave && this._waveLayers.includes(playerLayer)) {
              _miniS *= 0.94; //fix wave size
            }
            playerLayer.sprite.scaleY = (isBallLayer || isSwingLayer) ? _miniS : (this.p.gravityFlipped ? -_miniS : _miniS);
            playerLayer.sprite.scaleX = (this.p.mirrored ? -_miniS : _miniS);
        }
      }
    }
    if (this.p.isWave && this._waveSpriteLayer) {
      const _0x3f036a = this.p.mirrored ? 1 : -1;
      this._waveSpriteLayer.sprite.x += 1.5 * _0x3f036a;
      this._waveSpriteLayer.sprite.y -= 1;
    }
    if (this.p.isSpider && !this.p.isDead) {
      this.setCubeVisible(false);
      this.setBallVisible(false);
      this.setShipVisible(false);
      this.setWaveVisible(false);
      this.setBirdVisible(false);
      this.setSwingVisible(false);
      this.setRobotVisible(false);
      this._syncSpiderAnimation(_0x7f0705, _0x1a433c, _0x3afedf);
    } else {
      this.setSpiderVisible(false);
    }
    if (this.p.isRobot && !this.p.isDead) {
      this.setCubeVisible(false);
      this.setBallVisible(false);
      this.setShipVisible(false);
      this.setWaveVisible(false);
      this.setBirdVisible(false);
      this.setSwingVisible(false);
      this.setSpiderVisible(false);
      this._syncRobotAnimation(_0x7f0705, _0x1a433c, _0x3afedf);
      this._updateRobotJumpFlame(_0x3afedf);
    } else {
      this.setRobotVisible(false);
      this._hideRobotJumpFlame();
    }
    this._syncSwingFlames(_0x7f0705, _0x1a433c, _0x3afedf);
    this._syncShipFire(_0x3afedf);
    this._updateSpiderTeleportEffects(_0x3afedf);
    this._updateParticles(cameraX, cameraY, _0x3afedf);
    this._updateDashFlash(_0x3afedf);
    this._updateDashAnimation(_0x3afedf * 1000);
    if (this._hidden) this._applyHidden();
    if (this._dashAnimationSprite && this._dashAnimationSprite.visible) {
      this._dashAnimationSprite.x = _0x7f0705;
      this._dashAnimationSprite.y = _0x1a433c;
      const _miniS = this.p.isMini ? 0.6 : 1;
      this._dashAnimationSprite.scaleY = this.p.gravityFlipped ? -_miniS : _miniS;
      this._dashAnimationSprite.scaleX = _miniS;
      const _dashFwd = this._platDash ? Math.abs(this._platDash.vx) * 2 / d : typeof playerSpeed === "number" ? playerSpeed : 11.540004;
      this._dashAnimationSprite.rotation = Math.atan2(-(this.p.dashYVelocity || 0), _dashFwd);
      if (this._platformerLeft()) {
        this._dashAnimationSprite.scaleX *= -1;
        this._dashAnimationSprite.rotation *= -1;
      }
    }

    if (!this._scene._slideIn){
      if (window.showHitboxes || this.p.isDead && window.hitboxesOnDeath) {
        this.drawHitboxes(this._hitboxGraphics, cameraX, cameraY);
      } else if (this._hitboxGraphics) {
        this._hitboxGraphics.clear();
      }
    }
  }
  _setGamemodeFlyBounds(...args) {
    if (this._scene?._isDual) return;
    this._gameLayer.setFlyMode(...args);
  }
  _enterFreeModeCamera(portal) {
    this._setGamemodeFlyBounds(false, 0);
    if (this._scene?._isDual) return;
    const layer = this._gameLayer;
    layer.freeModeCamera = true;
    if (portal.cameraSettings) {
      layer.freeCamEasing = portal.cameraSettings.easing;
      layer.freeCamPadding = portal.cameraSettings.padding;
    }
  }
  enterShipMode(_0xeb37c6 = null, fromCheckpoint = false) {
    if (this.p.isFlying) {
      return;
    }
    this.exitSwingMode();
    this.exitSpiderMode();
    this.exitRobotMode();
    this.exitBallMode();
    this.exitWaveMode();
    this.exitSwingMode();
    this.p.isFlying = true;
    this._scene.toggleGlitter(true);
    if (!fromCheckpoint){ // dont mess with y velocity if ur loading a checkpoint
      this.p.yVelocity *= 0.5;
    }
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this._particleEmitter.stop();
    this._particleActive = false;
    this._flyParticle2Active = false;
    this._streak.resetForModeChange();
    this._streak.start();
    this.setWaveVisible(false);
    this.setShipVisible(true);
    for (const layer of this._playerLayers) {
      if (layer) {
        layer.sprite.setScale(0.55);
      }
    }
    let spawnY = this.p.y;
    if (_0xeb37c6) {
      spawnY = _0xeb37c6.portalY !== undefined ? _0xeb37c6.portalY : _0xeb37c6.y;
    }
    this._syncModeIcons();
    if (_0xeb37c6?.freeMode) this._enterFreeModeCamera(_0xeb37c6);
    else this._setGamemodeFlyBounds(true, spawnY, f, false);
  }
  applyShakeOffset(ox, oy) {
    for (const layer of this._allLayers) {
      if (layer?.sprite) {
        layer.sprite.x += ox;
        layer.sprite.y += oy;
      }
    }
    this._aboveContainer.x += ox;
    this._aboveContainer.y += oy;
    if (this._dashAnimationSprite?.visible) {
      this._dashAnimationSprite.x += ox;
      this._dashAnimationSprite.y += oy;
    }
    if (this._shipFireSprite?.visible) {
      this._shipFireSprite.x += ox;
      this._shipFireSprite.y += oy;
    }
    if (this._robotJumpFlameSprite?.visible) {
      this._robotJumpFlameSprite.x += ox;
      this._robotJumpFlameSprite.y += oy;
    }
  }
  exitShipMode() {
    if (this.p.isFlying) {
      this.p.isFlying = false;
      this._scene.toggleGlitter(false);
      this.p.yVelocity *= 0.5;
      this.p.onGround = false;
      this.p.canJump = false;
      this.p.isJumping = false;
      this.stopRotation();
      this._rotation = 0;
      this._flyParticleEmitter.stop();
      this._flyParticleActive = false;
      this._flyParticle2Emitter.stop();
      this._flyParticle2Active = false;
      this._shipDragEmitter.stop();
      this._shipDragActive = false;
      this._particleActive = false;
      if (!this._streak._long) this._streak.stop();
      this._streak.resetForModeChange();
      this.setShipVisible(false);
      this.setCubeVisible(!this.p.isBall && !this.p.isWave);
      this.setBallVisible(this.p.isBall);
      this.setWaveVisible(this.p.isWave);
      this.setSpiderVisible(false);
      for (const layer of this._playerLayers) {
        if (layer) {
          layer.sprite.setScale(1);
        }
      }
      this._syncModeIcons();
      this._setGamemodeFlyBounds(false, 0);
    }
  }
  enterSwingMode(_0x8a1c4e = null, fromCheckpoint = false) {
    if (this.p.isSwing) return;
    this.exitShipMode();
    this.exitBallMode();
    this.exitWaveMode();
    this.exitUfoMode();
    this.exitSpiderMode();
    this.exitRobotMode();
    this.p.isSwing = true;
    if (!fromCheckpoint) this.p.yVelocity *= 0.5;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this._particleEmitter.stop();
    this._streak.reset();
    this._streak.start();
    this.setBallVisible(false);
    this.setShipVisible(false);
    this.setWaveVisible(false);
    this.setBirdVisible(false);
    this.setSpiderVisible(false);
    this.setRobotVisible(false);
    this.setSwingVisible(true);
    this.setCubeVisible(false);
    this._startSwingFires();
    let spawnY = this.p.y;
    if (_0x8a1c4e) {
      spawnY = _0x8a1c4e.portalY !== undefined ? _0x8a1c4e.portalY : _0x8a1c4e.y;
    }
    if (_0x8a1c4e?.freeMode) this._enterFreeModeCamera(_0x8a1c4e);
    else this._setGamemodeFlyBounds(true, spawnY, f, false);
  }
  exitSwingMode() {
    if (!this.p.isSwing) return;
    this.p.isSwing = false;
    this.p.yVelocity *= 0.5;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this._streak.stop();
    this._streak.reset();
    this.setSwingVisible(false);
    this.setCubeVisible(!this.p.isBall && !this.p.isWave);
    this.setBallVisible(this.p.isBall);
    this.setWaveVisible(this.p.isWave);
    this._setGamemodeFlyBounds(false, 0);
  }
  enterBallMode(_0x36bb3d = null) {
    if (this.p.isBall) {
      return;
    }
    this.exitSwingMode();
    this.exitSpiderMode();
    this.exitRobotMode();
    this.exitWaveMode();
    this.exitSwingMode();
    this.p.isBall = true;
    this.p.ballShouldRotate = false;
    this.p.ballRotateOpposite = false;
    this.p.ballNormalRotate = 0.86;
    this.p.ballHitPad = false;
    this.p.ballRotation2 = 0.86;
    this.p.ballrollspeed = null;
    this.p.ballWasOnSurface = false;
    this.p.ballFallSlowdownFrames = 0;
    this.p.ballFallSpeed = null;
    this.p.ballRollSpeedChangedTick = undefined;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this.setCubeVisible(false);
    this.setWaveVisible(false);
    this.setBallVisible(true);
    let _0x18df19 = this.p.y;
    if (_0x36bb3d) {
      _0x18df19 = _0x36bb3d.portalY !== undefined ? _0x36bb3d.portalY : _0x36bb3d.y;
    }
    this._syncModeIcons();
    if (_0x36bb3d?.freeMode) this._enterFreeModeCamera(_0x36bb3d);
    else this._setGamemodeFlyBounds(true, _0x18df19, f - a * 2, false);
  }
  exitBallMode() {
    if (!this.p.isBall) {
      return;
    }
    this.p.isBall = false;
    this.p.ballShouldRotate = false;
    this.p.ballRotateOpposite = false;
    this.p.ballNormalRotate = 0.86;
    this.p.ballHitPad = false;
    this.p.ballRotation2 = 0.86;
    this.p.ballrollspeed = null;
    this.p.ballWasOnSurface = false;
    this.p.ballFallSlowdownFrames = 0;
    this.p.ballFallSpeed = null;
    this.p.ballRollSpeedChangedTick = undefined;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this.setBallVisible(false);
    this.setWaveVisible(false);
    this.setCubeVisible(true);
    this._syncModeIcons();
    this._setGamemodeFlyBounds(false, 0);
  }
  enterWaveMode(_0x5a10cc = null) {
    if (this.p.isWave) {
      return;
    }
    this.exitSwingMode();
    this.exitSpiderMode();
    this.exitRobotMode();
    this.exitShipMode();
    this.exitBallMode();
    this.exitSwingMode();
    this.p.isWave = true;
    this.p.yVelocity = 0;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this._streak.resetForModeChange();
    this._streak.start();
    this._waveTrail.reset();
    this._waveTrail.start();
    this.setCubeVisible(false);
    this.setBallVisible(false);
    this.setShipVisible(false);
    this.setWaveVisible(true);
    let _0x38b484 = this.p.y;
    if (_0x5a10cc) {
      _0x38b484 = _0x5a10cc.portalY !== undefined ? _0x5a10cc.portalY : _0x5a10cc.y;
    }
    this._syncModeIcons();
    if (_0x5a10cc?.freeMode) this._enterFreeModeCamera(_0x5a10cc);
    else this._setGamemodeFlyBounds(true, _0x38b484, f, false);
  }
  exitWaveMode() {
    if (!this.p.isWave) {
      return;
    }
    this.p.isWave = false;
    this.p.yVelocity = 0;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    if (!this._streak._long) this._streak.stop();
    this._streak.resetForModeChange();
    this._waveTrail.stop();
    this._waveTrail.reset();
    this._hitboxTrail = [];
    this.setWaveVisible(false);
    this.setCubeVisible(!this.p.isBall && !this.p.isFlying);
    this.setBallVisible(this.p.isBall);
    this.setShipVisible(this.p.isFlying);
    this.setSpiderVisible(false);
    this._syncModeIcons();
    this._setGamemodeFlyBounds(false, 0);
  }
  enterSpiderMode(portal = null) {
    if (this.p.isSpider) return;
    this.exitSwingMode();
    const enteredFromPortal = !!portal;
    const portalYVelocity = enteredFromPortal ? this.p.yVelocity : null;
    this.exitShipMode();
    this.exitRobotMode();
    this.exitBallMode();
    this.exitWaveMode();
    this.exitSwingMode();
    const savedPortalYVelocity = Number.isFinite(portalYVelocity) ? portalYVelocity : null;
    this.p.isSpider = true;
    if (!enteredFromPortal) this.p.yVelocity = 0;
    this.p.onGround = !enteredFromPortal;
    this.p.onCeiling = !enteredFromPortal && !!this.p.gravityFlipped;
    this.p.canJump = !enteredFromPortal;
    this.p.isJumping = false;
    this.p._spiderTeleportPending = false;
    this.p._spiderTeleportAnimTimer = 0;
    this.p._spiderFlashTimer = 0;
    this.p._spiderFlashDuration = 0.5;
    this._spiderAnimTimer = (this._spiderAnimTimer || 0) + 0.18;
    this.stopRotation();
    this._rotation = 0;
    this.setCubeVisible(false);
    this.setBallVisible(false);
    this.setShipVisible(false);
    this.setWaveVisible(false);
    this.setSpiderVisible(true);
    let _y = this.p.y;
    if (portal) _y = portal.portalY !== undefined ? portal.portalY : portal.y;
    const spiderBlockSize = typeof a !== "undefined" ? a : 30;
    const spiderBaseHeight = typeof f !== "undefined" ? f : 480;
    const spiderFlyHeight = Math.max(spiderBlockSize, spiderBaseHeight - spiderBlockSize);
    this._syncModeIcons();
    if (portal?.freeMode) this._enterFreeModeCamera(portal);
    else this._setGamemodeFlyBounds(true, _y, spiderFlyHeight, false, spiderFlyHeight);
    if (savedPortalYVelocity !== null) this.p.yVelocity = savedPortalYVelocity;
    this._primeSpiderAnimationFrame(1 / 30);
  }
  exitSpiderMode() {
    if (!this.p.isSpider) return;
    this.p.isSpider = false;
    this.p._spiderOrbHold = false;
    this.p.yVelocity = 0;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.p._spiderTeleportPending = false;
    this.p._spiderTeleportAnimTimer = 0;
    this.p._spiderFlashTimer = 0;
    this.p._spiderFlashDuration = 0.5;
    this.stopRotation();
    this._rotation = 0;
    this.setSpiderVisible(false);
    if (this._spiderDashEffectSprite) this._spiderDashEffectSprite.setVisible(false);
    this._spiderDashEffectTimer = 0;
    this._hideRobotJumpFlame();
    this._robotJumpFlameActive = false;
    this._robotJumpFlamePulse = 0;
    this._robotJumpFlameFadeInTimer = 0;
    this.setCubeVisible(true);
    this._syncModeIcons();
    this._setGamemodeFlyBounds(false, 0);
  }
  enterRobotMode(portal = null) {
    if (this.p.isRobot) return;
    this.exitSwingMode();
    const enteredFromPortal = !!portal;
    const portalYVelocity = enteredFromPortal ? this.p.yVelocity : null;
    this.exitShipMode();
    this.exitBallMode();
    this.exitWaveMode();
    this.exitSpiderMode();
    this.exitUfoMode();
    this.exitSwingMode();
    const savedPortalYVelocity = Number.isFinite(portalYVelocity) ? portalYVelocity : null;
    this.p.isRobot = true;
    this.p._robotHold = false;
    this.p.robotAccel = 1.5;
    this.p._robotHoldTimer = 0;
    this.p.onGround = !enteredFromPortal;
    this.p.onCeiling = !enteredFromPortal && !!this.p.gravityFlipped;
    this.p.canJump = !enteredFromPortal;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this._robotAnimState = "run";
    this._robotAnimTimer = (this._robotAnimTimer || 0) + 0.12;
    this.setCubeVisible(false);
    this.setBallVisible(false);
    this.setShipVisible(false);
    this.setWaveVisible(false);
    this.setSpiderVisible(false);
    this.setBirdVisible(false);
    this.setRobotVisible(true);
    this._syncModeIcons();
    this._setGamemodeFlyBounds(false, 0);
    if (savedPortalYVelocity !== null) this.p.yVelocity = savedPortalYVelocity;
    this._primeRobotAnimationFrame(1 / 30);
  }
  exitRobotMode() {
    if (!this.p.isRobot) return;
    this.p.isRobot = false;
    this.p._robotHold = false;
    this.p._robotHoldTimer = 0;
    this._robotJumpFlameActive = false;
    this._hideRobotJumpFlame();
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this.setRobotVisible(false);
    this.setCubeVisible(!this.p.isBall && !this.p.isFlying && !this.p.isWave && !this.p.isUfo && !this.p.isSpider);
    this._syncModeIcons();
    this._setGamemodeFlyBounds(false, 0);
  }
  enterUfoMode(_portal = null, fromCheckpoint = false) {
    if (this.p.isUfo) return;
    this.exitSwingMode();
    this.exitSpiderMode();
    this.exitRobotMode();
    this.exitBallMode();
    this.exitWaveMode();
    this.exitShipMode();
    this.exitSwingMode();
    this.p.isUfo = true;
    this._scene.toggleGlitter(true);
    if (!fromCheckpoint){ // dont mess with y velocity if ur loading a checkpoint
      this.p.yVelocity *= 0.5;
    }
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.stopRotation();
    this._rotation = 0;
    this._particleEmitter.stop();
    this._particleActive = false;
    this._streak.resetForModeChange();
    this._streak.start();
    this.setBallVisible(false);
    this.setShipVisible(false);
    this.setWaveVisible(false);
    this.setSpiderVisible(false);
    this.setBirdVisible(true);
    this.setCubeVisible(true);
    for (const _layer of this._playerLayers) {
      if (_layer) {
        _layer.sprite.setScale(0.55);
      }
    }
    let _spawnY = this.p.y;
    if (_portal) {
      _spawnY = _portal.portalY !== undefined ? _portal.portalY : _portal.y;
    }
    this._syncModeIcons();
    if (_portal?.freeMode) this._enterFreeModeCamera(_portal);
    else this._setGamemodeFlyBounds(true, _spawnY, f, false);
  }
  exitUfoMode() {
    if (!this.p.isUfo) return;
    this.p.isUfo = false;
    this._scene.toggleGlitter(false);
    this.p.yVelocity *= 0.5;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
	  if (!this._streak._long) this._streak.stop();
    this._streak.resetForModeChange();
    this.stopRotation();
    this._rotation = 0;
    this._flyParticleEmitter.stop();
    this.setCubeVisible(!this.p.isBall && !this.p.isFlying);
    this.setBallVisible(this.p.isBall);
    this.setShipVisible(this.p.isFlying);
    this.setWaveVisible(this.p.isWave);
    this.setBirdVisible(false);
    this.setSwingVisible(false);
    this.setSpiderVisible(false);
    for (const _0xe1b715 of this._playerLayers) {
      if (_0xe1b715) {
        _0xe1b715.sprite.setScale(1);
      }
    }
    this._syncModeIcons();
    this._setGamemodeFlyBounds(false, 0);
  }
  _addBlockForce(obj, px, py) {
    if (obj.forceId >= 1) {
      this._forceIds ||= new Set();
      if (this._forceIds.has(obj.forceId)) return;
      this._forceIds.add(obj.forceId);
    }
    const radius = obj.hitbox_radius > 0 ? obj.hitbox_radius : Math.max(obj.w, obj.h) / 2;
    let force = obj.force;
    let ang;
    if (obj.forceRadial) {
      ang = Math.atan2(obj.y - py, obj.x - px) + (obj.forceFlipY ? 0 : Math.PI);
    } else {
      ang = (90 - (obj.rotationDegrees || 0) + (obj.forceFlipY ? 180 : 0)) * Math.PI / 180;
    }
    if (obj.forceRange) {
      let t;
      if (obj.forceRadial) {
        const dist = Math.hypot(obj.x - px, obj.y - py);
        t = dist < radius ? 1 - dist / radius : 0;
      } else {
        t = ((radius + (obj.x - px) * Math.cos(ang) + (obj.y - py) * Math.sin(ang)) / radius) * 0.5;
      }
      t = Math.max(0, Math.min(1, t));
      force = obj.forceMin + t * (obj.forceMax - obj.forceMin);
    }
    const acc = this._forceAccum ||= { x: 0, y: 0 };
    acc.x += force * Math.cos(ang);
    acc.y += force * Math.sin(ang);
    const len = Math.hypot(acc.x, acc.y);
    if (len > 10000) {
      acc.x *= 10000 / len;
      acc.y *= 10000 / len;
    }
    this.p.forceTicks = 2;
  }
  _forceModeFactor() {
    const p = this.p;
    if (p.isFlying) return p.isMini ? 0.5875 : 0.47;
    if (p.isUfo) return p.isMini ? 0.725 : 0.58;
    if (p.isSwing) return p.isMini ? 0.6154 : 0.4;
    if (p.isBall || p.isSpider) return p.isMini ? 0.725 : 0.6;
    if (p.isRobot) return p.isMini ? 0.725 : 0.9;
    return p.isMini ? 0.725 : 1;
  }
  _releaseJumpHold() {
    this.p.upKeyDown = false;
    this.p.upKeyPressed = false;
    this.p.queuedHold = false;
    if (this._scene) this._scene._stopJumpLatch = true;
  }
  hitGround(skipBurst = false) {
    if (this.p.jBlockTicks > 0 && !this.p.onGround) this._releaseJumpHold();
    this._iconEffectBoostTrail = false;
    const _dashSliding = this._isDashSpinning();
    if (_dashSliding) skipBurst = true;
    this._slopeLaunchSpin = false;
    const _0x4a38a5 = !skipBurst && !this.p.onGround;
    if (!this.p.onGround) this._landingGameEvent();
    if (!this.p.isFlying && !this.p.isWave && !this.p.isUfo && !this.p.isSwing) {
      this.p.lastGroundY = this.p.y;
    }
    this.p.yVelocity = 0;
    this._platLandTime = _dashSliding ? -1 : this._scene?._plat?.time;
    this.p.onGround = !_dashSliding;
    this.p.canJump = !_dashSliding;
    this.p.isJumping = false;
    this.p.queuedHold = false;
    if (this.p.isBall) {
      this._platBallSpin = 0;
      if (_0x4a38a5 && !this._platformerMode) {
        this._rotation = Math.round(this._rotation / Math.PI) * Math.PI;
      }
      this.p.ballShouldRotate = true;
      this.p.ballRotateOpposite = false;
      this.p.ballHitPad = false;
      const gravityDir = this.p.gravityFlipped ? -1 : 1;
      this.p.ballNormalRotate = this.p.mirrored ? -gravityDir : gravityDir;
    } else if (this.p.isSpider) {
      if (_0x4a38a5) {
        this._rotation = Math.round(this._rotation / Math.PI) * Math.PI;
      }
    } else if (this.p.isWave) {
      this._rotation = 0;
    }
    if (!_dashSliding) this.stopRotation();
    if (_0x4a38a5 && !this.p.isFlying && !this.p.isWave && !this.p.isSpider && !this.p.isSwing) {
      if (!window.enableLDM) {
        this._landIdx = !this._landIdx;
        const _0x31584b = this._landIdx ? this._landEmitter1 : this._landEmitter2;
        const [baseX, baseY] = this._framePointToScreen(this._scene._playerWorldX, this.p.y);
        const [landX, landY] = this._frameDelta(0, this.p.gravityFlipped ? -30 : 30);
        _0x31584b.explode(10, baseX + landX, baseY + landY);
      }
    }
  }
  _getparticlecolor(gameObj) {
    if (Number.isFinite(Number(gameObj?.particleColor))) {
      return Number(gameObj.particleColor);
    }
    if (gameObj?.userCoinId !== undefined) return 0xd0d0d0;
    if (gameObj?.coinId !== undefined) return 0xffff00;
    const colororb = {
      35: 0xffff00,
      36: 0xffff00,
      67: 0x00ffff,
      84: 0x00ffff,
      1022: 0x00ff00,
      1330: 0x000000,
      1332: 0xff0000,
      1333: 0xff0000,
      140: 0xff00ff,
      141: 0xff00ff,
      1704: 0x00ff00,
      1751: 0xff00ff,
      3027: 0x00cc00,
      3644: 0xff8c1a
    };
    return colororb[Number(gameObj?.padId ?? gameObj?.orbId)] ?? this._primaryColor();
  }

  _stepGameEvents() {
    const p = this.p;
    const v = (p.gravityFlipped ? -1 : 1) * p.yVelocity / 2;
    const prev = p._gdPrevFallVel;
    p._gdPrevFallVel = v;
    const falling = this.playerIsFalling();
    if (p.onGround) p._gdFallStartY = p.y;
    else if (falling && !p._gdWasFalling) p._gdFallStartY = p.y;
    p._gdWasFalling = falling;
    const held = !!p.upKeyDown;
    const heldChanged = p._gdPrevHeld !== undefined && p._gdPrevHeld !== held;
    p._gdPrevHeld = held;
    const ceiling = !!p.onCeiling;
    const hitCeiling = ceiling && !p._gdPrevCeiling;
    p._gdPrevCeiling = ceiling;
    const level = this._scene?._level;
    if (!level?.gameEvent) return;
    if (heldChanged && p.isFlying) level.gameEvent(held ? 16 : 17);
    if (heldChanged && p.isWave) level.gameEvent(held ? 21 : 22);
    if (hitCeiling && !p.gravityFlipped) level.gameEvent(6);
    if (prev === undefined || this._slopeRiding) return;
    if (v < -2 && prev > -2) level.gameEvent(76);
    if (v < -7 && prev > -7) level.gameEvent(77);
    if (v < -14 && prev > -14) level.gameEvent(78);
  }

  _landingGameEvent() {
    const level = this._scene?._level;
    if (!level?.gameEvent) return;
    if (this.p.isWave) return;
    const start = this.p._gdFallStartY;
    if (start !== undefined && start !== null) {
      const d = Math.abs(start - this.p.y) / 2;
      if (d > 7.5) level.gameEvent(d > 450 ? 68 : d > 300 ? 67 : d > 150 ? 66 : 65);
      this.p._gdFallStartY = null;
    }
    const v = (this.p.gravityFlipped ? 1 : -1) * this.p.yVelocity / 2;
    const id = v > 14 ? 5 : v > 8 ? 4 : v > 4 ? 3 : v > 1 ? (this.p._gdLandFlag !== false ? 1 : 2) : 0;
    this.p._gdLandFlag = true;
    if (id) level.gameEvent(id);
  }

  _objectGameEvent(gameObj, colType) {
    this.p._gdLandFlag = false;
    const level = this._scene?._level;
    if (!level?.gameEvent) return;
    if (colType === jumpPadType) {
      level.gameEvent(9);
      const pad = PAD_EVENTS[gameObj.padId];
      if (pad) level.gameEvent(pad);
    } else if (colType === jumpRingType) {
      level.gameEvent(8);
      const orb = ORB_EVENTS[gameObj.orbId];
      if (orb) level.gameEvent(orb);
    } else {
      const portal = colType === portalUfoType ? 29 : colType === portalWaveType ? 30 : PORTAL_EVENTS[colType];
      if (portal) level.gameEvent(portal);
      if (colType === "portal_teleport") level.gameEvent(25);
    }
  }

  _addSpeedScaledEffectTween(config) {
    const tween = this._scene.tweens.add(config);
    const speed = Number(window.speedHack);
    tween.timeScale = Number.isFinite(speed) && speed > 0 ? speed : 1;
    return tween;
  }

  _orbpadHitEffect(gameObj) {
    if (!gameObj || gameObj.noEffects || this._scene?._editorPlaytestActive || window.enableLDM) return;

    const scene = this._scene;
    const worldX = Number(gameObj.x);
    const worldY = Number(gameObj.y);
    if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) return;

    const color = this._getparticlecolor(gameObj);
    const isPad = gameObj.type === jumpPadType;
    const maxRadius = isPad ? 82 : 68;
    const graphics = scene.add.graphics().setDepth(15).setBlendMode(S);
    this._gameLayer.topContainer.add(graphics);
    const followObject = () => {
      const currentX = Number(gameObj.x);
      const currentY = Number(gameObj.y);
      if (Number.isFinite(currentX) && Number.isFinite(currentY)) {
        graphics.setPosition(currentX, b(currentY));
      }
    };
    followObject();
    scene.events.on("postupdate", followObject);
    const state = { progress: 0 };

    scene.tweens.add({
      targets: state,
      progress: 1,
      duration: 300,
      ease: "Quad.Out",
      onUpdate: () => {
        const radius = 10 + state.progress * (maxRadius - 10);
        const alpha = Math.max(0, 1 - state.progress);
        graphics.clear();
        graphics.setAlpha(1);
        graphics.fillStyle(color, alpha);
        graphics.fillCircle(0, 0, radius);
      },
      onComplete: () => {
        scene.events.off("postupdate", followObject);
        graphics.destroy();
      }
    });
  }

  _orbRingHitEffect(gameObj, force = false) {
    if (!gameObj || gameObj.noEffects || this._scene?._editorPlaytestActive || (window.enableLDM && !force)) return;

    const scene = this._scene;
    const worldX = Number(gameObj.x);
    const worldY = Number(gameObj.y);
    if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) return;

    const color = 0xffff00;
    const graphics = scene.add.graphics().setDepth(15).setBlendMode(S);
    this._gameLayer.topContainer.add(graphics);
    const followObject = () => {
      const currentX = Number(gameObj.x);
      const currentY = Number(gameObj.y);
      if (Number.isFinite(currentX) && Number.isFinite(currentY)) {
        graphics.setPosition(currentX, b(currentY));
      }
    };
    followObject();
    scene.events.on("postupdate", followObject);
    const state = { progress: 0 };

    this._addSpeedScaledEffectTween({
      targets: state,
      progress: 1,
      duration: 400,
      ease: "Quad.Out",
      onUpdate: () => {
        graphics.clear();
        const radius = 10 + state.progress * 120;
        const alpha = 0.9 * (1 - state.progress);
        graphics.lineStyle(2, color, alpha);
        graphics.strokeCircle(0, 0, radius);
      },
      onComplete: () => {
        scene.events.off("postupdate", followObject);
        graphics.destroy();
      }
    });
  }

  playGravityEffect(toUp) {
    if (this._scene?._editorPlaytestActive || window.enableLDM || !this._scene) return;
    const scene = this._scene;
    const color = toUp ? 0xffff00 : 0x00ffff;
    const lineCount = 14;
    const sWidth = typeof screenWidth !== "undefined" ? screenWidth : (scene.scale?.width || 100);
    const sHeight = typeof screenHeight !== "undefined" ? screenHeight : (scene.scale?.height || 600);
    const step = (sWidth - 60) / lineCount;

    const startY = toUp ? sHeight + 95 : -95;
    const targetY = toUp ? -95 : sHeight + 95;

    const container = scene.add.container(0, startY).setDepth(30).setScrollFactor(0);

    for (let i = 0; i < lineCount; i++) {
      const lineX = 32 - sWidth * 0 + i * step + Math.random() * step;
      const yOff = (Math.random() * 1 - 1) * 10;
      const scaleX = Math.random() * 14 + 2;
      const scaleY = Math.random() * 1 + 2;
      const alpha = (60 + Math.random() * 60) / 255;
      const spr = scene.add.image(lineX, yOff, "gravityLine_001")
        .setTint(color)
        .setScale(scaleX, scaleY)
        .setAlpha(alpha)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setFlipY(!toUp);
      container.add(spr);
    }

    scene.tweens.add({
      targets: container,
      y: targetY,
      alpha: 0,
      duration: 400,
      ease: "Quad.Out",
      onComplete: () => {
        container.destroy();
      }
    });
  }

  killPlayer() {
    if (this.p.isDead || this._scene._macroBot?.playing) {
      return;
    }
    this._touchingOrbObjects.clear();
    this._multiContacts.clear();
    this.p.isDead = true;
    this._iconEffectBoostTrail = false;
    this._shipFireSprite?.setVisible(false);
    this._scene.toggleGlitter(false);
    this._particleEmitter.stop();
    this._particleActive = false;
    this._flyParticleEmitter.stop();
    this._flyParticleActive = false;
    this._flyParticle2Emitter.stop();
    this._flyParticle2Active = false;
    this._shipDragEmitter.stop();
    this._shipDragActive = false;
    this._stopSwingBurst();
    this._streak.stop();
    this._streak.reset();
    this._waveTrail.stop();
    this._waveTrail.reset();
    this.p.isDashing = false;
    this.p.dashYVelocity = 0;
    if (this._dashAnimationSprite) this._dashAnimationSprite.setVisible(false);
    this._dashAnimationFrame = 0;
    this._dashAnimationTimer = 0;
    if (this._spiderTeleportCircles?.length) {
      for (const circle of this._spiderTeleportCircles) if (circle?.destroy) circle.destroy();
      this._spiderTeleportCircles = [];
    }

    if (this._scene?._editorPlaytestActive) {
      this.setCubeVisible(false);
      this.setShipVisible(false);
      this.setBallVisible(false);
      this.setWaveVisible(false);
      this.setBirdVisible(false);
      this.setSwingVisible(false);
      this.setSpiderVisible(false);
      this.setRobotVisible(false);
      this.setSwingVisible(false);
      if (this._dashAnimationSprite) this._dashAnimationSprite.setVisible(false);
      return;
    }

    const _0x3f4b84 = this._scene;
    const _deathSwapped = !!_0x3f4b84._inSidewaysStep;
    const _deathWorldX = _deathSwapped ? this.p.y : _0x3f4b84._playerWorldX;
    const _deathWorldY = _deathSwapped ? _0x3f4b84._playerWorldX : this.p.y;
    const _0x3f0446 = _0x3f4b84._getMirrorXOffset(_deathWorldX - _0x3f4b84._cameraX);
    const _0x53ac5b = b(_deathWorldY) + this._lastCameraY;
    const _0x281e43 = 0.9;
    this._deathEffectPlayback = window.playIconDeathEffect(_0x3f4b84, window.currentDeathEffect,
      _0x3f0446, _0x53ac5b, 17, this.p.isMini ? 0.6 : 1);
    if (!this._deathEffectPlayback) {
    this._deathBurstEmitter = _0x3f4b84.add.particles(_0x3f0446, _0x53ac5b, "GJ_WebSheet", {
      frame: "square.png",
      speed: {
        min: 200,
        max: 800
      },
      angle: {
        min: 0,
        max: 360
      },
      scale: {
        start: 18 / 32,
        end: 0
      },
      alpha: {
        start: 1,
        end: 0
      },
      lifespan: {
        min: 50,
        max: 800
      },
      quantity: 100,
      stopAfter: 100,
      blendMode: S,
      tint: this._primaryColor(),
      x: {
        min: -20,
        max: 20
      },
      y: {
        min: -20,
        max: 20
      }
    }).setScrollFactor(0).setDepth(15);
    const _0x438d80 = _0x3f4b84.add.graphics().setScrollFactor(0).setDepth(15).setBlendMode(S);
    this._deathFlashGraphics = _0x438d80;
    const _0x4683eb = {
      t: 0
    };
    const shrink = false;
    this._deathFlashTween = _0x3f4b84.tweens.add({
      targets: _0x4683eb,
      t: 1,
      duration: 300,
      ease: shrink ? "Quad.In" : "Quad.Out",
      onUpdate: () => {
        const radius = (shrink ? 90 : 14) + _0x4683eb.t * (shrink ? -76 : 76);
        const alpha = Math.max(0, 1 - _0x4683eb.t * _0x4683eb.t);
        _0x438d80.clear();
        _0x438d80.fillStyle(this._primaryColor(), alpha);
        _0x438d80.fillCircle(_0x3f0446, _0x53ac5b, radius);
      },
      onComplete: () => {
        if (this._deathFlashGraphics === _0x438d80) {
          this._deathFlashGraphics = null;
        }
        if (this._deathFlashTween) {
          this._deathFlashTween = null;
        }
        _0x438d80.destroy();
      }
    });
    }
    if (window.iconExplode) this._createExplosionPieces(_0x3f0446, _0x53ac5b, _0x281e43);
    this.setCubeVisible(false);
    this.setShipVisible(false);
    this.setBallVisible(false);
    this.setWaveVisible(false);
    this.setBirdVisible(false);
    this.setSwingVisible(false);
    this.setSpiderVisible(false);
    this.setRobotVisible(false);
    this.setSwingVisible(false);
  }
  _createExplosionPieces(_0x49be85, _0x13b56e, _0x349a09) {
    const _0x44acaf = this._scene;
    const _0x4a9f23 = _0x349a09 * 40;
    const sliderBar = Math.round(_0x4a9f23 * 2);
    const _0x26dcbd = _0x44acaf.make.renderTexture({
      x: 0,
      y: 0,
      width: sliderBar,
      height: sliderBar,
      add: false
    });
    const _0x5c571a = [this._playerGlowLayer, this._playerOverlayLayer, this._ballGlowLayer, this._ballOverlayLayer, this._ballExtraLayer, this._waveGlowLayer, this._waveOverlayLayer, this._waveExtraLayer, this._shipGlowLayer, this._shipOverlayLayer, this._spiderGlowLayer, this._spiderOverlayLayer, this._robotGlowLayer, this._robotOverlayLayer, this._playerSpriteLayer, this._playerExtraLayer, this._ballSpriteLayer, this._waveSpriteLayer, this._shipSpriteLayer, this._shipExtraLayer, this._spiderSpriteLayer, this._spiderExtraLayer, this._robotSpriteLayer, this._robotExtraLayer, this._birdSpriteLayer, this._birdGlowLayer, this._birdSecondaryLayer, this._birdOverlayLayer, this._birdExtraLayer, ...(this._robotLayers || []), ...(this._spiderLayers || []).filter(layer => ![this._spiderGlowLayer, this._spiderOverlayLayer, this._spiderSpriteLayer, this._spiderExtraLayer].includes(layer)), ...(this._swingLayers || [])];
	  for (const _0x1f09e3 of _0x5c571a) {
      if (!_0x1f09e3) {
        continue;
      }
      if (!_0x1f09e3.sprite.visible) {
        continue;
      }
      const _0x53102a = _0x1f09e3.sprite;
      _0x26dcbd.draw(_0x53102a, sliderBar / 2 + (_0x53102a.x - _0x49be85), sliderBar / 2 + (_0x53102a.y - _0x13b56e));
    }
    const _0xd0201e = "__deathRT_" + Date.now() + "_" + Phaser.Utils.String.UUID();
    _0x26dcbd.saveTexture(_0xd0201e);
    const _0x5a2621 = _0x44acaf.textures.get(_0xd0201e);
    let _0x28c600 = 2 + Math.round(Math.random() * 2);
    let _0x247253 = 2 + Math.round(Math.random() * 2);
    const _0x5b9267 = Math.random();
    if (_0x5b9267 > 0.95) {
      _0x28c600 = 1;
    } else if (_0x5b9267 > 0.9) {
      _0x247253 = 1;
    }
    const _0x1e8c09 = 7.4779225920000005;
    const _0x422587 = _0x1e8c09 * 0.5;
    const _0x1e87b0 = _0x1e8c09 * 1;
    const _0x4dd9c4 = 0.45;
    const _0x5e8097 = sliderBar / _0x28c600;
    const _0x5af9d3 = sliderBar / _0x247253;
    const _0xe9c860 = [];
    const _0x3215fa = [];
    const _0x416e63 = [0];
    const _0x57d0dc = [0];
    let _0x44e1e1 = 0;
    let _0x38011e = 0;
    for (let _0x3f4d44 = 0; _0x3f4d44 < _0x28c600 - 1; _0x3f4d44++) {
      const _0x5b2c12 = Math.round(_0x5e8097 * (0.55 + Math.random() * _0x4dd9c4 * 2));
      _0xe9c860.push(_0x5b2c12);
      _0x44e1e1 += _0x5b2c12;
      _0x416e63.push(_0x44e1e1);
    }
    _0xe9c860.push(sliderBar - _0x44e1e1);
    for (let _0x325ce1 = 0; _0x325ce1 < _0x247253 - 1; _0x325ce1++) {
      const _0x37f0ad = Math.round(_0x5af9d3 * (0.55 + Math.random() * _0x4dd9c4 * 2));
      _0x3215fa.push(_0x37f0ad);
      _0x38011e += _0x37f0ad;
      _0x57d0dc.push(_0x38011e);
    }
    _0x3215fa.push(sliderBar - _0x38011e);
    this._explosionPieces = [];
    this._explosionContainer = _0x44acaf.add.container(_0x49be85, _0x13b56e).setDepth(16);
    let _0x156c8b = 0;
    for (let _0x4cd06e = 0; _0x4cd06e < _0x28c600; _0x4cd06e++) {
      const _0x5c6aa9 = _0xe9c860[_0x4cd06e];
      const _0x43a4e9 = _0x416e63[_0x4cd06e];
      for (let _0x5b14cf = 0; _0x5b14cf < _0x247253; _0x5b14cf++) {
        const _0x20847a = _0x3215fa[_0x5b14cf];
        const _0x20396e = _0x57d0dc[_0x5b14cf];
        if (_0x5c6aa9 <= 0 || _0x20847a <= 0) {
          continue;
        }
        _0x156c8b++;
        const _0x526d03 = "piece_" + _0x4cd06e + "_" + _0x5b14cf;
        _0x5a2621.add(_0x526d03, 0, _0x43a4e9, _0x20396e, _0x5c6aa9, _0x20847a);
        const _0xba83f5 = _0x44acaf.add.image(0, 0, _0xd0201e, _0x526d03);
        _0xba83f5.x = _0x43a4e9 + _0x5c6aa9 / 2 - sliderBar / 2;
        _0xba83f5.y = -(_0x20396e + _0x20847a / 2 - sliderBar / 2);
        this._explosionContainer.add(_0xba83f5);
        let _0x298d34 = null;
        if (_0x156c8b % 2 == 0) {
          const _0x367bdb = 200 + Math.random() * 200;
          const _0x5e5fa8 = _0xba83f5;
          _0x298d34 = _0x44acaf.add.particles(0, 0, "GJ_WebSheet", {
            frame: "square.png",
            speed: 0,
            scale: {
              start: 0.5,
              end: 0
            },
            alpha: {
              start: 1,
              end: 0
            },
            lifespan: _0x367bdb,
            frequency: 25,
            quantity: 1,
            emitting: true,
            blendMode: S,
            tint: this._primaryColor(),
            emitCallback: _0x2f7fc7 => {
              _0x2f7fc7.x = _0x5e5fa8.x + (Math.random() * 2 - 1) * 3 * 2;
              _0x2f7fc7.y = _0x5e5fa8.y + (Math.random() * 2 - 1) * 3 * 2;
            }
          });
          this._explosionContainer.addAt(_0x298d34, 0);
        }
        const _0x159cfa = {
          spr: _0xba83f5,
          particle: _0x298d34,
          xVel: (_0x422587 + (Math.random() * 2 - 1) * _0x1e87b0) * (this.p.mirrored ? -1 : 1),
          yVel: -(12 + (Math.random() * 2 - 1) * 6),
          timer: 1.4,
          fadeTime: 0.5,
          rotDelta: (Math.random() * 2 - 1) * 360 / 60,
          halfSize: Math.min(_0x5c6aa9, _0x20847a) / 2
        };
        this._explosionPieces.push(_0x159cfa);
      }
    }
    this._explosionGroundSY = b(0) + this._lastCameraY;
    this._explosionRT = _0x26dcbd;
    this._explosionTexKey = _0xd0201e;
  }
  updateExplosionPieces(_0x1c8c6d) {
    if (this._deathAnimationPaused) {
      return;
    }
    if (!this._explosionPieces || this._explosionPieces.length === 0) {
      return;
    }
    const _0x1ed0a8 = _0x1c8c6d / 1000;
    const _0x3e389c = Math.min(_0x1ed0a8 * 60 * 0.9, 2);
    const _0x59eafe = _0x3e389c * 0.5 * 2;
    const _0x5a7549 = this._explosionGroundSY - this._explosionContainer.y;
    let _0x4284b0 = 0;
    while (_0x4284b0 < this._explosionPieces.length) {
      const particleX = this._explosionPieces[_0x4284b0];
      particleX.timer -= _0x1ed0a8;
      if (particleX.timer > 0) {
        {
          particleX.yVel += _0x59eafe;
          particleX.xVel *= 0.98 + (1 - _0x3e389c) * 0.02;
          let _0x57034b = particleX.spr.x + particleX.xVel * _0x3e389c;
          let _0x4c0481 = particleX.spr.y + particleX.yVel * _0x3e389c;
          const _0x3f6377 = _0x5a7549 - particleX.halfSize;
          if (_0x4c0481 > _0x3f6377 && particleX.yVel > 0) {
            _0x4c0481 = _0x3f6377;
            particleX.yVel *= -0.8;
            if (Math.abs(particleX.yVel) < 3) {
              particleX.yVel = -3;
            }
          }
          particleX.spr.x = _0x57034b;
          particleX.spr.y = _0x4c0481;
          particleX.spr.angle += particleX.rotDelta * _0x3e389c;
          if (particleX.timer < particleX.fadeTime) {
            const _0x2d8b5f = particleX.timer / particleX.fadeTime;
            particleX.spr.setAlpha(_0x2d8b5f);
            if (particleX.particle) {
              particleX.particle.setAlpha(_0x2d8b5f);
            }
          }
        }
        _0x4284b0++;
      } else {
        if (particleX.particle) {
          particleX.particle.stop();
          particleX.particle.destroy();
        }
        particleX.spr.destroy();
        this._explosionPieces.splice(_0x4284b0, 1);
      }
    }
    if (this._explosionPieces.length === 0 && !this._deathEffectPlayback?.active) {
      this._cleanupExplosion();
    }
  }
  setDeathAnimationPaused(paused) {
    const shouldPause = !!paused;
    this._deathAnimationPaused = shouldPause;
    if (this._deathEffectPlayback?.active) {
      if (shouldPause) this._deathEffectPlayback.tween?.pause();
      else this._deathEffectPlayback.tween?.resume();
    }

    if (this._deathBurstEmitter) {
      this._deathBurstEmitter.timeScale = shouldPause ? 0 : 1;
    }

    if (this._explosionPieces) {
      for (const piece of this._explosionPieces) {
        if (piece?.particle) {
          piece.particle.timeScale = shouldPause ? 0 : 1;
        }
      }
    }

    if (this._deathFlashTween) {
      if (shouldPause) {
        this._deathFlashTween.pause?.();
      } else {
        this._deathFlashTween.resume?.();
      }
    }
  }
  _cleanupExplosion() {
    if (this._deathEffectPlayback?.active) this._deathEffectPlayback.sprite.destroy();
    this._deathEffectPlayback = null;
    if (this._deathFlashTween) {
      this._deathFlashTween.stop?.();
      this._deathFlashTween = null;
    }
    if (this._deathFlashGraphics) {
      this._deathFlashGraphics.destroy?.();
      this._deathFlashGraphics = null;
    }
    if (this._deathBurstEmitter) {
      this._deathBurstEmitter.stop?.();
      this._deathBurstEmitter.destroy?.();
      this._deathBurstEmitter = null;
    }
    this._deathAnimationPaused = false;

    if (this._explosionPieces) {
      for (const _0x59172d of this._explosionPieces) {
        if (_0x59172d.particle) {
          _0x59172d.particle.stop();
          _0x59172d.particle.destroy();
        }
        if (_0x59172d.spr) {
          _0x59172d.spr.destroy();
        }
      }
    }
    if (this._explosionContainer) {
      this._explosionContainer.destroy();
      this._explosionContainer = null;
    }
    if (this._explosionTexKey) {
      this._scene.textures.remove(this._explosionTexKey);
      this._explosionTexKey = null;
    }
    if (this._explosionRT) {
      this._explosionRT.destroy();
      this._explosionRT = null;
    }
    this._explosionPieces = null;
  }
  _getPortalShineFrames(portalCollider, type = 1) {
    const portalType = portalCollider?.type;

    if (portalType === speedType || portalType === "speed") {
      const speedShineMap = {
        200: "boost_01_shine_001.png",
        201: "boost_02_shine_001.png",
        202: "boost_03_shine_001.png",
        203: "boost_04_shine_001.png",
        1334: "boost_05_shine_001.png"
      };
      const speedFrame = speedShineMap[portalCollider?.speedId] || "boost_02_shine_001.png";
      return [{ frame: speedFrame, container: this._gameLayer.topContainer }];
    }

    const portalShineMap = {
      portal_mirror_on: "03",
      portal_mirror_off: "03",
      portal_mini_on: "04",
      portal_mini_off: "04",
      portal_dual_on: "05",
      portal_dual_off: "05",
      portal_teleport: "06"
    };

    const typeStr = portalShineMap[portalType] || ((type === 1) ? "02" : "01");
    return [
      { frame: `portalshine_${typeStr}_front_001.png`, container: this._gameLayer.topContainer },
      { frame: `portalshine_${typeStr}_back_001.png`, container: this._gameLayer.container }
    ];
  }

  _getPortalShineAtlasFrameData(scene, frameName) {
    if (!scene?.textures) return null;

    if (typeof getAtlasFrame !== "function") return null;
    const atlasFrame = getAtlasFrame(scene, frameName);
    if (!atlasFrame) return null;
    const atlasTexture = scene.textures.get(atlasFrame.atlas);
    const frameData = atlasTexture?.get?.(atlasFrame.frame);
    if (!atlasTexture || !frameData || frameData.name === "__MISSING") return null;
    return { atlasFrame, atlasTexture, frameData };
  }

  _readPortalShineFrameRect(frameData, packedMeta = {}) {
    const customData = frameData?.customData || {};
    const frameRect = customData.frame || packedMeta.frame || {};
    const sourceSize = customData.sourceSize || packedMeta.sourceSize || {};
    const spriteSourceSize = customData.spriteSourceSize || packedMeta.spriteSourceSize || {};

    const frameX = Number(frameRect.x ?? frameData?.cutX ?? frameData?.x ?? 0) || 0;
    const frameY = Number(frameRect.y ?? frameData?.cutY ?? frameData?.y ?? 0) || 0;
    const frameW = Number(frameRect.w ?? frameRect.width ?? frameData?.realWidth ?? frameData?.width ?? frameData?.cutWidth ?? 0) || 0;
    const frameH = Number(frameRect.h ?? frameRect.height ?? frameData?.realHeight ?? frameData?.height ?? frameData?.cutHeight ?? 0) || 0;

    const drawW = Number(spriteSourceSize.w ?? spriteSourceSize.width ?? frameW) || frameW;
    const drawH = Number(spriteSourceSize.h ?? spriteSourceSize.height ?? frameH) || frameH;
    const drawX = Number(spriteSourceSize.x ?? 0) || 0;
    const drawY = Number(spriteSourceSize.y ?? 0) || 0;
    const sourceW = Number(sourceSize.w ?? sourceSize.width ?? frameData?.realWidth ?? (drawX + drawW)) || (drawX + drawW);
    const sourceH = Number(sourceSize.h ?? sourceSize.height ?? frameData?.realHeight ?? (drawY + drawH)) || (drawY + drawH);

    return { frameX, frameY, frameW, frameH, drawX, drawY, drawW, drawH, sourceW, sourceH };
  }

  _getPortalShinePackedFrameMeta(frameName) {
    return null;
  }

  _getCorrectedPortalShineTextureKey(scene, frameName) {
    const data = this._getPortalShineAtlasFrameData(scene, frameName);
    if (!data) return null;

    const { atlasFrame, atlasTexture, frameData } = data;
    const customData = frameData.customData || {};
    const packedMeta = this._getPortalShinePackedFrameMeta(frameName) || {};
    const frameRect = this._readPortalShineFrameRect(frameData, packedMeta);
    const isRotated = !!(frameData.rotated || customData.rotated || packedMeta.rotated);
    const hasTrim = frameRect.sourceW !== frameRect.drawW || frameRect.sourceH !== frameRect.drawH || frameRect.drawX !== 0 || frameRect.drawY !== 0;

    if (!isRotated && !hasTrim) return null;

    const fixedKey = `__portal_shine_fixed_${String(atlasFrame.atlas)}_${String(frameName).replace(/[^a-zA-Z0-9_]/g, "_")}`;
    if (scene.textures.exists(fixedKey)) return fixedKey;

    const sourceImage =
      (typeof atlasTexture.getSourceImage === "function" ? atlasTexture.getSourceImage() : null) ||
      atlasTexture.source?.[0]?.image ||
      atlasTexture.source?.[0]?.source;
    if (!sourceImage) return null;

    const outW = Math.max(1, Math.ceil(frameRect.sourceW));
    const outH = Math.max(1, Math.ceil(frameRect.sourceH));
    const canvasTexture = scene.textures.createCanvas(fixedKey, outW, outH);
    if (!canvasTexture) return null;

    const canvas = canvasTexture.getCanvas();
    const ctx = canvas?.getContext?.("2d");
    if (!ctx || frameRect.frameW <= 0 || frameRect.frameH <= 0 || frameRect.drawW <= 0 || frameRect.drawH <= 0) {
      scene.textures.remove(fixedKey);
      return null;
    }

    ctx.clearRect(0, 0, outW, outH);
    if (isRotated) {
      const frameRectUsesRotatedSize =
        Math.abs(frameRect.frameW - frameRect.drawH) < 0.5 &&
        Math.abs(frameRect.frameH - frameRect.drawW) < 0.5;
      const packedW = frameRectUsesRotatedSize ? frameRect.frameW : frameRect.frameH;
      const packedH = frameRectUsesRotatedSize ? frameRect.frameH : frameRect.frameW;
      ctx.save();
      ctx.translate(frameRect.drawX + frameRect.drawW / 2, frameRect.drawY + frameRect.drawH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.drawImage(
        sourceImage,
        frameRect.frameX,
        frameRect.frameY,
        packedW,
        packedH,
        -frameRect.drawH / 2,
        -frameRect.drawW / 2,
        frameRect.drawH,
        frameRect.drawW
      );
      ctx.restore();
    } else {
      ctx.drawImage(
        sourceImage,
        frameRect.frameX,
        frameRect.frameY,
        frameRect.frameW,
        frameRect.frameH,
        frameRect.drawX,
        frameRect.drawY,
        frameRect.drawW,
        frameRect.drawH
      );
    }

    canvasTexture.refresh();
    return fixedKey;
  }

  _createPortalShineSprite(scene, x, y, frameName, rotationDegrees = 0, flipX = false, flipY = false) {
    const correctedTextureKey = this._getCorrectedPortalShineTextureKey(scene, frameName);
    if (correctedTextureKey) {
      const correctedSprite = scene.add.image(x, y, correctedTextureKey).setAngle(rotationDegrees || 0);
      if (correctedSprite?.setFlipX) correctedSprite.setFlipX(!!flipX);
      if (correctedSprite?.setFlipY) correctedSprite.setFlipY(!!flipY);
      return correctedSprite;
    }

    let shineSprite = null;
    const data = this._getPortalShineAtlasFrameData(scene, frameName);
    if (data) {
      shineSprite = scene.add.image(x, y, data.atlasFrame.atlas, data.atlasFrame.frame);
    } else if (typeof addImageToScene === "function") {
      shineSprite = addImageToScene(scene, x, y, frameName);
    }

    if (!shineSprite) return null;

    const visualPropsObject = {
      rot: rotationDegrees || 0,
      flipX: !!flipX,
      flipY: !!flipY,
      scale: 1
    };

    if (this._gameLayer && typeof this._gameLayer._applyVisualProps === "function") {
      this._gameLayer._applyVisualProps(scene, shineSprite, frameName, visualPropsObject);
    } else {
      shineSprite.setAngle(rotationDegrees || 0);
    }

    return shineSprite;
  }

  _playPortalShine(_0x49e81f, type = 1) {
    const _0x4ed8ff = this._scene;
    const portalX = Number(_0x49e81f.portalX);
    const portalY = Number(_0x49e81f.portalY);
    const _0xf31b0d = Number.isFinite(portalX) ? portalX : _0x49e81f.x;
    const _0x3824c0 = b(Number.isFinite(portalY) ? portalY : _0x49e81f.y);
    const shineFrames = this._getPortalShineFrames(_0x49e81f, type);
    const flipX = !!(_0x49e81f.flipX || _0x49e81f.portalFlipX);
    const flipY = !!(_0x49e81f.flipY || _0x49e81f.portalFlipY);

    for (const shineDef of shineFrames) {
      const pieceSize = this._createPortalShineSprite(_0x4ed8ff, _0xf31b0d, _0x3824c0, shineDef.frame, _0x49e81f.rotationDegrees, flipX, flipY);
      if (!pieceSize) {
        continue;
      }
      pieceSize.setBlendMode(S);
      pieceSize.setAlpha(0);
      pieceSize._eeMirrorFollow = true;
      shineDef.container.add(pieceSize);
      _0x4ed8ff.tweens.add({
        targets: pieceSize,
        alpha: {
          from: 0,
          to: 1
        },
        duration: 50,
        onComplete: () => {
          _0x4ed8ff.tweens.add({
            targets: pieceSize,
            alpha: 0,
            duration: 400,
            onComplete: () => pieceSize.destroy()
          });
        }
      });
    }
  }
  spawnPortalCircle(color, portalObj) {
    const scene = this._scene;
    if (!scene || window.enableLDM || !portalObj) return;
    const portalX = Number(portalObj.portalX);
    const portalY = Number(portalObj.portalY);
    const x = Number.isFinite(portalX) ? portalX : portalObj.x;
    const y = b(Number.isFinite(portalY) ? portalY : portalObj.y);
    const circle = scene.add.graphics().setBlendMode(S);
    circle._eeMirrorFollow = true;
    circle.setPosition(x, y);
    this._gameLayer.topContainer.add(circle);
    const state = { t: 0 };
    const draw = () => {
      const radius = 100 + (10 - 100) * state.t;
      const alpha = state.t < 0.5 ? state.t * 2 : (1 - state.t) * 2;
      circle.clear();
      circle.fillStyle(color, Math.max(0, Math.min(1, alpha)));
      circle.fillCircle(0, 0, radius);
    };
    draw();
    scene.tweens.add({
      targets: state,
      t: 1,
      duration: 300,
      onUpdate: draw,
      onComplete: () => circle.destroy()
    });
  }
  _getSlopeHitSize(playerSize, waveHitSize) {
    return this.p.isWave ? waveHitSize : playerSize;
 }
  _slopeRideY(gameObj, surfaceY, angle, playerSize, above) {
    return above ? surfaceY + playerSize : surfaceY - playerSize;
  }
  _slopeReached(pEdge, surfaceY, gamemodeAddition, above) {
    if (window.slopeReachGuard === false) return true;
    if (this.p.onGround) return true;
    return above ? pEdge <= surfaceY + gamemodeAddition
                 : pEdge >= surfaceY - gamemodeAddition;
  }
  _slopeTravel() {
    if (this._platformerMode) return this._platformerFacingLeft ? -1 : 1;
    return this._scene?._level?.direction < 0 ? -1 : 1;
  }
  _slopeBackWallHit(gameObj, pieceWidth, playersY, surfaceY) {
    if (window.slopeBackWall === false) return false;
    const ty = gameObj.slopeType;
    if (ty === null || ty === undefined) return false;
    if (!!gameObj.gdWallOnLeft !== this._slopeTravel() > 0) return false;
    const halfW = (gameObj.w || 0) / 2;
    const halfH = (gameObj.h || 0) / 2;
    if (!(halfW > 0) || !(halfH > 0)) return false;
    if (surfaceY !== null && surfaceY !== undefined) {
      const insideSolid = gameObj.slopeSolidBelow
        ? (playersY < surfaceY)
        : (playersY > surfaceY);
      if (!insideSolid) return false;
    }
    const wallW = 2;
    const wallLeft = gameObj.gdWallOnLeft
      ? (gameObj.x - halfW)
      : (gameObj.x + halfW - wallW);
    const wallRight = wallLeft + wallW;
    const boxBot = gameObj.y - halfH;
    const boxTop = gameObj.y + halfH;
    const inner = this.p.isWave ? (this.p.isMini ? 2 : 3) : (this.p.isMini ? 5.4 : 9);
    return (pieceWidth + inner > wallLeft) && (pieceWidth - inner < wallRight)
        && (playersY + inner > boxBot) && (playersY - inner < boxTop);
  }
  _slopeFlatCapLand(gameObj, pieceWidth, playersY, playersLastY, playerSize, gamemodeAddition) {
    if (window.slopeFlatCap === false) return null;
    const ty = gameObj.slopeType;
    if (ty === null || ty === undefined) return null;
    if (this.p.isWave) return null;
    const halfW = (gameObj.w || 0) / 2;
    const halfH = (gameObj.h || 0) / 2;
    if (!(halfW > 0) || !(halfH > 0)) return null;
    if (pieceWidth + playerSize <= gameObj.x - halfW || pieceWidth - playerSize >= gameObj.x + halfW) return null;
    const boxTop = gameObj.y + halfH;
    const boxBot = gameObj.y - halfH;
    const capAtTop = !!gameObj.gdSolidAbove;
    const gFlip = this.p.gravityFlipped;
    if (capAtTop === gFlip) return null;
    const face = capAtTop ? boxTop : boxBot;
    const feet = capAtTop ? playersY - playerSize : playersY + playerSize;
    const lastFeet = capAtTop ? playersLastY - playerSize : playersLastY + playerSize;
    const falling = capAtTop ? (this.p.yVelocity <= 0) : (this.p.yVelocity >= 0);
    if (!falling && !this.p.onGround) return null;
    const crossed = capAtTop
      ? (feet <= face && feet + gamemodeAddition >= face && (lastFeet >= face || this.p.onGround))
      : (feet >= face && feet - gamemodeAddition <= face && (lastFeet <= face || this.p.onGround));
    if (!crossed) return null;
    return { landed: true, died: false, candidate: {
      y: capAtTop ? face + playerSize : face - playerSize,
      onCeiling: !capAtTop,
      collideBottom: capAtTop ? face : null,
      collideTop: capAtTop ? null : face,
      slopeAngle: 0, blocked: true } };
  }
  _foldSlopeAngle(angle) {
    let a = angle || 0;
    while (a > Math.PI / 2) a -= Math.PI;
    while (a <= -Math.PI / 2) a += Math.PI;
    return a;
  }
  _usesGdCubeSlopes() {
    if (window.gdCubeSlopes === false) return false;
    const p = this.p;
    return true;
  }
  _gdSlopeGrace() {
    const tick = this._scene?._physicsTick;
    if (tick === undefined) return false;
    return (this._gdModeTick !== undefined && tick - this._gdModeTick < 24)
      || (this._gdFlipTick !== undefined && tick - this._gdFlipTick < 24);
  }
  _gdSlopeLineY(gameObj, worldX) {
    const dx = gameObj.hypoBx - gameObj.hypoAx;
    if (Math.abs(dx) < 0.01) return null;
    return gameObj.y + gameObj.hypoAy + (worldX - gameObj.x - gameObj.hypoAx) * (gameObj.hypoBy - gameObj.hypoAy) / dx;
  }
  _isHoldingShipHeadSlope(gameObj) {
    return this.p.isFlying && this.p.upKeyDown && !this.p.isDashing &&
      !!this.p.gravityFlipped === !!gameObj.slopeSolidBelow && this._usesGdCubeSlopes();
  }
  _wasHoldingShipHeadSlope(gameObj, pieceWidth) {
    return this._isHoldingShipHeadSlope(gameObj) &&
      this._prevShipHeadSlopeContact?.obj === gameObj &&
      this._prevShipHeadSlopeContact.gravityFlipped === !!this.p.gravityFlipped &&
      gameObj.getSlopeSurfaceY(pieceWidth) !== null;
  }
  _headBlockCovers(worldX, faceY, left, right, halfSize, objects) {
    if (this.p.isFlying || this.p.isBall || this.p.isWave || this.p.isUfo || this.p.isSwing) return false;
    return objects.some(obj => {
      if (obj.type !== hBlockType) return false;
      const rad = (obj.rotationDegrees || 0) * Math.PI / 180;
      const hw = Math.abs(obj.w / 2 * Math.cos(rad)) + Math.abs(obj.h / 2 * Math.sin(rad));
      const hh = Math.abs(obj.w / 2 * Math.sin(rad)) + Math.abs(obj.h / 2 * Math.cos(rad));
      const overlapLeft = Math.max(left, obj.x - hw);
      const overlapRight = Math.min(right, obj.x + hw);
      return overlapLeft < overlapRight && worldX + halfSize > overlapLeft &&
        worldX - halfSize < overlapRight &&
        faceY >= obj.y - hh - 1 && faceY <= obj.y + hh + 1;
    });
  }
  _bonkHead(y) {
    this.p.y = y;
    this.p.yVelocity = 0;
    this.p.onGround = false;
    this.p.canJump = false;
    this.p.isJumping = false;
    this.p._robotHold = false;
    this.p._robotHoldTimer = 0;
    this._robotJumpFlameActive = false;
  }
  _gdCubeSlopeCollision(gameObj, pieceWidth, playersY, playerSize, nearbyObjects = []) {
    const none = { landed: false, died: false };
    const upsideDown = !!this.p.gravityFlipped;
    const halfW = (gameObj.w || 0) / 2;
    const halfH = (gameObj.h || 0) / 2;
    if (!(halfW > 0) || !(halfH > 0)) return none;
    const minX = gameObj.x - halfW;
    const maxX = gameObj.x + halfW;
    const minY = gameObj.y - halfH;
    const maxY = gameObj.y + halfH;
    const heldHeadContact = this._wasHoldingShipHeadSlope(gameObj, pieceWidth);
    if (pieceWidth + playerSize <= minX || pieceWidth - playerSize >= maxX ||
        (!heldHeadContact && (playersY + playerSize <= minY || playersY - playerSize >= maxY))) {
      return none;
    }
    const lineY = this._gdSlopeLineY(gameObj, pieceWidth);
    if (lineY === null) return none;
    const travel = this._slopeTravel();
    const uphill = (gameObj.hypoBy - gameObj.hypoAy) / (gameObj.hypoBx - gameObj.hypoAx) * travel > 0;
    const isFloorTop = !gameObj.slopeSolidBelow;
    const slidingDown = upsideDown ? uphill : !uphill;
    const wasOnSlope = !!this._gdWasOnSlope;
    const lastSlopeUp = this._gdLastSlopeUp === true;
    if (wasOnSlope && lastSlopeUp && slidingDown &&
        this._gdLastSlopeTop === isFloorTop && this._gdLastSlopeTop === upsideDown) {
      return none;
    }
    const steepness = gameObj.h / gameObj.w;
    if (wasOnSlope && lastSlopeUp && this._gdLastSlopeSteepness > steepness) {
      return none;
    }
    const stick = slidingDown ? (wasOnSlope ? 8 : 2) : 0;
    const rideHalf = playerSize / (Math.cos(this._gdSlopeRotation || 0) || 1);
    if (!wasOnSlope) {
      if (!heldHeadContact && !(playersY + playerSize > minY + 2 && playersY - playerSize < maxY - 2)) return none;
    } else if (!upsideDown ? (maxY < playersY - rideHalf - stick) : (minY > playersY + rideHalf + stick)) {
      return none;
    }
    const slopeAngle = Math.atan(steepness);
    const offset = playerSize / Math.cos(slopeAngle);
    const slopeIntersection = wasOnSlope && this._gdLastSlopeObj !== gameObj && this._gdLastSlopeTop !== isFloorTop && (!(!!this.p.isFlying) || (pieceWidth >= minX && pieceWidth <= maxX));
    const tolerance = slopeIntersection ? 40 * (this.p.isMini ? 0.6 : 1) : 0;
    let target;
    if (!isFloorTop) {
      const maxPos = playerSize + maxY - tolerance;
      target = lineY + offset - tolerance;
      if (target >= maxPos) target = maxPos;
      if (target <= minY) target = minY;
    } else {
      const minPos = minY - playerSize + tolerance;
      target = lineY - offset + tolerance;
      if (target <= minPos) target = minPos;
      if (target >= maxY) target = maxY;
    }
    const ship = !!this.p.isFlying;
    const ufo = !!this.p.isUfo;
    const wave = !!this.p.isWave;
    const flyer = ship || ufo || wave || this.p.isSwing;
    const holding = !!this.p.upKeyDown;
    if (upsideDown !== isFloorTop && flyer) {
      if (ship && (travel > 0 ? pieceWidth > maxX : pieceWidth < minX)) return none;
      const heldShipHead = this._isHoldingShipHeadSlope(gameObj) && gameObj.getSlopeSurfaceY(pieceWidth) !== null;
      const tangent = heldShipHead ? Math.tan(gameObj.getSlopeAngleRad()) * playerSpeed * travel : null;
      let headStick = (slopeIntersection || slidingDown || !holding) ? 0 : (wasOnSlope ? 4 : 2);
      if (ship) {
        headStick = 0;
      }
      const into = upsideDown ? playersY < target + headStick : playersY > target - headStick;
      if (!into) return none;
      if (slopeIntersection || wave) return { landed: false, died: true };
      const fall = !holding && slidingDown;
      return { landed: false, died: false, push: {
        y: target, fall, head: !(fall && wasOnSlope), shipHeadTangent: tangent
      } };
    }
    if (upsideDown !== isFloorTop) {
      const touching = upsideDown ? playersY < target : playersY > target;
      if (!touching) return none;
      const movingAway = isFloorTop ? this.p.yVelocity < 0 : this.p.yVelocity > 0;
      if (movingAway) return none;
      if (this.p.isBall) {
        if (slopeIntersection) return { landed: false, died: true };
        return { landed: false, died: false, push: { y: target, grace: false } };
      }
      const crash = upsideDown ? playersY + 4 < target : playersY - 4 > target;
      if (this._headBlockCovers(pieceWidth, lineY, minX, maxX, playerSize,
          nearbyObjects)) {
        return { landed: false, died: false, push: { y: target, hBlock: true } };
      }
      if (!crash) return none;
      if (this._gdSlopeGrace()) return { landed: false, died: false, push: { y: target, grace: true } };
      return { landed: false, died: true };
    }
    if (ship && this._gdLastSlopeObj !== gameObj &&
        (pieceWidth < minX || pieceWidth > maxX)) {
        return none;
    }
    const special = !slopeIntersection && slidingDown && (ship ? !holding : (ufo || wave || this.p.isSwing) ? true : !this.p.isJumping);
    const touching = upsideDown ? playersY > target : playersY < target;
    let within = !ship && special && (upsideDown ? playersY > target - stick : playersY < target + stick);
    if (within && !touching && ufo) within = upsideDown ? this.p.yVelocity >= 0 : this.p.yVelocity <= 0;
    let collide = touching || within;
    if (wave && holding && slidingDown) collide = false;
    if (collide && wasOnSlope && this._gdLastSlopeYPos !== null && this._gdLastSlopeYPos !== undefined &&
        Math.abs(this._gdLastSlopeYPos - target) < 1e-6) {
      collide = false;
    }
    if (!collide) return none;
    const wdAngle = gameObj.getSlopeAngleRad();
    const tanSpeed = playerSpeed * (window.slopeTangentD !== undefined ? window.slopeTangentD : 1);
    const surfaceY = gameObj.getSlopeSurfaceY(pieceWidth) ?? lineY;
    const risingFast = upsideDown ? this.p.yVelocity < -10 : this.p.yVelocity > 10;
    return { landed: true, died: false, candidate: {
      y: target,
      onCeiling: upsideDown,
      collideBottom: upsideDown ? null : surfaceY,
      collideTop: upsideDown ? surfaceY : null,
      slopeAngle: wdAngle,
      tangent: Math.tan(wdAngle) * tanSpeed * travel,
      ride: true,
      keepYVelocity: risingFast ? this.p.yVelocity : null,
      noGround: flyer && holding && !slidingDown,
      gd: { obj: gameObj, isFloorTop, target, steepness, up: !slidingDown, rotation: slopeAngle }
    } };
  }
  _handleSlopeCollision(gameObj, pieceWidth, playersY, playersLastY, left, right, top, bottom, playerSize, waveHitSize, gamemodeAddition, previousWorldX, nearbyObjects) {
    if (this.p.isWave && !this._waveSlideActive) {
      const surfaceY = gameObj.getSlopeSurfaceY(pieceWidth);
      if (surfaceY === null) return { landed: false, died: false };
      const insideSolid = gameObj.slopeSolidBelow
        ? playersY - waveHitSize < surfaceY
        : playersY + waveHitSize > surfaceY;
      const backWall = this._slopeBackWallHit(gameObj, pieceWidth, playersY, surfaceY);
      return { landed: false, died: insideSolid || backWall, immediate: insideSolid || backWall };
    }
    if (this._usesGdCubeSlopes()) {
      const gdSurfaceY = gameObj.getSlopeSurfaceY(pieceWidth);
      if (gdSurfaceY !== null && this._slopeBackWallHit(gameObj, pieceWidth, playersY, gdSurfaceY)) {
        return { landed: false, died: true, immediate: true, reason: 'slope-backwall' };
      }
      const gdCapLand = this._slopeFlatCapLand(
        gameObj, pieceWidth, playersY, playersLastY, playerSize, gamemodeAddition);
      if (gdCapLand) return gdCapLand;
      return this._gdCubeSlopeCollision(gameObj, pieceWidth, playersY, this.p.isWave ? waveHitSize : playerSize, nearbyObjects);
    }
    const surfaceY = gameObj.getSlopeSurfaceY(pieceWidth);
    if (surfaceY === null) return { landed: false, died: false };
    const lastSurfaceY = previousWorldX === undefined
      ? surfaceY
      : (gameObj.getSlopeSurfaceY(previousWorldX) ?? surfaceY);
    if (!this.p.isFlying && !this.p.isSwing && this._slopeBackWallHit(gameObj, pieceWidth, playersY, surfaceY)) {
      return { landed: false, died: true, immediate: true, reason: 'slope-backwall' };
    }
    const capLand = this._slopeFlatCapLand(
      gameObj, pieceWidth, playersY, playersLastY, playerSize, gamemodeAddition);
    if (capLand) return capLand;
    const angle = gameObj.getSlopeAngleRad();
    const isCeilSlope = !gameObj.slopeSolidBelow;

    if (this.p.isWave) {
      const waveHalf = this.p.isMini ? 6 : 9;
      if (!this._waveSlideActive) {
        const waveInner = waveHalf / 3;
      const insideSolid = gameObj.slopeSolidBelow
          ? (playersY - waveInner < surfaceY)
          : (playersY + waveInner > surfaceY);
      if (insideSolid) return { landed: false, died: true, immediate: true };
      return { landed: false, died: false };
    }
      playerSize = waveHalf;
    }

    const pLow = playersY - playerSize + gamemodeAddition;
    const pHigh = playersY + playerSize - gamemodeAddition;
    const pLastLow = playersLastY - playerSize + gamemodeAddition;
    const pLastHigh = playersLastY + playerSize - gamemodeAddition;
    const _tanSpeed = playerSpeed * (window.slopeTangentD !== undefined ? window.slopeTangentD : 1);
    const tangent = Math.tan(angle) * _tanSpeed;

    if ((this.p.isFlying && !this.p.isUfo) || this.p.isWave || this.p.isSwing) {
      const gFlip = this.p.gravityFlipped;
      const slopeTol = this.p.isWave ? 30 : playerSize;
      const actsAsFloor = (!isCeilSlope && !gFlip) || (isCeilSlope && gFlip);
      const snapAbove = actsAsFloor !== gFlip;
      const stickRest = this.p.onGround && !this.p.upKeyDown;
      const stickPush = this.p.onGround && this.p.upKeyDown;
      if (snapAbove) {
        const crossedDown = pLastLow >= surfaceY - gamemodeAddition && pLow < surfaceY;
        if ((this.p.yVelocity <= 0 || (gFlip ? stickPush : stickRest) || crossedDown) &&
            pLow >= surfaceY - slopeTol && pLow <= surfaceY + gamemodeAddition) {
          if (this._slopeRiding && this._slopeExitVel > 0 && tangent < 0) {
            return { landed: false, died: false };
          }
          return { landed: true, died: false, candidate: {
            y: this._slopeRideY(gameObj, surfaceY, angle, playerSize, true),
            onCeiling: false, collideBottom: surfaceY, collideTop: null,
            slopeAngle: angle, tangent: tangent, ride: true, ridePush: gFlip } };
        }
        return { landed: false, died: false };
      }
      const crossedUp = pLastHigh <= surfaceY + gamemodeAddition && pHigh > surfaceY;
      if ((this.p.yVelocity >= 0 || (gFlip ? stickRest : stickPush) || crossedUp) &&
          pHigh >= surfaceY - (this.p.isWave ? 2 : slopeTol * 1.5) && pHigh <= surfaceY + slopeTol) {
        if (this._slopeRiding && this._slopeExitVel < 0 && tangent > 0) {
          return { landed: false, died: false };
        }
        return { landed: true, died: false, candidate: {
          y: this._slopeRideY(gameObj, surfaceY, angle, playerSize, false),
          onCeiling: true, collideBottom: null, collideTop: surfaceY,
          slopeAngle: angle, tangent: tangent, ride: true, ridePush: !gFlip } };
      }
      return { landed: false, died: false };
    }

    const rideable = isCeilSlope === this.p.gravityFlipped;

    if (!isCeilSlope) {
      if (!rideable) {
        if (pLow < surfaceY && pLow >= surfaceY - playerSize) {
          return { landed: true, died: false, candidate: {
            y: this._slopeRideY(gameObj, surfaceY, angle, playerSize, true),
            onCeiling: false, collideBottom: surfaceY, collideTop: null,
            slopeAngle: angle, blocked: true } };
        }
        if (pLow < surfaceY - playerSize && pLastLow < surfaceY - playerSize) {
          return { landed: false, died: false };
        }
        return { landed: false, died: false };
      }
      if ((pLastLow >= lastSurfaceY || this.p.onGround) && (this.p.yVelocity <= 0 || this.p.onGround)) {
        if (pLow >= surfaceY - playerSize && this._slopeReached(pLow, surfaceY, gamemodeAddition, true)) {
          if (this._slopeRiding && this._slopeExitVel > 0 && tangent < 0) {
            return { landed: false, died: false };
          }
          return { landed: true, died: false, candidate: {
            y: this._slopeRideY(gameObj, surfaceY, angle, playerSize, true),
            onCeiling: false, collideBottom: surfaceY, collideTop: null,
            slopeAngle: angle, tangent: tangent, ride: true } };
        }
        return { landed: false, died: false };
      }
      if (pLow < surfaceY - playerSize && pLastLow < surfaceY - playerSize) {
        return { landed: false, died: false };
      }
      return { landed: false, died: false };
    }

    if (!rideable) {
      if (pHigh > surfaceY && pHigh <= surfaceY + playerSize) {
        return { landed: true, died: false, candidate: {
          y: this._slopeRideY(gameObj, surfaceY, angle, playerSize, false),
          onCeiling: true, collideBottom: null, collideTop: surfaceY,
          slopeAngle: angle, blocked: true } };
      }
      if (pHigh > surfaceY + playerSize && pLastHigh > surfaceY + playerSize) {
        return { landed: false, died: false };
      }
      return { landed: false, died: false };
    }
    if ((pLastHigh <= lastSurfaceY || this.p.onGround) && (this.p.yVelocity >= 0 || this.p.onGround)) {
      if (pHigh <= surfaceY + playerSize && this._slopeReached(pHigh, surfaceY, gamemodeAddition, false)) {
        if (this._slopeRiding && this._slopeExitVel < 0 && tangent > 0) {
          return { landed: false, died: false };
        }
        return { landed: true, died: false, candidate: {
          y: this._slopeRideY(gameObj, surfaceY, angle, playerSize, false),
          onCeiling: true, collideBottom: null, collideTop: surfaceY,
          slopeAngle: angle, tangent: tangent, ride: true } };
      }
      return { landed: false, died: false };
    }
    if (pHigh > surfaceY + playerSize && pLastHigh > surfaceY + playerSize) {
      return { landed: false, died: false };
    }
    return { landed: false, died: false };
  }
  _slopeLaunchMultiplier(angleRad) {
    const num = window.slopeLaunchNum !== undefined ? window.slopeLaunchNum : 0.8;
    const cap = window.slopeLaunchCap !== undefined ? window.slopeLaunchCap : 1.1;
    const gain = window.slopeLaunchGain !== undefined ? window.slopeLaunchGain : 1.4;
    const acute = Math.atan(Math.abs(Math.tan(angleRad || 0)));
    if (!(acute > 1e-6)) return cap * gain;
    return Math.min(num / acute, cap) * gain;
  }
  _slopeExitScale() {
    const rampTime = window.slopeRampTime !== undefined ? window.slopeRampTime : 0.1;
    const rampFloor = window.slopeRampFloor !== undefined ? window.slopeRampFloor : 0.4;
    const held = (this._slopeContactFrames || 0) / 240;
    const ramp = held < rampTime ? Math.max(held / rampTime, rampFloor) : 1;
    const modeScale = (this.p.isFlying || this.p.isUfo || this.p.isWave
      || this.p.isSwing || this.p.isBall) ? 0.75 : 1;
    return this._slopeLaunchMultiplier(this._prevSlopeAngle) * modeScale * ramp;
  }
  _applySlopeExitVelocity() {
    if (this._slopeExitVel === null) return;
    if (this._skipSlopeExit) return;
    if (this.p.isWave) return;
    if (this.p.isJumping && !this.p.isFlying && !this.p.isUfo && !this.p.isWave && !this.p.isSwing) return;
    const upSign = this.p.gravityFlipped ? -1 : 1;
    if (this._slopeExitVel * upSign < 0) {
      if (this.p.upKeyDown) return;
      this.p.yVelocity = Math.round(this._slopeExitVel * 1000) / 1000;
      this.p.onGround = false;
      this.p.canJump = false;
      if (!this.p.isBall && !this.p.isFlying && !this.p.isSwing && !this.p.isWave && !this.p.isUfo && !this.p.isSpider && !this.p.isRobot && !this.p.isDashing) {
        this.runRotateAction();
      }
      return;
    }
    const exitScale = this._slopeExitScale();
    const exitCap = this.p.isSwing
      ? (window.slopeSwingCap !== undefined ? window.slopeSwingCap : 13)
      : (window.slopeExitCap !== undefined ? window.slopeExitCap : Infinity);
    const exitVel = this._slopeExitVel * exitScale;
    const dir = exitVel >= 0 ? 1 : -1;
    if (exitVel * dir <= this.p.yVelocity * dir) return;
    this.p.yVelocity = Math.max(-exitCap, Math.min(exitCap, Math.round(exitVel * 1000) / 1000));
    if (this.p.isBall) {
      this.p.ballrollspeed = 0.6;
      this.p.ballFallSlowdownFrames = 0;
      this.p.ballRollSpeedChangedTick = this._scene?._physicsTick;
    }
    this.p.onGround = false;
    this.p.canJump = false;
    const rising = this.p.gravityFlipped ? this.p.yVelocity < 0 : this.p.yVelocity > 0;
    const isCube = !this.p.isBall && !this.p.isSwing && !this.p.isFlying;
    if (rising && isCube && !this.p.isWave && !this.p.isUfo && !this.p.isSpider && !this.p.isRobot && !this.p.isDashing) {
      const halfTurnTime = this.p.isMini ? 2 / 3 : 0.8666667;
      this.runRotateAction(-1);
      this.rotateActionDuration = halfTurnTime * 16;
      this.rotateActionTotal = -Math.PI * 16 * this.flipMod();
      this._slopeLaunchSpin = true;
    }
  }
  _checkSnapJump(_0x1f801b) {
    if (this.p.isSwing) return;
    const _0x483058 = [{
      dx: 240,
      dy: 60
    }, {
      dx: 300,
      dy: -60
    }, {
      dx: 180,
      dy: 120
    }];
    const _0x2b806a = this._lastLandObject;
    if (_0x2b806a && _0x2b806a !== _0x1f801b && (_0x2b806a.type === solidType || _0x2b806a.type === slopeType)) {
      const _0x34ef27 = _0x2b806a.x;
      const _0x4652bb = _0x2b806a.y;
      const _0x5de781 = _0x1f801b.x;
      const _0x21ad88 = _0x1f801b.y;
      const _0x1b1831 = this.p.gravityFlipped ? -1 : 1;
      let _0x372d4e = false;
      for (const _0x31d5e4 of _0x483058) {
        if (Math.abs(_0x5de781 - (_0x34ef27 + _0x31d5e4.dx)) <= 2 && Math.abs(_0x21ad88 - (_0x4652bb + _0x31d5e4.dy * _0x1b1831)) <= 2) {
          _0x372d4e = true;
          break;
        }
      }
      if (_0x372d4e) {
        const _0x4ca454 = _0x1f801b.x + this._lastXOffset;
        const _0x48aba3 = this._scene._playerWorldX;
        let _0x5f2847;
        _0x5f2847 = Math.abs(_0x4ca454 - _0x48aba3) <= 2 ? _0x4ca454 : _0x4ca454 > _0x48aba3 ? _0x48aba3 + 2 : _0x48aba3 - 2;
        this._scene._playerWorldX = _0x5f2847;
      }
    }
    this._lastLandObject = _0x1f801b;
    this._lastXOffset = this._scene._playerWorldX - _0x1f801b.x;
  }
  _isFallingPastThreshold() {
    if (this.p.gravityFlipped) {
      return this.p.yVelocity > 0.5;
    } else {
      return this.p.yVelocity < -0.5;
    }
  }
  flipMod() {
    if (this.p.gravityFlipped) {
      return -1;
    } else {
      return 1;
    }
  }
  updateballrotation(opposite = false, rollSpeedFactor = 0.3, activateRotation = true) {
    if (!this.p.isBall) return;
    const gravityDir = this.p.gravityFlipped ? -1 : 1;
    this.p.ballNormalRotate = this.p.mirrored ? -gravityDir : gravityDir;
    this.p.ballRotateOpposite = opposite;
    if (activateRotation) this.p.ballShouldRotate = true;
    if (rollSpeedFactor !== null) {
      this.p.ballrollspeed = rollSpeedFactor;
      this.p.ballFallSlowdownFrames = 0;
      this.p.ballRollSpeedChangedTick = this._scene?._physicsTick;
    }
    this._ballrotationupdate = activateRotation;
  }
  flipGravity(flipped, _0x11bbde = 0.5) {
      if (this.p.gravityFlipped === flipped) {
        return;
      }
      this.p.gravityFlipped = flipped;
      this._gdFlipTick = this._scene?._physicsTick;
      this._scene?._level?.gameEvent?.(flipped ? 10 : 11);
      if (this.p.isSwing) this._updateSwingFireSide();
      this.p.yVelocity *= _0x11bbde;
      this.p.onGround = false;
      this.p.canJump = false;
      if (this.p.isBall) {
        this.p.ballShouldRotate = true;
        this.p.ballFallSlowdownFrames = 0;
        this.p.ballFallSpeed = null;
        this.p.ballRollSpeedChangedTick = this._scene?._physicsTick;
      }
  }
  runRotateAction(direction = 1) {
    if (this.p.isSwing) return;
    if (this._platformerMode && !this._isPlatformerMoving()) return;
    this.rotateActionActive = true;
    this.rotateActionTime = 0;
    this.rotateActionDuration = (this.p.isMini ? 1 / 3 : 0.39 / d) / (this.p.gravityScale > 0 ? this.p.gravityScale : 1);
    this.rotateActionStart = this._rotation;
    this.rotateActionTotal = Math.PI * this.flipMod() * direction;
  }
  _isDashSpinning() {
    return !!this.p.isDashing && !this.p.isFlying && !this.p.isBall && !this.p.isWave
      && !this.p.isUfo && !this.p.isSpider && !this.p.isRobot && !this.p.isSwing;
  }
  updateDashRotation(dt) {
    if (this._platformerMode && !this._isDashSpinning()) return;
    const spinSpeed = Math.PI * 4.0 * this.flipMod();
    this._rotation += spinSpeed * dt;
  }
  stopRotation() {
    this.rotateActionActive = false;
  }
  updateRotateAction(_0x98044d) {
    if (!this.rotateActionActive) {
      return;
    }
    this.rotateActionTime += _0x98044d;
    if (this.rotateActionTime >= this.rotateActionDuration) {
      this.rotateActionActive = false;
    }
    let _0xb1cb91 = Math.min(this.rotateActionTime / this.rotateActionDuration, 1);
    this._rotation = this.rotateActionStart + this.rotateActionTotal * _0xb1cb91;
  }
  convertToClosestRotation() {
    let _0x5f531c = Math.PI / 2;
    return Math.round(this._rotation / _0x5f531c) * _0x5f531c;
  }
  slerp2D(startAngle, endAngle, t) {
    let halfStart = startAngle * 0.5;
    let halfEnd = endAngle * 0.5;
    let cosStart = Math.cos(halfStart);
    let sinStart = Math.sin(halfStart);
    let cosEnd = Math.cos(halfEnd);
    let sinEnd = Math.sin(halfEnd);
    let dot = (cosStart * cosEnd) + (sinStart * sinEnd);
    let weightStart, weightEnd;
    if (dot < 0.0) {
        dot = -dot;
        sinEnd = -sinEnd;
        cosEnd = -cosEnd;
    }
    if (1.0 - dot > 0.0001) {
        let theta = Math.acos(dot);
        let sinTheta = Math.sin(theta);
        weightStart = Math.sin(theta * (1.0 - t)) / sinTheta;
        weightEnd = Math.sin(theta * t) / sinTheta;
    } else {
        weightStart = 1.0 - t;
        weightEnd = t;
    }
    let interpSin = (sinStart * weightStart) + (sinEnd * weightEnd);
    let interpCos = (cosStart * weightStart) + (cosEnd * weightEnd);
    let out = Math.atan2(interpSin, interpCos);
    return out + out;
  }
  updateGroundRotation(_0x5c24f7) {
    if (this.p.isBall || this.p.isWave) {
      return;
    }
    let _0x183c2a = this._onSlopeAngle !== null ? this._onSlopeAngle : this.convertToClosestRotation();
    if (this._onSlopeAngle !== null && !this.p.isRobot && !this.p.isSpider && !this.p.isFlying && !this.p.isSwing) {
      const slopeDeg = this._onSlopeAngle * 180 / Math.PI;
      const rotDeg = this._rotation * 180 / Math.PI;
      const curDeg = Math.trunc(rotDeg) % 360;
      let near = slopeDeg;
      let prev = slopeDeg;
      if (curDeg > slopeDeg) {
        do { prev = near; near += 90; } while (near < curDeg);
      } else if (curDeg < slopeDeg) {
        do { prev = near; near -= 90; } while (near > curDeg);
      }
      const pick = Math.abs(curDeg - near) < Math.abs(curDeg - prev) ? near : prev;
      _0x183c2a = (rotDeg - (rotDeg % 360) + pick) * Math.PI / 180;
    }
    const _gdSpeed = playerSpeed === SpeedPortal.HALF ? 0.7
      : playerSpeed === SpeedPortal.TWO_TIMES ? 1.1
      : playerSpeed === SpeedPortal.THREE_TIMES ? 1.3
      : playerSpeed === SpeedPortal.FOUR_TIMES ? 1.6 : 0.9;
    const _frames = _0x5c24f7 / d;
    const _onOrLeftSlope = this._onSlopeAngle !== null || this._gdWasOnSlope;
    let _0x17a9a6 = Math.min(_frames, _gdSpeed * (_onOrLeftSlope ? 0.175 : 0.525) * _frames);
    this._rotation = this.slerp2D(this._rotation, _0x183c2a, _0x17a9a6);
  }
  updateBallRoll(_0x1dd8af, onSurface, deltaFrames = 0) {
    if (this._platformerMode) return this._rollPlatformerBall(deltaFrames);
    const wasOnSurface = this.p.ballWasOnSurface;
    this.p.ballWasOnSurface = onSurface;
    if (onSurface) {
      this.p.ballFallSlowdownFrames = 0;
      this.p.ballFallSpeed = null;
    } else if (wasOnSurface) {
      const speedChangedThisStep = this.p.ballRollSpeedChangedTick !== undefined
        && this.p.ballRollSpeedChangedTick === this._scene?._physicsTick;
      if (!speedChangedThisStep) {
        this.p.ballFallSlowdownFrames = 3 * 60;
        this.p.ballFallSpeed = 0.48;
      }
    }
    if (!onSurface && this.p.ballFallSlowdownFrames > 0) {
      this.p.ballFallSlowdownFrames = Math.max(0, this.p.ballFallSlowdownFrames - Math.max(0, deltaFrames));
    }
    if (!this.p.ballShouldRotate) {
      return;
    }
    let rollDir = this.p.ballNormalRotate || 1;
    if (this.p.ballRotateOpposite) {
      rollDir = -rollDir;
    }
    const groundSpeedFactor = 0.48;
    let airSpeedFactor = this.p.ballRotateOpposite ? 0.27 : 0.35;
    if (this.p.isDashing) {
      const dashSpeed = Math.abs(this.p.dashYVelocity || this.p.yVelocity || 0);
      const speedScale = Math.max(0.15, Math.min(1, dashSpeed / 24));
      airSpeedFactor = 0.32 + speedScale * 0.32;
    } else if (this.p.ballHitPad) {
      airSpeedFactor *= 1.25;
    }
    const speedFactor = onSurface
      ? groundSpeedFactor
      : this.p.ballFallSlowdownFrames > 0
        ? this.p.ballFallSpeed
        : (this.p.ballrollspeed || airSpeedFactor);
    let bidenblast= 1;
    if (this.p.ballRotation2 > 0) {
      bidenblast= 2.1;
      this.p.ballRotation2 -= 1;
    }
    const miniRollScale = this.p.isMini ? 1 / 0.8 : 1;
    const airRotationScale = onSurface ? 1 : 0.99;
    this._rotation += _0x1dd8af / (g / 2) * rollDir * speedFactor * bidenblast * miniRollScale * 1.08 * airRotationScale;
  }
  updateShipRotation(_0x217ad3) {
    if (this._platformerMode && this.p.isFlying) return this._tiltJetpack(_0x217ad3);
    let _0x48f422 = -(this.p.y - this.p.lastY);
    const _oneSpeed = typeof SpeedPortal !== "undefined" ? SpeedPortal.ONE_TIMES : 11.540004;
    const _activeSpeed = Number.isFinite(playerSpeed) ? playerSpeed : _oneSpeed;
    let _0x58cb3a = _0x217ad3 * 10.3860036 * (_activeSpeed / _oneSpeed);
    if (this._platformerMode) _0x58cb3a = Math.abs(this._scene?._plat?.vx || 0) * 2 * _0x217ad3;
    if (_0x58cb3a * _0x58cb3a + _0x48f422 * _0x48f422 >= _0x217ad3 * 0.6) {
      let _0x5e6a2b = Math.atan2(_0x48f422, _0x58cb3a);
      let _0x2371ed = 0.15;
      let _0x1857d4 = Math.min(_0x217ad3 * 1, _0x2371ed * _0x217ad3);
      this._rotation = this.slerp2D(this._rotation, _0x5e6a2b, _0x1857d4);
    }
  }
  breakabletheblock(gameObj) {
    if (!gameObj) return false;
    if (parseInt(gameObj.objid ?? 0, 10) !== 143) return false;
    const linkedObjectId = Number.isInteger(gameObj._eeObjectId) ? gameObj._eeObjectId : null;
    if (linkedObjectId === null) return false;
    const broke = this._gameLayer?._breakblock?.(linkedObjectId) ?? false;
    if (broke) this._scene?._level?.gameEvent?.(61);
    return broke;
  }

  playerIsFalling() {
    const thr = 2 * this._gdSpeedConsts().grav;
    if (this.p.gravityFlipped) {
      return this.p.yVelocity > -thr;
    } else {
      return this.p.yVelocity < thr;
    }
  }
  _gdSpeedConsts() {
    const sp = typeof playerSpeed === 'number' ? playerSpeed : 0;
    let grav = p;
    let yStart = 22.360064;
    if (typeof SpeedPortal !== 'undefined') {
      if (sp === SpeedPortal.HALF) {
        grav = 1.880398;
        yStart = 21.240064;
      } else if (sp === SpeedPortal.TWO_TIMES) {
        grav = 1.914398;
        yStart = 22.840064;
      } else if (sp === SpeedPortal.THREE_TIMES || sp === SpeedPortal.FOUR_TIMES) {
        grav = 1.922398;
        yStart = 22.460064;
      }
    }
    const scale = this.p.gravityScale > 0 ? this.p.gravityScale : 1;
    return { grav: grav * scale, yStart };
  }
  _gdTrunc(v) {
    const h = v / 2;
    const i = Math.trunc(h);
    return 2 * (i + Math.trunc((h - i) * 1000) / 1000);
  }
    _applySlopeJumpBoost() {
    if (window.slopeJumpBoost === false) return;
    if (this._slopeExitVel === null || this._slopeExitVel === undefined) return;
    const base = this.p.yVelocity;
    if (!base) return;
    const dir = base >= 0 ? 1 : -1;
    const contact = this._slopeExitVel * this._slopeExitScale();
    if (contact * dir <= 0) return;
    const cap = base * 1.4;
    let v = base + contact * 0.25;
    if (dir > 0) { if (v > cap) v = cap; }
    else { if (v < cap) v = cap; }
    this.p.yVelocity = v;
  }
    _gravBaseForSpeed() {
    if (window.speedGravity === false) return p;
    if (typeof SpeedPortal === 'undefined' || typeof playerSpeed !== 'number') return p;
    const sp = playerSpeed;
    if (sp <= (SpeedPortal.HALF + SpeedPortal.ONE_TIMES) / 2) return 1.880398;
    if (sp <= (SpeedPortal.ONE_TIMES + SpeedPortal.TWO_TIMES) / 2) return p;
    if (sp <= (SpeedPortal.TWO_TIMES + SpeedPortal.THREE_TIMES) / 2) return 1.914398;
    return 1.922398;
  }
  updateJump(_0x3d1c6f) {
    this._stepGameEvents();
    if (this.p.pendingVelocity !== null) {
      this.p.yVelocity = this.p.pendingVelocity;
      this.p.pendingVelocity = null;
    }
    if (this.p.forceTicks > 0) {
      this.p.forceTicks--;
      const fy = this._forceAccum?.y || 0;
      if (fy !== 0) {
        this.p.yVelocity += 2 * 0.9 * this._forceModeFactor() * _0x3d1c6f * fy;
        if (this.p.gravityFlipped ? fy < 0 : fy > 0) this.p.onGround = false;
      }
    }
    if (this._forceAccum) {
      this._forceAccum.x = 0;
      this._forceAccum.y = 0;
    }
    if (this.p.isDashing) {
      if (!this.p.upKeyDown) {
        this.p.isDashing = false;
        this.p.dashYVelocity = 0;
        this._scene?._level?.gameEvent?.(24);
        this.p.yVelocity = 0;
      } else {
        this.p.yVelocity = this.p.dashYVelocity;
        if (this._isDashSpinning()) {
          this.p.onGround = false;
          this.p.onCeiling = false;
        }
        return;
      }
    }
    if (this.p.isFlying) {
      this._updateFlyJump(_0x3d1c6f);
    } else if (this.p.isWave) {
      this._updateWaveJump(_0x3d1c6f);
    } else if (this.p.isBall) {
      this._updateBallJump(_0x3d1c6f);
    } else if (this.p.isUfo) {
      this._updateUfoJump(_0x3d1c6f);
    } else if (this.p.isSpider) {
      this._updateSpiderJump(_0x3d1c6f);
    } else if (this.p.isRobot) {
      this._updateRobotJump(_0x3d1c6f);
    } else if (this.p.isSwing) {
      this._updateSwingJump(_0x3d1c6f);
    } else if (this.p.upKeyDown && this.p.canJump) {
      this.p.isJumping = true;
      this.p._gdLandFlag = false;
      this.p.onGround = false;
      this.p.canJump = false;
      this.p.upKeyPressed = false;
      this.p.queuedHold = false;
      this.p.yVelocity = this._gdTrunc(this.flipMod() * this._gdSpeedConsts().yStart * (this.p.isMini ? 0.8 : 1));
      this._applySlopeJumpBoost();
      this.runRotateAction();
      if (this._platformerMode) this._animatePlatformerJump();
      this._scene?._level?.gameEvent?.(12);
    } else if (this.p.isJumping) {
      this.p.yVelocity = this._gdTrunc(this.p.yVelocity - this._gdSpeedConsts().grav * _0x3d1c6f * this.flipMod());
      if (this.playerIsFalling()) {
        this.p.isJumping = false;
        this.p.onGround = false;
      }
    } else {
      if (this.playerIsFalling()) {
        this.p.canJump = false;
      }
      this.p.yVelocity = this._gdTrunc(this.p.yVelocity - this._gdSpeedConsts().grav * _0x3d1c6f * this.flipMod());
      if (this.p.gravityFlipped) {
        this.p.yVelocity = Math.min(this.p.yVelocity, 30);
      } else {
        this.p.yVelocity = Math.max(this.p.yVelocity, -30);
      }
      if (this._isFallingPastThreshold() && !this.rotateActionActive && !this._slopeLaunchSpin) {
        this.runRotateAction();
      }
      if (this.playerIsFalling()) {
        let _0x47ed2a;
        _0x47ed2a = this.p.gravityFlipped ? this.p.yVelocity > p * 2 : this.p.yVelocity < -(p * 2);
        if (_0x47ed2a) {
          this.p.onGround = false;
        }
      }
    }
  }
  _shouldPrioritizeGroundOrbInput() {
    if (!(this.p.isBall || this.p.isSpider)) return false;
    if (!this.p.upKeyPressed) return false;
    if (!(this.p.canJump || this.p.onGround || this.p.onCeiling)) return false;
    return this._isTouchingAvailableOrbForInput(false);
  }
  _shouldPrioritizeUfoOrbInput() {
    return !!(this.p.isUfo && this.p.upKeyPressed && this._isTouchingAvailableOrbForInput(true));
  }
  _isTouchingAvailableOrbForInput(requireUnconsumedPress = true) {
    if (requireUnconsumedPress && this.p._orbActivationConsumedForPress) return false;

    const playerWorldX = this._scene?._playerWorldX ?? centerX;
    const playerSize = this.p.isMini ? 18 : 30;
    const nearbyObjects = this._gameLayer?.getNearbySectionObjects?.(playerWorldX) || [];

    for (const gameObj of nearbyObjects) {
      if (!gameObj || gameObj.type !== jumpRingType || (!this._canMultiActivate(gameObj) && this._isObjectActivated(gameObj))) continue;
      if (gameObj.orbId === 3643 && !gameObj.claimTouch) continue;

      const hasCircleHitbox = gameObj.hitbox_radius !== undefined && gameObj.hitbox_radius !== null;
      if (hasCircleHitbox) {
        const dx = playerWorldX - gameObj.x;
        const dy = this.p.y - gameObj.y;
        const hitRadius = gameObj.hitbox_radius + playerSize;
        if ((dx * dx + dy * dy) <= hitRadius * hitRadius) {
          return true;
        }
        continue;
      }

      const rad = (gameObj.rotationDegrees || 0) * Math.PI / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const halfW = gameObj.w / 2;
      const halfH = gameObj.h / 2;
      const rotatedHalfWidth = Math.abs(halfW * cos) + Math.abs(halfH * sin);
      const rotatedHalfHeight = Math.abs(halfW * sin) + Math.abs(halfH * cos);
      const left = gameObj.x - rotatedHalfWidth;
      const right = gameObj.x + rotatedHalfWidth;
      const top = gameObj.y - rotatedHalfHeight;
      const bottom = gameObj.y + rotatedHalfHeight;

      if (!(playerWorldX + playerSize <= left) && !(playerWorldX - playerSize >= right) &&
          !(this.p.y + playerSize <= top) && !(this.p.y - playerSize >= bottom)) {
        return true;
      }
    }

    return false;
  }
  _updateFlyJump(dt) {
    const f23 = this.p.isMini ? 0.85 : 1;
    const flip = this.flipMod();
    const hold = !!this.p.upKeyDown;
    const up = this.p.yVelocity * flip;
    if (this.p.gdAccel && ((up >= 0 && up < 16 / f23) || (up <= 0 && up > -12.8 / f23))) {
      this.p.gdAccel = false;
    }
    const below = up < 2 * this._gdSpeedConsts().grav;
    let mult;
    let k;
    if (!hold) {
      mult = this.p.gdAccel ? (up >= 0 ? 0.8 : -1) : 0.8;
      if (!below) mult = 1.2;
      k = 0.4;
    } else {
      mult = this.p.gdAccel ? (up >= 0 ? 0.8 : -1) : -1;
      k = below ? 0.5 : 0.4;
    }
    if (this._platformerMode && mult >= 0) k *= 0.8;
    const gravityScale = this.p.gravityScale > 0 ? this.p.gravityScale : 1;
    this.p.yVelocity = this._gdTrunc(this.p.yVelocity - flip * k * mult * p * gravityScale * dt / f23);
    if (hold) {
      this.p.onGround = false;
    }
    if (!this.p.gdAccel) {
      const upNow = Math.max(-12.8 / f23, Math.min(16 / f23, this.p.yVelocity * flip));
      this.p.yVelocity = this._gdTrunc(upNow * flip);
    }
  }
  _updateSwingJump(dt) {
    if (this.p.upKeyPressed && this.p.upKeyDown) {
      this.p.upKeyPressed = false;
      this.p.queuedHold = false;
      this.p.onGround = false;
      this.flipGravity(!this.p.gravityFlipped, 0.8);
      this.p.yVelocity = this._gdTrunc(this.p.yVelocity);
      this._scene?._level?.gameEvent?.(20);
    }
    const flip = this.flipMod();
    const gravityScale = this.p.gravityScale > 0 ? this.p.gravityScale : 1;
    const k = this.p.isMini ? 0.6 : 0.4;
    this.p.yVelocity = this._gdTrunc(this.p.yVelocity - flip * k * p * gravityScale * dt);
    this.p.yVelocity = this._gdTrunc(Math.max(-16, Math.min(16, this.p.yVelocity)));
    this.p.canJump = false;
    this.p.isJumping = false;
  }
  _scaleSwingFire(fire, sx, sy, duration, then) {
    fire.tween = { fromX: fire.sx, fromY: fire.sy, toX: sx, toY: sy, t: 0, duration, then };
  }
  _loopSwingFire(fire) {
    fire.loop = true;
    this._scaleSwingFire(fire, fire.base * 1.2, fire.base * 1.2, 0.06, () => {
      this._scaleSwingFire(fire, fire.base * 0.6, fire.base * 1.5, 0.06, () => this._loopSwingFire(fire));
    });
  }
  _startSwingFires() {
    const fires = this._swingFires;
    if (!fires) return;
    fires.middle.sx = fires.middle.sy = fires.middle.base;
    this._loopSwingFire(fires.middle);
    fires.top.sx = fires.top.sy = fires.bottom.sx = fires.bottom.sy = 0.01;
    fires.top.tween = fires.bottom.tween = null;
    this._updateSwingFireSide();
  }
  _updateSwingFireSide() {
    const fires = this._swingFires;
    if (!fires || !this.p.isSwing) return;
    const lit = this.p.gravityFlipped ? fires.bottom : fires.top;
    const unlit = this.p.gravityFlipped ? fires.top : fires.bottom;
    lit.loop = false;
    this._scaleSwingFire(lit, lit.base * 0.6, lit.base * 1.5, 0.06, () => this._loopSwingFire(lit));
    unlit.loop = false;
    this._scaleSwingFire(unlit, 0.01, 0.01, 0.4, null);
  }
  _syncSwingFire(dt, baseX, baseY, rotation) {
    const fires = this._swingFires;
    if (!fires) return;
    const show = !this.p.isDead && !this._hidden;
    const mini = this.p.isMini ? 0.6 : 1;
    const mirror = this.p.mirrored ? -1 : 1;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    for (const fire of Object.values(fires)) {
      let tween = fire.tween;
      let remaining = dt;
      while (tween && remaining >= 0) {
        const step = Math.min(remaining, tween.duration - tween.t);
        tween.t += step;
        remaining -= step;
        const k = tween.duration > 0 ? Math.min(1, tween.t / tween.duration) : 1;
        fire.sx = tween.fromX + (tween.toX - tween.fromX) * k;
        fire.sy = tween.fromY + (tween.toY - tween.fromY) * k;
        if (k < 1) break;
        fire.tween = null;
        if (tween.then) tween.then();
        tween = fire.tween;
        if (remaining <= 0) break;
      }
      const lx = fire.x * mini * mirror;
      const ly = fire.y * mini;
      fire.sprite.x = baseX + lx * cos - ly * sin;
      fire.sprite.y = baseY + lx * sin + ly * cos;
      fire.sprite.rotation = rotation + fire.angle * mirror;
      fire.sprite.setScale(fire.sx * mini, fire.sy * mini);
      fire.sprite.setVisible(show && fire.sx > 0.02);
    }
  }
  _updateBallJump(_0x2fe319) {
      const _0x144266 = p * 0.6 * (this.p.gravityScale > 0 ? this.p.gravityScale : 1);
      let prioritizeOrb = this._shouldPrioritizeGroundOrbInput();

      if (!prioritizeOrb && this.p.upKeyPressed && this.p.canJump) {
        const _0x47d739 = this.flipMod();
        this.p.upKeyPressed = false;
        this.p.queuedHold = false;
        this.p.yVelocity = this._gdTrunc(_0x47d739 * this._gdSpeedConsts().yStart * (this.p.isMini ? 0.8 : 1));
        this.flipGravity(!this.p.gravityFlipped);
        this.p.onGround = false;
        this.p.canJump = false;
        this.p.yVelocity *= 0.6;
        this._scene?._level?.gameEvent?.(19);
         this._skipSlopeExit = true;
        return;
      }
      
      if (this.playerIsFalling()) {
        this.p.canJump = false;
      }
      this.p.yVelocity = this._gdTrunc(this.p.yVelocity - _0x144266 * _0x2fe319 * this.flipMod());
      if (this.p.gravityFlipped) {
        this.p.yVelocity = Math.min(this.p.yVelocity, 30);
      } else {
        this.p.yVelocity = Math.max(this.p.yVelocity, -30);
      }
      if (this.playerIsFalling()) {
        const _0x1439be = this.p.gravityFlipped ? this.p.yVelocity > p * 2 : this.p.yVelocity < -(p * 2);
        if (_0x1439be) {
          this.p.onGround = false;
        }
      }
    }
  _updateWaveJump(dt) {
      const _waveVel = (this._platformerMode ? Math.abs(this._scene?._plat?.vx || 0) * 2 / d : playerSpeed) * (this.p.isMini ? 2 : 1);
      const isPushingUp = this.p.upKeyDown; 
      let _0x312a7f = (isPushingUp ? 1 : -1) * this.flipMod() * _waveVel;

      if (this.p.onGround || this.p.onCeiling) {
          const movingAwayFromCeiling = this.p.onCeiling && !isPushingUp;
          const movingAwayFromFloor = this.p.onGround && isPushingUp;

          if (movingAwayFromCeiling || movingAwayFromFloor) {
              this.p.onGround = false;
              this.p.onCeiling = false;
          } else {
              _0x312a7f = 0;
          }
      }

      this.p.yVelocity = _0x312a7f;
      this.p.canJump = false;
      this.p.isJumping = false;

      const _waveAngle = this.p.isMini ? Math.atan(2) : Math.PI / 4;
      const _targetRotation = _0x312a7f === 0 ? 0 : _0x312a7f > 0 ? -_waveAngle : _waveAngle;
      const _turnRate = 0.55;
      const _0x5c24f7 = dt || 0;
      const _turnT = Math.min(1, _turnRate * _0x5c24f7);
      this._rotation = this.slerp2D(this._rotation, _targetRotation, _turnT);
  }
  _updateRobotJump(dt) {
    if (!this.rotateActionActive) {
      this.updateGroundRotation(dt);
    }
    const c = this._gdSpeedConsts();
    const flip = this.flipMod();
    const grav = 0.9 * c.grav;
    if (this.p.upKeyPressed && this.p.canJump) {
      this.p.upKeyPressed = false;
      this.p.isJumping = true;
      this.p._gdLandFlag = false;
      this.p.onGround = false;
      this.p.canJump = false;
      this.p.queuedHold = false;
      this.p.robotAccel = 0;
      this.p.robotTouchedPad = false;
      this.p.yVelocity = this._gdTrunc(flip * c.yStart * 0.5 * (this.p.isMini ? 0.8 : 1));
      this._applySlopeJumpBoost();
      this._scene?._level?.gameEvent?.(13);
      this.p._robotHold = true;
      this._robotJumpFlameActive = true;
      this._robotJumpFlamePulse = 0;
      this._robotJumpFlameFadeInTimer = 0;
      return;
    }
    if (this.p.isJumping) {
      const holding = this.p.upKeyDown && !this.p.robotTouchedPad && (this.p.robotAccel || 0) < 1.5;
      if (holding) {
        this.p.robotAccel = (this.p.robotAccel || 0) + dt * 0.1;
        this.p.yVelocity += flip * grav * dt;
      } else {
        this.p._robotHold = false;
        this._robotJumpFlameActive = false;
      }
      this.p.yVelocity = this._gdTrunc(this.p.yVelocity - flip * grav * dt);
      if (this.playerIsFalling()) {
        this.p.isJumping = false;
        this.p._robotHold = false;
        this._robotJumpFlameActive = false;
      }
    } else {
      this.p.yVelocity = this._gdTrunc(this.p.yVelocity - flip * grav * dt);
      if (this.p.gravityFlipped) {
        this.p.yVelocity = Math.min(this.p.yVelocity, 30);
      } else {
        this.p.yVelocity = Math.max(this.p.yVelocity, -30);
      }
    }
    if (this.playerIsFalling()) {
      this.p.canJump = false;
      if (!this.p.isJumping) this._robotJumpFlameActive = false;
    }
  }
  _updateUfoJump(_dt) {
    const f23 = this.p.isMini ? 0.85 : 1;
    const flip = this.flipMod();
    const upStart = this.p.yVelocity * flip;
    if (this.p.gdAccel && ((upStart >= 0 && upStart < 16 / f23) || (upStart <= 0 && upStart > -12.8 / f23))) {
      this.p.gdAccel = false;
    }
    if (this.p.upKeyPressed) {
      const prioritizeOrb = this._shouldPrioritizeUfoOrbInput();
      this.p.upKeyPressed = false;
      if (prioritizeOrb) {
        this.p.queuedHold = false;
      } else {
        const _ufoJump = this.p.isMini ? 13.6 : 14;
        this._scene?._level?.gameEvent?.(15);
        if (this.p.yVelocity * flip < _ufoJump) {
          this.p.yVelocity = this._gdTrunc(_ufoJump * flip);
          if (this._slopeExitVel !== null && this._slopeExitVel !== undefined) {
            const _slopeVel = this._slopeExitVel * this._slopeLaunchMultiplier(this._prevSlopeAngle) * 0.75;
            if (_slopeVel * flip > 0) {
              const _boosted = this.p.yVelocity + _slopeVel * 0.5;
              const _cap = this.p.yVelocity * 1.4;
              this.p.yVelocity = this._gdTrunc(Math.abs(_boosted) > Math.abs(_cap) ? _cap : _boosted);
            }
          }
        }
        this.p.onGround = false;
        this.p.canJump = false;
        this.p.isJumping = true;
        this.p._gdLandFlag = false;
        try {
          if (!window.enableLDM) {
            this._flyParticle2Emitter.explode(6, this._scene._playerWorldX, b(this.p.y) + (this.p.gravityFlipped ? -18 : 18));
          }
        } catch(e) {}
      }
    }
    const _ufoMult = this.p.yVelocity * flip >= 2 * this._gdSpeedConsts().grav ? 1.2 : 0.8;
    const gravityScale = this.p.gravityScale > 0 ? this.p.gravityScale : 1;
    this.p.yVelocity = this._gdTrunc(this.p.yVelocity - flip * _ufoMult * p * gravityScale * _dt * 0.5 / f23);
    if (!this.p.gdAccel) {
      const upNow = Math.max(-12.8 / f23, Math.min(16 / f23, this.p.yVelocity * flip));
      this.p.yVelocity = this._gdTrunc(upNow * flip);
    }
    if (this.p.upKeyDown) {
      this.p.onGround = false;
    }
    if (this.p.isJumping && this.playerIsFalling()) {
      this.p.isJumping = false;
    }
  }
  _getSpiderSearchBounds(obj) {
    const radius = Number(obj?.hitbox_radius);
    if (Number.isFinite(radius) && radius > 0) {
      return {
        left: obj.x - radius,
        right: obj.x + radius,
        lower: obj.y - radius,
        upper: obj.y + radius
      };
    }

    const rad = (obj.rotationDegrees || 0) * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const halfW = obj.w / 2;
    const halfH = obj.h / 2;
    const rotatedHalfWidth = Math.abs(halfW * cos) + Math.abs(halfH * sin);
    const rotatedHalfHeight = Math.abs(halfW * sin) + Math.abs(halfH * cos);
    return {
      left: obj.x - rotatedHalfWidth,
      right: obj.x + rotatedHalfWidth,
      lower: obj.y - rotatedHalfHeight,
      upper: obj.y + rotatedHalfHeight
    };
  }

  _findSpiderTeleportHazard(goingUp, playerWorldX, playerSize, targetCenterY) {
    if (!Number.isFinite(targetCenterY)) return null;

    const xPad = Math.max(9, playerSize - 5);
    const yPad = xPad;
    const startY = this.p.y;
    const fromY = Math.min(startY, targetCenterY);
    const toY = Math.max(startY, targetCenterY);
    const nearbyObjects = this._gameLayer.getNearbySectionObjects(playerWorldX);
    let nearestHazard = null;
    let nearestDistance = Infinity;

    for (const obj of nearbyObjects) {
      if (!obj || (obj.type !== hazardType && obj.type !== "hazard")) continue;
      const bounds = this._getSpiderSearchBounds(obj);
      if (playerWorldX + xPad <= bounds.left || playerWorldX - xPad >= bounds.right) continue;
      if (bounds.upper < fromY - yPad || bounds.lower > toY + yPad) continue;

      const entryY = goingUp
        ? Math.max(startY, bounds.lower)
        : Math.min(startY, bounds.upper);
      const distance = Math.abs(entryY - startY);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestHazard = { obj, bounds };
      }
    }

    return nearestHazard;
  }

  _theresNothingThereTeleport(worldX, playerSize, fromJump = false) {
      const deathY = 6000;
      const oldY = this.p.y;
      const hazard = this._findSpiderTeleportHazard(
          true, worldX, playerSize, deathY
      );
      const targetY = hazard && !window.noClip ? (hazard.bounds.lower + hazard.bounds.upper) / 2 : deathY;
      this.flipGravity(true, 1.0);
      this.p.y = targetY;
      this.p.lastY = targetY;
      this.p.yVelocity = 0;
      this.p.pendingVelocity = null;
      this.p.onGround = false;
      this.p.onCeiling = false;
      this.p.canJump = false;
      this.p.isJumping = false;
      this.p.upKeyPressed = false;
      this.p.queuedHold = false;
      this._skipSlopeExit = true;
      this._lastCollisionWorldY = targetY;
      this._spawnSpiderTeleportEffects(oldY, targetY);
      if (!window.noClip) {
          this.killPlayer();
      } else {
          this.p.diedThisFrame = true;
          if (fromJump) {
              this.p._spiderTeleportNoclipDeathPending = true;
          }
      }
      return false;
  }

  _findSpiderTeleportSurface(goingUp, playerWorldX, playerSize) {
    const xPad = Math.max(9, playerSize - 5);
    let bestSurface = null;

    if (goingUp) {
      const ceilingY = this._gameLayer.getCeilingY();
      if (ceilingY !== null && ceilingY > this.p.y) {
        bestSurface = ceilingY;
      }
    } else {
      const floorY = this._gameLayer.getFloorY();
      if (floorY !== null && floorY < this.p.y) {
        bestSurface = floorY;
      }
    }

    const nearbyObjects = this._gameLayer.getNearbySectionObjects(playerWorldX);
    for (const obj of nearbyObjects) {
      if (obj.type !== solidType && obj.type !== slopeType) continue;
      const bounds = this._getSpiderSearchBounds(obj);
      if (playerWorldX + xPad <= bounds.left || playerWorldX - xPad >= bounds.right) continue;
      if (obj.type === slopeType) {
        const slopeX = Math.max(bounds.left, Math.min(bounds.right, playerWorldX));
        const slopeY = obj.getSlopeSurfaceY(slopeX);
        if (slopeY === null) continue;
        const offset = playerSize / Math.cos(Math.atan(obj.h / obj.w)) - playerSize;
        if (obj.slopeSolidBelow) {
          bounds.upper = Math.min(bounds.upper, slopeY + offset);
        } else {
          bounds.lower = Math.max(bounds.lower, slopeY - offset);
        }
      }

      if (goingUp) {
        const undersideSurface = bounds.lower;
        if (undersideSurface <= this.p.y + 0.5) continue;
        if (bestSurface === null || undersideSurface < bestSurface) {
          bestSurface = undersideSurface;
        }
      } else {
        const topSurface = bounds.upper;
        if (topSurface >= this.p.y - 0.5) continue;
        if (bestSurface === null || topSurface > bestSurface) {
          bestSurface = topSurface;
        }
      }
    }

    return bestSurface;
  }

  _faceSpiderObject(gameObj) {
    const source = gameObj._sidewaysSource || gameObj;
    const rad = (Number(source.rotationDegrees ?? source.orbRotation) || 0) * Math.PI / 180;
    const up = gameObj._sidewaysSource ? Math.sin(rad) : Math.cos(rad);
    this.flipGravity((up < -0.01) !== !!source.flipY, 1.0);
  }
  _snapSpiderRotation() {
    const p = this.p;
    if (p.isFlying || p.isUfo || p.isWave || p.isSwing || p.isBall || p.isSpider || p.isRobot) return;
    this.stopRotation();
    this._rotation = p.gravityFlipped ? Math.PI : 0;
  }
  _spiderTeleport(playerSize) {
    this.p.upKeyDown = false;
    if (this._scene) this._scene._stopJumpLatch = true;
    const playerWorldX = this._scene?._playerWorldX ?? centerX;
    const goingUp = !this.p.gravityFlipped;
    const nearestSurfaceY = this._findSpiderTeleportSurface(goingUp, playerWorldX, playerSize);

    if (nearestSurfaceY !== null && Number.isFinite(nearestSurfaceY)) {
      const oldSpiderTeleportY = this.p.y;
      const normalLandingY = goingUp ? nearestSurfaceY - playerSize : nearestSurfaceY + playerSize;
      const blockingHazard = this._findSpiderTeleportHazard(goingUp, playerWorldX, playerSize, normalLandingY);

      if (blockingHazard && !window.noClip) {
        const hazardCenterY = (blockingHazard.bounds.lower + blockingHazard.bounds.upper) / 2;
        this.p.y = Number.isFinite(hazardCenterY) ? hazardCenterY : normalLandingY;
        this._spawnSpiderTeleportEffects(oldSpiderTeleportY, this.p.y);
        this.p.yVelocity = 0;
        this.p.onGround = false;
        this.p.canJump = false;
        this.p.isJumping = false;
        this.killPlayer();
        return false;
      }

      this.p.y = normalLandingY;
      this.flipGravity(goingUp, 1.0);
      this.p.onCeiling = goingUp;
      if (blockingHazard && window.noClip) {
        this.p._spiderTeleportNoclipDeathPending = true;
        this.p.diedThisFrame = true;
      }
      this._spawnSpiderTeleportEffects(oldSpiderTeleportY, this.p.y);
      this.p.yVelocity = 0;
      this.p.onGround = true;
      this.p.canJump = true;
      this.p.isJumping = false;
    } else {
          if (goingUp && this._gameLayer._portalFreeMode) {
              this._theresNothingThereTeleport(
                  playerWorldX, playerSize, true
              );
              return;
          }
      this.flipGravity(goingUp, 1.0);
      this.p.yVelocity = 0;
      this.p.onGround = false;
      this.p.canJump = false;
      this.p.isJumping = false;
    }
    this._scene?._level?.gameEvent?.(18);
    return true;
  }
  _updateSpiderJump(dt) {
    if (!this.rotateActionActive) {
      this.updateGroundRotation(dt);
    }
    const playerSize = this.p.isMini ? 18 : 30;
    const _gravAmt = p * 0.6 * (this.p.gravityScale > 0 ? this.p.gravityScale : 1);
    const canSpiderTeleport = this.p.canJump || this.p.onGround || this.p.onCeiling;

    let prioritizeOrb = this._shouldPrioritizeGroundOrbInput();

    if (!prioritizeOrb && this.p.upKeyPressed && canSpiderTeleport) {
      this.p.upKeyPressed = false;
      this.p.queuedHold = false;

      if (!this._spiderTeleport(playerSize)) return;

      this.p._spiderTeleportAnimTimer = 0;
      this._spiderAnimTimer = (this._spiderAnimTimer || 0) + 0.12;
      if (!this._scene?._editorPlaytestActive) {
        this.p._spiderFlashDuration = 0.5;
        this.p._spiderFlashTimer = 0.5;
      }
      this.runRotateAction();
      return;
    }

    if (this.playerIsFalling()) {
      this.p.canJump = false;
    }
    this.p.yVelocity = this._gdTrunc(this.p.yVelocity - _gravAmt * dt * this.flipMod());
    if (this.p.gravityFlipped) {
      this.p.yVelocity = Math.min(this.p.yVelocity, 30);
    } else {
      this.p.yVelocity = Math.max(this.p.yVelocity, -30);
    }
    if (this.playerIsFalling()) {
      const _pastThreshold = this.p.gravityFlipped
        ? this.p.yVelocity > p * 2
        : this.p.yVelocity < -(p * 2);
      if (_pastThreshold) {
        this.p.onGround = false;
      }
    }
  }
  _isPortalCollisionType(colType) {
    const typeStr = String(colType || "");
    return typeStr.startsWith("portal_") || typeStr === speedType || typeStr === "speed";
  }

  _rotatedRectanglesOverlap(cx1, cy1, hw1, hh1, rotDeg1, cx2, cy2, hw2, hh2, rotDeg2 = 0) {
    const ra = (Number(rotDeg1) || 0) * Math.PI / 180;
    const rb = (Number(rotDeg2) || 0) * Math.PI / 180;
    const ac = Math.cos(ra), as = Math.sin(ra);
    const bc = Math.cos(rb), bs = Math.sin(rb);
    const dx = cx2 - cx1, dy = cy2 - cy1;
    for (let i = 0; i < 4; i++) {
      let x, y;
      if (i === 0) { x = ac; y = as; }
      else if (i === 1) { x = -as; y = ac; }
      else if (i === 2) { x = bc; y = bs; }
      else { x = -bs; y = bc; }
      const distance = Math.abs(dx*x + dy*y);
      const ar = hw1*Math.abs(x*ac + y*as) + hh1*Math.abs(x*(-as) + y*ac);
      const br = hw2*Math.abs(x*bc + y*bs) + hh2*Math.abs(x*(-bs) + y*bc);
      if (distance >= ar + br) return false;
    }
    return true;
  }

  _isPlayerTouchingPortalHitbox(portalObj, playerWorldX, playerWorldY, playerHalfSize, previousWorldX = null, previousWorldY = null) {
    if (!portalObj) return false;

    const portalHalfW = (Number(portalObj.w) || 0) / 2;
    const portalHalfH = (Number(portalObj.h) || 0) / 2;
    const playerHalf = Math.max(0, Number(playerHalfSize) || 0);

    if (portalHalfW <= 0 || portalHalfH <= 0 || playerHalf <= 0) {
      return false;
    }

    const portalCenterX = Number(portalObj.x) || 0;
    const portalCenterY = Number(portalObj.y) || 0;
    const portalRotation = -(Number(portalObj.rotationDegrees) || 0);
    const touchesAt = (worldX, worldY) => this._rotatedRectanglesOverlap(
      portalCenterX,
      portalCenterY,
      portalHalfW,
      portalHalfH,
      portalRotation,
      Number(worldX) || 0,
      Number(worldY) || 0,
      playerHalf,
      playerHalf,
      0
    );

    if (touchesAt(playerWorldX, playerWorldY)) return true;

    const prevX = Number(previousWorldX);
    const prevY = Number(previousWorldY);
    const curX = Number(playerWorldX);
    const curY = Number(playerWorldY);
    if (!Number.isFinite(prevX) || !Number.isFinite(prevY) || !Number.isFinite(curX) || !Number.isFinite(curY)) {
      return false;
    }

    const dx = curX - prevX;
    const dy = curY - prevY;
    const distance = Math.max(Math.abs(dx), Math.abs(dy));
    if (distance <= 0) return false;

    const rad = portalRotation * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const toLocal = (worldX, worldY) => {
      const lx = worldX - portalCenterX;
      const ly = worldY - portalCenterY;
      return {
        x: lx * cos + ly * sin,
        y: lx * -sin + ly * cos
      };
    };
    const start = toLocal(prevX, prevY);
    const end = toLocal(curX, curY);
    const segDx = end.x - start.x;
    const segDy = end.y - start.y;
    const expandedHalfW = portalHalfW + playerHalf;
    const expandedHalfH = portalHalfH + playerHalf;
    let tMin = 0;
    let tMax = 1;
    const clipAxis = (startValue, deltaValue, minValue, maxValue) => {
      if (Math.abs(deltaValue) < 1e-8) {
        return startValue >= minValue && startValue <= maxValue;
      }
      let t1 = (minValue - startValue) / deltaValue;
      let t2 = (maxValue - startValue) / deltaValue;
      if (t1 > t2) {
        const swap = t1;
        t1 = t2;
        t2 = swap;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      return tMin <= tMax;
    };

    if (clipAxis(start.x, segDx, -expandedHalfW, expandedHalfW) &&
        clipAxis(start.y, segDy, -expandedHalfH, expandedHalfH)) {
      return true;
    }

    const steps = Math.min(12, Math.max(2, Math.ceil(distance / Math.max(1, playerHalf))));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (touchesAt(prevX + dx * t, prevY + dy * t)) return true;
    }

    return false;
  }

  checkCollisions(_0x2f5078) {
    this.noclipStats.totalFrames++;
    this.p.diedThisFrame = false;
    if (this.p.safeHeadTicks > 0) this.p.safeHeadTicks--;
    if (this.p.flipHeadTicks > 0) this.p.flipHeadTicks--;
    if (this.p.jBlockTicks > 0) this.p.jBlockTicks--;
    this._forceIds = null;
    if (this.p._spiderTeleportNoclipDeathPending) {
      this.p.diedThisFrame = true;
      this.p._spiderTeleportNoclipDeathPending = false;
    }
    if (!this.p.upKeyDown || (this.p.upKeyDown && !this.p.wasUpKeyDown)) {
      this.p._orbActivationConsumedForPress = false;
    }
    const playerSize = this.p.isMini ? 18 : 30;
    const waveHitSize = this.p.isMini ? 6 : 9;
    let pieceWidth = _0x2f5078 + centerX;
    const previousWorldX = Number.isFinite(this._lastCollisionWorldX) ? this._lastCollisionWorldX : pieceWidth;
    const playersY = this.p.y;
    const playersLastY = this.p.lastY;
    const previousCollisionWorldY = Number.isFinite(this._lastCollisionWorldY) ? this._lastCollisionWorldY : playersLastY;
    const gamemodeAddition = this.p.isWave ? 0 : (this.p.isFlying || this.p.isUfo || this.p.isSwing ? 12 : 20);
    this.p.collideTop = 0;
    this.p.collideBottom = 0;
    this.p.onCeiling = false;
    this.p.touchingRing = false;
    this._onSlopeAngle = null;
    this._activeSlopeObj = null;
    this._activeSlopeAngle = null;
    this._gdWasOnSlope = !!this._gdIsOnSlope;
    this._gdIsOnSlope = false;
    this._prevShipHeadSlopeContact = this._shipHeadSlopeContact;
    this._shipHeadSlopeContact = null;
    const _modeSig = (this.p.isFlying ? 1 : 0) | (this.p.isBall ? 2 : 0) | (this.p.isWave ? 4 : 0) | (this.p.isUfo ? 8 : 0)
      | (this.p.isSpider ? 16 : 0) | (this.p.isRobot ? 32 : 0) | (this.p.isSwing ? 64 : 0);
    if (this._gdModeSig !== _modeSig) {
      if (this._gdModeSig !== undefined) this._gdModeTick = this._scene?._physicsTick;
      this._gdModeSig = _modeSig;
    }
    let _0x30410f = false;
    let _boostedThisStep = false;
    let _teleportedThisStep = false;
    let _orbInputConsumedThisStep = false;
    let _touchingTeleportDuringRespawnIgnore = false;
    let bestSlopeCandidate = null;
    let bestSlopeGameObj = null;
    const preferHighestSlopeSurface = !this.p.gravityFlipped;
    let _slopeKillPending = false;
    let _snappedSlopeThisFrame = false;
    let _slopeTangentThisFrame = 0;
    let _slopeBlockedThisStep = false;
    const _0x198534 = this._gameLayer.getNearbySectionObjects(pieceWidth);
    this._waveSlideActive = false;
    if (this.p.isWave) {
      for (let dObj of _0x198534) {
        if (dObj.type !== dBlockType) continue;
        const dRad = dObj.rotationDegrees * Math.PI / 180;
        const dHalfW = Math.abs(dObj.w / 2 * Math.cos(dRad)) + Math.abs(dObj.h / 2 * Math.sin(dRad));
        const dHalfH = Math.abs(dObj.w / 2 * Math.sin(dRad)) + Math.abs(dObj.h / 2 * Math.cos(dRad));
        if (pieceWidth + waveHitSize > dObj.x - dHalfW && pieceWidth - waveHitSize < dObj.x + dHalfW &&
            playersY + waveHitSize > dObj.y - dHalfH && playersY - waveHitSize < dObj.y + dHalfH) {
          this._waveSlideActive = true;
          break;
        }
      }
    }
    const _stepDashPress = this.p.isDashing ? Math.abs(this.p.dashYVelocity || 0) : 0;
    const _currentOrbTouches = new Set();
    const _currentMultiContacts = new Set();
    for (let gameObj of _0x198534) {
      if (gameObj._bpRot !== gameObj.rotationDegrees || gameObj._bpW !== gameObj.w || gameObj._bpH !== gameObj.h) {
        const rad = gameObj.rotationDegrees * Math.PI / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const halfW = gameObj.w / 2;
        const halfH = gameObj.h / 2;
        gameObj._bpRot = gameObj.rotationDegrees;
        gameObj._bpW = gameObj.w;
        gameObj._bpH = gameObj.h;
        gameObj._bpHalfWidth = Math.abs(halfW * cos) + Math.abs(halfH * sin);
        gameObj._bpHalfHeight = Math.abs(halfW * sin) + Math.abs(halfH * cos);
      }
      const rotatedHalfWidth = gameObj._bpHalfWidth;
      const rotatedHalfHeight = gameObj._bpHalfHeight;
      const rotatedLeft = gameObj.x - rotatedHalfWidth;
      const rotatedRight = gameObj.x + rotatedHalfWidth;
      const rotatedTop = gameObj.y - rotatedHalfHeight;
      const rotatedBottom = gameObj.y + rotatedHalfHeight;
      const _broadSize = this.p.isWave ? waveHitSize : playerSize;
      const _hasCircleHitbox = gameObj.hitbox_radius !== undefined && gameObj.hitbox_radius !== null;
      const _colType = gameObj.type;
      const _rotatedHazard = !_hasCircleHitbox && _colType === hazardType && gameObj.rotationDegrees % 90 !== 0;
      const _special = _colType === slopeType || _colType === "portal_teleport";
      if (!_special) {
        if (_hasCircleHitbox) {
          const dx = pieceWidth - gameObj.x, r = gameObj.hitbox_radius + _broadSize;
          if (dx * dx > r * r) continue;
        } else if (!_rotatedHazard && (pieceWidth + _broadSize <= gameObj.x - rotatedHalfWidth || pieceWidth - _broadSize >= gameObj.x + rotatedHalfWidth)) continue;
      }
      let _broadPhaseHit;
      if (_hasCircleHitbox) {
        const _dx = pieceWidth - gameObj.x;
        const _dy = playersY - gameObj.y;
        _broadPhaseHit = (_dx * _dx + _dy * _dy) <= (gameObj.hitbox_radius + _broadSize) * (gameObj.hitbox_radius + _broadSize);
      } else if (_rotatedHazard) {
          const playerRotation = this.p.isWave ? 0 : -this._rotation * 180 / Math.PI;
          _broadPhaseHit = this._rotatedRectanglesOverlap(
              pieceWidth, playersY,
              _broadSize, _broadSize, playerRotation,
              gameObj.x, gameObj.y,
              gameObj.w / 2, gameObj.h / 2,
              -gameObj.rotationDegrees
          );
      } else {
        _broadPhaseHit = !(_special && (pieceWidth + _broadSize <= gameObj.x - rotatedHalfWidth || pieceWidth - _broadSize >= gameObj.x + rotatedHalfWidth)) && !(playersY + _broadSize <= gameObj.y - rotatedHalfHeight) && !(playersY - _broadSize >= gameObj.y + rotatedHalfHeight);
      }
      if (!_broadPhaseHit && _colType === slopeType && this._wasHoldingShipHeadSlope(gameObj, pieceWidth)) {
        _broadPhaseHit = true;
      }
      if (!_broadPhaseHit && _colType === "portal_teleport") {
        _broadPhaseHit = this._isPlayerTouchingPortalHitbox(gameObj, pieceWidth, playersY, _broadSize, previousWorldX, previousCollisionWorldY);
      }
      if (!_broadPhaseHit && _colType === sBlockType && this.p.isDashing) {
        const _sReach = Math.abs(this.p.dashYVelocity || 0) + 2;
        _broadPhaseHit = !(pieceWidth + _broadSize <= rotatedLeft) && !(pieceWidth - _broadSize >= rotatedRight) && !(playersY + _broadSize + _sReach <= rotatedTop) && !(playersY - _broadSize - _sReach >= rotatedBottom);
      }
      if (_broadPhaseHit) {
        let left = gameObj.x - gameObj.w / 2;
        let right = gameObj.x + gameObj.w / 2;
        let top = gameObj.y - gameObj.h / 2;
        let bottom = gameObj.y + gameObj.h / 2;
        if (!_hasCircleHitbox && this._isPortalCollisionType(_colType)) {
          _broadPhaseHit = _colType === "portal_teleport"
            ? this._isPlayerTouchingPortalHitbox(gameObj, pieceWidth, playersY, _broadSize, previousWorldX, previousCollisionWorldY)
            : this._isPlayerTouchingPortalHitbox(gameObj, pieceWidth, playersY, _broadSize);
          if (!_broadPhaseHit) continue;
        }
        if ((_colType === jumpPadType || _colType === jumpRingType || this._isPortalCollisionType(_colType)) && this._canMultiActivate(gameObj)) {
          _currentMultiContacts.add(gameObj._sidewaysSource || gameObj);
        }
        if (_colType === "portal_teleport" && this._ignoreTeleportUntilClear) {
          _touchingTeleportDuringRespawnIgnore = true;
          this._setObjectActivated(gameObj, true);
          continue;
        }
        if (this.p.ignorePortals && (_colType.startsWith("portal_") || _colType === "speed")) {
          if (_colType === "portal_teleport") _touchingTeleportDuringRespawnIgnore = true;
          this._setObjectActivated(gameObj, true);
          continue;
        }
        if ((this._scene._getGamemodePortalMode?.(_colType) || _colType === "portal_dual_on" || _colType === "portal_dual_off") &&
            !this._isObjectActivated(gameObj)) {
          this._gameLayer.setPortalFreeMode(gameObj.freeMode);
        }
        const makeportalguide = (_colType.startsWith("portal_") || _colType === "speed") && !this._isObjectActivated(gameObj) && window.enablePortalGuide !== false;
        if (this._isPortalCollisionType(_colType) && !this._isObjectActivated(gameObj)) {
          if (_colType === speedType || _colType === "speed") {
            if (!gameObj._orbRingEffectByPlayer) gameObj._orbRingEffectByPlayer = {};
            const portalActivationKey = this._getActivationKey();
            if (!gameObj._orbRingEffectByPlayer[portalActivationKey]) {
              gameObj._orbRingEffectByPlayer[portalActivationKey] = true;
              this._orbRingHitEffect(gameObj, true);
            }
          } else {
            this._orbpadHitEffect(gameObj);
          }
          this._objectGameEvent(gameObj, _colType);
        }
        if (_colType === "portal_teleport") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            let targetY = Number(gameObj.teleportTargetY);
            if (Number.isFinite(targetY)) {
              const targetX = Number(gameObj.teleportTargetX);
              const currentCeilingY = this._gameLayer?.getCeilingY?.();
              if (currentCeilingY !== null && currentCeilingY !== undefined) {
                const ceilingExitY = currentCeilingY - playerSize - 1;
                if (targetY >= ceilingExitY) targetY = ceilingExitY;
              }
              this._playPortalShine({
                ...gameObj,
                x: Number.isFinite(targetX) ? targetX : gameObj.x,
                portalX: Number.isFinite(targetX) ? targetX : gameObj.portalX,
                portalY: targetY,
                flipX: true,
                portalFlipX: true
              });
              this.p.y = targetY;
              this.p.lastY = targetY;
              this.p.lastGroundPosY = targetY;
              if (Math.abs(targetY - playersY) > 0.001) {
                this.p.onGround = false;
                this.p.canJump = false;
              }
              _boostedThisStep = true;
              this._streak.breakPath();
              if (gameObj.teleport) this._scene._applyTeleportSettings?.(this, this.p, gameObj.teleport, () => 180 - gameObj.teleport.rot + (gameObj.teleport.flipX ? 0 : 180));
              _teleportedThisStep = true;
              this._lastCollisionWorldY = targetY;
              break;
            }
          }
        } else if (_colType === "portal_fly") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this.exitRobotMode();
            this.exitBallMode();
            this.exitWaveMode();
            this.exitShipMode();
            this.exitUfoMode();
            this.exitSwingMode();
            this.enterShipMode(gameObj);
          }
        } else if (_colType === "portal_swing") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this.enterSwingMode(gameObj);
          }
        } else if (_colType === portalWaveType) {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this.exitRobotMode();
            this.exitBallMode();
            this.exitShipMode();
            this.exitWaveMode();
            this.exitUfoMode();
            this.exitSwingMode();
            this.enterWaveMode(gameObj);
          }
        } else if (_colType === portalUfoType) {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this.exitRobotMode();
            this.exitBallMode();
            this.exitWaveMode();
            this.exitShipMode();
            this.exitSwingMode();
            this.enterUfoMode(gameObj);
          }
        } else if (_colType === "portal_cube") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this.exitSpiderMode();
            this.exitRobotMode();
            this.exitShipMode();
            this.exitBallMode();
            this.exitWaveMode();
            this.exitUfoMode();
            this.exitSwingMode();
          }
        } else if (_colType === "portal_ball") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this.exitRobotMode();
            this.exitShipMode();
            this.exitWaveMode();
            this.exitUfoMode();
            this.exitBallMode();
            this.exitSwingMode();
            this.enterBallMode(gameObj);
          }
        } else if (_colType === "portal_robot") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            const _portalRobotYVelocity = this.p.yVelocity;
            this.exitShipMode();
            this.exitBallMode();
            this.exitWaveMode();
            this.exitUfoMode();
            this.exitSpiderMode();
            this.exitRobotMode();
            this.exitSwingMode();
            if (Number.isFinite(_portalRobotYVelocity)) this.p.yVelocity = _portalRobotYVelocity;
            this.enterRobotMode(gameObj);
          }
        } else if (_colType === "portal_spider") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            const _portalSpiderYVelocity = this.p.yVelocity * (this.p.isSwing && !this._slopeRiding ? 0.5 : 1);
            this.exitShipMode();
            this.exitRobotMode();
            this.exitBallMode();
            this.exitWaveMode();
            this.exitUfoMode();
            this.exitSpiderMode();
            this.exitSwingMode();
            if (Number.isFinite(_portalSpiderYVelocity)) this.p.yVelocity = _portalSpiderYVelocity;
            this.enterSpiderMode(gameObj);
          }
        } else if (_colType === "portal_swing") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this.enterSwingMode(gameObj);
          }
        } else if (_colType === "portal_gravity_down") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj, 2);
            if (this.p.gravityFlipped) this._iconEffectBoostTrail = true;
            if (this.p.gravityFlipped) {
              this.playGravityEffect(false);
            }
            this.flipGravity(false, 0.5);
            this.updateballrotation(true);
          }
        } else if (_colType === "portal_gravity_up") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj, 2);
            if (!this.p.gravityFlipped) this._iconEffectBoostTrail = true;
            if (!this.p.gravityFlipped) {
              this.playGravityEffect(true);
            }
            this.flipGravity(true, 0.5);
            this.updateballrotation(true);
          }
        } else if (_colType === "portal_gravity_toggle") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj, 2);
            this._iconEffectBoostTrail = true;
            this.playGravityEffect(!this.p.gravityFlipped);
            this.flipGravity(!this.p.gravityFlipped, 0.5);
            this.updateballrotation(true);
          }
        } else if (_colType === "portal_mirror_on") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            if (!this._scene?._editorPlaytestActive) {
              if (this._scene?.toggleMirror) {
                if (this._scene.toggleMirror(true)) this.spawnPortalCircle(0xff9600, gameObj);
              } else {
                this.p.mirrored = true;
              }
              this.updateballrotation(false, null, false);
            }
          }
        } else if (_colType === "portal_mirror_off") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            if (!this._scene?._editorPlaytestActive) {
              if (this._scene?.toggleMirror) {
                if (this._scene.toggleMirror(false)) this.spawnPortalCircle(0x00ffff, gameObj);
              } else {
                this.p.mirrored = false;
              }
              this.updateballrotation(false, null, false);
            }
          }
        } else if (_colType === "portal_mini_on") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this.p.isMini = true;
          }
        } else if (_colType === "portal_mini_off") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this.p.isMini = false;
          }
        } else if (_colType === "portal_dual_on") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this._scene._enableDualMode(gameObj);
          }
        } else if (_colType === "portal_dual_off") {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            this._scene._disableDualMode(this);
          }
        } else if (_colType === speedType) {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._playPortalShine(gameObj);
            if (typeof gameObj.speedValue === "number") {
              playerSpeed = gameObj.speedValue;
            }
          }
    }
		if (makeportalguide) {
          this._makeportalguide(gameObj);
        } else if (_colType === jumpPadType) {
          if (!this._isObjectActivated(gameObj)) {
            this._setObjectActivated(gameObj, true);
            this._orbpadHitEffect(gameObj);
            this._objectGameEvent(gameObj, _colType);
            const _padId = gameObj.padId;
            if (_padId === 67) {
              const physicsTick = this._scene?._physicsTick;
              if (Number.isFinite(physicsTick)) {
                if (physicsTick - (this.p._lastBluePadTick ?? -Infinity) < 5) {
                  continue;
                }
                this.p._lastBluePadTick = physicsTick;
              }
            }
            const _grav = 2;
            const _fm = this.flipMod();
            let _padVel = 0;
            let _padFlip = false;
            let _padNextTickVel = null;
            if (_padId === 3005) {
              this._faceSpiderObject(gameObj);
              if (!this._spiderTeleport(playerSize)) continue;
              this._syncOtherDualGravityForBlueBoost();
              this._snapSpiderRotation();
              if (this.p.isBall) {
                const gravityDir = this.p.gravityFlipped ? -1 : 1;
                this.p.ballNormalRotate = this.p.mirrored ? -gravityDir : gravityDir;
                this.p.ballShouldRotate = true;
                this.p.ballRotateOpposite = this.p.gravityFlipped;
                this.p.ballHitPad = true;
              }
              this.p.isJumping = false;
              _boostedThisStep = true;
                _teleportedThisStep = true;
                bestSlopeCandidate = null;
                _slopeKillPending = false;
                break;
            } else {
              const _padMini = this.p.isMini;
              let _bump = 1;
              if (_padId === 140) {
                _bump = (this.p.isFlying || this.p.isSwing) ? 0.35 : this.p.isUfo ? 0.4 : (this.p.isBall || this.p.isSpider) ? 0.7 : 0.65;
              } else if (_padId === 1332) {
                _bump = (this.p.isFlying || this.p.isSwing) ? (_padMini ? 0.95 : 0.63) : this.p.isUfo ? (_padMini ? 0.98 : 0.6) : 1.25;
              } else if (_padId === 67) {
                _bump = 0.8;
                _padFlip = true;
              }
              _padVel = 16 * _grav * _bump * (_padMini ? 0.8 : 1) * ((this.p.isBall || this.p.isSpider) ? 0.6 : 1);
              if (this.p.isSwing) {
                switch (_padId) {
                  case 35:   _padVel = 19.2; break;
                  case 140:  _padVel = 12.48; break;
                  case 1332: _padVel = 24; break;
                  case 67:   _padVel = 7.68; break;
                }
              }
              this.p.gdAccel = _padId === 1332 || this.p.isSwing;
              if (this.p.isRobot && String(window.settingsMap?.["kA34"] ?? "0") === "1") this.p.robotTouchedPad = true;
              this.p.isJumping = true;
              this.p._gdLandFlag = false;
              this.p.onGround = false;
              this.p.canJump = false;
              this.p.yVelocity = this._gdTrunc(_fm * _padVel);
              if (_padFlip) {
                this.flipGravity(!this.p.gravityFlipped, this.p.isSwing ? 1 : 0.5);
                if (_padId === 67) {
                  this._syncOtherDualGravityForBlueBoost();
                  this.playGravityEffect(this.p.gravityFlipped);
                }
              }
              if (this.p.isBall) {
                this.updateballrotation(false, 0.49);
                this.p.ballHitPad = true;
              }
              if (_padNextTickVel !== null) {
                this.p.pendingVelocity = _padNextTickVel;
              }
              this.runRotateAction();
              _boostedThisStep = true;
              this._iconEffectBoostTrail = true;
            }
            if (gameObj._padParticleEmitter) {
              const origX = gameObj._padParticleEmitter.x;
              const origY = gameObj._padParticleEmitter.y;
              const hitX = this._scene._playerWorldX;
              const hitY = b(this.p.y) + (this.p.gravityFlipped ? -24 : 24);
              if (typeof gameObj._padParticleEmitter.emitParticleAt === "function") {
                gameObj._padParticleEmitter.emitParticleAt(hitX, hitY, 24);
              } else {
                gameObj._padParticleEmitter.explode(24, hitX, hitY);
                gameObj._padParticleEmitter.start();
                gameObj._padParticleEmitter.setPosition(origX, origY);
              }
            }
          }
        } else if (_colType === jumpRingType) {
          const _orbId = gameObj.orbId;
          const _isDash = (_orbId === 1704 || _orbId === 1751);
          const justPressed = this.p.upKeyDown && !this.p.wasUpKeyDown;
          const _needsClick = !_orbInputConsumedThisStep && !this.p._orbActivationConsumedForPress && ((this.p.isFlying || this.p.isUfo || this.p.isWave || this.p.isSwing) ? justPressed : (justPressed || (this.p.queuedHold && this.p.upKeyDown)));
          const _isToggleOrb = _orbId === 3643 || _orbId === 1594;
          if (!_isToggleOrb || gameObj.claimTouch) this.p.touchingRing = true;
          if (!this._touchingOrbObjects.has(gameObj)) {
            this._orbRingHitEffect(gameObj);
          }
          _currentOrbTouches.add(gameObj);
          if (_isToggleOrb) {
            if (_needsClick && (this._canMultiActivate(gameObj) || !this._isObjectActivated(gameObj)) && gameObj._eeTogglePress !== this.p._pressCount) {
              if (gameObj.claimTouch) _orbInputConsumedThisStep = true;
              this._pressToggleOrb(gameObj);
            }
            continue;
          }
          if ((this._canMultiActivate(gameObj) || !this._isObjectActivated(gameObj)) && _needsClick) {
            this._orbpadHitEffect(gameObj, true);
            this._objectGameEvent(gameObj, _colType);
            if (_isDash) {
              const dashHoldTicks = this._getDashHoldTicks(gameObj) + 1;
              this._setDashHoldTicks(gameObj, dashHoldTicks);
              if (dashHoldTicks < 2) {
                this._setObjectActivated(gameObj, true);
                _orbInputConsumedThisStep = true;
                this._consumeOrbActivationInput();
                const _dashRad = (gameObj.orbRotation || 0) * Math.PI / 180;
                const _maxDashAngle = 70 * Math.PI / 180;
                const _forwardAngle = Math.atan2(Math.sin(_dashRad), Math.abs(Math.cos(_dashRad)));
                const _dashAngle = Math.max(-_maxDashAngle, Math.min(_maxDashAngle, _forwardAngle));
                const _dashForward = Number.isFinite(Number(playerSpeed)) ? Number(playerSpeed) : 11.540004;
                const _platDash = this._startPlatformerDash(gameObj.dash);
                const _dashVelY = _platDash ? _platDash.vy : -Math.tan(_dashAngle) * _dashForward;
                if (_orbId === 1751) {
                  this.flipGravity(!this.p.gravityFlipped);
                  this._syncOtherDualGravityForBlueBoost();
                }
                this.p.isDashing = true;
                this._scene?._level?.gameEvent?.(23);
                this.p.dashYVelocity = _dashVelY;
                this.p.yVelocity = _dashVelY;
                this._dashFlashTimer = this._dashFlashDuration;
                this._applyDashFlash(1);
                this.p.onGround = false;
                this.p.canJump = false;
                this.p.isJumping = false;
                if (this.p.isBall) {
                  this.updateballrotation(false, 0.3);
                  this.p.ballHitPad = true;
                  this.p.ballRotation2 = 0;
                }
                this.stopRotation();
                _boostedThisStep = true;
                this._iconEffectBoostTrail = true;
                this._markActivatedOrbSprites(gameObj);
              }
            } else {
              this._setObjectActivated(gameObj, true);
              _orbInputConsumedThisStep = true;
              this._consumeOrbActivationInput();
              if (_orbId === 3644) {
                this._gameLayer._activateToggleOrb(gameObj);
                this._markActivatedOrbSprites(gameObj);
                continue;
              }
              const _fm = this.flipMod();
              const _cubeJump = 22.360064;
              let _orbVel = 0;
              let _flipBefore = false;
              let _flipAfter = false;
              if (_orbId === 3027) {
                this._markActivatedOrbSprites(gameObj);
                this._iconEffectBoostTrail = true;
                this._scene._teleportFromOrb(this, gameObj);
                _boostedThisStep = true;
                _teleportedThisStep = true;
                bestSlopeCandidate = null;
                _slopeKillPending = false;
                break;
              }
              if (_orbId === 444 || _orbId === 3004) {
                this._faceSpiderObject(gameObj);
                if (!this._spiderTeleport(this.p.isMini ? 18 : 30)) continue;
                this._syncOtherDualGravityForBlueBoost();
                this._snapSpiderRotation();
                _boostedThisStep = true;
                  _teleportedThisStep = true;
                  bestSlopeCandidate = null;
                  _slopeKillPending = false;
                this._markActivatedOrbSprites(gameObj);
                  break;
              } else if (this.p.isWave) {
                if (_orbId === 84 || _orbId === 1022) {
                  this.flipGravity(!this.p.gravityFlipped);
                  this._syncOtherDualGravityForBlueBoost();
                  this.playGravityEffect(this.p.gravityFlipped);
                  _boostedThisStep = true;
                  this._iconEffectBoostTrail = true;
                  this._markActivatedOrbSprites(gameObj);
                }
              } else {
                const _yS = this._gdSpeedConsts().yStart;
                const _oMini = this.p.isMini ? 0.8 : 1;
                const _oShip = !!(this.p.isFlying || this.p.isSwing);
                const _oUfo = !!this.p.isUfo;
                const _oBall = !!this.p.isBall;
                const _oRobot = !!this.p.isRobot;
                const _oSpider = !!this.p.isSpider;
                if (_orbId === 1330) {
                  _orbVel = _oShip ? -28 : _oUfo ? -22.4 : _oSpider ? -33 : -30;
                  this.p.gdAccel = true;
                  if (_oSpider && this.p.upKeyDown) this.p._spiderOrbHold = true;
                } else {
                  let _base;
                  if (_orbId === 141) {
                    _base = _oShip ? 0.37 : _oUfo ? 0.42 : _oBall ? 0.77 : 0.72;
                  } else if (_orbId === 1333) {
                    _base = _oShip ? (this.p.isMini ? 1.4 : 1) : _oUfo ? (this.p.isMini ? 1.36 : 1.02) : _oBall ? 1.34 : _oRobot ? 1.28 : _oSpider ? 1.34 : 1.38;
                    this.p.gdAccel = true;
                  } else if (_orbId === 84) {
                    _base = 0.8;
                    _flipAfter = true;
                  } else if (_orbId === 1022) {
                    _base = _oShip ? 0.7 : 1;
                    _flipBefore = true;
                  } else {
                    _base = _oRobot ? 0.9 : 1;
                  }
                  if (this.p.isSwing) {
                    switch (_orbId) {
                      case 36:   _base = 0.6; break;
                      case 141:  _base = 0.432; break;
                      case 1333: _base = 0.828; break;
                      case 84:   _base = 0.24; break;
                      case 1022: _base = 0.6; break;
                    }
                  }
                  _orbVel = _yS * _base * _oMini;
                  if (_oBall || _oSpider) _orbVel *= 0.7;
                }
                if (this.p.isSwing) { this.p.gdAccel = true; this.p._swingFlipPending = false; }
                this.p.isJumping = true;
                this.p._gdLandFlag = false;
                this.p.onGround = false;
                this.p.canJump = false;
                if (_flipBefore) {
                  this.flipGravity(!this.p.gravityFlipped);
                  this._syncOtherDualGravityForBlueBoost();
                  this.playGravityEffect(this.p.gravityFlipped);
                  this.p.yVelocity = this._gdTrunc(this.flipMod() * _orbVel);
                } else {
                  this.p.yVelocity = this._gdTrunc(_fm * _orbVel);
                }
                if (_orbId === 1330) {
                  this.p.wasBoosted = false;
                }
                if (this.p.isBall) {
                  const gravityDir = this.p.gravityFlipped ? -1 : 1;
                  this.p.ballNormalRotate = this.p.mirrored ? -gravityDir : gravityDir;
                  this.p.ballShouldRotate = true;
                  this.p.ballRotateOpposite = true;
                  this.p.ballRotation2 = 0;
                }
                this.runRotateAction();
                _boostedThisStep = true;
                this._iconEffectBoostTrail = true;
                if (_flipAfter) {
                  this.flipGravity(!this.p.gravityFlipped, this.p.isSwing ? 1 : 0.5);
                  this._syncOtherDualGravityForBlueBoost();
                  this.playGravityEffect(this.p.gravityFlipped);
                }
                if (this.p.isBall) {
                  this.updateballrotation(true, 0.3);
                  this._spinPlatformerBall();
                }
                this._markActivatedOrbSprites(gameObj);
              }
            }
          } else if (_isDash && !this.p.upKeyDown) {
            this._setDashHoldTicks(gameObj, 0);
          }
        } else if (_colType === coinType && gameObj.collect) {
          this._gameLayer._collectItem(gameObj);
        } else if (_colType === coinType) {
          if (window.noClip) continue;
          if (!this._isObjectActivated(gameObj)) {
            const isEditorSession = !!window.isEditor;
            if (gameObj.secretCoinId !== undefined && this._scene?._practicedMode?.practiceMode) {
              continue;
            }
            if (!isEditorSession && gameObj.userCoinId !== undefined && this._scene?._practicedMode?.practiceMode) {
              continue;
            }
            if (gameObj.secretCoinId !== undefined && !gameObj._secretCoinCompleted && !this._gameLayer.tryCollectSecretCoin(gameObj)) {
              continue;
            }
            if (gameObj.userCoinId !== undefined && !gameObj._userCoinCompleted && !this._gameLayer.tryCollectUserCoin(gameObj)) {
              continue;
            }
            this._setObjectActivated(gameObj, true);
            if (gameObj._coinParticleEmitter) {
              gameObj._coinParticleEmitter._coinParticleStopped = true;
              gameObj._coinParticleEmitter.stop();
            }
            this._gameLayer?._spawnParticleBurst?.(
              gameObj.x,
              b(gameObj.y) + 5,
              gameObj.secretCoinId !== undefined ? 0xffff00 : 0xd0d0d0,
              gameObj.w,
              gameObj.h,
              10 + Math.floor(Math.random() * 5),
              { yJitter: 3, speedMin: 85, speedRange: 70, jumpBoost: 75 }
            );
            const isProgressCoin = gameObj.secretCoinId !== undefined || gameObj.userCoinId !== undefined;
            if (isProgressCoin) {
              const activationKey = this._getActivationKey();
              gameObj._orbRingEffectByPlayer ||= {};
              if (!gameObj._orbRingEffectByPlayer[activationKey]) {
                gameObj._orbRingEffectByPlayer[activationKey] = true;
                this._orbRingHitEffect(gameObj);
              }
            }
            this._orbpadHitEffect(gameObj);
            if (gameObj.userCoinId !== undefined) this._scene?._level?.gameEvent?.(62);
            try {
              const _coinSpr = this._gameLayer._coinSprites.find(s => s && s.active && Math.abs(s._coinWorldX - gameObj.x) < 2 && Math.abs(s._coinWorldY - gameObj.y) < 2);
              if (_coinSpr && _coinSpr.scene) {
                const _startY = _coinSpr.y;
                _coinSpr._coinPickupAnimating = true;
                _coinSpr._animInterval = Math.max(20, (_coinSpr._coinBaseAnimInterval || 100) / 2);
                _coinSpr.scene.tweens.add({
                  targets: _coinSpr,
                  y: _startY - 120,
                  duration: 180,
                  ease: 'Quad.Out',
                  onComplete: () => {
                    if (!_coinSpr.scene) return;
                    _coinSpr.scene.tweens.add({
                      targets: _coinSpr,
                      y: _startY + 600,
                      alpha: 0,
                      duration: 1200,
                      ease: 'Quad.In',
                      onComplete: () => {
                        try { _coinSpr.setVisible(false); } catch(e) {}
                      }
                    });
                  }
                });
              }
            } catch(e) {}
          }
        } else if (_colType === hazardType) {
          if (window.noClip) {
            this.p.diedThisFrame = true; 
            continue;
          }
          if (_hasCircleHitbox) {
            const _hdx = pieceWidth - gameObj.x;
            const _hdy = playersY - gameObj.y;
            const _hDistSq = _hdx * _hdx + _hdy * _hdy;
            const _hMinDist = gameObj.hitbox_radius + (this.p.isWave ? waveHitSize : playerSize);
            if (_hDistSq > _hMinDist * _hMinDist) continue;
          }
          if (this.breakabletheblock(gameObj)) {
            continue;
          }
          this.killPlayer();
          return;
        } else if (_colType === slopeType) {
          const slopeResult = this._handleSlopeCollision(
            gameObj, pieceWidth, playersY, playersLastY, left, right, top, bottom, playerSize, waveHitSize, gamemodeAddition, undefined, _0x198534
          );
          if (slopeResult.died) {
            if (this.p.safeHeadTicks > 0) continue;
            if (window.noClip) {
              this.p.diedThisFrame = true;
              continue;
            }
            this.killPlayer();
            return;
          }

          const innerHalf = this.p.isWave ? waveHitSize / 3 : 9;
          const lowestEndpoint = gameObj.y + Math.min(gameObj.hypoAy, gameObj.hypoBy);
          const snapY = slopeResult.push?.y ?? slopeResult.candidate?.y;
          if (gameObj.slopeSolidBelow && snapY > playersY &&
              playersY + innerHalf <= lowestEndpoint) continue;

          if (slopeResult.push) {
            const _push = slopeResult.push;
            const _away = this.p.gravityFlipped ? -1 : 1;
            this.p.y = _push.y;
            if (_push.hBlock) {
              this._bonkHead(_push.y);
            } else if (Number.isFinite(_push.shipHeadTangent)) {
              this.p.yVelocity = _push.shipHeadTangent;
              this._shipHeadSlopeContact = { obj: gameObj, gravityFlipped: !!this.p.gravityFlipped };
              this._skipSlopeExit = true;
            } else if (_push.grace || _push.fall) {
              if (this.p.yVelocity * _away > -4) this.p.yVelocity = -4 * _away;
            } else if (_push.head !== false && this.p.yVelocity * _away > 0) {
              this.p.yVelocity = 0;
            }
            this.p.onGround = false;
            continue;
          }
          if (slopeResult.landed && slopeResult.candidate) {
            const cand = slopeResult.candidate;
            const isBetter = !bestSlopeCandidate || (preferHighestSlopeSurface
              ? cand.y > bestSlopeCandidate.y
              : cand.y < bestSlopeCandidate.y);
            if (isBetter) {
              bestSlopeCandidate = cand;
              bestSlopeGameObj = gameObj;
            }
          }
          continue;
        } else if (_colType === solidType) {
          left = rotatedLeft;
          right = rotatedRight;
          top = rotatedTop;
          bottom = rotatedBottom;
          const _solidSize = this.p.isWave ? waveHitSize : playerSize;
          let _0x146a97 = playersY - _solidSize + gamemodeAddition;
          let _0x869e42 = playersLastY - _solidSize + gamemodeAddition;
          let _0x3e7199 = playersY + _solidSize - gamemodeAddition;
          let _0x135a9d = playersLastY + _solidSize - gamemodeAddition;
          const _0x55559d = this.p.isWave ? waveHitSize / 3 : playerSize * 0.3;
          let iscolliding;
          if (_hasCircleHitbox) {
            const _sdx = pieceWidth - gameObj.x;
            const _sdy = playersY - gameObj.y;
            const _sDistSq = _sdx * _sdx + _sdy * _sdy;
            const _sTightRadius = gameObj.hitbox_radius + _0x55559d;
            iscolliding = _sDistSq <= _sTightRadius * _sTightRadius;
            left = gameObj.x - gameObj.hitbox_radius;
            right = gameObj.x + gameObj.hitbox_radius;
            top = gameObj.y - gameObj.hitbox_radius;
            bottom = gameObj.y + gameObj.hitbox_radius;
          } else {
            iscolliding = pieceWidth + _0x55559d > left && pieceWidth - _0x55559d < right && playersY + _0x55559d > top && playersY - _0x55559d < bottom;
          }
          if (gameObj.passable) {
            const _fromAbove = this.p.gravityFlipped
              ? _0x135a9d <= top + 1 && this.p.yVelocity >= 0
              : _0x869e42 >= bottom - 1 && this.p.yVelocity <= 0;
            if (!_fromAbove) continue;
          }
          if (this.p.isWave && !this._waveSlideActive) {
              if (!iscolliding) continue;
              if (window.noClip) {
                  this.p.diedThisFrame = true;
                  continue;
              }
              if (this.breakabletheblock(gameObj)) continue;
            this.killPlayer();
            return;
          }
          const _dashPress = _stepDashPress;
          const _0xLandBot = (this.p.yVelocity <= 0 || this.p.onGround) && (_0x146a97 + _dashPress >= bottom || _0x869e42 >= bottom);
          const _0xLandTop = (this.p.yVelocity >= 0 || this.p.onGround) && (_0x3e7199 - _dashPress <= top || _0x135a9d <= top);
          const isstandingOnAPlatform = this.p.gravityFlipped ? _0xLandTop : _0xLandBot;
          const _slopeLeadIn = this._slopeRiding && (this.p.gravityFlipped
            ? _0x3e7199 <= top + _solidSize
            : _0x146a97 >= bottom - _solidSize);
          const _sDist = Math.abs(playersY - playersLastY);
          const _waveTol = this.p.isWave ? _solidSize - _0x55559d : 0;
          const _normalLandBot = _0x146a97 + _dashPress >= bottom && _0x146a97 - bottom <= _sDist + gamemodeAddition;
          const _coyoteBot = this.p.onGround && !this._slopeRiding && this._slopeExitGrace === 0 && _0x146a97 >= bottom && _0x146a97 - bottom < _solidSize + gamemodeAddition;
          const _skipBot = _0x146a97 < bottom && _0x869e42 >= bottom;
          const _waveLandBot = this.p.isWave && (this.p.yVelocity <= 0 || this.p.onGround) && _0x146a97 < bottom && bottom - _0x146a97 <= _waveTol;
          const _landBot = _normalLandBot || _coyoteBot || _skipBot || _waveLandBot;
          const _normalLandTop = _0x3e7199 - _dashPress <= top && top - _0x3e7199 <= _sDist + gamemodeAddition;
          const _coyoteTop = this.p.onGround && !this._slopeRiding && this._slopeExitGrace === 0 && _0x3e7199 <= top && top - _0x3e7199 < _solidSize + gamemodeAddition;
          const _skipTop = _0x3e7199 > top && _0x135a9d <= top;
          const _waveLandTop = this.p.isWave && (this.p.yVelocity >= 0 || this.p.onGround) && _0x3e7199 > top && _0x3e7199 - top <= _waveTol;
          const _landTop = _normalLandTop || _coyoteTop || _skipTop || _waveLandTop;
          const _safeOnSurface = this.p.isWave ? (_landBot || _landTop) : isstandingOnAPlatform;
          if ((this.p.safeHeadTicks > 0 || (this.p.flipHeadTicks > 0 && !this.p.isFlying && !this.p.isUfo)) && !this.p.isWave && !_safeOnSurface && pieceWidth + _solidSize - 5 > left && pieceWidth - _solidSize + 5 < right) {
            let hitHead = false;
            const _blockMid = (top + bottom) / 2;
            const _hPush = this.p.safeHeadTicks > 0 && iscolliding;
            if (!this.p.gravityFlipped && ((_landTop && (this.p.yVelocity > 0 || playersY > playersLastY)) || (_hPush && playersY < _blockMid))) {
              this.p.y = top - _solidSize;
              this.p.yVelocity = Math.min(0, this.p.yVelocity);
              hitHead = true;
            } else if (this.p.gravityFlipped && ((_landBot && (this.p.yVelocity < 0 || playersY < playersLastY)) || (_hPush && playersY > _blockMid))) {
              this.p.y = bottom + _solidSize;
              this.p.yVelocity = Math.max(0, this.p.yVelocity);
              hitHead = true;
            }
            if (hitHead) {
              if (this.p.flipHeadTicks > 0) {
                this.flipGravity(!this.p.gravityFlipped, 1);
                this.p.yVelocity = this.p.gravityFlipped ? 4 : -4;
                if (this.p.jBlockTicks > 0) this._releaseJumpHold();
              }
              continue;
            }
          }
          const headY = this.p.gravityFlipped ? bottom : top;
          const headCrossing = this.p.gravityFlipped
            ? this.p.yVelocity < 0 && playersLastY - _solidSize >= bottom - 2 && playersY - _solidSize <= bottom
            : this.p.yVelocity > 0 && playersLastY + _solidSize <= top + 2 && playersY + _solidSize >= top;
          if (headCrossing && pieceWidth + _solidSize - 5 > left && pieceWidth - _solidSize + 5 < right &&
              this._headBlockCovers(pieceWidth, headY, left, right, _solidSize, _0x198534)) {
            this._bonkHead(headY + (this.p.gravityFlipped ? _solidSize : -_solidSize));
            continue;
          }
          if (this._platformerMode && !_safeOnSurface && !_slopeLeadIn) {
            const _pw = this._platformerSolidHit(gameObj, pieceWidth, playersY, playersLastY, left, right, top, bottom, _solidSize, _landBot, _landTop);
            if (_pw === "skip") continue;
            if (_pw !== null) {
              pieceWidth = _pw;
              continue;
            }
          }
          if (iscolliding && !_safeOnSurface && !_slopeLeadIn && !this._platformerMode) {
            if (window.noClip) {
              this.p.diedThisFrame = true;
              continue;
            }
            if (this.breakabletheblock(gameObj)) {
              continue;
            }
            this.killPlayer();
            return;
          }
          if (pieceWidth + _solidSize - 5 > left && pieceWidth - _solidSize + 5 < right) {
            if (!this.p.gravityFlipped && _landBot && (this.p.yVelocity <= 0 || this.p.onGround)) {
              this.p.y = bottom + _solidSize;
              this.hitGround();
              this._groundCol = gameObj;
              _0x30410f = true;
              this.p.collideBottom = bottom;
              if (!this.p.isFlying) {
                this._checkSnapJump(gameObj);
              }
              continue;
            }
            if (this.p.gravityFlipped && !this.p.isFlying && _landTop && (this.p.yVelocity >= 0 || this.p.onGround)) {
              this.p.y = top - _solidSize;
              this.hitGround();
              this._groundCol = gameObj;
              _0x30410f = true;
              this.p.onCeiling = true;
              this.p.collideTop = top;
              if (!this.p.isFlying) {
                this._checkSnapJump(gameObj);
              }
              continue;
            }
            if (this.p.isUfo) {
              if (!this.p.gravityFlipped && _landTop && (this.p.yVelocity >= 0 || this.p.onGround)) {
                this.p.y = top - _solidSize;
                this.hitGround();
                this.p.onCeiling = true;
                this.p.collideTop = top;
                continue;
              }
              if (this.p.gravityFlipped && _landBot && (this.p.yVelocity <= 0 || this.p.onGround)) {
                this.p.y = bottom + _solidSize;
                this.hitGround();
                _0x30410f = true;
                this.p.onCeiling = true;
                this.p.collideTop = bottom;
                continue;
              }
              continue;
            }
            if (_landTop && (this.p.yVelocity >= 0 || this.p.onGround) && (this.p.isFlying || this.p.isWave || this.p.isSwing)) {
              this.p.y = top - _solidSize;
              this.hitGround();
              this.p.onCeiling = true;
              this.p.collideTop = top;
              continue;
            }
            if (!this.p.gravityFlipped && (_0x3e7199 <= top || _0x135a9d <= top) && this.p.yVelocity >= 0) {
              if (iscolliding) {
                if (this.breakabletheblock(gameObj)) {
                  continue;
                }
                if (window.noClip) {
                  this.p.diedThisFrame = true;
                } else {
                this.killPlayer();
                return;
              }
              }
              continue;
            }
            if (this.p.gravityFlipped && _landBot && (this.p.yVelocity <= 0 || this.p.onGround) && (this.p.isFlying || this.p.isWave || this.p.isSwing)) {
              this.p.y = bottom + _solidSize;
              this.hitGround();
              _0x30410f = true;
              this.p.onCeiling = true;
              this.p.collideTop = bottom;
              continue;
            }
          }
        } else if (_colType === hBlockType) {
          this.p.safeHeadTicks = 2;
        } else if (_colType === fBlockType) {
          this.p.flipHeadTicks = 2;
        } else if (_colType === jBlockType) {
          this.p.jBlockTicks = 2;
        } else if (_colType === forceBlockType) {
          this._addBlockForce(gameObj, pieceWidth, playersY);
        } else if (_colType === sBlockType) {
          if (this.p.isDashing) {
            this.p.isDashing = false;
            this.p.dashYVelocity = 0;
            this._scene?._level?.gameEvent?.(24);
          }
        }
      }
    }
    if (bestSlopeCandidate && _boostedThisStep && window.slopeBoostSkipSnap !== false) {
      this._skipSlopeExit = true;
      bestSlopeCandidate = null;
    }
    if (bestSlopeCandidate) {
      const _wasJumpingSlope = this.p.isJumping;
      this.p.y = bestSlopeCandidate.y;
      if (bestSlopeCandidate.noGround) {
        const _away = this.p.gravityFlipped ? -1 : 1;
        if (this.p.yVelocity * _away < 4) this.p.yVelocity = 4 * _away;
        this.p.onGround = false;
      } else {
        this.hitGround(true);
        if (bestSlopeCandidate.keepYVelocity !== null && bestSlopeCandidate.keepYVelocity !== undefined) {
          this.p.yVelocity = bestSlopeCandidate.keepYVelocity;
        }
      }
      const _gdSlope = bestSlopeCandidate.gd;
      if (_gdSlope) {
        this._gdIsOnSlope = true;
        this._gdLastSlopeObj = _gdSlope.obj;
        this._gdLastSlopeTop = _gdSlope.isFloorTop;
        this._gdLastSlopeYPos = _gdSlope.target;
        this._gdLastSlopeSteepness = _gdSlope.steepness;
        this._gdLastSlopeUp = _gdSlope.up;
        this._gdSlopeRotation = _gdSlope.rotation;
      }
      this.p.onCeiling = !!bestSlopeCandidate.onCeiling;
      if (bestSlopeCandidate.collideBottom !== null) this.p.collideBottom = bestSlopeCandidate.collideBottom;
      if (bestSlopeCandidate.collideTop !== null) this.p.collideTop = bestSlopeCandidate.collideTop;
      this._onSlopeAngle = -this._foldSlopeAngle(bestSlopeCandidate.slopeAngle) * this._slopeTravel();
      if (this.p.isWave) {
        this._rotation = this._onSlopeAngle;
      }
      if (this._prevSlopeObj !== bestSlopeGameObj) {
        this._slopeEntryX = pieceWidth;
      }
      this._activeSlopeObj = bestSlopeGameObj;
      this._activeSlopeAngle = bestSlopeCandidate.slopeAngle;
      _0x30410f = true;
      if (bestSlopeCandidate.blocked) {
        _slopeBlockedThisStep = true;
      } else if (!_wasJumpingSlope) {
        _snappedSlopeThisFrame = true;
        _slopeTangentThisFrame = bestSlopeCandidate.tangent;
        if (bestSlopeCandidate.ridePush !== undefined) {
          this._slopeRidePush = bestSlopeCandidate.ridePush;
        }
      }
      if (!this.p.isFlying && !this.p.isWave) {
        this._checkSnapJump(bestSlopeGameObj);
      }
    }
    if (_slopeKillPending && !bestSlopeCandidate && !_0x30410f) {
      if (window.noClip) {
        this.p.diedThisFrame = true;
      } else {
        this.killPlayer();
        return;
      }
    }
    if (this.p.collideTop !== 0 && this.p.collideBottom !== 0) {
      if (Math.abs(this.p.collideTop - this.p.collideBottom) < 48) {
        if (window.noClip) this.p.diedThisFrame = true;
        if (!window.noClip) {
          this.killPlayer();
          return;
        }
      }
    }
    let _0x3020c8 = this._gameLayer.getFloorY();
    const iscube = !this.p.isFlying && !this.p.isBall && !this.p.isWave && !this.p.isUfo && !this.p.isSpider && !this.p.isSwing;
    const _effectiveSize = this.p.isWave ? waveHitSize : playerSize;
    if (!_0x30410f && !_boostedThisStep) {
      let gravCeilY = this._gameLayer.getCeilingY();

      if (!_0x30410f && !_boostedThisStep) {
        if (this.p.y <= _0x3020c8 + _effectiveSize) {
          if (!this.p.gravityFlipped || !iscube) {
            this.p.y = _0x3020c8 + _effectiveSize;
            this.hitGround();
            if (this.p.gravityFlipped) this.p.onCeiling = true;
          } else if (this.p.gravityFlipped && iscube && this.p.yVelocity < -0.5) {
            if (window.noClip) {
              this.p.diedThisFrame = true;
            } else {
              this.killPlayer();
              return;
            }
          }
        }

        if (gravCeilY !== null) {
          if (this.p.y >= gravCeilY - _effectiveSize) {
            if (this.p.gravityFlipped) {
              this.p.y = gravCeilY - _effectiveSize;
              this.hitGround();
              this.p.onCeiling = true;
            }
          }
        }
      }
      if (!this.p.gravityFlipped && !window.noClip && this.p.y < _0x3020c8 - 30) {
        this.p.y = _0x3020c8 + _effectiveSize;
        this.p.yVelocity = 0;
        this.hitGround();
      }
      if (this.p.gravityFlipped) {
        let gravCeilY = this._gameLayer.getCeilingY();
        if (gravCeilY !== null) {
          if (this.p.y >= gravCeilY - _effectiveSize) {
            this.p.y = gravCeilY - _effectiveSize;
            this.hitGround();
            this.p.onCeiling = true;
          }
          if (!window.noClip && this.p.y > gravCeilY + 30) {
            this.p.y = gravCeilY - _effectiveSize;
            this.p.yVelocity = 0;
            this.hitGround();
            this.p.onCeiling = true;
          }
        }
      }
    }
    let _0x496456 = this._gameLayer.getCeilingY();
    if (!_teleportedThisStep && _0x496456 !== null && this.p.y >= _0x496456 - _effectiveSize) {
      if (this.p.gravityFlipped || !iscube) {
        this.p.y = _0x496456 - _effectiveSize;
        this.hitGround();
        this.p.onCeiling = true;
      } else if (this.p.yVelocity > 0.5 || this.p.y > _0x496456 - _effectiveSize) {
        if (window.noClip) {
          this.p.diedThisFrame = true;
        } else {
          this.killPlayer();
          return;
        }
      }
    }
    if ((this._scene?._inSidewaysStep ? Number(this._scene._playerWorldX) || 0 : this.p.y) > 1890*4) {
      if (window.noClip) {
        this.p.diedThisFrame = true;
      } else {
        this.killPlayer();
        return;
      }
    }
    if (this._ignoreTeleportUntilClear && !_touchingTeleportDuringRespawnIgnore) {
      this._ignoreTeleportUntilClear = false;
    }
    if (_snappedSlopeThisFrame) {
      this._slopeContactFrames = this._slopeRiding ? (this._slopeContactFrames || 0) + 1 : 0;
      this._slopeRiding = true;
      this._slopeExitVel = _slopeTangentThisFrame;
      this._slopeExitGrace = 20;
    } else if (this._slopeRiding) {
      this._slopeRiding = false;
      if (!_slopeBlockedThisStep) {
        this._applySlopeExitVelocity();
      }
      this._slopeExitVel = null;
    }
    this._skipSlopeExit = false;
    if (this._slopeExitGrace > 0 && !this._slopeRiding) {
      this._slopeExitGrace--;
    }
    if (this.p.isFlying || this.p.isWave || this.p.isUfo || this.p.isSpider || this.p.isSwing) {
      const _0x354b7c = this.p.y <= _0x3020c8 + _effectiveSize;
      const _0xdc296 = _0x496456 !== null && this.p.y >= _0x496456 - _effectiveSize;
      if (!_0x30410f && !_0x354b7c && this.p.collideTop === 0 && !_0xdc296) {
        this.p.onGround = false;
      }
    }
    this._prevSlopeObj = this._activeSlopeObj;
    this._prevSlopeAngle = this._activeSlopeAngle;
    this._lastCollisionWorldX = pieceWidth;
    this._lastCollisionWorldY = this.p.y;
    this._touchingOrbObjects = _currentOrbTouches;
    this._rearmLeftObjects(_currentMultiContacts);
    this.p.wasUpKeyDown = this.p.upKeyDown;
    if (this.p.diedThisFrame == true && window.noClipAccuracy){
      this.noclipStats.deathFrames++;
      this._scene.tweens.killTweensOf(this._scene.noclipFlash);
      this._scene.tweens.add({
        targets: this._scene.noclipFlash,
        alpha: { from: 0.5, to: 0 },
        duration: 400,
        ease: 'Cubic.easeOut'
      });
      if (!this.p.diedLastFrame) {
        this.noclipStats.deaths++;
      }
    }
    if (this.noclipStats.totalFrames > 0) {
      const safeFrames = this.noclipStats.totalFrames - this.noclipStats.deathFrames;
      this.noclipStats.accuracy = (safeFrames / this.noclipStats.totalFrames) * 100;
    }
    this.p.diedLastFrame = this.p.diedThisFrame;
  }
  drawHitboxes(graphics, camX, camY) {
    graphics.clear();
    const playerSize = this.p.isMini ? 18 : 30;
    const hitboxsize = playerSize*2;
    const isFlipped = this.p.mirrored;
    const camXCenter = camX + centerX;
    const playerY = this.p.y;
    const nearbyObjects = this._gameLayer.getNearbySectionObjects(camXCenter);
    for (let nearObject of nearbyObjects) {
      let objXCenter = nearObject.x - camX;
      let objYCenter = b(nearObject.y) + camY;
      let hitboxColor = 65280;
      if (nearObject.type === hazardType) {
        hitboxColor = 16729156;
      } else if (nearObject.type === "portal_fly" || nearObject.type === "portal_swing" || nearObject.type === "portal_cube" || nearObject.type === "portal_ball" || nearObject.type === "portal_robot" || nearObject.type === portalWaveType || nearObject.type === portalUfoType) {
        hitboxColor = 4491519;
      } else if (nearObject.type === "portal_gravity_down" || nearObject.type === "portal_gravity_up" || nearObject.type === "portal_gravity_toggle") {
        hitboxColor = 16776960;
      } else if (nearObject.type === "portal_mirror_on" || nearObject.type === "portal_mirror_off") {
        hitboxColor = 16744448;
      } else if (nearObject.type === "portal_mini_on" || nearObject.type === "portal_mini_off") {
        hitboxColor = 16711935;
      } else if (nearObject.type === jumpPadType) {
        hitboxColor = 16744192;
      } else if (nearObject.type === jumpRingType) {
        hitboxColor = 16711935;
      } else if (nearObject.type === slopeType) {
        hitboxColor = 65535;
      } else if (nearObject.type === dBlockType) {
        hitboxColor = 0xaaaaaa;
      } else if (nearObject.type === sBlockType || nearObject.type === hBlockType) {
        hitboxColor = 0xffaa00;
      }
      const xPos = isFlipped ? screenWidth - objXCenter : objXCenter;
      graphics.lineStyle(2, hitboxColor, 0.7);
      if (nearObject.hitbox_radius !== undefined && nearObject.hitbox_radius !== null) {
        graphics.strokeCircle(xPos, objYCenter, nearObject.hitbox_radius);
      } else if (nearObject.type === slopeType && !nearObject.slopeIsFilled) {
        const halfW = nearObject.w / 2;
        const halfH = nearObject.h / 2;
        const leftWorld = nearObject.x - halfW;
        const rightWorld = nearObject.x + halfW;
        const bboxBottom = nearObject.y - halfH;
        const bboxTop = nearObject.y + halfH;
        const leftSurfY = nearObject.getSlopeSurfaceY(leftWorld);
        const rightSurfY = nearObject.getSlopeSurfaceY(rightWorld);
        if (leftSurfY !== null && rightSurfY !== null) {
          const solidBelow = nearObject.isSolidBelowSurface(this.p.gravityFlipped);
          const leftIsBottom = Math.abs(leftSurfY - bboxBottom) < Math.abs(rightSurfY - bboxBottom);
          const thirdWorldX = solidBelow ? (leftIsBottom ? rightWorld : leftWorld) : (leftIsBottom ? leftWorld : rightWorld);
          const thirdWorldY = solidBelow ? bboxBottom : bboxTop;
          const toScreenX = (wx) => isFlipped ? screenWidth - (wx - camX) : wx - camX;
          const p1x = toScreenX(leftWorld), p1y = b(leftSurfY) + camY;
          const p2x = toScreenX(rightWorld), p2y = b(rightSurfY) + camY;
          const p3x = toScreenX(thirdWorldX), p3y = b(thirdWorldY) + camY;
          graphics.beginPath();
          graphics.moveTo(p1x, p1y);
          graphics.lineTo(p2x, p2y);
          graphics.lineTo(p3x, p3y);
          graphics.closePath();
          graphics.strokePath();
        }
      } else {
        let rot = Phaser.Math.DegToRad(nearObject.rotationDegrees);
        let cos = Math.cos(rot);
        let sin = Math.sin(rot);
        let negWidth = -nearObject.w / 2;
        let negHeight = -nearObject.h / 2;
        let posWidth =  nearObject.w / 2;
        let posHeight =  nearObject.h / 2;
        let points = [
          { x: negWidth, y: negHeight },
          { x: posWidth, y: negHeight },
          { x: posWidth, y: posHeight },
          { x: negWidth, y: posHeight }
        ];
        let rotations = points.map(p => ({
          x: xPos + (isFlipped ? -(p.x * cos - p.y * sin) : (p.x * cos - p.y * sin)),
          y: objYCenter + (isFlipped ? -(p.x * sin + p.y * cos) : (p.x * sin + p.y * cos))
        }));
        graphics.beginPath();
        graphics.moveTo(rotations[0].x, rotations[0].y);
        graphics.lineTo(rotations[1].x, rotations[1].y);
        graphics.lineTo(rotations[2].x, rotations[2].y);
        graphics.lineTo(rotations[3].x, rotations[3].y);
        graphics.closePath();
        graphics.strokePath();
      }
    }

    if (window.showHitboxTrail) {
      const hitboxTrail = Array.isArray(this._hitboxTrail) ? this._hitboxTrail : [];
      this._hitboxTrail = hitboxTrail;
      hitboxTrail.forEach((pos, index) => {
          const trailXRaw = pos.x - camX;
          const trailX = isFlipped ? screenWidth - trailXRaw : trailXRaw;
          const trailY = b(pos.y) + camY;
          const entrySize = pos.size ?? (this.p.isMini ? 18 : 30);
          const entryHitboxSize = entrySize * 2;
          graphics.lineStyle(1, hexToHexadecimal("ff0000"), 1);

          if (!pos.isWave){
            // outer box (red)
            graphics.lineStyle(1, hexToHexadecimal("ff0000"), 0.5);
            graphics.strokeRect(trailX - entrySize, trailY - entrySize, entryHitboxSize, entryHitboxSize);

            // inner circle (dark red)
            graphics.lineStyle(1, hexToHexadecimal("b30001"), 0.5);
            graphics.strokeCircle((trailX - entrySize) + entryHitboxSize / 2, (trailY - entrySize) + entryHitboxSize / 2, entryHitboxSize / 2);

            // box that rotates with the player (dark red)
            graphics.lineStyle(1, hexToHexadecimal("b30001"), 0.5);
            {
              const cx = (trailX - entrySize) + entryHitboxSize / 2;
              const cy = (trailY - entrySize) + entryHitboxSize / 2;
              const hw = entryHitboxSize / 2;
              const cos = Math.cos(pos.rotation ?? 0);
              const sin = Math.sin(pos.rotation ?? 0);
              const corners = [
                { x: cx - hw * cos + hw * sin, y: cy - hw * sin - hw * cos },
                { x: cx + hw * cos + hw * sin, y: cy + hw * sin - hw * cos },
                { x: cx + hw * cos - hw * sin, y: cy + hw * sin + hw * cos },
                { x: cx - hw * cos - hw * sin, y: cy - hw * sin + hw * cos },
              ];
              graphics.beginPath();
              graphics.moveTo(corners[0].x, corners[0].y);
              graphics.lineTo(corners[1].x, corners[1].y);
              graphics.lineTo(corners[2].x, corners[2].y);
              graphics.lineTo(corners[3].x, corners[3].y);
              graphics.closePath();
              graphics.strokePath();
            }

            graphics.lineStyle(1, hexToHexadecimal("0000ff"), 1);
          // inner hitbox
          graphics.strokeRect(trailX - 9, trailY - 9, 18, 18);
          } else {
            const waveOuter = entrySize === 18 ? 6 : 9;
            const waveInner = waveOuter / 3;
            graphics.lineStyle(1, hexToHexadecimal("ff0000"), 0.5);
            graphics.strokeRect(trailX - waveOuter, trailY - waveOuter, waveOuter * 2, waveOuter * 2);
            graphics.lineStyle(1, hexToHexadecimal("0000ff"), 1);
            graphics.strokeRect(trailX - waveInner, trailY - waveInner, waveInner * 2, waveInner * 2);
          }
      });
    }

    // comments so its easier for other people to read ts
    const _0x1e788a = b(playerY) + camY;
    const _playerDrawX = isFlipped ? screenWidth - centerX : centerX;
    graphics.lineStyle(1, hexToHexadecimal("ff0000"), 1);
    if (!this.p.isWave){
      // outer box (red)
      graphics.lineStyle(2, hexToHexadecimal("ff0000"), 0.8);
      graphics.strokeRect(_playerDrawX - playerSize, _0x1e788a - playerSize, hitboxsize, hitboxsize);
      // inner circle (dark red)
      graphics.lineStyle(2, hexToHexadecimal("b30001"), 0.8);
      graphics.strokeCircle((_playerDrawX - playerSize)+hitboxsize/2, (_0x1e788a - playerSize)+hitboxsize/2, hitboxsize/2);

      // box that rotates with the player (dark red)
      graphics.lineStyle(2, hexToHexadecimal("b30001"), 0.8);
      {
        const cx = (_playerDrawX - playerSize) + hitboxsize / 2;
        const cy = (_0x1e788a - playerSize) + hitboxsize / 2;
        const hw = hitboxsize / 2;
        const cos = Math.cos(this._rotation);
        const sin = Math.sin(this._rotation);
        const corners = [
          { x: cx - hw * cos + hw * sin, y: cy - hw * sin - hw * cos },
          { x: cx + hw * cos + hw * sin, y: cy + hw * sin - hw * cos },
          { x: cx + hw * cos - hw * sin, y: cy + hw * sin + hw * cos },
          { x: cx - hw * cos - hw * sin, y: cy - hw * sin + hw * cos },
        ];
        graphics.beginPath();
        graphics.moveTo(corners[0].x, corners[0].y);
        graphics.lineTo(corners[1].x, corners[1].y);
        graphics.lineTo(corners[2].x, corners[2].y);
        graphics.lineTo(corners[3].x, corners[3].y);
        graphics.closePath();
        graphics.strokePath();
      }

      graphics.lineStyle(2, hexToHexadecimal("0000ff"), 1);
    // inner hitbox
    graphics.strokeRect(_playerDrawX - 9, _0x1e788a - 9, 18, 18);
    } else {
      const waveOuter = this.p.isMini ? 6 : 9;
      const waveInner = waveOuter / 3;
      graphics.lineStyle(2, hexToHexadecimal("ff0000"), 0.8);
      graphics.strokeRect(_playerDrawX - waveOuter, _0x1e788a - waveOuter, waveOuter * 2, waveOuter * 2);
      graphics.lineStyle(2, hexToHexadecimal("0000ff"), 1);
      graphics.strokeRect(_playerDrawX - waveInner, _0x1e788a - waveInner, waveInner * 2, waveInner * 2);
    }
  }
  playEndAnimation(_0x24408e, _0x281588, _0x54bbf4) {
    this._shipFireSprite?.setVisible(false);
    this._endAnimating = true;
    this._hitboxTrail = [];
    this._hitboxGraphics.clear();
    const _0x3729ef = this._scene;
    const _0x568b25 = _0x54bbf4 || 240;
    const _0x4a45d7 = _0x3729ef._playerWorldX;
    const _0x501b73 = this.p.y;
    const _0x457676 = _0x24408e + 100;
    const _0x3ade39 = _0x568b25 - 40;
    const _0x1295ea = _0x4a45d7;
    const _0x47ae60 = _0x501b73;
    const _0x1f2e19 = _0x4a45d7 + 80;
    const _0x8bc9f4 = _0x568b25 + 300;
    const _0x11b580 = [
      this._playerSpriteLayer, this._playerGlowLayer, this._playerOverlayLayer, this._playerExtraLayer,
      this._ballSpriteLayer, this._ballGlowLayer, this._ballOverlayLayer, this._ballExtraLayer,
      this._waveSpriteLayer, this._waveOverlayLayer, this._waveExtraLayer, this._waveGlowLayer,
      this._shipSpriteLayer, this._shipGlowLayer, this._shipOverlayLayer, this._shipExtraLayer,
      ...(this._birdLayers || []),
      ...(this._swingLayers || []),
      ...(this._spiderLayers || []),
      ...(this._robotLayers || [])
    ].filter(_0x3e9c62 => _0x3e9c62 && _0x3e9c62.sprite && _0x3e9c62.sprite.visible).map(_0x5cedeb => _0x5cedeb.sprite);
    for (const flame of this._swingFlames || []) flame.setVisible(false);
    this._startPercent = (this._scene._playerWorldX / this._scene._level.endXPos) * 100;
    this._particleEmitter.stop();
    this._flyParticleEmitter.stop();
    this._flyParticle2Emitter.stop();
    this._shipDragEmitter.stop();
    this.p.isDashing = false;
    this.p.dashYVelocity = 0;
    if (this._dashAnimationSprite) this._dashAnimationSprite.setVisible(false);
    this._dashAnimationFrame = 0;
    this._dashAnimationTimer = 0;
    if (this._spiderDashEffectSprite) this._spiderDashEffectSprite.setVisible(false);
    this._spiderDashEffectTimer = 0;
    this._hideRobotJumpFlame();
    this._robotJumpFlameActive = false;
    this._robotJumpFlamePulse = 0;
    this._robotJumpFlameFadeInTimer = 0;
    if (this._spiderTeleportCircles?.length) {
      for (const circle of this._spiderTeleportCircles) if (circle?.destroy) circle.destroy();
      this._spiderTeleportCircles = [];
    }
    const _0x154798 = this.p.isFlying;
    const _0x3a2c8e = this.p.isSpider;
    const _0x37f14a = this.p.isRobot;
    const _0x12bfe9 = _0x3a2c8e || _0x37f14a;
    const _0x3793a4 = [this._shipSpriteLayer, this._shipGlowLayer, this._shipOverlayLayer, this._shipExtraLayer];
    const _0xbd676f = [this._playerSpriteLayer, this._playerGlowLayer, this._playerOverlayLayer, this._playerExtraLayer];
    const _toEndScreenX = worldX => {
      const screenX = worldX - _0x3729ef._cameraX;
      return this.p.mirrored ? screenWidth - screenX : screenX;
    };
    const _0x476284 = (_0x12bfe9 && Number.isFinite(this._lastScreenX)) ? this._lastScreenX : _toEndScreenX(_0x4a45d7);
    const _0x1ed1ce = (_0x12bfe9 && Number.isFinite(this._lastScreenY)) ? this._lastScreenY : (b(_0x501b73) + _0x3729ef._cameraY);
    const _0x4d5f0d = _0x476284;
    const _0x3e4581 = _0x1ed1ce;
    const _0x6f5a9d = _toEndScreenX(_0x1f2e19);
    const _0x31cb6d = b(_0x8bc9f4) + _0x3729ef._cameraY;
    const _0x46e2df = _toEndScreenX(_0x457676);
    const _0x23fbf2 = b(_0x3ade39) + _0x3729ef._cameraY;
    const _0x3fc5a5 = _0x11b580.map(_0x5c0e81 => {
      let _0x5cbb0a = 0;
      let _0x455d13 = 0;
      if (_0x12bfe9) {
        _0x455d13 = _0x5c0e81.x - _0x476284;
        _0x5cbb0a = _0x5c0e81.y - _0x1ed1ce;
      } else if (_0x154798) {
        const _0xff16eb = _0x3793a4.some(_0x40ef1e => _0x40ef1e && _0x40ef1e.sprite === _0x5c0e81);
        const _0x4fdb53 = _0xbd676f.some(_0x4ef5b5 => _0x4ef5b5 && _0x4ef5b5.sprite === _0x5c0e81);
        if (_0xff16eb) {
          _0x5cbb0a = 10;
        } else if (_0x4fdb53) {
          _0x5cbb0a = -10;
        }
      }
      return {
        spr: _0x5c0e81,
        localX: _0x455d13,
        localY: _0x5cbb0a,
        startRotation: _0x5c0e81.rotation || 0
      };
    });
    const _0x3e35e7 = this._streak;
    const _0x51c4a8 = {
      val: 0
    };
    _0x3729ef.tweens.add({
      targets: _0x51c4a8,
      val: 1,
      duration: 1000,
      ease: _0x23df59 => Math.pow(_0x23df59, 1.2),
      onUpdate: () => {
        const spriteWidth = _0x51c4a8.val;
        const _0x2478d6 = (1 - spriteWidth) ** 3 * _0x1295ea + (1 - spriteWidth) ** 2 * 3 * spriteWidth * _0x1295ea + (1 - spriteWidth) * 3 * spriteWidth ** 2 * _0x1f2e19 + spriteWidth ** 3 * _0x457676;
        const _0x148e69 = (1 - spriteWidth) ** 3 * _0x47ae60 + (1 - spriteWidth) ** 2 * 3 * spriteWidth * _0x47ae60 + (1 - spriteWidth) * 3 * spriteWidth ** 2 * _0x8bc9f4 + spriteWidth ** 3 * _0x3ade39;
        let _0x3d0365 = _toEndScreenX(_0x2478d6);
        let _0x3790a9 = b(_0x148e69) + _0x3729ef._cameraY;
        if (_0x12bfe9) {
          _0x3d0365 = (1 - spriteWidth) ** 3 * _0x4d5f0d + (1 - spriteWidth) ** 2 * 3 * spriteWidth * _0x4d5f0d + (1 - spriteWidth) * 3 * spriteWidth ** 2 * _0x6f5a9d + spriteWidth ** 3 * _0x46e2df;
          _0x3790a9 = (1 - spriteWidth) ** 3 * _0x3e4581 + (1 - spriteWidth) ** 2 * 3 * spriteWidth * _0x3e4581 + (1 - spriteWidth) * 3 * spriteWidth ** 2 * _0x31cb6d + spriteWidth ** 3 * _0x23fbf2;
        }
        const _0x1cb4d3 = 1 - spriteWidth * spriteWidth;
        const _0x5c8b4a = _0x12bfe9 ? (Math.PI * 2 * Math.pow(spriteWidth, 1.5)) : 0;
        const _0x1d2e2f = _0x12bfe9 ? _0x5c8b4a : (_0x3fc5a5.length ? _0x3fc5a5[0].spr.rotation : 0);
        const _0xd3cb2a = Math.cos(_0x1d2e2f);
        const _0x2f86c2 = Math.sin(_0x1d2e2f);
        this._scene._interpolatedPercent = this._startPercent + (100 - this._startPercent) * spriteWidth;
        for (const _0x2b394a of _0x3fc5a5) {
          if (!_0x2b394a?.spr) continue;
          const _0x4cc974 = _0x2b394a.localX || 0;
          const _0x522a2c = _0x2b394a.localY || 0;
          const _0xbd4f26 = _0x4cc974 * _0xd3cb2a - _0x522a2c * _0x2f86c2;
          const _0x5b67fe = _0x4cc974 * _0x2f86c2 + _0x522a2c * _0xd3cb2a;
          _0x2b394a.spr.setPosition(_0x3d0365 + _0xbd4f26, _0x3790a9 + _0x5b67fe);
          if (_0x12bfe9) _0x2b394a.spr.rotation = (_0x2b394a.startRotation || 0) + _0x5c8b4a;
          _0x2b394a.spr.setAlpha(_0x1cb4d3);
        }
        _0x3e35e7.setPosition(_0x2478d6, b(_0x148e69));
        _0x3e35e7.update(_0x3729ef.game.loop.delta / 1000);
      },
      onComplete: () => {
        this._scene._interpolatedPercent = 100;
        for (const _0x4fce42 of _0x3fc5a5) {
          if (_0x4fce42?.spr) _0x4fce42.spr.setVisible(false);
        }
        _0x3e35e7.stop();
        _0x3e35e7.reset();
        _0x281588();
      }
    });
    if (!_0x12bfe9) {
      for (const _0x25f8c5 of _0x11b580) {
        _0x3729ef.tweens.add({
          targets: _0x25f8c5,
          angle: _0x25f8c5.angle + 360,
          duration: 1000,
          ease: _0x228c03 => Math.pow(_0x228c03, 1.5)
        });
      }
    }
  }
  reset() {
    this._touchingOrbObjects.clear();
    this._multiContacts.clear();
    this._iconEffectBoostTrail = false;
    this._shipFireSprite?.setVisible(false);
    this._cleanupExplosion();
    this._endAnimating = false;
    this._lastLandObject = null;
    this._lastXOffset = 0;
    this._gdIsOnSlope = false;
    this._gdWasOnSlope = false;
    this._shipHeadSlopeContact = null;
    this._prevShipHeadSlopeContact = null;
    this._gdLastSlopeObj = null;
    this._gdLastSlopeTop = null;
    this._gdLastSlopeYPos = null;
    this._gdLastSlopeSteepness = 0;
    this._gdLastSlopeUp = false;
    this._gdSlopeRotation = 0;
    this._slopeLaunchSpin = false;
    this._prevSlopeObj = null;
    this._prevSlopeAngle = null;
    this._activeSlopeObj = null;
    this._activeSlopeAngle = null;
    this._onSlopeAngle = null;
    this._slopeEntryX = null;
    this.stopRotation();
    this.rotateActionTime = 0;
    this._rotation = 0;
    this.p._robotHold = false;
    this.p._robotHoldTimer = 0;
    this.p._spiderOrbHold = false;
    this._lastCameraX = 0;
    this._lastCameraY = 0;
    const _resetWorldX = Number(this._scene?._playerWorldX);
    const _resetWorldY = Number(this.p?.y);
    this._lastCollisionWorldX = Number.isFinite(_resetWorldX) ? _resetWorldX : null;
    this._lastCollisionWorldY = Number.isFinite(_resetWorldY) ? _resetWorldY : null;
    this._ignoreTeleportUntilClear = false;
    this.setCubeVisible(true);
    this.setShipVisible(false);
    this.setBallVisible(false);
    this.setWaveVisible(false);
	  this.setBirdVisible(false);
    this.setSpiderVisible(false);
    this.setRobotVisible(false);
    this.setSwingVisible(false);
    for (const _0x5a0fa9 of this._allLayers) {
      if (_0x5a0fa9) {
        _0x5a0fa9.sprite.setAlpha(1);
        if (_0x5a0fa9.sprite.scaleY < 0) {
          _0x5a0fa9.sprite.scaleY = Math.abs(_0x5a0fa9.sprite.scaleY);
        }
      }
    }
    for (const _0x1e656c of this._playerLayers) {
      if (_0x1e656c) {
        _0x1e656c.sprite.setScale(1);
      }
    }
    this._particleEmitter.stop();
    this._particleActive = false;
    this._flyParticleEmitter.stop();
    this._flyParticleActive = false;
    this._flyParticle2Emitter.stop();
    this._flyParticle2Active = false;
    this._shipDragEmitter.stop();
    this._shipDragActive = false;
    if (this._dashAnimationSprite) this._dashAnimationSprite.setVisible(false);
    this._dashAnimationFrame = 0;
    this._dashAnimationTimer = 0;
    if (this._spiderDashEffectSprite) this._spiderDashEffectSprite.setVisible(false);
    this._spiderDashEffectTimer = 0;
    this._hideRobotJumpFlame();
    this._robotJumpFlameActive = false;
    this._robotJumpFlamePulse = 0;
    this._robotJumpFlameFadeInTimer = 0;
    if (this._spiderTeleportCircles?.length) {
      for (const circle of this._spiderTeleportCircles) if (circle?.destroy) circle.destroy();
      this._spiderTeleportCircles = [];
    }
    this._streak.stop();
    this._streak.reset();
    this._waveTrail.stop();
    this._waveTrail.reset();
    this._hitboxTrail = [];
    if (this._hitboxGraphics?.clear) this._hitboxGraphics.clear();
  }
}

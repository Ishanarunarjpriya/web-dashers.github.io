(() => {
  const proto = window.LevelObject.prototype;
  const COLLECTIBLES = new Set([1275, 1587, 1589, 1598, 1614, 3601]);

  proto._isCollectible = function (id) {
    return COLLECTIBLES.has(id) || (id >= 4401 && id <= 4539);
  };

  proto._parseCollectible = function (raw = {}) {
    const int = (k) => parseInt(raw[k] ?? 0, 10) || 0;
    const mode = int(79);
    return {
      counts: raw[381] !== undefined ? int(381) !== 0 : mode === 1,
      toggles: raw[382] !== undefined ? int(382) !== 0 : mode === 2,
      itemId: int(80),
      subtract: int(78) !== 0,
      group: int(51),
      activate: int(56) !== 0,
      points: int(383),
      particleGroup: int(440)
    };
  };

  proto._itemSprites = function (id) {
    return (this.objectSprites[id] || []).filter(sprite => sprite?.scene);
  };

  proto._hideCollected = function (id) {
    this._hiddenItems.add(id);
    for (const sprite of this._itemSprites(id)) {
      sprite.renderFlags &= ~1;
      Object.defineProperty(sprite, "visible", { get: () => false, set: () => {}, configurable: true });
    }
  };

  proto._showCollected = function (id) {
    this._hiddenItems.delete(id);
    for (const sprite of this._itemSprites(id)) {
      delete sprite.visible;
      sprite.setVisible(true);
    }
  };

  proto._syncCollected = function () {
    this._hiddenItems ||= new Set();
    this._collectedItems ||= new Set();
    for (const id of [...this._hiddenItems]) if (!this._collectedItems.has(id)) this._showCollected(id);
    for (const id of this._collectedItems) if (!this._hiddenItems.has(id)) this._hideCollected(id);
  };

  proto._playPickupAnimation = function (id, small) {
    const scene = this._scene;
    const side = Math.random() * 2 - 1;
    const lift = 1 + 0.1 * (Math.random() * 2 - 1);
    const [dx, drop, rise1, rise2, below, time, delay, fade] = small
      ? [60, 72, 108, 216, 24, 600, 400, 200]
      : [100, 120, 180, 360, 40, 750, 500, 250];
    for (const sprite of this._itemSprites(id)) {
      if (!sprite.visible || !sprite.frame || sprite.blendMode === Phaser.BlendModes.ADD) continue;
      const copy = scene.add.image(sprite.x, sprite.y, sprite.texture.key, sprite.frame.name);
      copy.setOrigin(sprite.originX, sprite.originY).setScale(sprite.scaleX, sprite.scaleY).setRotation(sprite.rotation);
      copy.setFlip(sprite.flipX, sprite.flipY).setTint(sprite.tintTopLeft).setAlpha(sprite.alpha).setDepth(sprite.depth);
      sprite.parentContainer?.add(copy);
      const x0 = copy.x;
      const y0 = copy.y;
      const x1 = x0 + side * dx;
      const path = new Phaser.Curves.CubicBezier(
        new Phaser.Math.Vector2(x0, y0),
        new Phaser.Math.Vector2(x0, y0 - rise1 * lift),
        new Phaser.Math.Vector2(x1, y0 - rise2 * lift),
        new Phaser.Math.Vector2(x1, y0 + drop + below)
      );
      const at = { t: 0 };
      scene.tweens.add({
        targets: at,
        t: 1,
        duration: time,
        onUpdate: () => {
          if (!copy.scene) return;
          const point = path.getPoint(at.t);
          copy.setPosition(point.x, point.y);
        }
      });
      scene.tweens.add({ targets: copy, alpha: 0, delay, duration: fade, onComplete: () => copy.destroy() });
    }
  };

  proto._collectItem = function (collider) {
    const id = collider._itemUid;
    this._syncCollected();
    if (this._collectedItems.has(id)) return;
    this._collectedItems.add(id);
    const item = collider.collect;
    const colors = this._scene._colorManager;
    if (item.counts && item.itemId) {
      this._setItemValue(1, item.itemId, this._getItemValue(1, item.itemId) + (item.subtract ? -1 : 1), colors);
    }
    if (item.toggles && item.group) this._toggleGroupTriggered(item.group, item.activate, colors);
    this._points = (this._points || 0) + item.points;
    this.gameEvent?.(63);
    if (!collider.hideEffects) {
      if (item.particleGroup > 0) {
        this._fireSpawnParticle({
          x: collider.x, y: collider.y, targetGroup: item.particleGroup, centerGroup: 0,
          rotation: 0, rotationVar: 0, offsetX: 0, offsetY: 0, offsetVarX: 0, offsetVarY: 0, scale: 1, scaleVar: 0
        });
      } else {
        const tint = this._itemSprites(id)[0]?.tintTopLeft ?? 0xffffff;
        this._spawnParticleBurst(collider.x, b(collider.y), tint, collider.w, collider.h, 12);
      }
      this._playPickupAnimation(id, collider.coinId === 1614);
    }
    this._hideCollected(id);
  };
})();

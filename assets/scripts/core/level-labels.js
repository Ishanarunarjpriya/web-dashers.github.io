(() => {
  const proto = window.LevelObject && window.LevelObject.prototype;
  if (!proto) return;

  const COUNTER_LABEL_ID = 1615;
  const rawOf = (raw, key) => raw?.[key] ?? raw?.[String(key)];
  const rawInt = (raw, key) => {
    const v = parseInt(rawOf(raw, key) ?? 0, 10);
    return Number.isFinite(v) ? v : 0;
  };
  const pad2 = n => (n < 10 ? "0" : "") + n;

  const formatTimer = (value, secondsOnly) => {
    const abs = Math.abs(value);
    let whole = Math.trunc(abs);
    let cents = Math.trunc((abs - whole) * 100);
    if (cents === 100) {
      whole += 1;
      cents = 0;
    }
    if (secondsOnly) return String(whole);
    return (value < 0 ? "-" : "") + whole + "." + pad2(cents);
  };

  const formatMainTime = (seconds, secondsOnly) => {
    const milli = Math.trunc(seconds * 1000);
    const whole = Math.trunc(milli / 1000);
    const cents = Math.trunc((milli - whole * 1000) / 10);
    return secondsOnly ? String(whole) : whole + "." + pad2(cents);
  };

  proto._isCounterLabel = function (levelObj) {
    return parseInt(levelObj?.id ?? 0, 10) === COUNTER_LABEL_ID;
  };

  proto._spawnCounterLabel = function (levelObj, objectDef, linkedObjectId) {
    const raw = levelObj?._raw || {};
    const label = {
      itemId: rawInt(raw, 80),
      secondsOnly: rawInt(raw, 389) !== 0,
      special: rawInt(raw, 390),
      align: rawInt(raw, 391),
      timer: rawInt(raw, 466) !== 0,
      kerning: rawInt(raw, 488),
      text: null,
      sprite: null
    };
    const shown = this._counterLabelText(label);
    const sprite = this._spawnTextObject({ ...levelObj, text: shown }, objectDef, linkedObjectId);
    if (!sprite) return null;
    const originX = label.align === 2 ? 1 : label.align === 1 ? 0 : 0.5;
    sprite.setOrigin(originX, 0.5);
    if (label.kerning && sprite.setLetterSpacing) sprite.setLetterSpacing(label.kerning * 2);
    sprite._eeCounterLabel = true;
    label.sprite = sprite;
    label.text = shown;
    (this._counterLabels ||= []).push(label);
    return sprite;
  };

  proto._counterLabelText = function (label) {
    if (label.special === -1) return formatMainTime(this._levelTime || 0, label.secondsOnly);
    if (label.special === -2) return String(Math.trunc(this._points || 0));
    if (label.special === -3) return String(Number(this._scene?._attempts) || 0);
    if (label.timer) return formatTimer(this._timers?.[label.itemId]?.value || 0, label.secondsOnly);
    const value = Math.min(999999999, Math.trunc(this._itemCounts?.[label.itemId] || 0));
    return String(value);
  };

  proto.updateCounterLabels = function () {
    const labels = this._counterLabels;
    if (!labels || !labels.length) return;
    for (const label of labels) {
      const sprite = label.sprite;
      if (!sprite || !sprite.scene) continue;
      const text = this._counterLabelText(label);
      if (text === label.text) continue;
      label.text = text;
      sprite.setText(text);
    }
  };
})();

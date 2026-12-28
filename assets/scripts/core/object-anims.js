(() => {
const OBJECT_ANIMS = [
  [1050, 10, 50, "d_animWave_01", "", ""],
  [1051, 10, 50, "d_animWave_02", "", ""],
  [1052, 10, 50, "d_animWave_03", "", ""],
  [3000, 10, 50, "d_animWave_01b", "_color", ""],
  [3001, 10, 50, "d_animWave_02b", "_color", ""],
  [3002, 10, 50, "d_animWave_03b", "_color", ""],
  [1592, 8, 45, "d_animSquare_01", "", ""],
  [1053, 6, 45, "d_animLoading_01", "_color", ""],
  [1054, 7, 60, "d_animLoading_02", "_color", ""],
  [1516, 10, 50, "waterfallAnim", "", "am"],
  [1518, 6, 50, "waterSplash", "", "vm"],
  [923, 9, 80, "Fire_01_looped", "=Fire_01_2_looped", "vd"],
  [924, 9, 80, "Fire_02_looped", "=Fire_02_2_looped", "vd"],
  [920, 9, 80, "Fire_03_looped", "=Fire_03_2_looped", "vd"],
  [921, 11, 80, "Fire_04_looped", "=Fire_04_2_looped", "fvd"],
  [1936, 13, 70, "fire_b_01", "_2", "vd"],
  [1937, 8, 70, "fire_b_02", "_2", "vd"],
  [1938, 8, 70, "fire_b_03", "_2", "vd"],
  [1939, 8, 70, "fire_b_04", "_2", "vd"],
  [1583, 4, 80, "fireball_02", "_color", "va"],
  [1519, 11, 60, "starAnim", "", "fv"],
  [1618, 7, 50, "explosion_01", "", "fv"],
  [1697, 3, 60, "d_zag_01", "_color", "w"],
  [1698, 2, 60, "d_zag_02", "_color", "w"],
  [1699, 2, 60, "d_zag_03", "_color", "w"],
  [1849, 6, 70, "gj_smoke01", "_color", "va"],
  [1850, 5, 100, "gj_smoke02", "_color", "va"],
  [1851, 8, 70, "gj_drops01", "_color", "fva"],
  [1852, 8, 70, "gj_drops02", "_color", "fva"],
  [1853, 8, 80, "gj_drops03", "_color", "va"],
  [1854, 14, 70, "gj_drops04", "_color", "fva"],
  [1855, 16, 60, "gj_drops05", "_color", "fva"],
  [1858, 8, 80, "gj_drops06", "", "va"],
  [1856, 14, 70, "gj_bubble01", "_color", "fva"],
  [1857, 3, 60, "gj_lightning01", "_color", "v"],
  [1860, 11, 50, "gj_lightning02", "_color", "fv"],
  [2020, 6, 50, "gj22_anim_01", "_color", "fvd"],
  [2021, 6, 50, "gj22_anim_02", "_color", "fvd"],
  [2022, 6, 50, "gj22_anim_03", "_color", "fvd"],
  [2023, 3, 60, "gj22_anim_04", "_color", "vd"],
  [2024, 5, 50, "gj22_anim_05", "_color", "fvd"],
  [2025, 12, 50, "gj22_anim_06", "_color", "fvd"],
  [2026, 6, 50, "gj22_anim_07", "_color", "fvd"],
  [2027, 9, 50, "gj22_anim_08", "_color", "fvd"],
  [2028, 5, 50, "gj22_anim_09", "_color", "fvd"],
  [2029, 11, 50, "gj22_anim_10", "_color", "fvd"],
  [2030, 7, 50, "gj22_anim_11", "_color", "fvd"],
  [2031, 6, 50, "gj22_anim_12", "_color", "fvd"],
  [2032, 8, 50, "gj22_anim_13", "_color", "vd"],
  [2033, 8, 50, "gj22_anim_14", "_color", "fvd"],
  [2034, 5, 80, "gj22_anim_15", "_color", "vd"],
  [2035, 6, 50, "gj22_anim_16", "_color", "fvd"],
  [2036, 5, 50, "gj22_anim_17", "_color", "fvd"],
  [2037, 9, 50, "gj22_anim_18", "_color", "fvd"],
  [2038, 4, 50, "gj22_anim_19", "_color", "fvd"],
  [2039, 8, 50, "gj22_anim_20", "_color", "fvd"],
  [2040, 6, 50, "gj22_anim_21", "_color", "fvd"],
  [2041, 12, 50, "gj22_anim_22", "", "v"],
  [2042, 7, 50, "gj22_anim_23", "", "v"],
  [2043, 9, 50, "gj22_anim_24", "_color", "fvd"],
  [2044, 5, 50, "gj22_anim_25", "_color", "fvd"],
  [2045, 12, 50, "gj22_anim_26", "_color", "fvd"],
  [2046, 9, 50, "gj22_anim_27", "_color", "fv"],
  [2047, 11, 40, "gj22_anim_28", "_color", "fvd"],
  [2048, 3, 50, "gj22_anim_29", "_color", "fvd"],
  [2049, 3, 50, "gj22_anim_30", "_color", "fvd"],
  [2050, 4, 50, "gj22_anim_31", "_color", "fvd"],
  [2051, 9, 50, "gj22_anim_32", "_color", "fv"],
  [2052, 7, 50, "gj22_anim_33", "_color", "fv"],
  [2053, 7, 50, "gj22_anim_34", "_color", "fv"],
  [2054, 8, 50, "gj22_anim_35", "_color", "fv"],
  [2055, 9, 50, "gj22_anim_36", "_color", "fvd"],
  [2864, 8, 60, "gj22_anim_37", "_color", "vd"],
  [2865, 8, 60, "gj22_anim_38", "_color", "vd"],
  [2867, 12, 60, "gj22_anim_39", "_color", "fvd"],
  [2868, 3, 60, "gj22_anim_39b", "", "fv"],
  [2869, 13, 50, "gj22_anim_40", "_color", "fvd"],
  [2870, 12, 50, "gj22_anim_40b", "", "fv"],
  [2871, 8, 50, "gj22_anim_41", "_color", "fvd"],
  [2872, 12, 50, "gj22_anim_42", "_color", "fvd"],
  [2873, 5, 50, "gj22_anim_43", "_color", "vd"],
  [2874, 4, 50, "gj22_anim_44", "_color", "vd"],
  [2875, 7, 50, "gj22_anim_45", "_color", "fvd"],
  [2876, 8, 50, "gj22_anim_46", "_color", "fvd"],
  [2877, 10, 60, "gj22_anim_47", "_color", "fvd"],
  [2878, 12, 60, "gj22_anim_48", "_color", "fvd"],
  [2879, 4, 60, "gj22_anim_49", "_color", "vd"],
  [2880, 12, 50, "gj22_anim_50", "_color", "fvd"],
  [2881, 9, 50, "gj22_anim_51", "_color", "vd"],
  [2882, 7, 50, "gj22_anim_52", "_color", "fvd"],
  [2883, 7, 50, "gj22_anim_53", "_color", "fvd"],
  [2884, 6, 50, "gj22_anim_54", "_color", "vd"],
  [2885, 8, 50, "gj22_anim_55", "_color", "fvd"],
  [2886, 5, 50, "gj22_anim_56", "_color", "fvd"],
  [2887, 5, 60, "gj22_anim_57", "_color", "fvd"],
  [2888, 6, 60, "gj22_anim_58", "_color", "vd"],
  [2889, 4, 60, "gj22_anim_59", "_color", "vd"],
  [2890, 8, 50, "gj22_anim_60", "_color", "vd"],
  [2891, 4, 50, "gj22_anim_61", "_color", "vd"],
  [2892, 2, 50, "gj22_anim_62", "_color", "vd"],
  [2893, 4, 50, "gj22_anim_63", "_color", "vd"],
  [2894, 8, 50, "gj22_anim_64", "_color", "vd"],
  [2223, 4, 100, "pixelart_123", "_color", "va"],
  [2246, 8, 100, "pixelart_146", "_color", "va"],
  [2605, 8, 100, "pixelart_505", "_color", "a"],
  [2629, 8, 100, "pixelart_529", "_color", "va"],
  [2630, 4, 100, "pixelart_530", "_color", "va"],
  [2694, 5, 160, "pixelart_594", "_color", "a"],
  [3119, 5, 160, "pixelart_619", "_color", "va"],
  [3120, 12, 160, "pixelart_620", "_color", "va"],
  [3121, 10, 160, "pixelart_621", "_color", "va"],
  [3219, 8, 160, "pixelart_719", "_color", "va"],
  [3303, 4, 120, "pixelart_803", "_color", "va"],
  [3304, 5, 120, "pixelart_804", "_color", "va"],
  [3482, 6, 120, "pixelart_982", "_color", "va"],
  [3483, 6, 120, "pixelart_983", "_color", "va"],
  [3484, 6, 120, "pixelart_984", "_color", "va"],
  [3492, 4, 120, "pixelart_992", "_color", "va"],
  [3493, 4, 120, "pixelart_993", "_color", "va"],
  [4211, 4, 120, "pixelart_1411", "_color", "va"],
  [4300, 4, 80, "pixelart_1500", "_color", "va"]
];

const SPECIAL_ANIMS = {
  1591: { kind: "lava", main: "lava_top", detail: "lava_top_color", speed: 0.4, above: true },
  1593: { kind: "lava", main: "lava_top", detail: "lava_top_color", speed: 0.4, above: true },
  1839: { kind: "ring" },
  1840: { kind: "ring" },
  1841: { kind: "ring" },
  1842: { kind: "ring" }
};
const LAVA_VARIANTS = [
  { main: "lava_top", detail: "lava_top_color", count: 8, time: 0.13 },
  { main: "lava_top_bubble", detail: "lava_top_bubble_color", count: 8, time: 0.12 },
  { main: "lava_top_bubble02", detail: "lava_top_bubble02_color", count: 6, time: 0.12 }
];
const WAVE_LONG = [1, 2, 3, -3, -2, 6, 7, 8, -8, -7];
const WAVE_SHORT = [1, 2, 3, 4, 5, 6, -5, -4, -3, -2];
const SEQUENCES = {
  1050: WAVE_LONG, 3000: WAVE_LONG,
  1051: WAVE_SHORT, 1052: WAVE_SHORT, 3001: WAVE_SHORT, 3002: WAVE_SHORT,
  1583: [1, 2, 3, 2]
};
const COIN_INTERVALS = { 142: 115, 1329: 115, 1614: 120 };
const RING_TIME = 0.02;
const RING_STEPS = 40;

const frameName = (prefix, index) => `${prefix}_${String(index).padStart(3, "0")}.png`;
const specs = {};
for (const [id, count, ms, main, detail, flags] of OBJECT_ANIMS) {
  specs[id] = {
    kind: id === 1697 ? "random" : id === 2892 || id === 2893 ? "spin" : "frames",
    count, time: ms / 1000, main,
    detail: detail.startsWith("=") ? detail.slice(1) : detail && main + detail,
    freeze: flags.includes("f"),
    speed: flags.includes("v") ? 0.4 : flags.includes("w") ? 0.5 : 0,
    above: flags.includes("a"),
    detailScale: flags.includes("d") ? 2 : 1,
    mainScale: flags.includes("m") ? 2 : 1,
    sequence: SEQUENCES[id] || null
  };
}
for (const [id, spec] of Object.entries(SPECIAL_ANIMS)) {
  specs[id] = { count: 8, time: 0.13, detailScale: 1, mainScale: 1, freeze: false, speed: 0, ...spec };
}
specs[1592].mirrored = true;
specs[1855].splash = true;
specs[1858].layers = ["gj_drops06_2", "gj_drops06_3"];

const DETAIL_TINT = 52224;
const child = (role, frame, z, extra) => ({ frame, localDy: 0, z, gdAnimRole: role, ...extra });

window.applyObjectAnimDefs = defs => {
  for (const [id, interval] of Object.entries(COIN_INTERVALS)) {
    const def = defs[id];
    if (!def?.animFrames) continue;
    def.animInterval = interval;
    for (const c of def.children || []) if (c.animFrames) c.animInterval = interval;
  }
  for (const [id, spec] of Object.entries(specs)) {
    const def = defs[id];
    if (!def) continue;
    def.gdAnim = spec;
    if (spec.kind === "ring") {
      (def.children || []).forEach(c => {
        c.gdAnimRole = "ring";
        delete c.localDx;
        delete c.localDy;
      });
      continue;
    }
    delete def.animFrames;
    delete def.animInterval;
    def.frame = frameName(spec.main, 1);
    def.glow_frame = "none";
    def.glow = false;
    def.gdAnimRole = "main";
    const children = [];
    if (spec.detail) {
      children.push(child("detail", frameName(spec.detail, 1), spec.above ? 100 : -100, { tint: DETAIL_TINT }));
    }
    if (spec.mirrored) {
      children.push(child("mirror", frameName(spec.main, 1), -100, { tint: DETAIL_TINT }));
    }
    if (spec.splash) {
      children.push(child("splash", frameName("gj_drops05_2", 1), 1));
      children.push(child("splashDetail", frameName("gj_drops05_2_color", 1), 101, { tint: DETAIL_TINT }));
    }
    (spec.layers || []).forEach((prefix, i) => children.push(child(`layer${i}`, frameName(prefix, 1), i + 1)));
    if (children.length) def.children = children;
    else delete def.children;
  }
};

const prop = (levelObj, key) => levelObj._raw?.[key];
const flag = (levelObj, key) => String(prop(levelObj, key) ?? "0") === "1";

window.objectAnimSpeed = (levelObj, spec) => {
  const custom = flag(levelObj, 122) ? parseFloat(prop(levelObj, 107)) || 0 : 0;
  if (custom) return custom;
  return spec?.speed ? 0.8 + Math.random() * spec.speed : 1;
};

const createState = (spec, levelObj) => {
  const id = parseInt(levelObj.id, 10);
  const speed = window.objectAnimSpeed(levelObj, spec);
  const single = parseInt(prop(levelObj, 462) ?? 0, 10) || 0;
  return {
    id, spec, single,
    parts: [],
    rate: Math.abs(speed),
    reverse: speed < 0,
    offsetFrame: flag(levelObj, 592),
    freeze: spec.freeze && !flag(levelObj, 126),
    offset: flag(levelObj, 106) ? Math.random() : 0,
    shift: 0,
    pause: 0,
    pauseAt: 0,
    index: -1,
    pick: 0,
    variant: null,
    variantAt: 0
  };
};

const scalePart = (spr, factor) => {
  if (factor === 1) return;
  spr._eeObjScaleX = (spr._eeObjScaleX ?? 1) * factor;
  spr._eeObjScaleY = (spr._eeObjScaleY ?? 1) * factor;
  if (spr._gdWarp) {
    spr._gdWarp.scaleX *= factor;
    spr._gdWarp.scaleY *= factor;
    spr._eeObjScaleX = spr._eeObjScaleY = 1;
  } else {
    spr.setScale(spr._eeObjScaleX, spr._eeObjScaleY);
  }
};

const proto = window.LevelObject.prototype;

proto._fitObjectAnimPart = function (spr, def, spec, levelObj, x, y) {
  const role = def?.gdAnimRole;
  if (!spr || !role) return;
  spr.x = x;
  spr.y = y;
  if (role === "ring") {
    spr.setFlip(false, false);
    spr.setOrigin(1, 1);
    spr.setAngle((levelObj.rot || 0) + (def.rot || 0));
  } else if (role === "main") {
    scalePart(spr, spec.mainScale);
  } else if (role === "detail") {
    scalePart(spr, spec.detailScale);
  } else if (role === "mirror") {
    spr.setFlipX(!spr.flipX);
  }
};

proto._registerObjectAnim = function (scene, spr, def, spec, levelObj, x, y, state) {
  const role = def.gdAnimRole;
  this._fitObjectAnimPart(spr, def, spec, levelObj, x, y);
  if (!window.isEditor && flag(levelObj, 123)) return state;
  if (!state) {
    state = createState(spec, levelObj);
    (this._objectAnims ||= []).push(state);
  }
  state.scene = scene;
  state.parts.push({ spr, role, flipX: spr.flipX, angle: 0, frame: null });
  return state;
};

const showFrame = (state, part, name, flip) => {
  const { spr } = part;
  if (part.frame !== name) {
    part.frame = name;
    const info = getAtlasFrame(state.scene, name);
    if (info) spr.setTexture(info.atlas, info.frame);
  }
  const flipX = flip ? !part.flipX : part.flipX;
  if (spr.flipX !== flipX) spr.setFlipX(flipX);
};

const setPartAlpha = (level, spr, alpha) => {
  if ((spr._eeApproachAlpha ?? 1) === alpha) return;
  spr._eeApproachAlpha = alpha;
  if (!spr._eeActive) spr.setAlpha(level._getGroupOpacityForSprite(spr));
};

const spinPart = (part, degrees) => {
  const { spr } = part;
  if (spr._eeInitialRotationRad !== undefined && spr.rotation === spr._eeInitialRotationRad) part.angle = 0;
  const target = degrees * (spr.flipX !== spr.flipY ? -1 : 1);
  if (target === part.angle) return;
  spr.rotation += (target - part.angle) * Math.PI / 180;
  part.angle = target;
};

const stepRing = (level, state, time) => {
  const steps = Math.max(1, Math.floor(RING_STEPS / state.rate));
  let step = Math.max(0, Math.floor(time / (RING_TIME / state.rate))) % steps;
  step = state.reverse ? steps - step : step + 1;
  if (step === state.index) return;
  state.index = step;
  let scale = 1;
  let alpha = 0;
  if (step < steps) {
    const p = step / (steps * 0.5);
    const q = p - 1;
    scale = (p < 1 ? p * p * 0.7 : ((q - 2) * q - 1) * -0.7) + 0.1;
    const fadeFrom = Math.floor(steps / 3);
    alpha = step <= fadeFrom ? 1 : Math.max(0, 255 - Math.floor(255 / (steps - fadeFrom)) * (step - fadeFrom)) / 255;
  }
  for (const { spr } of state.parts) {
    spr._eePulseMult = scale;
    level._setEffectScale(spr, spr._eeEffectMult ?? 1);
    setPartAlpha(level, spr, alpha);
  }
};

const pickLava = state => {
  if (state.id === 1593) return LAVA_VARIANTS[0];
  if (Math.random() > 0.7) return LAVA_VARIANTS[1];
  return LAVA_VARIANTS[Math.random() > 0.7 ? 2 : 0];
};

const stepLava = (state, time) => {
  if (!state.variant) {
    state.variant = pickLava(state);
    state.variantAt = state.id === 1593 ? 0 : time;
  }
  let index = Math.floor((time - state.variantAt) / state.variant.time);
  if (index >= state.variant.count && state.id !== 1593) {
    state.variant = pickLava(state);
    state.variantAt = time;
    state.index = -1;
    index = 0;
  }
  index = Math.max(0, index) % state.variant.count;
  if (index === state.index) return;
  state.index = index;
  for (const part of state.parts) showFrame(state, part, frameName(state.variant[part.role], index + 1));
};

const stepSpin = (state, time) => {
  const slow = state.id === 2893;
  let step = Math.max(0, Math.floor(time / ((slow ? 1 / 30 : 0.025) / state.rate))) % 16;
  step = state.reverse ? 16 - step : step + 1;
  if (step === state.index) return;
  state.index = step;
  const frame = step % (slow ? 4 : 2) + 1;
  const degrees = slow ? Math.floor(step / 4) * -90 : Math.trunc(step * -22.5);
  for (const part of state.parts) {
    showFrame(state, part, frameName(state.spec[part.role], frame));
    spinPart(part, degrees);
  }
};

const nextPick = previous => {
  const roll = Math.random();
  const pick = roll > 0.7 ? 3 : roll > 0.35 ? 2 : 1;
  return pick !== previous ? pick : roll > 0.35 ? 1 : 2;
};

const stepFrames = (level, state, time) => {
  const { spec } = state;
  const total = spec.count + (state.freeze ? 1 : 0);
  let waiting = false;
  if (state.freeze) {
    time += state.shift;
    if (state.pause > 0) {
      if (time >= state.pauseAt + state.pause) {
        state.shift -= state.pause;
        time -= state.pause;
        state.pause = 0;
      } else {
        waiting = true;
      }
    }
  }
  if (waiting) return;
  let index = Math.max(0, Math.floor(time * state.rate / spec.time));
  if (state.single > 0) index = (state.offsetFrame ? index : -1) + state.single;
  index = ((index % total) + total) % total;
  if (state.reverse) index = total - 1 - index;
  if (index === state.index) return;
  state.index = index;
  const ended = index === spec.count;
  if (ended) {
    state.pause = 0.2 + Math.random() * 0.5;
    state.pauseAt = time;
  }
  let frame = Math.min(index + 1, spec.count);
  if (spec.kind === "random") frame = state.pick = nextPick(state.pick);
  let flip = false;
  if (spec.sequence) {
    frame = spec.sequence[frame - 1];
    flip = frame < 0;
    frame = Math.abs(frame);
  }
  for (const part of state.parts) {
    const { spr, role } = part;
    if (spec.splash) {
      const splash = !ended && frame >= 8 ? frame : 1;
      if (role === "splash" || role === "splashDetail") {
        showFrame(state, part, frameName(role === "splash" ? "gj_drops05_2" : "gj_drops05_2_color", splash));
        setPartAlpha(level, spr, splash > 1 ? 1 : 0);
      } else {
        showFrame(state, part, frameName(spec[role], frame));
      }
      continue;
    }
    if (state.freeze) setPartAlpha(level, spr, ended ? 0 : 1);
    if (ended) continue;
    if (role === "mirror") showFrame(state, part, frameName(spec.main, frame < 2 ? frame : 10 - frame));
    else if (role.startsWith("layer")) showFrame(state, part, frameName(spec.layers[role.slice(5)], frame));
    else showFrame(state, part, frameName(spec[role], frame), flip);
  }
};

proto.stepObjectAnims = function (seconds) {
  for (const state of this._objectAnims || []) {
    const { parts, spec } = state;
    let onScreen = false;
    for (const { spr } of parts) {
      if (spr.active && spr.visible && !this._isObjectAnimCulled(spr)) {
        onScreen = true;
        break;
      }
    }
    if (!onScreen) continue;
    const time = seconds + state.offset;
    if (spec.kind === "ring") stepRing(this, state, time);
    else if (spec.kind === "lava") stepLava(state, time);
    else if (spec.kind === "spin") stepSpin(state, time);
    else stepFrames(this, state, time);
  }
};

proto._isObjectAnimCulled = function (spr) {
  return !!(spr._eeCulled || spr._eeOffscreen === true || (spr.parentContainer && !spr.parentContainer.visible));
};

window.applyObjectAnimDefs(allObjects);
})();

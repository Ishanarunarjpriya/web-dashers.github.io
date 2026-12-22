(() => {
  const STEP = 6;

  window.LevelObject.prototype._parseAudioTrigger = function (raw, trig) {
    const int = key => parseInt(raw[key], 10) || 0;
    const num = key => parseFloat(raw[key]) || 0;
    const flag = key => raw[key] === "1";
    trig.soundId = int(392);
    trig.volume = Math.max(0, Math.min(2, num(406)));
    trig.speed = Math.pow(2, int(404) / 12);
    trig.pitch = int(405);
    trig.loop = flag(413);
    trig.stop = flag(414);
    trig.stopLoop = flag(417);
    trig.changeVolume = flag(418);
    trig.changeSpeed = flag(419);
    trig.duration = Math.max(0, num(10));
    trig.prep = flag(399);
    trig.loadPrep = flag(400);
    trig.channel = int(432);
    trig.start = Math.max(0, int(408) / 1000);
    trig.fadeIn = Math.max(0, int(409) / 1000);
    trig.end = Math.max(0, int(410) / 1000);
    trig.fadeOut = Math.max(0, int(411) / 1000);
    trig.uniqueId = flag(415) ? int(416) || -trig.uid : 0;
    trig.editId = int(416);
    trig.override = flag(420);
    trig.minInterval = num(434);
    trig.sfxGroup = int(455);
    trig.sfxGroupId = int(457);
    trig.ignoreVolume = flag(489);
    trig.proximity = int(51) > 0 ? {
      group: int(51), center: int(71), camera: flag(428), p1: flag(138), p2: flag(200), direction: int(458),
      near: int(424) * STEP, mid: int(425) * STEP, far: int(426) * STEP,
      volumes: [num(421), num(422), num(423)]
    } : null;
  };

  window.LevelObject.prototype._groupPoints = function (group) {
    const seen = new Set();
    const points = [];
    for (const spr of this._groupSprites?.[group] || []) {
      if (!spr?.active || seen.has(spr._eeObjectId)) continue;
      seen.add(spr._eeObjectId);
      this._applyGroupedSpriteTransform(spr);
      points.push({ x: spr._eeWorldX, y: spr._eeBaseY });
    }
    if (!points.length) {
      const main = this._mainObject(group);
      if (main) points.push(main);
    }
    return points;
  };

  window.LevelObject.prototype._proximityVolume = function (prox) {
    const scene = this._scene;
    const listeners = [];
    if (prox.camera) {
      listeners.push({ x: scene._cameraX + screenWidth / 2, y: screenHeight / 2 - scene._cameraY });
    } else if (prox.p1 || prox.p2) {
      if (prox.p1 || !scene._isDual) listeners.push({ x: scene._playerWorldX, y: b(scene._state.y) });
      if (prox.p2 && scene._isDual) listeners.push({ x: scene._playerWorldX, y: b(scene._state2.y) });
    } else {
      const center = this._mainObject(prox.center);
      if (!center) return 1;
      listeners.push(center);
    }
    let distance = Infinity;
    for (const source of this._groupPoints(prox.group)) {
      for (const at of listeners) {
        const dx = source.x - at.x;
        const dy = at.y - source.y;
        const d = [Math.hypot(dx, dy), Math.abs(dx), dx, -dx, Math.abs(dy), dy, -dy][prox.direction] ?? Infinity;
        if (d < distance) distance = d;
      }
    }
    const [near, mid, far] = prox.volumes;
    if (distance <= prox.near) return near;
    const midEdge = prox.near + prox.mid;
    if (distance >= midEdge + prox.far) return far;
    return distance < midEdge
      ? near + (mid - near) * (distance - prox.near) / prox.mid
      : mid + (far - mid) * (distance - midEdge) / prox.far;
  };

  const newMix = (volume = 1, speed = 1) => ({ volume, speed, prox: null, fades: {} });
  const fade = (mix, name, to, duration) => {
    if (duration > 0) mix.fades[name] = { from: mix[name], to, time: 0, duration };
    else {
      delete mix.fades[name];
      mix[name] = to;
    }
  };
  const stepMix = (mix, dt) => {
    for (const name in mix.fades) {
      const f = mix.fades[name];
      f.time = Math.min(f.duration, f.time + dt);
      mix[name] = f.from + (f.to - f.from) * f.time / f.duration;
      if (f.time >= f.duration) delete mix.fades[name];
    }
  };

  const audio = AudioManager.prototype;

  audio._sfxLevel = function () {
    const value = Number(this._scene?._sfxVolume ?? localStorage.getItem("userSfxVol") ?? 1);
    return Number.isFinite(value) ? value : 1;
  };

  audio._mixVolume = function (mix) {
    return mix.volume * (mix.prox ? this._scene._level._proximityVolume(mix.prox) : 1);
  };

  audio._startVoice = function (kind, trig, begin = true) {
    const key = this._resolveTriggerSound(kind, trig?.soundId);
    if (!key) return null;
    const sound = this._scene.sound.add(key);
    const total = sound.totalDuration || sound.duration || 0;
    const start = Math.min(trig.start, Math.max(0, total - 0.01));
    const end = trig.end > start ? Math.min(trig.end, total) : total;
    sound.addMarker({ name: "part", start, duration: Math.max(0.01, end - start), config: {} });
    const voice = { kind, trig, sound, length: end - start, time: 0, mix: newMix(trig.volume, trig.speed) };
    voice.mix.prox = trig.proximity;
    if (begin) this._beginVoice(voice);
    return voice;
  };

  audio._beginVoice = function (voice) {
    voice.started = true;
    voice.sound.play("part", {
      volume: 0,
      rate: Math.max(0.1, voice.mix.speed),
      detune: voice.trig.pitch * 100,
      loop: voice.trig.loop
    });
    this._mixVoice(voice, 0);
  };

  audio._mixVoice = function (voice, dt) {
    const { sound, trig, mix } = voice;
    stepMix(mix, dt);
    voice.time += dt * mix.speed;
    let volume = this._mixVolume(mix);
    let speed = mix.speed;
    const group = voice.kind === "sfx" && trig.sfxGroup > 0 && this._sfxGroups?.get(trig.sfxGroup);
    if (group) {
      volume *= this._mixVolume(group);
      speed *= group.speed;
    }
    if (trig.fadeIn > 0) volume *= Math.min(1, voice.time / trig.fadeIn);
    if (trig.fadeOut > 0 && !sound.loop) volume *= Math.max(0, Math.min(1, (voice.length - voice.time) / trig.fadeOut));
    sound.volume = volume * (voice.kind === "sfx" ? this._sfxLevel() : this._userMusicVol * 0.8);
    speed = Math.max(0.1, speed);
    if (sound.rate !== speed) sound.rate = speed;
  };

  audio._endVoice = function (voice) {
    voice.ended = true;
    try { voice.sound.stop(); } catch (err) {}
    try { voice.sound.destroy(); } catch (err) {}
  };

  audio.playSfxTrigger = function (trig) {
    const voices = this._sfxVoices ||= [];
    const id = trig.uniqueId || -trig.uid;
    const now = this._voiceClock || 0;
    const last = (this._sfxTimes ||= new Map()).get(id);
    if (trig.minInterval > 0 && now - last < trig.minInterval) return;
    if (trig.proximity && !trig.ignoreVolume && this._scene._level._proximityVolume(trig.proximity) <= 0) return;
    if (trig.uniqueId) {
      const old = voices.find(voice => !voice.ended && voice.trig.uniqueId === trig.uniqueId);
      if (old) {
        if (!trig.override) return;
        this._endVoice(old);
      }
    }
    const voice = this._startVoice("sfx", trig);
    if (!voice) return;
    this._sfxTimes.set(id, now);
    voices.push(voice);
  };

  audio._editVoice = function (voice, trig) {
    if (trig.stop) {
      this._endVoice(voice);
      return;
    }
    if (trig.stopLoop) voice.sound.setLoop(false);
    this._editMix(voice.mix, trig);
  };

  audio._editMix = function (mix, trig) {
    if (trig.changeVolume) fade(mix, "volume", trig.volume, trig.duration);
    if (trig.changeSpeed) fade(mix, "speed", trig.speed, trig.duration);
    if (trig.proximity) mix.prox = trig.proximity;
  };

  audio.editSfxTrigger = function (trig) {
    const voices = (this._sfxVoices || []).filter(voice => !voice.ended);
    if (trig.sfxGroupId > 0) {
      for (const voice of voices) if (voice.trig.groups?.includes(trig.sfxGroupId)) this._editVoice(voice, trig);
    }
    if (trig.sfxGroup > 0) {
      const groups = this._sfxGroups ||= new Map();
      if (!groups.has(trig.sfxGroup)) groups.set(trig.sfxGroup, newMix());
      this._editMix(groups.get(trig.sfxGroup), trig);
      if (trig.stop || trig.stopLoop) {
        for (const voice of voices) {
          if (voice.trig.sfxGroup !== trig.sfxGroup) continue;
          if (trig.stop) this._endVoice(voice);
          else voice.sound.setLoop(false);
        }
      }
    }
    if (trig.editId > 0) {
      for (const voice of voices) if (voice.trig.uniqueId === trig.editId) this._editVoice(voice, trig);
    }
  };

  audio.playSongTrigger = function (trig) {
    const songs = this._songVoices ||= new Map();
    const old = songs.get(trig.channel);
    if (trig.loadPrep) {
      if (old && !old.started) {
        this._stopLevelSong(trig.channel);
        this._beginVoice(old);
      }
      return;
    }
    const voice = this._startVoice("song", trig, false);
    if (!voice) return;
    if (old) this._endVoice(old);
    songs.set(trig.channel, voice);
    this._stopLevelSong(trig.channel);
    if (!trig.prep) this._beginVoice(voice);
  };

  audio._stopLevelSong = function (channel) {
    if (channel !== 0 || !this._music) return;
    this._music.stop();
    this._musicPlaying = false;
  };

  audio.editSongTrigger = function (trig) {
    const voice = this._songVoices?.get(trig.channel);
    if (voice && !voice.ended) this._editVoice(voice, trig);
    else if (trig.channel === 0 && this._music) {
      if (trig.stop) this._stopLevelSong(0);
      else {
        if (trig.stopLoop) this._music.setLoop?.(false);
        this._editMix(this._levelMix ||= newMix(), trig);
      }
    }
  };

  audio.controlSfxTriggers = function (uids, command) {
    for (const voice of this._sfxVoices || []) {
      if (voice.ended || !uids.has(voice.trig.uid)) continue;
      voice.held = command === 1;
      if (command === 1) voice.sound.pause();
      else if (command === 2) voice.sound.resume();
      else this._endVoice(voice);
    }
  };

  audio._refreshLevelVolume = function () {
    if (this._music && this._music.volumeNode !== null) this._music.volume = this._effectiveVolume();
  };

  audio._eachVoice = function (fn) {
    for (const voice of this._sfxVoices || []) if (!voice.ended) fn(voice);
    for (const voice of this._songVoices?.values() || []) if (!voice.ended) fn(voice);
  };

  audio.pauseTriggerAudio = function () {
    this._eachVoice(voice => voice.sound.pause());
  };

  audio.resumeTriggerAudio = function () {
    this._eachVoice(voice => { if (!voice.held) voice.sound.resume(); });
  };

  audio.stopTriggerChannels = function () {
    this._eachVoice(voice => this._endVoice(voice));
    this._sfxVoices = [];
    this._songVoices = new Map();
    this._sfxGroups = new Map();
    this._sfxTimes = new Map();
    if (this._levelMix) {
      this._levelMix = null;
      this._levelScale = 1;
      this._refreshLevelVolume();
    }
  };

  audio._stepTriggerAudio = function (dt) {
    this._voiceClock = (this._voiceClock || 0) + dt;
    for (const group of this._sfxGroups?.values() || []) stepMix(group, dt);
    this._eachVoice(voice => {
      if (!voice.started || voice.held) return;
      if (!voice.sound.isPlaying && !voice.sound.isPaused) this._endVoice(voice);
      else this._mixVoice(voice, dt);
    });
    if (this._sfxVoices?.some(voice => voice.ended)) this._sfxVoices = this._sfxVoices.filter(voice => !voice.ended);
    if (this._levelMix) {
      stepMix(this._levelMix, dt);
      const scale = this._mixVolume(this._levelMix);
      if (scale !== this._levelScale) {
        this._levelScale = scale;
        this._refreshLevelVolume();
      }
    }
  };
})();

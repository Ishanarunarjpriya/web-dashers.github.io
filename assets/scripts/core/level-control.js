(() => {
  const proto = window.LevelObject.prototype;
  const STOP = 0, PAUSE = 1, RESUME = 2;
  const LISTS = [
    "_activeMoveTweens", "_activeAlphaTweens", "_activeRotateTweens", "_activePulses", "_activeFollowPlayerYTweens",
    "_activeFollowTweens", "_activeScaleTweens", "_activeTimeEvents", "_advFollows", "_keyframeAnims", "_areaEffects",
    "_activeSpawnDelays", "_orderedSpawnQueue", "_activeTouchTriggers", "_activeCountTriggers", "_activeCollisionTriggers",
    "_armedOnDeathTriggers", "_eventLinks"
  ];
  const SLOTS = ["_cameraZoomTween", "_cameraAngleTween", "_mgOffsetTween"];
  const entryUid = entry => entry.sourceUid ?? entry.trig?.uid ?? entry.source?.uid ?? entry.uid;

  proto._controlledUids = function (target, byControlId) {
    const uids = new Set();
    if (byControlId) {
      for (const [uid, id] of this._triggerControlIds) if (id === target) uids.add(uid);
    } else {
      for (const [uid, groups] of this._triggerGroupsByUid) if (groups.includes(target)) uids.add(uid);
    }
    return uids;
  };

  proto._executeStopTrigger = function (trig) {
    if (!trig || !this._isTriggerSaveObjectLive(trig.uid)) return;
    const target = trig.targetGroup;
    if (!(target > 0)) return;
    const command = trig.command;
    const uids = this._controlledUids(target, trig.useControlId);
    if (!uids.size) return;
    const hit = entry => entry && uids.has(entryUid(entry));
    const cameraOffsets = this._cameraOffsetTweens;
    this._activePaused ||= [];

    if (command === RESUME) {
      const kept = [];
      for (const paused of this._activePaused) {
        if (!hit(paused.entry)) kept.push(paused);
        else if (paused.list) (this[paused.list] ||= []).push(paused.entry);
        else if (paused.slot) this[paused.slot] ||= paused.entry;
        else if (cameraOffsets) cameraOffsets[paused.axis] ||= paused.entry;
      }
      this._activePaused = kept;
      if (this._gradients) for (const g of this._genericTriggers) {
        if (g.kind === "gradient" && uids.has(g.uid)) this._fireGradientTrigger(g);
      }
    } else {
      const pause = command === PAUSE;
      if (!pause) this._activePaused = this._activePaused.filter(paused => !hit(paused.entry));
      for (const list of LISTS) {
        const entries = this[list];
        if (!entries?.some(hit)) continue;
        if (pause) for (const entry of entries) if (hit(entry)) this._activePaused.push({ list, entry });
        this[list] = entries.filter(entry => !hit(entry));
      }
      for (const slot of SLOTS) {
        if (!hit(this[slot])) continue;
        if (pause) this._activePaused.push({ slot, entry: this[slot] });
        this[slot] = null;
      }
      for (const axis of ["x", "y"]) {
        if (!hit(cameraOffsets?.[axis])) continue;
        if (pause) this._activePaused.push({ axis, entry: cameraOffsets[axis] });
        cameraOffsets[axis] = null;
      }
      if (this._gradients?.size) for (const [id, g] of [...this._gradients]) if (uids.has(g.trig.uid)) this._destroyGradient(id);
    }
    this._scene?._colorManager?.controlTriggers?.(uids, command);
    this._scene?._audio?.controlSfxTriggers?.(uids, command);
  };
})();

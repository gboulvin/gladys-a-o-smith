// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), handled here by key and registered
// by index.js with `gladys.onSceneAction`. `fields` arrive resolved; the
// returned object carries the declared scalar `outputs`; throwing fails this
// action only. Never fire a scene event as a consequence of an action.
// -----------------------------------------------------------------------------

import { MODES } from './devices/waterHeater.js';

export const SCENE_ACTIONS = {
  async set_temperature(service, { fields }) {
    const temperature = Number(fields.temperature);
    await service.setTemperature(fields.device, temperature);
    return { temperature };
  },

  async set_mode(service, { fields, config }) {
    const mode = String(fields.mode).toUpperCase();
    if (!MODES[mode]) {
      throw new Error(`Unknown mode ${fields.mode}`);
    }
    const days = fields.days === undefined ? config.vacation_days : Number(fields.days);
    await service.setMode(fields.device, mode, days);
    return { mode };
  },

  async refresh(service) {
    const heaters = await service.refresh({ force: true });
    return { heaters: heaters.length };
  },
};

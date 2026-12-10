// -----------------------------------------------------------------------------
// Device service: the cloud client, a cache of the heaters, and the glue with
// Gladys (discovery, states, commands, scene events).
//
// One cloud call reads ALL the heaters of the account. Gladys polls every
// device once a minute: the service answers those polls from its cache and
// only calls the cloud again once the configured interval (`poll_frequency`)
// has elapsed, so a slow interval does not multiply the calls by the number
// of heaters.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import {
  FEATURE,
  MODES,
  buildDevice,
  buildModeInput,
  buildStates,
  deviceIds,
  fromDisplayUnit,
  modeKeyOf,
} from './waterHeater.js';

const logger = createLogger({ name: 'devices' });

// Scene trigger keys, as declared in the manifest `scene_triggers` field.
export const MODE_CHANGED_TRIGGER = 'mode_changed';
export const HEATER_OFFLINE_TRIGGER = 'heater_offline';
export const SCENE_TRIGGER_KEYS = [MODE_CHANGED_TRIGGER, HEATER_OFFLINE_TRIGGER];

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = 30_000;

/**
 * @param {import('@gladysassistant/integration-sdk').GladysIntegration} gladys
 * @param {{ client: ReturnType<typeof import('../aosmith.js').createClient>, getConfig: () => object }} deps
 */
export function createService(gladys, { client, getConfig }) {
  /** @type {Map<string, any>} junctionId -> last heater read from the cloud */
  const heaters = new Map();
  let lastRead = null;
  let inflight = null;
  // Last mode / connection seen per heater, to fire an event on a CHANGE only
  // (never for the first read after a start).
  const lastModes = new Map();
  const lastOnline = new Map();

  const credentials = () => {
    const { email, password } = getConfig();
    return { email, password };
  };

  async function fireEvents(heater) {
    const ids = deviceIds(gladys, heater.junctionId);
    const mode = modeKeyOf(heater.data?.mode) ?? heater.data?.mode;
    const previousMode = lastModes.get(heater.junctionId);
    if (mode !== undefined) {
      lastModes.set(heater.junctionId, mode);
      if (previousMode !== undefined && previousMode !== mode) {
        await gladys.publishSceneEvent(MODE_CHANGED_TRIGGER, {
          device: ids.device,
          mode,
          previous_mode: previousMode,
        });
      }
    }
    const online = heater.data?.isOnline;
    if (typeof online === 'boolean') {
      const wasOnline = lastOnline.get(heater.junctionId);
      lastOnline.set(heater.junctionId, online);
      if (wasOnline === true && online === false) {
        await gladys.publishSceneEvent(HEATER_OFFLINE_TRIGGER, { device: ids.device });
      }
    }
  }

  async function readCloud() {
    const list = await client.getDevices(credentials());
    const config = getConfig();
    heaters.clear();
    for (const heater of list) {
      heaters.set(heater.junctionId, heater);
    }
    lastRead = Date.now();
    for (const heater of list) {
      try {
        await gladys.publishChangedStates(buildStates(gladys, heater, config), {
          heartbeat: 30 * 60 * 1000,
        });
        await fireEvents(heater);
      } catch (err) {
        logger.error(`Publishing the heater ${heater.junctionId} failed`, err);
      }
    }
    return list;
  }

  return {
    heaters: () => [...heaters.values()],

    /** Read the cloud, unless a read is fresh enough (and `force` is unset). */
    async refresh({ force = false } = {}) {
      const age = Date.now() - lastRead;
      if (
        !force &&
        lastRead !== null &&
        age < getConfig().poll_frequency * 1000 - POLL_TOLERANCE_MS
      ) {
        return [...heaters.values()];
      }
      // Concurrent polls (one per device) share the same cloud call.
      inflight ??= readCloud().finally(() => {
        inflight = null;
      });
      return inflight;
    },

    async discover() {
      const config = getConfig();
      const list = await this.refresh({ force: true });
      return list.map((heater) => buildDevice(gladys, heater, config));
    },

    /** The heater a Gladys device (or an external_id) stands for. */
    findHeater(externalId) {
      return [...heaters.values()].find(
        (heater) => deviceIds(gladys, heater.junctionId).device === externalId,
      );
    },

    /** Like findHeater, reading the cloud first after a restart. */
    async requireHeater(externalId) {
      if (heaters.size === 0) {
        await this.refresh({ force: true });
      }
      const heater = this.findHeater(externalId);
      if (!heater) {
        throw new Error(`Unknown water heater ${externalId}`);
      }
      return heater;
    },

    async setTemperature(externalId, value) {
      const heater = await this.requireHeater(externalId);
      const config = getConfig();
      const fahrenheit = fromDisplayUnit(value, config.unit);
      const max = heater.data?.temperatureSetpointMaximum;
      if (max !== undefined && fahrenheit > max) {
        throw new Error(`The temperature exceeds the maximum of this heater (${max} °F)`);
      }
      await client.setSetpoint(credentials(), heater.junctionId, fahrenheit);
      await gladys.publishState(
        deviceIds(gladys, heater.junctionId).feature(FEATURE.TARGET_TEMPERATURE),
        value,
      );
    },

    /** `mode` is a key of MODES ('VACATION'...); `days` only matters for timed modes. */
    async setMode(externalId, mode, days) {
      const heater = await this.requireHeater(externalId);
      const input = buildModeInput(heater, mode, days ?? getConfig().vacation_days);
      if (!input) {
        throw new Error(`This heater does not offer the mode ${mode}`);
      }
      await client.setMode(credentials(), heater.junctionId, input);
      // Remember it, so the next read does not fire a mode_changed event for
      // a change the scene (or the user) made itself.
      lastModes.set(heater.junctionId, mode);
      await gladys.publishState(
        deviceIds(gladys, heater.junctionId).feature(FEATURE.MODE),
        MODES[mode].value,
      );
    },

    /** Handler of Gladys' `onSetValue`. */
    async setValue(device, feature, value) {
      if (feature.external_id.endsWith(`:${FEATURE.TARGET_TEMPERATURE}`)) {
        return this.setTemperature(device.external_id, value);
      }
      if (feature.external_id.endsWith(`:${FEATURE.MODE}`)) {
        const mode = Object.keys(MODES).find((key) => MODES[key].value === value);
        if (!mode) {
          throw new Error(`Unknown mode value ${value}`);
        }
        return this.setMode(device.external_id, mode);
      }
      throw new Error(`Feature ${feature.external_id} is read-only`);
    },

    /** Handler of Gladys' `onPoll`. */
    async poll() {
      await this.refresh();
    },

    forget() {
      client.reset();
      lastRead = null;
    },
  };
}

/**
 * Handler of the `test_connection` manifest action: read the cloud and say,
 * under the button, how many heaters the account holds (or why it failed).
 */
export async function testConnection(service) {
  try {
    const heaters = await service.refresh({ force: true });
    return {
      en: `Connected: ${heaters.length} water heater(s) found.`,
      fr: `Connecté : ${heaters.length} chauffe-eau trouvé(s).`,
      de: `Verbunden: ${heaters.length} Warmwasserbereiter gefunden.`,
      es: `Conectado: ${heaters.length} calentador(es) encontrado(s).`,
    };
  } catch (err) {
    logger.error(`Connection test failed: ${err.message}`);
    return {
      en: 'Connection failed: check the email and the password.',
      fr: 'Échec de la connexion : vérifiez l’e-mail et le mot de passe.',
      de: 'Verbindung fehlgeschlagen: E-Mail und Passwort prüfen.',
      es: 'Falló la conexión: revise el correo y la contraseña.',
    };
  }
}

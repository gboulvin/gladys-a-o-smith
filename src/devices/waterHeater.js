// -----------------------------------------------------------------------------
// Device type: A. O. Smith WATER HEATER (one device per heater of the account).
//
// Features: target temperature (command), mode (command, vacation included)
// and remaining hot water (percent, read-only).
//
// The platform id is the `junctionId` the cloud gives each heater: it never
// changes, so it is what the external ids are built from (never the name).
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'water-heater';

export const FEATURE = {
  TARGET_TEMPERATURE: 'target-temperature',
  MODE: 'mode',
  HOT_WATER: 'hot-water',
};

// Gladys stores the mode as a number: this table is the contract (never
// renumber an entry, users keep scenes on them). `cloud` lists the names the
// cloud uses for it depending on the heater model.
export const MODES = {
  ELECTRIC: { value: 0, cloud: ['ELECTRIC', 'STANDARD'] },
  HEAT_PUMP: { value: 1, cloud: ['HEAT_PUMP', 'EFFICIENCY'] },
  HYBRID: { value: 2, cloud: ['HYBRID'] },
  VACATION: { value: 3, cloud: ['VACATION'] },
  GUEST: { value: 4, cloud: ['GUEST'] },
};

const HOT_WATER_PLUS_LEVELS = ['OFF', 'ONE', 'TWO', 'THREE'];
const HOT_WATER_STATUS = { LOW: 0, MEDIUM: 50, HIGH: 100 };

// The cloud works in Fahrenheit: 95 °F is its minimum setpoint.
const MIN_F = 95;
const DEFAULT_MAX_F = 140;

export const toCelsius = (fahrenheit) => Math.round(((fahrenheit - 32) * 5) / 9);
export const toFahrenheit = (celsius) => Math.round((celsius * 9) / 5 + 32);

/** Temperature the cloud reports (°F), in the unit the user chose. */
export const toDisplayUnit = (fahrenheit, unit) =>
  unit === 'fahrenheit' ? Math.round(fahrenheit) : toCelsius(fahrenheit);

/** Temperature the user asks for, in the cloud unit (°F). */
export const fromDisplayUnit = (value, unit) =>
  unit === 'fahrenheit' ? Math.round(value) : toFahrenheit(value);

/** Mode key ('HYBRID'...) of a cloud mode name, or undefined when unknown. */
export function modeKeyOf(cloudMode) {
  return Object.keys(MODES).find((key) => MODES[key].cloud.includes(cloudMode));
}

/** Remaining hot water, 0 to 100: the cloud sends a level or a number. */
export function hotWaterPercent(status) {
  if (typeof status === 'string') {
    return HOT_WATER_STATUS[status];
  }
  return typeof status === 'number' ? Math.min(100, Math.max(0, 100 - status)) : undefined;
}

export const deviceIds = (gladys, junctionId) => gladys.externalIds(DEVICE_TYPE, junctionId);

export function buildDevice(gladys, heater, config) {
  const ids = deviceIds(gladys, heater.junctionId);
  const fahrenheit = config.unit === 'fahrenheit';
  const maxF = heater.data?.temperatureSetpointMaximum ?? DEFAULT_MAX_F;
  return {
    name: heater.name || `A. O. Smith ${heater.model ?? ''}`.trim(),
    external_id: ids.device,
    model: heater.model,
    // Polled once a minute at most: the slower interval of the config is
    // applied by the service, which reads all the heaters in one cloud call.
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Target temperature',
        external_id: ids.feature(FEATURE.TARGET_TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.TARGET_TEMPERATURE,
        unit: fahrenheit ? DEVICE_FEATURE_UNITS.FAHRENHEIT : DEVICE_FEATURE_UNITS.CELSIUS,
        min: toDisplayUnit(MIN_F, config.unit),
        max: toDisplayUnit(maxF, config.unit),
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Mode',
        external_id: ids.feature(FEATURE.MODE),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.MODE,
        min: 0,
        max: Math.max(...Object.values(MODES).map((mode) => mode.value)),
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Remaining hot water',
        external_id: ids.feature(FEATURE.HOT_WATER),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.REMAINING_HOT_WATER,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

/** The states of a heater, ready for `publishChangedStates`. */
export function buildStates(gladys, heater, config) {
  const ids = deviceIds(gladys, heater.junctionId);
  const { data } = heater;
  const states = [];
  if (typeof data?.temperatureSetpoint === 'number') {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.TARGET_TEMPERATURE),
      state: toDisplayUnit(data.temperatureSetpoint, config.unit),
    });
  }
  const modeKey = modeKeyOf(data?.mode);
  if (modeKey) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.MODE),
      state: MODES[modeKey].value,
    });
  }
  const hotWater = hotWaterPercent(data?.hotWaterStatus);
  if (hotWater !== undefined) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.HOT_WATER),
      state: hotWater,
    });
  }
  return states;
}

/**
 * The `ModeInput` to send for a mode key, from the modes this very heater
 * lists (null when it does not offer it).
 */
export function buildModeInput(heater, modeKey, days) {
  const offered = (heater.data?.modes ?? []).find((mode) =>
    MODES[modeKey]?.cloud.includes(mode.mode),
  );
  if (!offered) {
    return null;
  }
  const input = { mode: offered.mode };
  if (offered.controls === 'SELECT_DAYS') {
    input.days = Math.min(100, Math.max(1, Math.round(days)));
  }
  // A Hot Water+ heater needs its current level sent along with the mode.
  if (heater.data?.hotWaterPlusLevel !== undefined) {
    input.hotWaterPlusLevel = Math.max(
      0,
      HOT_WATER_PLUS_LEVELS.indexOf(heater.data.hotWaterPlusLevel),
    );
  }
  return input;
}

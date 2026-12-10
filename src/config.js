// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema` (the SDK fetches it with `gladys.getConfig()` and notifies
// every change through `gladys.onConfigUpdated()`). This module provides the
// defaults and normalizes the received object.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// manifest `config_schema`.
export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  unit: 'celsius', // 'celsius' | 'fahrenheit': the unit shown in Gladys
  // Seconds between two reads of the cloud. Gladys polls at most once a minute:
  // slower intervals are applied by caching (see src/devices/index.js).
  poll_frequency: 300,
  // Days a vacation (or guest) mode lasts when no duration is given.
  vacation_days: 14,
};

const toNumber = (value, fallback, min, max) => {
  const number = Number(value ?? fallback);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(number)));
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    email: String(raw.email ?? DEFAULT_CONFIG.email).trim(),
    password: String(raw.password ?? DEFAULT_CONFIG.password),
    unit: raw.unit === 'fahrenheit' ? 'fahrenheit' : 'celsius',
    poll_frequency: toNumber(raw.poll_frequency, DEFAULT_CONFIG.poll_frequency, 60, 3600),
    vacation_days: toNumber(raw.vacation_days, DEFAULT_CONFIG.vacation_days, 1, 100),
  };
}

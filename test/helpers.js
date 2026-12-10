// Shared fixtures: a fake cloud client (no network) and two heaters.
export function makeHeater(overrides = {}) {
  return {
    junctionId: 'junction-1',
    name: 'Basement heater',
    model: 'HPTS-50',
    data: {
      __typename: 'RE3Connected',
      temperatureSetpoint: 120,
      temperatureSetpointMaximum: 140,
      modes: [
        { mode: 'HYBRID', controls: null },
        { mode: 'HEAT_PUMP', controls: null },
        { mode: 'ELECTRIC', controls: null },
        { mode: 'VACATION', controls: 'SELECT_DAYS' },
      ],
      isOnline: true,
      mode: 'HYBRID',
      hotWaterStatus: 'HIGH',
      ...overrides.data,
    },
    ...overrides.top,
  };
}

export function makeClient(initial = [makeHeater()]) {
  const client = {
    list: initial,
    reads: 0,
    setpoints: [],
    modes: [],
    resets: 0,
    async getDevices() {
      client.reads += 1;
      return structuredClone(client.list);
    },
    async setSetpoint(_credentials, junctionId, value) {
      client.setpoints.push({ junctionId, value });
    },
    async setMode(_credentials, junctionId, mode) {
      client.modes.push({ junctionId, mode });
    },
    reset() {
      client.resets += 1;
    },
  };
  return client;
}

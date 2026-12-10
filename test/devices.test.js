import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService, testConnection } from '../src/devices/index.js';
import {
  buildDevice,
  buildModeInput,
  toCelsius,
  toFahrenheit,
} from '../src/devices/waterHeater.js';
import { normalizeConfig } from '../src/config.js';
import { makeClient, makeHeater } from './helpers.js';

const setup = (configRaw = {}, heaters) => {
  const gladys = createFakeGladys();
  const client = makeClient(heaters);
  let config = normalizeConfig({ email: 'a@b.c', password: 'x', ...configRaw });
  const service = createService(gladys, { client, getConfig: () => config });
  return { gladys, client, service, setConfig: (c) => (config = normalizeConfig(c)) };
};

test('Gladys accepts the discovery payload, with the columns it needs', async () => {
  const { gladys, service } = setup();
  const devices = await service.discover();
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
  for (const feature of devices[0].features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.name}.${key}`);
    }
    assert.ok(feature.min <= feature.max);
  }
});

test('the external id comes from the junctionId, not from the name', () => {
  const gladys = createFakeGladys();
  const config = normalizeConfig();
  const a = buildDevice(gladys, makeHeater(), config);
  const b = buildDevice(gladys, makeHeater({ top: { name: 'Renamed' } }), config);
  assert.equal(a.external_id, b.external_id);
  assert.ok(a.external_id.endsWith('junction-1'));
});

test('a read publishes the temperature (°C), the mode and the hot water', async () => {
  const { gladys, service } = setup();
  await service.refresh({ force: true });
  const states = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id.split(':').pop(), s.state]),
  );
  assert.deepEqual(states, { 'target-temperature': toCelsius(120), mode: 2, 'hot-water': 100 });
});

test('the Fahrenheit unit publishes the cloud value as is', async () => {
  const { gladys, service } = setup({ unit: 'fahrenheit' });
  await service.refresh({ force: true });
  assert.equal(
    gladys.fake.states.find((s) => s.device_feature_external_id.endsWith('target-temperature'))
      .state,
    120,
  );
});

test('polls inside the refresh interval are answered from the cache', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const { client, service } = setup({ poll_frequency: 300 });
  await service.poll();
  await service.poll();
  assert.equal(client.reads, 1);
  t.mock.timers.tick(200_000);
  await service.poll();
  assert.equal(client.reads, 1, 'still fresh');
  t.mock.timers.tick(75_000); // due within the poll tolerance (30 s)
  await service.poll();
  assert.equal(client.reads, 2);
});

test('concurrent polls share one cloud call', async () => {
  const { client, service } = setup();
  await Promise.all([service.poll(), service.poll(), service.poll()]);
  assert.equal(client.reads, 1);
});

test('a mode change fires mode_changed once, not on the first read', async () => {
  const { gladys, client, service } = setup();
  await service.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 0);
  client.list = [makeHeater({ data: { mode: 'VACATION' } })];
  await service.refresh({ force: true });
  await service.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, 'mode_changed');
  assert.equal(event.data.mode, 'VACATION');
  assert.equal(event.data.previous_mode, 'HYBRID');
});

test('a change made by Gladys itself does not fire mode_changed', async () => {
  const { gladys, client, service } = setup();
  await service.refresh({ force: true });
  const { external_id: id } = (await service.discover())[0];
  await service.setMode(id, 'ELECTRIC');
  client.list = [makeHeater({ data: { mode: 'ELECTRIC' } })];
  await service.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('going offline fires heater_offline once', async () => {
  const { gladys, client, service } = setup();
  await service.refresh({ force: true });
  client.list = [makeHeater({ data: { isOnline: false } })];
  await service.refresh({ force: true });
  await service.refresh({ force: true });
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    ['heater_offline'],
  );
});

test('setValue sends the temperature in °F and rejects a too high one', async () => {
  const { client, service } = setup();
  const [device] = await service.discover();
  const feature = device.features.find((f) => f.external_id.endsWith('target-temperature'));
  await service.setValue(device, feature, 50);
  assert.deepEqual(client.setpoints, [{ junctionId: 'junction-1', value: toFahrenheit(50) }]);
  await assert.rejects(service.setValue(device, feature, 70), /maximum/);
});

test('setValue on the mode feature sends the matching cloud mode', async () => {
  const { client, service } = setup();
  const [device] = await service.discover();
  const feature = device.features.find((f) => f.external_id.endsWith(':mode'));
  await service.setValue(device, feature, 3);
  assert.deepEqual(client.modes[0].mode, { mode: 'VACATION', days: 14 });
  await assert.rejects(service.setValue(device, feature, 42), /Unknown mode/);
});

test('a read-only feature cannot be commanded', async () => {
  const { service } = setup();
  const [device] = await service.discover();
  const feature = device.features.find((f) => f.external_id.endsWith('hot-water'));
  await assert.rejects(service.setValue(device, feature, 10), /read-only/);
});

test('a command after a restart reads the cloud first', async () => {
  const { gladys, client, service } = setup();
  const id = gladys.externalIds('water-heater', 'junction-1').device;
  await service.setTemperature(id, 45);
  assert.equal(client.setpoints.length, 1);
});

test('buildModeInput maps aliases, durations and Hot Water+', () => {
  const heater = makeHeater({
    data: {
      hotWaterPlusLevel: 'TWO',
      modes: [
        { mode: 'EFFICIENCY', controls: null },
        { mode: 'VACATION', controls: 'SELECT_DAYS' },
      ],
    },
  });
  assert.deepEqual(buildModeInput(heater, 'HEAT_PUMP'), {
    mode: 'EFFICIENCY',
    hotWaterPlusLevel: 2,
  });
  assert.deepEqual(buildModeInput(heater, 'VACATION', 500), {
    mode: 'VACATION',
    days: 100,
    hotWaterPlusLevel: 2,
  });
  assert.equal(buildModeInput(heater, 'GUEST', 3), null);
});

test('testConnection reports the heaters found, or the failure', async () => {
  const { service, client } = setup();
  assert.match((await testConnection(service)).en, /1 water heater/);
  client.getDevices = async () => {
    throw new Error('boom');
  };
  const failed = await testConnection(service);
  assert.ok(failed.en && failed.fr && failed.de && failed.es);
  assert.doesNotMatch(failed.en, /boom/);
});

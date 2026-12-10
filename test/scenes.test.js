import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { makeClient } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ email: 'a@b.c', password: 'x' });
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function setup() {
  const gladys = createFakeGladys();
  const client = makeClient();
  const service = createService(gladys, { client, getConfig: () => config });
  return {
    gladys,
    client,
    service,
    device: gladys.externalIds('water-heater', 'junction-1').device,
  };
}

const declaredOutputs = (key) =>
  keysOf(manifest.scene_actions.find((action) => action.key === key).outputs);

test('set_temperature sets the heater and returns its declared output', async () => {
  const { client, service, device } = setup();
  const outputs = await SCENE_ACTIONS.set_temperature(service, {
    fields: { device, temperature: 50 },
    config,
  });
  assert.deepEqual(outputs, { temperature: 50 });
  assert.equal(client.setpoints.length, 1);
  assert.deepEqual(Object.keys(outputs), declaredOutputs('set_temperature'));
});

test('set_mode switches to vacation for the given days, or the configured ones', async () => {
  const { client, service, device } = setup();
  const outputs = await SCENE_ACTIONS.set_mode(service, {
    fields: { device, mode: 'VACATION', days: 5 },
    config,
  });
  assert.deepEqual(outputs, { mode: 'VACATION' });
  assert.equal(client.modes[0].mode.days, 5);
  await SCENE_ACTIONS.set_mode(service, { fields: { device, mode: 'VACATION' }, config });
  assert.equal(client.modes[1].mode.days, config.vacation_days);
  assert.deepEqual(Object.keys(outputs), declaredOutputs('set_mode'));
});

test('set_mode fails on an unknown mode or a mode the heater lacks', async () => {
  const { service, device } = setup();
  await assert.rejects(
    SCENE_ACTIONS.set_mode(service, { fields: { device, mode: 'TURBO' }, config }),
    /Unknown mode/,
  );
  await assert.rejects(
    SCENE_ACTIONS.set_mode(service, { fields: { device, mode: 'GUEST' }, config }),
    /does not offer/,
  );
});

test('refresh returns the number of heaters', async () => {
  const { service } = setup();
  assert.deepEqual(await SCENE_ACTIONS.refresh(service, {}), { heaters: 1 });
});

test('the triggers only carry keys they declare', async () => {
  const { gladys, client, service } = setup();
  await service.refresh({ force: true });
  const { makeHeater } = await import('./helpers.js');
  client.list = [makeHeater({ data: { mode: 'GUEST', isOnline: false } })];
  await service.refresh({ force: true });
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(typeof value !== 'object');
    }
    assert.equal(data.device, device(gladys));
  }
  function device(g) {
    return g.externalIds('water-heater', 'junction-1').device;
  }
});

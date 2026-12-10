import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createService } from '../src/devices/index.js';
import { WATER_HEATERS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { makeClient, makeHeater } from './helpers.js';

const widget = WIDGETS[WATER_HEATERS_WIDGET];
const config = normalizeConfig({ email: 'a@b.c', password: 'x' });

async function setup(heaters) {
  const gladys = createFakeGladys();
  const service = createService(gladys, { client: makeClient(heaters), getConfig: () => config });
  return { gladys, service };
}

test('the content is valid, with live tiles on published features', async () => {
  const { gladys, service } = await setup();
  await service.refresh({ force: true });
  const content = await widget.get(gladys, { settings: {}, service, config });
  assert.deepEqual(validateWidgetContent(content), []);
  const published = new Set(
    (await service.discover())[0].features.map((feature) => feature.external_id),
  );
  const live = content.components.filter((c) => c.device_feature);
  assert.equal(live.length, 2);
  for (const tile of live) {
    assert.ok(published.has(tile.device_feature));
  }
});

test('the content is valid before any heater is known, and offline is flagged', async () => {
  const { gladys, service } = await setup([makeHeater({ data: { isOnline: false } })]);
  assert.deepEqual(validateWidgetContent(await widget.get(gladys, { service, config })), []);
  await service.refresh({ force: true });
  const content = await widget.get(gladys, { service, config });
  assert.deepEqual(validateWidgetContent(content), []);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(status.items.some((item) => item.color === 'danger'));
});

test('the refresh button reads the cloud and answers a toast', async () => {
  const { gladys, service } = await setup();
  const content = await widget.get(gladys, { service, config });
  const button = content.components.find((c) => c.type === 'button');
  const message = await widget.action(gladys, { actionKey: button.action.key, service, config });
  assert.ok(message.en && message.en.length <= 200);
  assert.equal(service.heaters().length, 1);
});

test('an unknown widget action fails', async () => {
  const { gladys, service } = await setup();
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', service, config }), /Unknown/);
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});

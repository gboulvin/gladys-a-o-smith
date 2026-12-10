import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient, AosmithAuthError } from '../src/aosmith.js';

const credentials = { email: 'me@example.com', password: 'secret' };
const json = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });

test('the client logs in once, then reuses the token', async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ headers: init.headers, body });
    if (body.query.includes('login')) {
      return json({ data: { login: { user: { tokens: { accessToken: 'tok' } } } } });
    }
    return json({ data: { devices: [{ junctionId: 'j' }] } });
  };
  const client = createClient({ fetchImpl });
  assert.equal((await client.getDevices(credentials)).length, 1);
  await client.getDevices(credentials);
  assert.equal(calls.filter((c) => c.body.query.includes('login')).length, 1);
  const passcode = calls[0].body.variables.passcode;
  const decoded = JSON.parse(decodeURIComponent(Buffer.from(passcode, 'base64').toString()));
  assert.equal(decoded.email, credentials.email);
  assert.equal(calls[1].headers.authorization, 'Bearer tok');
});

test('the client logs in again after a 401', async () => {
  let devicesCalls = 0;
  const fetchImpl = async (url, init) => {
    const { query } = JSON.parse(init.body);
    if (query.includes('login')) {
      return json({ data: { login: { user: { tokens: { accessToken: 'tok' } } } } });
    }
    devicesCalls += 1;
    return devicesCalls === 1 ? json({}, 401) : json({ data: { devices: [] } });
  };
  const client = createClient({ fetchImpl });
  assert.deepEqual(await client.getDevices(credentials), []);
  assert.equal(devicesCalls, 2);
});

test('invalid credentials raise an auth error, missing ones too', async () => {
  const fetchImpl = async () =>
    json({ errors: [{ message: 'no', extensions: { code: 'INVALID_CREDENTIALS' } }] });
  const client = createClient({ fetchImpl });
  await assert.rejects(client.getDevices(credentials), AosmithAuthError);
  await assert.rejects(client.getDevices({ email: '', password: '' }), AosmithAuthError);
});

test('setSetpoint and setMode fail when the cloud does not confirm', async () => {
  const fetchImpl = async (url, init) => {
    const { query } = JSON.parse(init.body);
    if (query.includes('login')) {
      return json({ data: { login: { user: { tokens: { accessToken: 't' } } } } });
    }
    return json({ data: { updateSetpoint: false, updateMode: true } });
  };
  const client = createClient({ fetchImpl });
  await assert.rejects(client.setSetpoint(credentials, 'j', 120), /refused/);
  await client.setMode(credentials, 'j', { mode: 'HYBRID' });
});

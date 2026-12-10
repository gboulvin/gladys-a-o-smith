// -----------------------------------------------------------------------------
// Client of the A. O. Smith cloud (the GraphQL API behind the iCOMM / A. O.
// Smith mobile app, the one the Home Assistant integration also uses through
// py-aosmith). There is no local API: every call goes through the cloud.
//
// `fetch` is injected so the tests never touch the network. The password is
// only sent to the login mutation and never logged.
// -----------------------------------------------------------------------------

const API_URL = 'https://r2.wh8.co/graphql';
const REQUEST_TIMEOUT_MS = 20_000;

const HEADERS = {
  'content-type': 'application/json',
  brand: 'icomm',
  version: '14.1.0',
  'user-agent': 'okhttp/4.12.0',
};

const LOGIN_QUERY = `query login($passcode: String) {
  login(passcode: $passcode) { user { tokens { accessToken } } }
}`;

const DEVICES_QUERY = `query devices($forceUpdate: Boolean, $junctionIds: [String]) {
  devices(forceUpdate: $forceUpdate, junctionIds: $junctionIds) {
    brand model deviceType dsn junctionId name serial location
    data {
      __typename
      temperatureSetpoint temperatureSetpointPending temperatureSetpointPrevious
      temperatureSetpointMaximum
      modes { mode controls }
      isOnline
      ... on HeatPump { firmwareVersion hotWaterStatus mode modePending }
      ... on NextGenHeatPump { firmwareVersion hotWaterStatus mode modePending }
      ... on RE3Connected { firmwareVersion hotWaterStatus mode modePending }
      ... on RE3Premium { firmwareVersion hotWaterStatus mode modePending hotWaterPlusLevel }
    }
  }
}`;

const SETPOINT_MUTATION = `mutation updateSetpoint($junctionId: String!, $value: Int!) {
  updateSetpoint(junctionId: $junctionId, value: $value)
}`;

const MODE_MUTATION = `mutation updateMode($junctionId: String!, $mode: ModeInput!) {
  updateMode(junctionId: $junctionId, mode: $mode)
}`;

export class AosmithAuthError extends Error {}

/**
 * @param {{ fetchImpl?: typeof fetch }} [options]
 */
export function createClient({ fetchImpl = globalThis.fetch } = {}) {
  let token = null;

  async function post(query, variables, { auth }) {
    const headers = { ...HEADERS };
    if (auth) {
      headers.authorization = `Bearer ${token}`;
    }
    const response = await fetchImpl(API_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (response.status === 401) {
      return { unauthorized: true };
    }
    if (!response.ok) {
      throw new Error(`A. O. Smith cloud answered HTTP ${response.status}`);
    }
    const body = await response.json();
    if (body.errors?.length) {
      const [error] = body.errors;
      if (error.extensions?.code === 'INVALID_CREDENTIALS') {
        throw new AosmithAuthError('Invalid A. O. Smith credentials');
      }
      throw new Error(`A. O. Smith cloud error: ${error.message ?? 'unknown'}`);
    }
    return { data: body.data };
  }

  async function login(email, password) {
    // The passcode is the credentials as JSON, URL-encoded then base64.
    const passcode = Buffer.from(
      encodeURIComponent(JSON.stringify({ email, password, locale: 'en' })),
    ).toString('base64');
    const { data } = await post(LOGIN_QUERY, { passcode }, { auth: false });
    token = data?.login?.user?.tokens?.accessToken ?? null;
    if (!token) {
      throw new AosmithAuthError('The A. O. Smith cloud returned no token');
    }
  }

  // Authenticated call: log in on demand, once more when the token expired.
  async function call(credentials, query, variables) {
    if (!credentials.email || !credentials.password) {
      throw new AosmithAuthError('Missing A. O. Smith credentials');
    }
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (!token) {
        await login(credentials.email, credentials.password);
      }
      const result = await post(query, variables, { auth: true });
      if (!result.unauthorized) {
        return result.data;
      }
      token = null;
    }
    throw new AosmithAuthError('The A. O. Smith cloud refused the session');
  }

  return {
    /** Forget the session (credentials changed). */
    reset() {
      token = null;
    },
    async getDevices(credentials) {
      const data = await call(credentials, DEVICES_QUERY, { forceUpdate: true });
      return data?.devices ?? [];
    },
    async setSetpoint(credentials, junctionId, fahrenheit) {
      const data = await call(credentials, SETPOINT_MUTATION, {
        junctionId,
        value: Math.round(fahrenheit),
      });
      if (data?.updateSetpoint !== true) {
        throw new Error('The A. O. Smith cloud refused the new temperature');
      }
    },
    async setMode(credentials, junctionId, mode) {
      const data = await call(credentials, MODE_MUTATION, { junctionId, mode });
      if (data?.updateMode !== true) {
        throw new Error('The A. O. Smith cloud refused the new mode');
      }
    },
  };
}

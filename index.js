// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: wires the SDK to the device
// service (src/devices/), the scene actions and the widget. It holds no cloud
// logic. Handlers are registered BEFORE connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createClient } from './src/aosmith.js';
import { normalizeConfig } from './src/config.js';
import { createService, testConnection } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

const service = createService(gladys, { client: createClient(), getConfig: () => config });

// Discovery: the heaters of the account.
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(await service.discover());
  refreshWidgets(gladys);
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await service.setValue(device, feature, value);
});

// Gladys polls every device once a minute; the service reads the cloud at the
// interval the user chose and shares one call between all the heaters.
gladys.onPoll(async () => {
  await service.poll();
  refreshWidgets(gladys);
});

// Configuration button: read the cloud and say what was found.
gladys.onAction('test_connection', () => testConnection(service));

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(service, { fields, config }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, service, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, service, config }),
    );
  }
}

// Report the application-level status shown in the Configuration screen.
async function connectToCloud() {
  if (!config.email || !config.password) {
    await gladys.setConnectionStatus(false, {
      en: 'Enter your A. O. Smith account in the configuration.',
      fr: 'Saisissez votre compte A. O. Smith dans la configuration.',
      de: 'Geben Sie Ihr A. O. Smith-Konto in der Konfiguration ein.',
      es: 'Introduzca su cuenta de A. O. Smith en la configuración.',
    });
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await service.discover());
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error(`A. O. Smith cloud connection failed: ${err.message}`);
    await gladys
      .setConnectionStatus(false, {
        en: 'Cannot reach the A. O. Smith cloud: check the account and the logs.',
        fr: 'Impossible de joindre le cloud A. O. Smith : vérifiez le compte et les logs.',
        de: 'A. O. Smith-Cloud nicht erreichbar: Konto und Logs prüfen.',
        es: 'No se puede acceder a la nube de A. O. Smith: revise la cuenta y los registros.',
      })
      .catch(() => {});
  }
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  service.forget();
  await connectToCloud();
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await connectToCloud();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the A. O. Smith integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});

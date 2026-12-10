// -----------------------------------------------------------------------------
// Dashboard widget `water_heaters`: temperature and remaining hot water of the
// heaters (live tiles following the published states), their mode and
// connection, and a refresh button. Contents are declarative (no HTML).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, deviceIds, modeKeyOf } from './devices/waterHeater.js';

const logger = createLogger({ name: 'widgets' });

export const WATER_HEATERS_WIDGET = 'water_heaters';
const ACTIONS = { REFRESH: 'refresh' };

// The heaters shown at most: the content has a budget of components.
const MAX_HEATERS = 3;

const MODE_LABELS = {
  ELECTRIC: { en: 'Electric', fr: 'Électrique', de: 'Elektrisch', es: 'Eléctrico' },
  HEAT_PUMP: { en: 'Heat pump', fr: 'Pompe à chaleur', de: 'Wärmepumpe', es: 'Bomba de calor' },
  HYBRID: { en: 'Hybrid', fr: 'Hybride', de: 'Hybrid', es: 'Híbrido' },
  VACATION: { en: 'Vacation', fr: 'Vacances', de: 'Urlaub', es: 'Vacaciones' },
  GUEST: { en: 'Guest', fr: 'Invités', de: 'Gäste', es: 'Invitados' },
};
const UNKNOWN_MODE = { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' };
const ONLINE = {
  true: { en: 'Online', fr: 'En ligne', de: 'Online', es: 'En línea' },
  false: { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' },
};

const truncate = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

export const WIDGETS = {
  [WATER_HEATERS_WIDGET]: {
    async get(gladys, { service }) {
      logger.debug(`onWidgetGet <- ${WATER_HEATERS_WIDGET}`);
      const heaters = service.heaters().slice(0, MAX_HEATERS);
      const components = [];
      if (heaters.length === 0) {
        components.push({
          type: 'text',
          text: {
            en: 'No water heater yet: check the account in the configuration.',
            fr: 'Aucun chauffe-eau : vérifiez le compte dans la configuration.',
            de: 'Noch kein Warmwasserbereiter: Konto in der Konfiguration prüfen.',
            es: 'Ningún calentador: revise la cuenta en la configuración.',
          },
        });
      }
      for (const heater of heaters) {
        const ids = deviceIds(gladys, heater.junctionId);
        const mode = modeKeyOf(heater.data?.mode);
        components.push(
          {
            type: 'value',
            label: truncate(heater.name || heater.model || 'A. O. Smith', 24),
            icon: 'thermometer',
            device_feature: ids.feature(FEATURE.TARGET_TEMPERATURE),
          },
          {
            type: 'value',
            label: { en: 'Hot water', fr: 'Eau chaude', de: 'Warmwasser', es: 'Agua caliente' },
            icon: 'droplet',
            device_feature: ids.feature(FEATURE.HOT_WATER),
          },
          {
            type: 'status',
            items: [
              {
                label: { en: 'Mode', fr: 'Mode', de: 'Modus', es: 'Modo' },
                icon: 'sliders',
                value: MODE_LABELS[mode] ?? UNKNOWN_MODE,
                color: mode === 'VACATION' ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
              },
              {
                label: { en: 'Connection', fr: 'Connexion', de: 'Verbindung', es: 'Conexión' },
                icon: 'wifi',
                value: ONLINE[heater.data?.isOnline === true],
                color:
                  heater.data?.isOnline === true ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
              },
            ],
          },
        );
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      // Modes and connection are not device features: short TTL, plus the
      // nudge sent after every cloud read (see index.js).
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, service }) {
      logger.info(`onWidgetAction <- ${WATER_HEATERS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await service.refresh({ force: true });
        return {
          en: 'Data refreshed.',
          fr: 'Données rafraîchies.',
          de: 'Daten aktualisiert.',
          es: 'Datos actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now (fire-and-forget). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}

# A. O. Smith

A. O. Smith Wi-Fi water heaters: target temperature, mode, hot water, vacation. The integration talks to the A. O. Smith **cloud** (there is no local access), like the Home Assistant integration it reproduces.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **A. O. Smith** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Open the **Configuration** tab and fill in:

- **Email** and **Password**: the account of the A. O. Smith mobile app (the heaters must already be registered in it).
- **Temperature unit**: Celsius or Fahrenheit, as shown in Gladys.
- **Refresh interval**: how often the cloud is read (300 s by default, one minute minimum). All the heaters are read in a single call.
- **Vacation duration**: days a vacation or guest mode lasts when none is given (14 by default).

Save, then use **Test the connection**: it tells how many water heaters were found.

## Usage

Each water heater of the account appears in the Discovery tab. It offers:

- **Target temperature** (can be set);
- **Mode** (can be set): `0` electric (standard), `1` heat pump (efficiency), `2` hybrid, `3` vacation, `4` guest. A heater only accepts the modes it offers;
- **Remaining hot water**, in percent (read-only).

Vacation is the mode `3`, for the configured number of days. The heating state is not reported by the cloud.

## Scenes and dashboards

Triggers:

- **Mode changed**: a heater switched mode (filter on the heater and the new mode; variables `mode` and `previous_mode`). A change made from Gladys does not fire it.
- **Water heater offline**: a heater lost its cloud connection.

Actions:

- **Set the target temperature**, **Set the mode** (with a duration in days for vacation and guest) and **Refresh the water heaters**.

Widget **Water heaters**: temperature, hot water, mode and connection of each heater, and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-a-o-smith/issues).

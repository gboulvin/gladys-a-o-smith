# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.2.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.2.0] - 2026-12-13

### Fixed

- The cover image title no longer overflows the image area.

## [1.1.0] - 2026-12-10

### Added

- First version of the A. O. Smith integration, created from the Gladys JavaScript template.
- Water heaters of an A. O. Smith account (cloud): target temperature, mode (electric, heat pump, hybrid, vacation, guest) and remaining hot water.
- Scene triggers `mode_changed` and `heater_offline`, scene actions `set_temperature`, `set_mode` and `refresh`, and the `water_heaters` dashboard widget.
- Documentation and manifest texts in English, French, German and Spanish; a cover drawn for the integration.

### Changed

- The SDK `@gladysassistant/integration-sdk` was already at its latest version (0.16.1).

### Removed

- The demo devices, weather example, and demo scene entries of the template.

[Unreleased]: https://github.com/gboulvin/gladys-a-o-smith/compare/v1.2.1...HEAD
[1.2.1]: https://github.com/gboulvin/gladys-a-o-smith/compare/v1.2.0...v1.2.1
[1.2.0]: https://github.com/gboulvin/gladys-a-o-smith/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/gboulvin/gladys-a-o-smith/releases/tag/v1.1.0

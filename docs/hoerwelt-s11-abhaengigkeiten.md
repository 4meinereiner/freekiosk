# Hörwelt S1.1 · JavaScript-Abhängigkeitsbefunde

Die folgenden Belege dokumentieren Code 70. Die [aktualisierte npm-Befundliste](hoerwelt-s11-abhaengigkeitsnachlauf.md) enthält den Nachlauf für Code 72.

Verglichen wurden npm-Audit-Einträge auf Paketebene. Ein Paket kann mehrere Advisories oder nur einen transitiven Folgebefund enthalten. Der Produktionsbaum ist ein npm-Installationsgraph. APK-Paketierung, Erreichbarkeit und Nutzung im CI-Build sind eigenständige Nachweise.

## Reproduzierbare Quellen

- [Ausgangsdaten mit Lockdatei, vollständigem Baum, CycloneDX und beiden Audits](https://github.com/4meinereiner/freekiosk/actions/runs/48828637472/artifacts/16545238105)
- [S1.1 mit Lockdatei, vollständigem Baum, CycloneDX und beiden Audits](https://github.com/4meinereiner/freekiosk/actions/runs/48835141576/artifacts/16550856814)
- Im unveränderten Checkout `npm ci`, `npm ls --all --long --json`, `npm audit --json`, `npm audit --omit=dev --json` und `npm sbom --package-lock-only --sbom-format cyclonedx` ausführen. Advisory-Daten sind zeitabhängig.

## Direkte Abhängigkeiten

| Paket | Installiert | Vorgabe | Rolle |
|---|---|---|---|
| `@react-native-async-storage/async-storage` | `2.2.0` | `^2.2.0` | Produktionsgraph |
| `@react-native-community/slider` | `5.1.1` | `^5.1.1` | Produktionsgraph |
| `@react-native-cookies/cookies` | `6.2.1` | `^6.2.1` | Produktionsgraph |
| `@react-native-picker/picker` | `2.11.4` | `^2.11.4` | Produktionsgraph |
| `@react-native/new-app-screen` | `0.82.0` | `0.82.0` | Produktionsgraph |
| `@react-navigation/native` | `7.1.18` | `^7.1.18` | Produktionsgraph |
| `@react-navigation/native-stack` | `7.3.28` | `^7.3.28` | Produktionsgraph |
| `@react-navigation/stack` | `7.4.10` | `^7.4.10` | Produktionsgraph |
| `i18next` | `26.4.2` | `^26.4.2` | Produktionsgraph |
| `react` | `19.1.1` | `19.1.1` | Produktionsgraph |
| `react-i18next` | `17.0.15` | `^17.0.15` | Produktionsgraph |
| `react-native` | `0.82.0` | `0.82.0` | Produktionsgraph |
| `react-native-brightness-newarch` | `1.0.1` | `^1.0.1` | Produktionsgraph |
| `react-native-fs` | `2.20.0` | `^2.20.0` | Produktionsgraph |
| `react-native-gesture-handler` | `2.28.0` | `^2.28.0` | Produktionsgraph |
| `react-native-keychain` | `10.0.0` | `^10.0.0` | Produktionsgraph |
| `react-native-paper` | `5.14.5` | `^5.14.5` | Produktionsgraph |
| `react-native-safe-area-context` | `5.6.1` | `^5.6.1` | Produktionsgraph |
| `react-native-screens` | `4.16.0` | `^4.16.0` | Produktionsgraph |
| `react-native-vector-icons` | `10.3.0` | `^10.3.0` | Produktionsgraph |
| `react-native-vision-camera` | `4.7.3` | `^4.7.3` | Produktionsgraph |
| `react-native-webview` | `13.16.0` | `^13.16.0` | Produktionsgraph |
| `@babel/core` | `7.28.4` | `^7.25.2` | Entwicklung oder CI |
| `@babel/preset-env` | `7.28.3` | `^7.25.3` | Entwicklung oder CI |
| `@babel/runtime` | `7.29.7` | `^7.25.0` | Entwicklung oder CI |
| `@react-native-community/cli` | `20.0.0` | `20.0.0` | Entwicklung oder CI |
| `@react-native-community/cli-platform-android` | `20.0.0` | `20.0.0` | Entwicklung oder CI |
| `@react-native-community/cli-platform-ios` | `20.0.0` | `20.0.0` | Entwicklung oder CI |
| `@react-native/babel-preset` | `0.82.0` | `0.82.0` | Entwicklung oder CI |
| `@react-native/eslint-config` | `0.82.0` | `0.82.0` | Entwicklung oder CI |
| `@react-native/metro-config` | `0.82.0` | `0.82.0` | Entwicklung oder CI |
| `@react-native/typescript-config` | `0.82.0` | `0.82.0` | Entwicklung oder CI |
| `@types/jest` | `29.5.14` | `^29.5.13` | Entwicklung oder CI |
| `@types/react` | `19.2.2` | `^19.1.1` | Entwicklung oder CI |
| `@types/react-test-renderer` | `19.1.0` | `^19.1.0` | Entwicklung oder CI |
| `eslint` | `8.57.1` | `^8.19.0` | Entwicklung oder CI |
| `jest` | `29.7.0` | `^29.6.3` | Entwicklung oder CI |
| `patch-package` | `8.0.1` | `^8.0.1` | Entwicklung oder CI |
| `prettier` | `2.8.8` | `2.8.8` | Entwicklung oder CI |
| `react-test-renderer` | `19.1.1` | `19.1.1` | Entwicklung oder CI |
| `typescript` | `5.9.3` | `^5.8.3` | Entwicklung oder CI |

- [Code-70-Metro-Quellenkarte und native Nachweise](https://github.com/4meinereiner/freekiosk/actions/runs/48835141576/artifacts/16551578341)

## Audit-Einträge und aufgelöste Pfade

Die Metro/Hermes-Quellenkarte von Code 69 belegt mit 1.018 Quellen die Paketierung von `@react-navigation/core`, `query-string`, `decode-uri-component`, `nanoid/non-secure` und `react-native` im APK. Weitere in dieser Matrix geführte npm-Audit-Pakete erschienen dort nicht als JavaScript-Modul. Native Bestandteile, statisch eingebettete Implementierungen und Build-Nutzung erfordern eigene Nachweise. [Paketierungsbeleg des Vorlaufs](https://github.com/4meinereiner/freekiosk/actions/runs/48828999516/artifacts/16547109486)

Die Pfade zeigen die konkrete Lockdatei-Instanz und nach Möglichkeit eine Kette bis zu einer direkten Abhängigkeit. Alle Elternkanten und Installationsinstanzen stehen im Rohbaum. Der npm-Korrekturhinweis ist ein Vorschlag. `true` enthält keine verifizierte Zielversion. Reproduzierbar behoben sind die unten ausdrücklich aufgeführten Versionswechsel. Offene hohe CI- oder Laufzeitrisiken bleiben Freigabepunkte.

### @babel/core

- Installierte betroffene Versionen: 7.28.4. Audit: low → low. Neuer Produktionsaudit: low.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-4x5r-pxfx-6jf8](https://github.com/advisories/GHSA-4x5r-pxfx-6jf8) (low, `<=7.29.0`).
- Pfade: `@babel/core` (@babel/core).

### @babel/plugin-transform-modules-systemjs

- Installierte betroffene Versionen: 7.27.1. Audit: high → high. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-fv7c-fp4j-7gwp](https://github.com/advisories/GHSA-fv7c-fp4j-7gwp) (high, `>=7.12.0 <=7.29.3`).
- Pfade: `@babel/plugin-transform-modules-systemjs` (@babel/preset-env → @babel/plugin-transform-modules-systemjs).

### @jest/core

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/reporters](#jestreporters); Folgebefund: [@jest/transform](#jesttransform); Folgebefund: [jest-config](#jest-config); Folgebefund: [jest-resolve-dependencies](#jest-resolve-dependencies); Folgebefund: [jest-runner](#jest-runner); Folgebefund: [jest-runtime](#jest-runtime); Folgebefund: [jest-snapshot](#jest-snapshot).
- Pfade: `@jest/core` (jest → @jest/core).

### @jest/expect

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [jest-snapshot](#jest-snapshot).
- Pfade: `@jest/expect` (jest → @jest/core → jest-runtime → @jest/globals → @jest/expect).

### @jest/globals

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/expect](#jestexpect).
- Pfade: `@jest/globals` (jest → @jest/core → jest-runtime → @jest/globals).

### @jest/reporters

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/transform](#jesttransform); Folgebefund: [glob](#glob).
- Pfade: `@jest/reporters` (jest → @jest/core → @jest/reporters).

### @jest/transform

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [babel-plugin-istanbul](#babel-plugin-istanbul).
- Pfade: `@jest/transform` (jest → @jest/core → @jest/transform).

### @react-native-community/cli

- Installierte betroffene Versionen: 20.0.0. Audit: — → low. Neuer Produktionsaudit: low.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native-community/cli@20.2.0`. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native-community/cli-doctor](#react-native-communitycli-doctor).
- Pfade: `@react-native-community/cli` (@react-native-community/cli).

### @react-native-community/cli-config-android

- Installierte betroffene Versionen: 20.0.0. Audit: — → low. Neuer Produktionsaudit: low.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native-community/cli@20.2.0`. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [fast-xml-parser](#fast-xml-parser).
- Pfade: `@react-native-community/cli-config-android` (@react-native-community/cli-platform-android → @react-native-community/cli-config-android).

### @react-native-community/cli-doctor

- Installierte betroffene Versionen: 20.0.0. Audit: — → low. Neuer Produktionsaudit: low.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native-community/cli@20.2.0`. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native-community/cli-platform-android](#react-native-communitycli-platform-android); Folgebefund: [@react-native-community/cli-platform-apple](#react-native-communitycli-platform-apple); Folgebefund: [@react-native-community/cli-platform-ios](#react-native-communitycli-platform-ios).
- Pfade: `@react-native-community/cli-doctor` (@react-native-community/cli → @react-native-community/cli-doctor).

### @react-native-community/cli-platform-android

- Installierte betroffene Versionen: 20.0.0. Audit: — → low. Neuer Produktionsaudit: low.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native-community/cli@20.2.0`. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native-community/cli-config-android](#react-native-communitycli-config-android).
- Pfade: `@react-native-community/cli-platform-android` (@react-native-community/cli-platform-android).

### @react-native-community/cli-platform-apple

- Installierte betroffene Versionen: 20.0.0. Audit: — → low. Neuer Produktionsaudit: low.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native-community/cli@20.2.0`. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [fast-xml-parser](#fast-xml-parser).
- Pfade: `@react-native-community/cli-platform-apple` (@react-native-community/cli-platform-ios → @react-native-community/cli-platform-apple).

### @react-native-community/cli-platform-ios

- Installierte betroffene Versionen: 20.0.0. Audit: — → low. Neuer Produktionsaudit: low.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native-community/cli-platform-ios@20.2.0`. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native-community/cli-platform-apple](#react-native-communitycli-platform-apple).
- Pfade: `@react-native-community/cli-platform-ios` (@react-native-community/cli-platform-ios).

### @react-native/babel-plugin-codegen

- Installierte betroffene Versionen: 0.82.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native/babel-preset@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native/codegen](#react-nativecodegen).
- Pfade: `@react-native/babel-plugin-codegen` (@react-native/babel-preset → @react-native/babel-plugin-codegen).

### @react-native/babel-preset

- Installierte betroffene Versionen: 0.82.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native/babel-preset@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native/babel-plugin-codegen](#react-nativebabel-plugin-codegen).
- Pfade: `@react-native/babel-preset` (@react-native/babel-preset).

### @react-native/codegen

- Installierte betroffene Versionen: 0.82.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `react-native@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [glob](#glob).
- Pfade: `@react-native/codegen` (react-native → @react-native/codegen).

### @react-native/community-cli-plugin

- Installierte betroffene Versionen: 0.82.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `react-native@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native/dev-middleware](#react-nativedev-middleware).
- Pfade: `@react-native/community-cli-plugin` (react-native → @react-native/community-cli-plugin).

### @react-native/dev-middleware

- Installierte betroffene Versionen: 0.82.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: `react-native@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [chromium-edge-launcher](#chromium-edge-launcher).
- Pfade: `@react-native/dev-middleware` (react-native → @react-native/community-cli-plugin → @react-native/dev-middleware).

### @react-native/eslint-config

- Installierte betroffene Versionen: 0.82.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: `@react-native/eslint-config@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [eslint-plugin-ft-flow](#eslint-plugin-ft-flow).
- Pfade: `@react-native/eslint-config` (@react-native/eslint-config).

### @react-native/metro-babel-transformer

- Installierte betroffene Versionen: 0.82.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native/metro-config@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native/babel-preset](#react-nativebabel-preset).
- Pfade: `@react-native/metro-babel-transformer` (@react-native/metro-config → @react-native/metro-babel-transformer).

### @react-native/metro-config

- Installierte betroffene Versionen: 0.82.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native/metro-config@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native/metro-babel-transformer](#react-nativemetro-babel-transformer).
- Pfade: `@react-native/metro-config` (@react-native/metro-config).

### @react-navigation/core

- Installierte betroffene Versionen: 7.12.4. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 2/5 · Navigation im Laufzeitgraph, APK-Beleg und Erreichbarkeit separat.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [query-string](#query-string).
- Pfade: `@react-navigation/core` (@react-navigation/native → @react-navigation/core).

### ajv

- Installierte betroffene Versionen: 6.12.6. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-2g4f-4pwh-qvx6](https://github.com/advisories/GHSA-2g4f-4pwh-qvx6) (moderate, `<6.14.0`).
- Pfade: `ajv` (eslint → ajv).

### babel-jest

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/transform](#jesttransform); Folgebefund: [babel-plugin-istanbul](#babel-plugin-istanbul).
- Pfade: `babel-jest` (react-native → babel-jest).

### babel-plugin-istanbul

- Installierte betroffene Versionen: 6.1.1. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [test-exclude](#test-exclude).
- Pfade: `babel-plugin-istanbul` (react-native → babel-jest → babel-plugin-istanbul).

### baseline-browser-mapping

- Installierte betroffene Versionen: 2.8.16. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-w5vr-8v7q-w6rv](https://github.com/advisories/GHSA-w5vr-8v7q-w6rv) (moderate, `>=2.0.0 <2.11.0`).
- Pfade: `baseline-browser-mapping` (@babel/core → @babel/helper-compilation-targets → browserslist → baseline-browser-mapping).

### body-parser

- Installierte betroffene Versionen: 1.20.3. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-v422-hmwv-36x6](https://github.com/advisories/GHSA-v422-hmwv-36x6) (low, `<1.20.6`); [GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828) (high, `<1.20.9`); Folgebefund: [qs](#qs).
- Pfade: `body-parser` (@react-native-community/cli → @react-native-community/cli-server-api → body-parser).

### brace-expansion

- Installierte betroffene Versionen: 1.1.12, 2.0.2. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-f886-m6hf-6m8v](https://github.com/advisories/GHSA-f886-m6hf-6m8v) (moderate, `<1.1.13`); [GHSA-f886-m6hf-6m8v](https://github.com/advisories/GHSA-f886-m6hf-6m8v) (moderate, `>=2.0.0 <2.0.3`); [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) (high, `>=2.0.0 <2.1.2`); [GHSA-3jxr-9vmj-r5cp](https://github.com/advisories/GHSA-3jxr-9vmj-r5cp) (high, `<1.1.16`); [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) (high, `<1.1.17`); [GHSA-mh99-v99m-4gvg](https://github.com/advisories/GHSA-mh99-v99m-4gvg) (high, `>=2.0.0 <2.1.3`); [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) (high, `>=2.0.0 <2.1.4`); [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895) (high, `<1.1.18`); [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) (moderate, `<1.1.21`); [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr) (moderate, `>=2.0.0 <2.1.7`); [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) (high, `<1.1.20`); [GHSA-qhr7-859c-m2p7](https://github.com/advisories/GHSA-qhr7-859c-m2p7) (high, `>=2.0.0 <2.1.6`); [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) (high, `<1.1.19`); [GHSA-6j4f-fj2g-mc7p](https://github.com/advisories/GHSA-6j4f-fj2g-mc7p) (high, `>=2.0.0 <2.1.5`).
- Pfade: `@eslint/eslintrc / brace-expansion` (eslint → @eslint/eslintrc → @eslint/eslintrc / minimatch → @eslint/eslintrc / brace-expansion); `@humanwhocodes/config-array / brace-expansion` (eslint → @humanwhocodes/config-array → @humanwhocodes/config-array / minimatch → @humanwhocodes/config-array / brace-expansion); `brace-expansion` (@react-native/eslint-config → @typescript-eslint/parser → @typescript-eslint/typescript-estree → minimatch → brace-expansion); `eslint-plugin-react / brace-expansion` (@react-native/eslint-config → eslint-plugin-react → eslint-plugin-react / minimatch → eslint-plugin-react / brace-expansion); `eslint / brace-expansion` (eslint → eslint / minimatch → eslint / brace-expansion); `glob / brace-expansion` (react-native → glob → glob / minimatch → glob / brace-expansion); `test-exclude / brace-expansion` (react-native → babel-jest → babel-plugin-istanbul → test-exclude → test-exclude / minimatch → test-exclude / brace-expansion).

### browserslist

- Installierte betroffene Versionen: 4.26.3. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-c83g-rgw3-j3cx](https://github.com/advisories/GHSA-c83g-rgw3-j3cx) (high, `<=4.28.6`); [GHSA-73wf-gq98-2v4g](https://github.com/advisories/GHSA-73wf-gq98-2v4g) (high, `<=4.28.6`).
- Pfade: `browserslist` (@babel/core → @babel/helper-compilation-targets → browserslist).

### chromium-edge-launcher

- Installierte betroffene Versionen: 0.2.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: `react-native@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [rimraf](#rimraf).
- Pfade: `chromium-edge-launcher` (react-native → @react-native/community-cli-plugin → @react-native/dev-middleware → chromium-edge-launcher).

### compression

- Installierte betroffene Versionen: 1.8.1. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-vc2v-76pw-4v95](https://github.com/advisories/GHSA-vc2v-76pw-4v95) (high, `<1.8.2`).
- Pfade: `compression` (@react-native-community/cli → @react-native-community/cli-server-api → compression).

### create-jest

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [jest-config](#jest-config).
- Pfade: `create-jest` (jest → jest-cli → create-jest).

### cross-spawn

- Installierte betroffene Versionen: 7.0.6. Audit: critical → —. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. 7.0.6 → 7.1.2, keine Meldung im neuen Snapshot.
- Meldungen: [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) (critical, `>=7.0.0 <7.1.0`); [GHSA-m6qr-m48x-3xhh](https://github.com/advisories/GHSA-m6qr-m48x-3xhh) (high, `>=7.0.4 <7.1.0`); [GHSA-w3gc-668g-rf8f](https://github.com/advisories/GHSA-w3gc-668g-rf8f) (high, `>=7.0.0 <7.1.1`).
- Pfade: `cross-spawn`.

### decode-uri-component

- Installierte betroffene Versionen: 0.2.2. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 2/5 · Navigation im Laufzeitgraph, APK-Beleg und Erreichbarkeit separat.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-vcc3-ghjq-m6fr](https://github.com/advisories/GHSA-vcc3-ghjq-m6fr) (moderate, `<=0.4.2`); [GHSA-qr28-fpjm-wq7f](https://github.com/advisories/GHSA-qr28-fpjm-wq7f) (high, `<=0.5.0`).
- Pfade: `decode-uri-component` (@react-navigation/native → @react-navigation/core → query-string → decode-uri-component).

### eslint

- Installierte betroffene Versionen: 8.57.1. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: `eslint@10.16.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [file-entry-cache](#file-entry-cache).
- Pfade: `eslint` (eslint).

### eslint-plugin-ft-flow

- Installierte betroffene Versionen: 2.0.3. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: `@react-native/eslint-config@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [eslint](#eslint).
- Pfade: `eslint-plugin-ft-flow` (@react-native/eslint-config → eslint-plugin-ft-flow).

### fast-xml-parser

- Installierte betroffene Versionen: 4.5.7. Audit: critical → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `@react-native-community/cli@20.2.0`. 4.5.3 → 4.5.7, kritischer Befund entfernt, niedriger Build-Befund bleibt.
- Meldungen: [GHSA-474x-hrwr-fgx4](https://github.com/advisories/GHSA-474x-hrwr-fgx4) (low, `<=5.11.2`); [GHSA-7cfw-w2rf-f3jc](https://github.com/advisories/GHSA-7cfw-w2rf-f3jc) (moderate, `<=5.12.0`).
- Im neuen Snapshot entfallen: [GHSA-m7jm-9gc2-mpf2](https://github.com/advisories/GHSA-m7jm-9gc2-mpf2) (critical, `>=4.1.3 <4.5.4`); [GHSA-jmr7-xgp7-cmfj](https://github.com/advisories/GHSA-jmr7-xgp7-cmfj) (high, `>=4.1.3 <4.5.4`); [GHSA-fj3w-jwp8-x2g3](https://github.com/advisories/GHSA-fj3w-jwp8-x2g3) (low, `>=4.0.0-beta.0 <4.5.4`); [GHSA-8gc5-j5rx-235r](https://github.com/advisories/GHSA-8gc5-j5rx-235r) (high, `>=4.0.0-beta.3 <4.5.5`); [GHSA-jp2q-39xq-3w4g](https://github.com/advisories/GHSA-jp2q-39xq-3w4g) (moderate, `>=4.0.0-beta.3 <4.5.5`); [GHSA-gh4j-gqv2-49f6](https://github.com/advisories/GHSA-gh4j-gqv2-49f6) (moderate, `<4.5.7`).
- Pfade: `fast-xml-parser` (@react-native-community/cli-platform-android → @react-native-community/cli-config-android → fast-xml-parser).

### file-entry-cache

- Installierte betroffene Versionen: 6.0.1. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: `eslint@10.16.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [flat-cache](#flat-cache).
- Pfade: `file-entry-cache` (eslint → file-entry-cache).

### flat-cache

- Installierte betroffene Versionen: 3.2.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: `eslint@10.16.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [rimraf](#rimraf).
- Pfade: `flat-cache` (eslint → file-entry-cache → flat-cache).

### flatted

- Installierte betroffene Versionen: 3.3.3. Audit: high → high. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-25h7-pfq9-p65f](https://github.com/advisories/GHSA-25h7-pfq9-p65f) (high, `<3.4.0`); [GHSA-rf6f-7fwh-wjgh](https://github.com/advisories/GHSA-rf6f-7fwh-wjgh) (high, `<=3.4.1`).
- Pfade: `flatted` (eslint → file-entry-cache → flat-cache → flatted).

### glob

- Installierte betroffene Versionen: 7.2.3. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: `react-native@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) (moderate, `<=14.0.5`).
- Pfade: `glob` (react-native → glob).

### image-size

- Installierte betroffene Versionen: 1.2.1. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-5p2g-fcmc-qvqq](https://github.com/advisories/GHSA-5p2g-fcmc-qvqq) (high, `>=1.2.0 <=2.0.2`); [GHSA-w3rx-r6r6-pgpr](https://github.com/advisories/GHSA-w3rx-r6r6-pgpr) (high, `>=0.6.3 <=2.0.2`).
- Pfade: `image-size` (react-native → @react-native/community-cli-plugin → metro → image-size).

### jest

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/core](#jestcore); Folgebefund: [jest-cli](#jest-cli).
- Pfade: `jest` (jest).

### jest-circus

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/expect](#jestexpect); Folgebefund: [jest-runtime](#jest-runtime); Folgebefund: [jest-snapshot](#jest-snapshot).
- Pfade: `jest-circus` (jest → @jest/core → jest-config → jest-circus).

### jest-cli

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/core](#jestcore); Folgebefund: [create-jest](#create-jest); Folgebefund: [jest-config](#jest-config).
- Pfade: `jest-cli` (jest → jest-cli).

### jest-config

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [babel-jest](#babel-jest); Folgebefund: [glob](#glob); Folgebefund: [jest-circus](#jest-circus); Folgebefund: [jest-runner](#jest-runner).
- Pfade: `jest-config` (jest → @jest/core → jest-config).

### jest-resolve-dependencies

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [jest-snapshot](#jest-snapshot).
- Pfade: `jest-resolve-dependencies` (jest → @jest/core → jest-resolve-dependencies).

### jest-runner

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/transform](#jesttransform); Folgebefund: [jest-runtime](#jest-runtime).
- Pfade: `jest-runner` (jest → @jest/core → jest-runner).

### jest-runtime

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/globals](#jestglobals); Folgebefund: [@jest/transform](#jesttransform); Folgebefund: [glob](#glob); Folgebefund: [jest-snapshot](#jest-snapshot).
- Pfade: `jest-runtime` (jest → @jest/core → jest-runtime).

### jest-snapshot

- Installierte betroffene Versionen: 29.7.0. Audit: moderate → moderate. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@jest/transform](#jesttransform).
- Pfade: `jest-snapshot` (jest → @jest/core → jest-snapshot).

### joi

- Installierte betroffene Versionen: 17.13.3. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-q7cg-457f-vx79](https://github.com/advisories/GHSA-q7cg-457f-vx79) (moderate, `<17.13.4`); [GHSA-6w3j-5fw6-r9vr](https://github.com/advisories/GHSA-6w3j-5fw6-r9vr) (low, `>=17.2.0 <17.13.6`); [GHSA-gg4h-3hg2-grpc](https://github.com/advisories/GHSA-gg4h-3hg2-grpc) (low, `>=16.0.0 <17.13.5`); [GHSA-wr44-6hxh-3jwq](https://github.com/advisories/GHSA-wr44-6hxh-3jwq) (moderate, `<17.13.8`); [GHSA-6h2x-m376-mqjq](https://github.com/advisories/GHSA-6h2x-m376-mqjq) (high, `>=17.2.0 <17.13.7`); [GHSA-4528-x5fx-h6hg](https://github.com/advisories/GHSA-4528-x5fx-h6hg) (high, `>=17.1.1 <17.13.9`).
- Pfade: `joi` (@react-native-community/cli → @react-native-community/cli-config → joi).

### js-yaml

- Installierte betroffene Versionen: 3.14.2, 4.1.1. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-h67p-54hq-rp68](https://github.com/advisories/GHSA-h67p-54hq-rp68) (moderate, `<3.15.0`); [GHSA-h67p-54hq-rp68](https://github.com/advisories/GHSA-h67p-54hq-rp68) (moderate, `>=4.0.0 <=4.1.1`); [GHSA-52cp-r559-cp3m](https://github.com/advisories/GHSA-52cp-r559-cp3m) (high, `>=4.0.0 <4.3.0`); [GHSA-52cp-r559-cp3m](https://github.com/advisories/GHSA-52cp-r559-cp3m) (high, `>=3.0.0 <3.15.0`); [GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj) (high, `>=3.0.0 <3.15.1`); [GHSA-5p4m-2wfm-xmqj](https://github.com/advisories/GHSA-5p4m-2wfm-xmqj) (high, `>=4.0.0 <4.3.1`); [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh) (high, `>=3.0.0 <3.15.2`); [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh) (high, `>=4.0.0 <4.3.2`).
- Pfade: `@istanbuljs/load-nyc-config / js-yaml` (react-native → babel-jest → babel-plugin-istanbul → @istanbuljs/load-nyc-config → @istanbuljs/load-nyc-config / js-yaml); `js-yaml` (eslint → js-yaml).

### launch-editor

- Installierte betroffene Versionen: 2.11.1. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-v6wh-96g9-6wx3](https://github.com/advisories/GHSA-v6wh-96g9-6wx3) (moderate, `<=2.14.0`); [GHSA-698v-4r3x-3vcv](https://github.com/advisories/GHSA-698v-4r3x-3vcv) (moderate, `<=2.14.1`); [GHSA-r825-w8mm-5pxw](https://github.com/advisories/GHSA-r825-w8mm-5pxw) (moderate, `<=2.14.1`); [GHSA-587h-7wmj-h5pm](https://github.com/advisories/GHSA-587h-7wmj-h5pm) (high, `<=2.14.1`).
- Pfade: `launch-editor` (@react-native-community/cli → @react-native-community/cli-tools → launch-editor).

### lodash

- Installierte betroffene Versionen: 4.17.21. Audit: high → high. Neuer Produktionsaudit: —.
- Einstufung: 5 · möglicher gemischter Einsatz, APK und Teilfunktion gesondert prüfen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-r5fr-rjxr-66jc](https://github.com/advisories/GHSA-r5fr-rjxr-66jc) (high, `>=4.0.0 <=4.17.23`); [GHSA-xxjr-mmjv-4gpg](https://github.com/advisories/GHSA-xxjr-mmjv-4gpg) (moderate, `>=4.0.0 <=4.17.22`).
- Pfade: `lodash` (@react-native/eslint-config → eslint-plugin-ft-flow → lodash).

### minimatch

- Installierte betroffene Versionen: 3.1.2, 9.0.5. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-3ppc-4f35-3m26](https://github.com/advisories/GHSA-3ppc-4f35-3m26) (high, `<3.1.3`); [GHSA-3ppc-4f35-3m26](https://github.com/advisories/GHSA-3ppc-4f35-3m26) (high, `>=9.0.0 <9.0.6`); [GHSA-7r86-cg39-jmmj](https://github.com/advisories/GHSA-7r86-cg39-jmmj) (high, `<3.1.3`); [GHSA-7r86-cg39-jmmj](https://github.com/advisories/GHSA-7r86-cg39-jmmj) (high, `>=9.0.0 <9.0.7`); [GHSA-23c5-xmqv-rm74](https://github.com/advisories/GHSA-23c5-xmqv-rm74) (high, `<3.1.4`); [GHSA-23c5-xmqv-rm74](https://github.com/advisories/GHSA-23c5-xmqv-rm74) (high, `>=9.0.0 <9.0.7`); [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) (moderate, `>=7.0.0 <11.0.1`); [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) (moderate, `>=7.4.0 <=11.0.7`).
- Pfade: `@eslint/eslintrc / minimatch` (eslint → @eslint/eslintrc → @eslint/eslintrc / minimatch); `@humanwhocodes/config-array / minimatch` (eslint → @humanwhocodes/config-array → @humanwhocodes/config-array / minimatch); `eslint-plugin-react / minimatch` (@react-native/eslint-config → eslint-plugin-react → eslint-plugin-react / minimatch); `eslint / minimatch` (eslint → eslint / minimatch); `glob / minimatch` (react-native → glob → glob / minimatch); `minimatch` (@react-native/eslint-config → @typescript-eslint/parser → @typescript-eslint/typescript-estree → minimatch); `test-exclude / minimatch` (react-native → babel-jest → babel-plugin-istanbul → test-exclude → test-exclude / minimatch).

### nanoid

- Vorlauf 3.3.11. Code 70 verwendet 3.3.18 innerhalb des bestehenden Bereichs. Der hohe npm-Eintrag entfällt im Code-70-Audit.
- Advisories [GHSA-28wg-ghj8-5hjv](https://github.com/advisories/GHSA-28wg-ghj8-5hjv), [GHSA-2v37-7h3g-55p8](https://github.com/advisories/GHSA-2v37-7h3g-55p8), [GHSA-xwg4-73v4-xw9w](https://github.com/advisories/GHSA-xwg4-73v4-xw9w).
- Aufgelöster Pfad `@react-navigation/native → nanoid` sowie über `@react-navigation/core` und `@react-navigation/routers`.

### picomatch

- Installierte betroffene Versionen: 2.3.1. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-3v7f-55p6-f55p](https://github.com/advisories/GHSA-3v7f-55p6-f55p) (moderate, `<2.3.2`); [GHSA-c2c7-rcm5-vvqj](https://github.com/advisories/GHSA-c2c7-rcm5-vvqj) (high, `<2.3.2`).
- Pfade: `picomatch` (jest → @jest/core → jest-util → picomatch).

### qs

- Installierte betroffene Versionen: 6.13.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-w7fw-mjwx-w883](https://github.com/advisories/GHSA-w7fw-mjwx-w883) (low, `>=6.7.0 <=6.14.1`); [GHSA-6rw7-vpxm-498p](https://github.com/advisories/GHSA-6rw7-vpxm-498p) (moderate, `<6.14.1`); [GHSA-q8mj-m7cp-5q26](https://github.com/advisories/GHSA-q8mj-m7cp-5q26) (moderate, `>=6.11.1 <=6.15.1`); [GHSA-4mjr-xmp4-gh2g](https://github.com/advisories/GHSA-4mjr-xmp4-gh2g) (moderate, `>=2.2.5 <6.16.0`); [GHSA-6pq8-jhm2-2vcw](https://github.com/advisories/GHSA-6pq8-jhm2-2vcw) (moderate, `>=6.7.0 <=6.16.0`).
- Pfade: `qs` (@react-native-community/cli → @react-native-community/cli-server-api → body-parser → qs).

### query-string

- Installierte betroffene Versionen: 7.1.3. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 2/5 · Navigation im Laufzeitgraph, APK-Beleg und Erreichbarkeit separat.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [decode-uri-component](#decode-uri-component).
- Pfade: `query-string` (@react-navigation/native → @react-navigation/core → query-string).

### react-native

- Installierte betroffene Versionen: 0.82.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · möglicher gemischter Einsatz, APK und Teilfunktion gesondert prüfen.
- Vorschlag und Stand: `react-native@0.89.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [@react-native/codegen](#react-nativecodegen); Folgebefund: [@react-native/community-cli-plugin](#react-nativecommunity-cli-plugin); Folgebefund: [babel-jest](#babel-jest); Folgebefund: [glob](#glob).
- Pfade: `react-native` (react-native).

### rimraf

- Installierte betroffene Versionen: 3.0.2. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: `eslint@10.16.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [glob](#glob).
- Pfade: `rimraf` (eslint → file-entry-cache → flat-cache → rimraf).

### shell-quote

- Installierte betroffene Versionen: 1.8.3. Audit: critical → —. Neuer Produktionsaudit: —.
- Einstufung: 3/4 · Build- oder Entwicklungswerkzeug, Nutzungsgrenze per Graph.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. 1.8.3 → 1.12.0, keine Meldung im neuen Snapshot.
- Meldungen: [GHSA-w7jw-789q-3m8p](https://github.com/advisories/GHSA-w7jw-789q-3m8p) (critical, `>=1.1.0 <=1.8.3`); [GHSA-395f-4hp3-45gv](https://github.com/advisories/GHSA-395f-4hp3-45gv) (high, `<=1.8.4`).
- Pfade: `shell-quote`.

### terser

- Installierte betroffene Versionen: 5.44.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-6jpm-p5cq-9q44](https://github.com/advisories/GHSA-6jpm-p5cq-9q44) (moderate, `>=5.0.0 <5.51.3`).
- Pfade: `terser` (react-native → @react-native/community-cli-plugin → metro → metro-transform-worker → metro-minify-terser → terser).

### test-exclude

- Installierte betroffene Versionen: 6.0.0. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: `jest@25.0.0` (SemVer-Sprung). Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: Folgebefund: [glob](#glob).
- Pfade: `test-exclude` (react-native → babel-jest → babel-plugin-istanbul → test-exclude).

### tmp

- Installierte betroffene Versionen: 0.2.5. Audit: high → high. Neuer Produktionsaudit: —.
- Einstufung: 3/4/5 · nur im Voll-Audit, mögliche Build-Verwendung prüfen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-ph9p-34f9-6g65](https://github.com/advisories/GHSA-ph9p-34f9-6g65) (high, `<0.2.6`).
- Pfade: `tmp` (patch-package → tmp).

### ws

- Installierte betroffene Versionen: 6.2.3, 7.5.10. Audit: high → high. Neuer Produktionsaudit: high.
- Einstufung: 5 · möglicher gemischter Einsatz, APK und Teilfunktion gesondert prüfen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-96hv-2xvq-fx4p](https://github.com/advisories/GHSA-96hv-2xvq-fx4p) (high, `>=7.0.0 <7.5.11`); [GHSA-96hv-2xvq-fx4p](https://github.com/advisories/GHSA-96hv-2xvq-fx4p) (high, `>=6.0.0 <6.2.4`); [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) (high, `>=7.0.0 <7.5.14`); [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr) (high, `>=6.0.0 <6.2.7`).
- Pfade: `metro / ws` (react-native → @react-native/community-cli-plugin → metro → metro / ws); `react-devtools-core / ws` (react-native → react-devtools-core → react-devtools-core / ws); `ws` (react-native → ws).

### yaml

- Installierte betroffene Versionen: 2.8.1. Audit: moderate → moderate. Neuer Produktionsaudit: moderate.
- Einstufung: 5 · Pfad ermittelt, konkrete Verwendung und Paketierung offen.
- Vorschlag und Stand: npm meldet eine Korrekturmöglichkeit. Keine Änderung an diesem Paket und keine Freigabe allein anhand des npm-Audits.
- Meldungen: [GHSA-48c2-rrv3-qjmp](https://github.com/advisories/GHSA-48c2-rrv3-qjmp) (moderate, `>=2.0.0 <2.8.3`).
- Pfade: `yaml` (patch-package → yaml).

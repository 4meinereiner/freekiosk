# S1.1 · Aktualisierte npm-Befundliste

Der Ausgang und der Nachlauf stammen aus npm-Audits derselben Nachprüfungsrunde. Die npm-Datenbank zählt einen direkten Hinweis und betroffene Elternpakete getrennt. Der npm-Produktionsbaum und die APK-Paketierung sind zwei verschiedene Auswertungen.

| Audit | Gesamt | Kritisch | Hoch | Mittel | Niedrig |
| --- | ---: | ---: | ---: | ---: | ---: |
| Code 70 · gesamt | 64 | 0 | 18 | 39 | 7 |
| Code 70 · Produktionsbaum | 41 | 0 | 14 | 20 | 7 |
| Code 72 · gesamt | 46 | 0 | 0 | 40 | 6 |
| Code 72 · Produktionsbaum | 22 | 0 | 0 | 16 | 6 |

[Eingangsaudit](https://github.com/4meinereiner/freekiosk/actions/runs/48920650646/artifacts/16592763856) · [Nachlauf und SBOM](https://github.com/4meinereiner/freekiosk/actions/runs/48921083333/artifacts/16594220034) · [Metro-Quellenkarte](https://github.com/4meinereiner/freekiosk/actions/runs/48921083333/artifacts/16594097856)

## Aus dem Audit entfallene hohe und kritische Paketbefunde

- @babel/plugin-transform-modules-systemjs · high im Eingangsaudit, kein Eintrag im Nachlauf.
- @react-navigation/core · high im Eingangsaudit, kein Eintrag im Nachlauf.
- body-parser · high im Eingangsaudit, kein Eintrag im Nachlauf.
- brace-expansion · high im Eingangsaudit, kein Eintrag im Nachlauf.
- browserslist · high im Eingangsaudit, kein Eintrag im Nachlauf.
- compression · high im Eingangsaudit, kein Eintrag im Nachlauf.
- decode-uri-component · high im Eingangsaudit, kein Eintrag im Nachlauf.
- flatted · high im Eingangsaudit, kein Eintrag im Nachlauf.
- image-size · high im Eingangsaudit, kein Eintrag im Nachlauf.
- joi · high im Eingangsaudit, kein Eintrag im Nachlauf.
- js-yaml · high im Eingangsaudit, kein Eintrag im Nachlauf.
- launch-editor · high im Eingangsaudit, kein Eintrag im Nachlauf.
- lodash · high im Eingangsaudit, kein Eintrag im Nachlauf.
- minimatch · high im Eingangsaudit, moderate im Nachlauf.
- picomatch · high im Eingangsaudit, kein Eintrag im Nachlauf.
- query-string · high im Eingangsaudit, kein Eintrag im Nachlauf.
- tmp · high im Eingangsaudit, kein Eintrag im Nachlauf.
- ws · high im Eingangsaudit, kein Eintrag im Nachlauf.

## Verbleibende Paketbefunde

### @jest/core

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core.
- Advisory oder transitiver Verweis @jest/reporters, @jest/transform, jest-config, jest-resolve-dependencies, jest-runner, jest-runtime, jest-snapshot.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @jest/expect

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → jest-runtime → @jest/globals → @jest/expect.
- Advisory oder transitiver Verweis jest-snapshot.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @jest/globals

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → jest-runtime → @jest/globals.
- Advisory oder transitiver Verweis @jest/expect.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @jest/reporters

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → @jest/reporters.
- Advisory oder transitiver Verweis @jest/transform, glob.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @jest/transform

- moderate, Versionen 29.7.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → @jest/transform.
- Advisory oder transitiver Verweis babel-plugin-istanbul.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native-community/cli

- low, Versionen 20.0.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native-community/cli.
- Advisory oder transitiver Verweis @react-native-community/cli-doctor.
- Registry-Korrektur @react-native-community/cli@20.2.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native-community/cli-config-android

- low, Versionen 20.0.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native-community/cli-platform-android → @react-native-community/cli-config-android.
- Advisory oder transitiver Verweis fast-xml-parser.
- Registry-Korrektur @react-native-community/cli@20.2.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native-community/cli-doctor

- low, Versionen 20.0.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native-community/cli → @react-native-community/cli-doctor.
- Advisory oder transitiver Verweis @react-native-community/cli-platform-android, @react-native-community/cli-platform-apple, @react-native-community/cli-platform-ios.
- Registry-Korrektur @react-native-community/cli@20.2.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native-community/cli-platform-android

- low, Versionen 20.0.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native-community/cli-platform-android.
- Advisory oder transitiver Verweis @react-native-community/cli-config-android.
- Registry-Korrektur @react-native-community/cli@20.2.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native-community/cli-platform-apple

- low, Versionen 20.0.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native-community/cli-platform-ios → @react-native-community/cli-platform-apple.
- Advisory oder transitiver Verweis fast-xml-parser.
- Registry-Korrektur @react-native-community/cli@20.2.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native-community/cli-platform-ios

- low, Versionen 20.0.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native-community/cli-platform-ios.
- Advisory oder transitiver Verweis @react-native-community/cli-platform-apple.
- Registry-Korrektur @react-native-community/cli-platform-ios@20.2.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native/babel-plugin-codegen

- moderate, Versionen 0.82.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/babel-preset → @react-native/babel-plugin-codegen.
- Advisory oder transitiver Verweis @react-native/codegen.
- Registry-Korrektur @react-native/babel-preset@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native/babel-preset

- moderate, Versionen 0.82.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/babel-preset.
- Advisory oder transitiver Verweis @react-native/babel-plugin-codegen.
- Registry-Korrektur @react-native/babel-preset@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native/codegen

- moderate, Versionen 0.82.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad react-native → @react-native/codegen.
- Advisory oder transitiver Verweis glob.
- Registry-Korrektur react-native@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native/community-cli-plugin

- moderate, Versionen 0.82.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad react-native → @react-native/community-cli-plugin.
- Advisory oder transitiver Verweis @react-native/dev-middleware.
- Registry-Korrektur react-native@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native/dev-middleware

- moderate, Versionen 0.82.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad react-native → @react-native/community-cli-plugin → @react-native/dev-middleware.
- Advisory oder transitiver Verweis chromium-edge-launcher.
- Registry-Korrektur react-native@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native/eslint-config

- moderate, Versionen 0.82.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/eslint-config.
- Advisory oder transitiver Verweis eslint-plugin-ft-flow.
- Registry-Korrektur @react-native/eslint-config@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native/metro-babel-transformer

- moderate, Versionen 0.82.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/metro-config → @react-native/metro-babel-transformer.
- Advisory oder transitiver Verweis @react-native/babel-preset.
- Registry-Korrektur @react-native/metro-config@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @react-native/metro-config

- moderate, Versionen 0.82.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/metro-config.
- Advisory oder transitiver Verweis @react-native/metro-babel-transformer.
- Registry-Korrektur @react-native/metro-config@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @typescript-eslint/eslint-plugin

- moderate, Versionen 8.46.1, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/eslint-config → @typescript-eslint/eslint-plugin.
- Advisory oder transitiver Verweis @typescript-eslint/type-utils, @typescript-eslint/utils.
- Registry-Korrektur im npm-Audit markiert. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @typescript-eslint/parser

- moderate, Versionen 8.46.1, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/eslint-config → @typescript-eslint/parser.
- Advisory oder transitiver Verweis @typescript-eslint/typescript-estree.
- Registry-Korrektur im npm-Audit markiert. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @typescript-eslint/type-utils

- moderate, Versionen 8.46.1, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/eslint-config → @typescript-eslint/eslint-plugin → @typescript-eslint/type-utils.
- Advisory oder transitiver Verweis @typescript-eslint/typescript-estree, @typescript-eslint/utils.
- Registry-Korrektur im npm-Audit markiert. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @typescript-eslint/typescript-estree

- moderate, Versionen 8.46.1, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/eslint-config → @typescript-eslint/parser → @typescript-eslint/typescript-estree.
- Advisory oder transitiver Verweis minimatch.
- Registry-Korrektur im npm-Audit markiert. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### @typescript-eslint/utils

- moderate, Versionen 8.46.1, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/eslint-config → @typescript-eslint/eslint-plugin → @typescript-eslint/utils.
- Advisory oder transitiver Verweis @typescript-eslint/typescript-estree.
- Registry-Korrektur im npm-Audit markiert. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### babel-jest

- moderate, Versionen 29.7.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad react-native → babel-jest.
- Advisory oder transitiver Verweis @jest/transform, babel-plugin-istanbul.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### babel-plugin-istanbul

- moderate, Versionen 6.1.1, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad react-native → babel-jest → babel-plugin-istanbul.
- Advisory oder transitiver Verweis test-exclude.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### chromium-edge-launcher

- moderate, Versionen 0.2.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad react-native → @react-native/community-cli-plugin → @react-native/dev-middleware → chromium-edge-launcher.
- Advisory oder transitiver Verweis rimraf.
- Registry-Korrektur react-native@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### create-jest

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → jest-cli → create-jest.
- Advisory oder transitiver Verweis jest-config.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### eslint

- moderate, Versionen 8.57.1, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad eslint.
- Advisory oder transitiver Verweis file-entry-cache.
- Registry-Korrektur eslint@10.17.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### eslint-plugin-ft-flow

- moderate, Versionen 2.0.3, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/eslint-config → eslint-plugin-ft-flow.
- Advisory oder transitiver Verweis eslint.
- Registry-Korrektur @react-native/eslint-config@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### fast-xml-parser

- moderate, Versionen 4.5.7, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native-community/cli-platform-android → @react-native-community/cli-config-android → fast-xml-parser.
- Advisory oder transitiver Verweis [GHSA-474x-hrwr-fgx4](https://github.com/advisories/GHSA-474x-hrwr-fgx4), [GHSA-7cfw-w2rf-f3jc](https://github.com/advisories/GHSA-7cfw-w2rf-f3jc).
- Registry-Korrektur @react-native-community/cli@20.2.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### file-entry-cache

- moderate, Versionen 6.0.1, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad eslint → file-entry-cache.
- Advisory oder transitiver Verweis flat-cache.
- Registry-Korrektur eslint@10.17.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### flat-cache

- moderate, Versionen 3.2.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad eslint → file-entry-cache → flat-cache.
- Advisory oder transitiver Verweis rimraf.
- Registry-Korrektur eslint@10.17.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### glob

- moderate, Versionen 7.2.3, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad react-native → glob.
- Advisory oder transitiver Verweis [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g).
- Registry-Korrektur react-native@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### jest

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest.
- Advisory oder transitiver Verweis @jest/core, jest-cli.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### jest-circus

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → jest-config → jest-circus.
- Advisory oder transitiver Verweis @jest/expect, jest-runtime, jest-snapshot.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### jest-cli

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → jest-cli.
- Advisory oder transitiver Verweis @jest/core, create-jest, jest-config.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### jest-config

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → jest-config.
- Advisory oder transitiver Verweis babel-jest, glob, jest-circus, jest-runner.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### jest-resolve-dependencies

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → jest-resolve-dependencies.
- Advisory oder transitiver Verweis jest-snapshot.
- Registry-Korrektur im npm-Audit markiert. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### jest-runner

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → jest-runner.
- Advisory oder transitiver Verweis @jest/transform, jest-runtime.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### jest-runtime

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → jest-runtime.
- Advisory oder transitiver Verweis @jest/globals, @jest/transform, glob, jest-snapshot.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### jest-snapshot

- moderate, Versionen 29.7.0, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad jest → @jest/core → jest-snapshot.
- Advisory oder transitiver Verweis @jest/transform.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### minimatch

- moderate, Versionen 9.0.9, npm-Produktionsbaum nein, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad @react-native/eslint-config → @typescript-eslint/parser → @typescript-eslint/typescript-estree → minimatch.
- Advisory oder transitiver Verweis [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4).
- Registry-Korrektur im npm-Audit markiert. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### react-native

- moderate, Versionen 0.82.0, npm-Produktionsbaum ja, Metro-Quellenkarte Modultreffer.
- Aufgelöster Pfad react-native.
- Advisory oder transitiver Verweis @react-native/codegen, @react-native/community-cli-plugin, babel-jest, glob.
- Registry-Korrektur react-native@0.89.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### rimraf

- moderate, Versionen 3.0.2, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad eslint → file-entry-cache → flat-cache → rimraf.
- Advisory oder transitiver Verweis glob.
- Registry-Korrektur eslint@10.17.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.

### test-exclude

- moderate, Versionen 6.0.0, npm-Produktionsbaum ja, Metro-Quellenkarte ohne Modultreffer.
- Aufgelöster Pfad react-native → babel-jest → babel-plugin-istanbul → test-exclude.
- Advisory oder transitiver Verweis glob.
- Registry-Korrektur jest@25.0.0. Weitere Änderungen werden bei bestätigter Anwendbarkeit separat geprüft.


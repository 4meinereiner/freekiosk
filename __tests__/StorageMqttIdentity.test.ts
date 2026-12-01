export {};

const {NativeModules} = require('react-native');
NativeModules.HttpServerModule = {
  executeNativeCommand: jest.fn(),
  captureScreenshotBase64: jest.fn(),
};
const AsyncStorage = require('@react-native-async-storage/async-storage');
const {StorageService} = require('../src/utils/storage');
const store = AsyncStorage.default ?? AsyncStorage;

test('a configuration from another device cannot replace the local MQTT connection or identity', async () => {
  await store.clear();
  const local = [
    ['enabled', 'false'], ['broker_url', 'local.example'], ['port', '8883'],
    ['username', 'device-two'], ['client_id', 'client-two'], ['base_topic', 'device-two'],
    ['discovery_prefix', 'homeassistant'], ['device_name', 'Hörwelt 2'],
  ];
  await store.multiSet(local.map(([key, value]) => ['@kiosk_mqtt_' + key, value]));
  await StorageService.importConfig({advanced: {mqtt: {
    enabled: true, brokerUrl: 'remote.example', port: 1883, username: 'device-one',
    clientId: 'client-one', baseTopic: 'device-one', discoveryPrefix: 'other',
    deviceName: 'Hörwelt 1', statusInterval: 30,
  }}});
  for (const [key, value] of local) {
    expect(await store.getItem('@kiosk_mqtt_' + key)).toBe(value);
  }
  expect(await store.getItem('@kiosk_mqtt_status_interval')).toBe('30');
});

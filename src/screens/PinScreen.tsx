import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, NativeModules, BackHandler,
  TextInput, ActivityIndicator } from 'react-native';
import PinInput from '../components/PinInput';
import { StorageService } from '../utils/storage';
import AppLauncherModule from '../utils/AppLauncherModule';
import { grantSettingsAccess } from '../utils/authState';
import { getParentPinState, setUpParentPin, type ParentPinState } from '../utils/secureStorage';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { useTranslation } from 'react-i18next';

type PinScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Pin'>;

interface PinScreenProps {
  navigation: PinScreenNavigationProp;
  route?: { params?: { initialTab?: string } };
}

const PinScreen: React.FC<PinScreenProps> = ({ navigation, route }) => {
  const initialTab = route?.params?.initialTab;
  const { t } = useTranslation();
  const [displayMode, setDisplayMode] = useState<'webview' | 'external_app' | 'media_player'>('webview');
  const [externalAppPackage, setExternalAppPackage] = useState<string | null>(null);

  const [pinState, setPinState] = useState<ParentPinState | 'checking'>('checking');
  const [newPin, setNewPin] = useState('');
  const [repeatedPin, setRepeatedPin] = useState('');
  const [setupMessage, setSetupMessage] = useState('');
  const [settingUp, setSettingUp] = useState(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    loadDisplayMode();
    getParentPinState().then(state => {
      if (mounted.current) setPinState(state);
    });
    return () => { mounted.current = false; };
  }, []);

  // Block Android back gesture/button on PIN screen to prevent bypassing PIN (#93)
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      // Navigate back to Kiosk instead of allowing default back behavior
      navigation.navigate('Kiosk');
      return true;
    });
    return () => backHandler.remove();
  }, [navigation]);

  const loadDisplayMode = async (): Promise<void> => {
    try {
      const savedDisplayMode = await StorageService.getDisplayMode();
      const savedExternalAppPackage = await StorageService.getExternalAppPackage();
      setDisplayMode(savedDisplayMode);
      setExternalAppPackage(savedExternalAppPackage);
    } catch (error) {
      console.error('[PinScreen] Failed to load display mode:', error);
    }
  };

  const handleSuccess = (): void => {
    grantSettingsAccess();
    navigation.navigate('Settings', initialTab ? { initialTab } : undefined);
  };

  const submitNewPin = async (): Promise<void> => {
    setSettingUp(true);
    setSetupMessage('');
    const isActive = () => mounted.current && navigation.isFocused();
    const result = await setUpParentPin(newPin, repeatedPin, isActive);
    if (!isActive()) return;
    setSettingUp(false);
    setNewPin('');
    setRepeatedPin('');
    if (result === 'saved') {
      setPinState('configured');
      handleSuccess();
      return;
    }
    if (result === 'not_fresh' || result === 'unavailable') {
      const state = await getParentPinState();
      if (!isActive()) return;
      setPinState(state);
    }
    const messages = {
      invalid_pin: 'Gib zweimal dieselbe sechsstellige, selbst gewählte Eltern-PIN ein.',
      not_fresh: 'Der PIN-Status hat sich geändert.',
      busy: 'Die PIN wird bereits geprüft.',
      provisioning_required: 'Die Einrichtung benötigt Hörwelt als Geräteinhaber und erfolgt vor dem Aktivieren des Kioskmodus.',
      device_credential_required: 'Richte zuerst in Android eine Displaysperre ein, die nur der Geräteadministrator kennt.',
      confirmation_failed: 'Die Android-Displaysperre wurde nicht bestätigt. Versuche es erneut.',
      unavailable: 'Die Eltern-PIN konnte nicht sicher gespeichert werden. Prüfe den PIN-Status erneut.',
    };
    setSetupMessage(messages[result]);
  };

  const handleBack = async (): Promise<void> => {
    // If in external app mode, relaunch the external app with overlay service
    if (displayMode === 'external_app' && externalAppPackage) {
      try {
        if (await StorageService.getExternalAppMode() === 'multi') {
          navigation.navigate('Kiosk');
          return;
        }
        // Load return settings
        const returnTapCount = await StorageService.getReturnTapCount();
        const returnTapTimeout = await StorageService.getReturnTapTimeout();
        const returnMode = await StorageService.getReturnMode();
        const returnButtonPosition = await StorageService.getReturnButtonPosition();
        const autoRelaunch = await StorageService.getAutoRelaunchApp();
        
        // Start OverlayService BEFORE launching the external app
        const { OverlayServiceModule } = NativeModules;
        const nfcEnabled = await StorageService.getAllowNotifications();
        await OverlayServiceModule.startOverlayService(
          returnTapCount, 
          returnTapTimeout, 
          returnMode, 
          returnButtonPosition,
          externalAppPackage,
          autoRelaunch,
          nfcEnabled
        );
        console.log('[PinScreen] OverlayService started with auto-relaunch monitoring');
        
        await AppLauncherModule.launchExternalApp(externalAppPackage);
      } catch (error) {
        console.error('[PinScreen] Failed to relaunch external app:', error);
      }
    }
    // Navigate back to Kiosk screen
    navigation.navigate('Kiosk');
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.backButton} onPress={handleBack}>
        <Text style={styles.backButtonText}>{t('general.backToKiosk')}</Text>
      </TouchableOpacity>

      {pinState === 'checking' && <ActivityIndicator accessibilityLabel="PIN-Status wird geprüft" />}
      {pinState === 'configured' && <PinInput onSuccess={handleSuccess} />}
      {pinState === 'unavailable' && (
        <View style={styles.setup}>
          <Text accessibilityRole="header" style={styles.setupTitle}>PIN-Speicher nicht verfügbar</Text>
          <Text>Ein vorhandener PIN-Eintrag oder eine bestehende Einrichtung konnte nicht sicher gelesen werden.</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.setupButton} onPress={async () => {
            setPinState('checking');
            const state = await getParentPinState();
            if (mounted.current) setPinState(state);
          }}>
            <Text style={styles.setupButtonText}>Erneut prüfen</Text>
          </TouchableOpacity>
        </View>
      )}
      {pinState === 'fresh' && (
        <View style={styles.setup}>
          <Text accessibilityRole="header" style={styles.setupTitle}>Eltern-PIN einrichten</Text>
          <Text>Wähle eine sechsstellige Eltern-PIN. Android fragt anschließend nach der Displaysperre des Geräteadministrators.</Text>
          <TextInput accessibilityLabel="Neue Eltern-PIN" placeholder="Neue Eltern-PIN"
            style={styles.setupInput} value={newPin} onChangeText={setNewPin} keyboardType="number-pad"
            secureTextEntry autoComplete="off" importantForAutofill="no" maxLength={6} editable={!settingUp} />
          <TextInput accessibilityLabel="Eltern-PIN wiederholen" placeholder="Eltern-PIN wiederholen"
            style={styles.setupInput} value={repeatedPin} onChangeText={setRepeatedPin} keyboardType="number-pad"
            secureTextEntry autoComplete="off" importantForAutofill="no" maxLength={6} editable={!settingUp} />
          {!!setupMessage && <Text accessibilityRole="alert">{setupMessage}</Text>}
          <TouchableOpacity accessibilityRole="button" style={styles.setupButton}
            accessibilityState={{ disabled: settingUp }} disabled={settingUp} onPress={submitNewPin}>
            {settingUp ? <ActivityIndicator color="#fff" /> :
              <Text style={styles.setupButtonText}>Mit Android bestätigen</Text>}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
  },
  setup: {
    alignSelf: 'center', width: '90%', maxWidth: 460, gap: 14, padding: 20,
  },
  setupTitle: { fontSize: 22, fontWeight: '600' },
  setupInput: { borderWidth: 1, borderColor: '#777', borderRadius: 6, padding: 12 },
  setupButton: { backgroundColor: '#245493', borderRadius: 6, padding: 12, alignItems: 'center' },
  setupButtonText: { color: '#fff', fontWeight: '600' },
  backButton: {
    position: 'absolute',
    top: 40,
    left: 20,
    right: 20,
    backgroundColor: '#fff',
    paddingVertical: 15,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#ddd',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    zIndex: 1000,
  },
  backButtonText: {
    color: '#666',
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
});

export default PinScreen;

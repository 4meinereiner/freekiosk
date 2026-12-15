import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, NativeModules, BackHandler,
  TextInput, ActivityIndicator, Keyboard } from 'react-native';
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
  const [recovering, setRecovering] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [repeatedPin, setRepeatedPin] = useState('');
  const [setupMessage, setSetupMessage] = useState('');
  const [settingUp, setSettingUp] = useState(false);
  const mounted = useRef(false);
  const setupPending = useRef(false);

  useEffect(() => {
    mounted.current = true;
    loadDisplayMode();
    getParentPinState().then(state => {
      if (mounted.current) setPinState(state);
    });
    return () => {
      mounted.current = false;
      if (setupPending.current) NativeModules.KioskModule?.cancelManagedPinSetup?.();
    };
  }, []);

  // Block Android back gesture/button on PIN screen to prevent bypassing PIN (#93)
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (setupPending.current) NativeModules.KioskModule?.cancelManagedPinSetup?.();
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
    if (setupPending.current) return;
    setupPending.current = true;
    Keyboard.dismiss();
    setSettingUp(true);
    setSetupMessage('');
    const isActive = () => mounted.current && navigation.isFocused();
    const result = recovering
      ? await setUpParentPin(newPin, repeatedPin, isActive, true)
      : await setUpParentPin(newPin, repeatedPin, isActive);
    setupPending.current = false;
    if (!mounted.current) return;
    if (!isActive()) {
      setSettingUp(false);
      setNewPin('');
      setRepeatedPin('');
      return;
    }
    setSettingUp(false);
    setNewPin('');
    setRepeatedPin('');
    if (result === 'saved') {
      setPinState('configured');
      if (recovering) {
        setRecovering(false);
        setSetupMessage('Die neue Eltern-PIN wurde gespeichert. Melde dich damit an.');
      } else {
        handleSuccess();
      }
      return;
    }
    if (result === 'not_fresh' || result === 'storage_unavailable' || result === 'pin_write_failed') {
      const state = await getParentPinState();
      if (!isActive()) return;
      setPinState(state);
    }
    const messages = {
      invalid_format: 'Gib in beide Felder genau sechs Ziffern ein.',
      pin_mismatch: 'Die eingegebenen Eltern-PINs stimmen nicht überein.',
      pin_disallowed: 'Wähle eine andere Eltern-PIN. Diese Ziffernfolge ist zu leicht zu erraten.',
      not_fresh: 'Auf diesem Gerät ist jetzt ein Eltern-PIN eingerichtet. Melde dich mit diesem PIN an.',
      busy: 'Eine Android-Bestätigung läuft bereits.',
      not_managed_build: 'Dieser Hörwelt-Build unterstützt die verwaltete PIN-Einrichtung nicht.',
      android_unsupported: 'Die verwaltete PIN-Einrichtung benötigt Android 11 oder höher.',
      activity_unavailable: 'Das Hörwelt-Fenster wurde geschlossen oder neu gestartet. Öffne die PIN-Einrichtung erneut.',
      provisioning_required: 'Hörwelt muss als Android-Geräteinhaber eingerichtet sein.',
      kiosk_active: 'Die Ersteinrichtung der Eltern-PIN erfolgt vor dem Aktivieren des Kioskmodus.',
      device_credential_required: 'Android meldet keine eingerichtete Displaysperre. Richte zuerst eine Administrator-Displaysperre ein.',
      activity_not_resumed: 'Hörwelt ist noch im Hintergrund. Wechsle zurück und versuche es erneut.',
      window_not_focused: 'Ein anderes Fenster hat den Fokus. Schließe es und versuche es erneut.',
      window_unavailable: 'Android konnte das Hörwelt-Fenster für die Bestätigung nicht vorbereiten.',
      keyboard_visible: 'Die Android-Tastatur blieb geöffnet. Schließe sie und versuche es erneut.',
      window_unstable: 'Das Hörwelt-Fenster wechselte während der Vorbereitung. Versuche es erneut.',
      prompt_start_failed: 'Der Android-Bestätigungsdialog konnte nicht gestartet werden.',
      confirmation_cancelled: 'Die Android-Bestätigung wurde abgebrochen.',
      confirmation_locked_out: 'Android hat weitere Bestätigungsversuche gesperrt. Entsperre das Gerät und versuche es später erneut.',
      confirmation_timeout: 'Die Zeit für die Android-Bestätigung ist abgelaufen.',
      platform_confirmation_failed: 'Android konnte die Displaysperre nicht bestätigen. Die Diagnose enthält den Android-Fehlercode, falls einer gemeldet wurde.',
      unexpected_authentication_type: 'Android hat keine Bestätigung mit der Geräte-PIN, dem Muster oder dem Gerätepasswort geliefert.',
      setup_cancelled: 'Die PIN-Einrichtung wurde verlassen.',
      storage_unavailable: 'Hörwelt konnte den sicheren PIN-Speicher nicht eindeutig prüfen.',
      pin_write_failed: 'Hörwelt konnte die neue Eltern-PIN nicht sicher speichern oder zurücklesen.',
      bridge_unavailable: 'Die Android-Bestätigungsfunktion ist gerade nicht erreichbar.',
    };
    setSetupMessage(messages[result]);
  };

  const handleBack = async (): Promise<void> => {
    if (setupPending.current) NativeModules.KioskModule?.cancelManagedPinSetup?.();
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

      {!!setupMessage && <Text accessibilityRole="alert" style={styles.setupStatus}>{setupMessage}</Text>}
      {pinState === 'checking' && <ActivityIndicator accessibilityLabel="PIN-Status wird geprüft" />}
      {pinState === 'configured' && !recovering && <PinInput onSuccess={handleSuccess} />}
      {pinState === 'unavailable' && !recovering && (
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
      {(pinState === 'configured' || pinState === 'unavailable') && !recovering &&
        NativeModules.KioskModule?.confirmManagedPinRecovery && (
          <TouchableOpacity accessibilityRole="button" style={styles.recoveryLink} onPress={() => {
            setSetupMessage('');
            setRecovering(true);
          }}>
            <Text style={styles.recoveryLinkText}>Eltern-PIN vergessen?</Text>
          </TouchableOpacity>
      )}
      {(pinState === 'fresh' || recovering) && (
        <View style={styles.setup}>
          <Text accessibilityRole="header" style={styles.setupTitle}>
            {recovering ? 'Eltern-PIN wiederherstellen' : 'Eltern-PIN einrichten'}
          </Text>
          <Text>{recovering
            ? 'Wähle eine neue sechsstellige Eltern-PIN. Bestätige danach die Android-Displaysperre des Geräteadministrators. Hörwelt-Einstellungen und Medien bleiben erhalten.'
            : 'Wähle eine sechsstellige Eltern-PIN. Android fragt anschließend nach der Displaysperre des Geräteadministrators.'}</Text>
          <TextInput accessibilityLabel="Neue Eltern-PIN" placeholder="Neue Eltern-PIN"
            style={styles.setupInput} value={newPin} onChangeText={setNewPin} keyboardType="number-pad"
            secureTextEntry autoComplete="off" importantForAutofill="no" maxLength={6} editable={!settingUp} />
          <TextInput accessibilityLabel="Eltern-PIN wiederholen" placeholder="Eltern-PIN wiederholen"
            style={styles.setupInput} value={repeatedPin} onChangeText={setRepeatedPin} keyboardType="number-pad"
            secureTextEntry autoComplete="off" importantForAutofill="no" maxLength={6} editable={!settingUp} />
          <TouchableOpacity accessibilityRole="button" style={styles.setupButton}
            accessibilityState={{ disabled: settingUp }} disabled={settingUp} onPress={submitNewPin}>
            {settingUp ? <ActivityIndicator color="#fff" /> :
              <Text style={styles.setupButtonText}>Mit Android bestätigen</Text>}
          </TouchableOpacity>
          {recovering && !settingUp && (
            <TouchableOpacity accessibilityRole="button" style={styles.recoveryLink} onPress={() => {
              setRecovering(false);
              setNewPin('');
              setRepeatedPin('');
              setSetupMessage('');
            }}>
              <Text style={styles.recoveryLinkText}>Zur PIN-Anmeldung</Text>
            </TouchableOpacity>
          )}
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
  recoveryLink: { alignSelf: 'center', padding: 12 },
  recoveryLinkText: { color: '#245493', fontWeight: '600' },
  setupStatus: { alignSelf: 'center', width: '90%', maxWidth: 460, paddingHorizontal: 20, color: '#9A3520' },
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

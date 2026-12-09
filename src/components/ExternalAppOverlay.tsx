import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image, ScrollView } from 'react-native';
import StatusBar from './StatusBar';
import WifiDialog from './WifiDialog';
import Icon from './Icon';
import HoerweltLauncher from './HoerweltLauncher';
import AppLauncherModule from '../utils/AppLauncherModule';
import { ManagedApp } from '../types/managedApps';
import { useTranslation } from 'react-i18next';

interface ExternalAppOverlayProps {
  /** Legacy single-app package (backward compat) */
  externalAppPackage: string | null;
  /** Managed apps list for multi-app home screen */
  managedApps?: ManagedApp[];
  focused?: boolean;
  /** External app sub-mode: single (classic) or multi (grid) */
  externalAppMode?: 'single' | 'multi';
  isAppLaunched: boolean;
  backButtonMode: string;
  /** Number of taps to return to settings (default 5) */
  returnTapCount?: number;
  /** Return mode: 'tap_anywhere' or 'button' (same as webview) */
  returnMode?: string;
  /** Detection timeout in ms for all taps (same as webview) */
  returnTapTimeout?: number;
  /** Whether the return button is visible (button mode only) */
  returnButtonVisible?: boolean;
  /** Button position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' */
  returnButtonPosition?: string;
  showStatusBar?: boolean;
  showBattery?: boolean;
  showWifi?: boolean;
  showBluetooth?: boolean;
  showVolume?: boolean;
  showTime?: boolean;
  statusBarTheme?: 'dark' | 'light';
  onReturnToApp: () => void;
  onGoToSettings: () => void;
  /** Called when user taps an app in the multi-app grid */
  onLaunchApp?: (packageName: string) => void;
}

const ExternalAppOverlay: React.FC<ExternalAppOverlayProps> = ({
  externalAppPackage,
  managedApps = [],
  focused = true,
  externalAppMode = 'single',
  isAppLaunched,
  backButtonMode,
  returnTapCount = 5,
  returnMode = 'tap_anywhere',
  returnTapTimeout = 1500,
  returnButtonVisible = false,
  returnButtonPosition = 'bottom-right',
  showStatusBar = false,
  showBattery = true,
  showWifi = true,
  showBluetooth = true,
  showVolume = true,
  showTime = true,
  statusBarTheme = 'dark',
  onReturnToApp,
  onGoToSettings,
  onLaunchApp,
}) => {
  const { t } = useTranslation();
  const [appLabel, setAppLabel] = useState('');
  const [wifiDialogVisible, setWifiDialogVisible] = useState(false);
  
  // Return to settings — same mechanism as WebView (tap_anywhere / button)
  const gridTapCountRef = useRef<number>(0);
  const gridTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstTapXRef = useRef<number>(0);
  const firstTapYRef = useRef<number>(0);
  const TAP_PROXIMITY_RADIUS = 80;

  // tap_anywhere mode: N-tap with spatial proximity check (identical to WebView)
  const handleGridTouch = useCallback((event: any) => {
    if (returnMode !== 'tap_anywhere') return;

    const tapX = event.nativeEvent.pageX ?? 0;
    const tapY = event.nativeEvent.pageY ?? 0;

    if (gridTapCountRef.current === 0) {
      firstTapXRef.current = tapX;
      firstTapYRef.current = tapY;
      gridTapCountRef.current = 1;
    } else {
      const dx = tapX - firstTapXRef.current;
      const dy = tapY - firstTapYRef.current;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance <= TAP_PROXIMITY_RADIUS) {
        gridTapCountRef.current += 1;
      } else {
        // Too far — reset and start new sequence from this tap
        firstTapXRef.current = tapX;
        firstTapYRef.current = tapY;
        gridTapCountRef.current = 1;
      }
    }

    if (gridTapCountRef.current >= returnTapCount) {
      gridTapCountRef.current = 0;
      if (gridTapTimerRef.current) clearTimeout(gridTapTimerRef.current);
      onGoToSettings();
      return;
    }

    if (gridTapTimerRef.current) clearTimeout(gridTapTimerRef.current);
    gridTapTimerRef.current = setTimeout(() => {
      gridTapCountRef.current = 0;
    }, returnTapTimeout);
  }, [returnMode, returnTapCount, returnTapTimeout, onGoToSettings]);

  // button mode: N-tap on fixed corner button (identical to WebView)
  const handleGridButtonTap = useCallback(() => {
    gridTapCountRef.current++;

    if (gridTapCountRef.current >= returnTapCount) {
      gridTapCountRef.current = 0;
      if (gridTapTimerRef.current) clearTimeout(gridTapTimerRef.current);
      onGoToSettings();
      return;
    }

    if (gridTapTimerRef.current) clearTimeout(gridTapTimerRef.current);
    gridTapTimerRef.current = setTimeout(() => {
      gridTapCountRef.current = 0;
    }, returnTapTimeout);
  }, [returnTapCount, returnTapTimeout, onGoToSettings]);

  // Button position style (same positions as WebView / OverlayService)
  const buttonPositionStyle = useMemo(() => {
    switch (returnButtonPosition) {
      case 'top-left': return { top: 20, left: 20 };
      case 'top-right': return { top: 20, right: 20 };
      case 'bottom-left': return { bottom: 20, left: 20 };
      case 'bottom-right':
      default: return { bottom: 20, right: 20 };
    }
  }, [returnButtonPosition]);
  
  const isMultiAppMode = externalAppMode === 'multi';
  useEffect(() => {
    let alive = true;
    if (!isMultiAppMode && externalAppPackage) {
      AppLauncherModule.getPackageLabel(externalAppPackage)
        .then(label => { if (alive) setAppLabel(label); })
        .catch(() => { if (alive) setAppLabel(externalAppPackage); });
    }
    return () => { alive = false; };
  }, [isMultiAppMode, externalAppPackage]);

  useEffect(() => () => {
    if (gridTapTimerRef.current) clearTimeout(gridTapTimerRef.current);
  }, []);

  if (isMultiAppMode && isAppLaunched) return <View style={styles.container} />;
  if (isMultiAppMode) {
    return <View style={styles.container} onTouchStart={handleGridTouch}>
      <HoerweltLauncher apps={managedApps} focused={focused} onLaunch={pkg => onLaunchApp?.(pkg)}
        onWifi={() => setWifiDialogVisible(true)} onParents={onGoToSettings} />
      {wifiDialogVisible && <WifiDialog visible toggleOnly onClose={() => setWifiDialogVisible(false)} />}
      {backButtonMode === 'test' && <View style={styles.testModeBar}>
        <Text style={styles.testModeText}>{t('components.externalAppOverlay.testModeWarning')}</Text>
      </View>}
      {returnMode === 'button' && returnButtonVisible && <TouchableOpacity
        style={[styles.floatingReturnButton, buttonPositionStyle, {backgroundColor: '#2b7fff'}]}
        activeOpacity={1} accessibilityLabel="Elternzugang per Mehrfachtipp" onPress={handleGridButtonTap}>
        <Icon name="arrow-u-left-top" size={28} color="#fff" />
      </TouchableOpacity>}
    </View>;
  }

  // Explicit single-app mode keeps its return screen.
  return (
    <View style={styles.container}>
      {showStatusBar && (
        <StatusBar
          showBattery={showBattery}
          showWifi={showWifi}
          showBluetooth={showBluetooth}
          showVolume={showVolume}
          showTime={showTime}
          theme={statusBarTheme}
        />
      )}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          {/* Logo/Icon Area */}
          <View style={styles.logoContainer}>
            <View style={styles.logoCircle}>
              <Image
                source={require('../assets/images/logo_circle.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
          </View>

          {/* Title */}
          <Text style={styles.title}>Hörwelt</Text>
          <Text style={styles.subtitle}>{t('components.externalAppOverlay.subtitle')}</Text>

          {/* Status Message */}
          <View style={styles.statusContainer}>
            <View style={styles.statusCard}>
              <Icon
                name={isAppLaunched ? 'cellphone' : 'timer-sand'}
                size={32}
                color="#2b7fff"
                style={styles.statusIcon}
              />
              <Text style={styles.statusText}>
                {isAppLaunched
                  ? t('components.externalAppOverlay.running')
                  : t('components.externalAppOverlay.waiting')}
              </Text>
              {externalAppPackage && (
                <Text style={styles.packageName}>{appLabel || externalAppPackage}</Text>
              )}
            </View>
          </View>

          {/* Mode Info - Only show in test mode */}
          {backButtonMode === 'test' && (
            <View style={styles.warningContainer}>
              <View style={styles.warningCard}>
                <Icon name="test-tube" size={28} color="#f59e0b" style={styles.warningIcon} />
                <Text style={styles.warningTitle}>{t('components.externalAppOverlay.testModeTitle')}</Text>
                <Text style={styles.warningText}>
                  {t('components.externalAppOverlay.testModeText')}
                </Text>
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={onReturnToApp}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryButtonText}>
                {t('components.externalAppOverlay.returnToApp')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={onGoToSettings}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryButtonText}>{t('components.externalAppOverlay.settings')}</Text>
            </TouchableOpacity>
          </View>

          {/* Hint */}
          <View style={styles.hintContainer}>
            <Text style={styles.hintText}>
              {t('components.externalAppOverlay.hint')}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#2b7fff',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  content: {
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    marginBottom: 32,
  },
  logoCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  logoImage: {
    width: 80,
    height: 80,
  },
  title: {
    fontSize: 42,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 18,
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 40,
    textAlign: 'center',
  },
  statusContainer: {
    width: '100%',
    marginBottom: 32,
  },
  statusCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: 20,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  statusIcon: {
    fontSize: 32,
    marginBottom: 12,
  },
  statusText: {
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
    marginBottom: 8,
    fontWeight: '500',
  },
  packageName: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.8)',
    fontFamily: 'monospace',
    textAlign: 'center',
    marginTop: 4,
  },
  warningContainer: {
    width: '100%',
    marginBottom: 24,
  },
  warningCard: {
    backgroundColor: '#FFA726',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  warningIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  warningTitle: {
    fontSize: 16,
    color: '#fff',
    fontWeight: 'bold',
    marginBottom: 8,
  },
  warningText: {
    fontSize: 14,
    color: '#fff',
    textAlign: 'center',
    lineHeight: 20,
  },
  buttonContainer: {
    width: '100%',
    gap: 12,
  },
  primaryButton: {
    backgroundColor: '#fff',
    paddingVertical: 18,
    paddingHorizontal: 40,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  primaryButtonText: {
    color: '#2b7fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: 18,
    paddingHorizontal: 40,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  secondaryButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  hintContainer: {
    marginTop: 24,
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  hintText: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    lineHeight: 18,
  },
  testModeBar: {
    backgroundColor: '#FFA726',
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  testModeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '500',
  },
  floatingReturnButton: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    zIndex: 1000,
  },
});

export default ExternalAppOverlay;

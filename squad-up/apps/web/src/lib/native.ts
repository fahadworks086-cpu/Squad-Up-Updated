import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Keyboard } from '@capacitor/keyboard';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export const isNativeMobile = (): boolean => {
  return Capacitor.isNativePlatform();
};

export const initNativeDevice = async () => {
  if (!isNativeMobile()) return;

  try {
    // Configure native status bar
    await StatusBar.setStyle({ style: Style.Dark });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: '#0D1117' });
    }
  } catch (err) {
    console.debug('StatusBar setup error:', err);
  }
};

export const triggerHaptic = async (type: 'light' | 'medium' | 'heavy' | 'success' | 'error' = 'light') => {
  if (!isNativeMobile()) return;

  try {
    if (type === 'success') {
      await Haptics.notification({ type: NotificationType.Success });
    } else if (type === 'error') {
      await Haptics.notification({ type: NotificationType.Error });
    } else if (type === 'medium') {
      await Haptics.impact({ style: ImpactStyle.Medium });
    } else if (type === 'heavy') {
      await Haptics.impact({ style: ImpactStyle.Heavy });
    } else {
      await Haptics.impact({ style: ImpactStyle.Light });
    }
  } catch {
    // Graceful fallback
  }
};

export const hideKeyboard = async () => {
  if (!isNativeMobile()) return;
  try {
    await Keyboard.hide();
  } catch {
    // Fallback
  }
};

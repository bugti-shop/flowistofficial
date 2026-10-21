import { ScreenOrientation } from '@capacitor/screen-orientation';
import { setSystemBarsImmersive } from './statusBar';

export const setNativeFocusFullscreen = async (active: boolean) => {
  if (active) {
    try {
      await ScreenOrientation.lock({ orientation: 'landscape' });
      await setSystemBarsImmersive(true);
    } catch (error) {
      await setSystemBarsImmersive(false);
      await ScreenOrientation.unlock();
      throw error;
    }
  } else {
    try { await ScreenOrientation.unlock(); }
    finally { await setSystemBarsImmersive(false); }
  }
};

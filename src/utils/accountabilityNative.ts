import { Capacitor } from '@capacitor/core';
import { toast } from 'sonner';
import { bridge as widget } from './widgetBridge';
import { LauncherIcon as ios } from './launcherIcon';
export const nativeTaskPins = widget;

export const setDeadlineBadge = async (count: number) => {
  if (!Capacitor.isNativePlatform()) return;
  await (Capacitor.getPlatform() === 'ios' ? ios : widget).setBadge({ count });
};
export const requestTaskHomeWidget = async (taskId: string) => {
  if (Capacitor.getPlatform() !== 'android') {
    toast.message('Home-screen widgets must be added from your phone’s widget picker.'); return;
  }
  try {
    const result = await widget.requestTaskWidget({ taskId });
    if (!result.supported) toast.message('Add the Individual Task widget from your home-screen widget picker.');
  } catch { toast.error('Your phone could not open the widget picker.'); }
};
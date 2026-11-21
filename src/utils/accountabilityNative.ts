import { Capacitor, registerPlugin } from '@capacitor/core';
import { toast } from 'sonner';
const widget = registerPlugin<{ requestTaskWidget(o: { taskId: string }): Promise<{ supported: boolean }>; setBadge(o: { count: number }): Promise<void> }>('FlowistWidgetBridge');
const ios = registerPlugin<{ setBadge(o: { count: number }): Promise<void> }>('FlowistLauncherIcon');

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
import i18n from '@/i18n';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarEvent, EventRepeatType, EventReminderType } from '@/types/note';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ArrowLeft, Calendar as CalendarIcon, Clock, MapPin, Repeat, Bell, Globe, Save } from 'lucide-react';
import { format } from '@/i18n/dateFormat';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useHardwareBackButton } from '@/hooks/useHardwareBackButton';
import { ScrollArea } from '@/components/ui/scroll-area';

interface EventEditorProps {
  event?: CalendarEvent | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (event: Omit<CalendarEvent, 'id' | 'createdAt' | 'updatedAt'>) => void;
  defaultDate?: Date;
}

const TIMEZONES = [
  { value: 'UTC', get label() { return i18n.t("auto.utcCoordinatedUniversalTime_bc85d", "UTC (Coordinated Universal Time)"); } },
  { value: 'America/New_York', get label() { return i18n.t("auto.easternTimeEtNewYork_28c44", "Eastern Time (ET) - New York"); } },
  { value: 'America/Chicago', get label() { return i18n.t("auto.centralTimeCtChicago_b7d1a", "Central Time (CT) - Chicago"); } },
  { value: 'America/Denver', get label() { return i18n.t("auto.mountainTimeMtDenver_81a72", "Mountain Time (MT) - Denver"); } },
  { value: 'America/Los_Angeles', get label() { return i18n.t("auto.pacificTimePtLosAngeles_e8c3f", "Pacific Time (PT) - Los Angeles"); } },
  { value: 'America/Anchorage', get label() { return i18n.t("auto.alaskaTimeAnchorage_d27ee", "Alaska Time - Anchorage"); } },
  { value: 'Pacific/Honolulu', get label() { return i18n.t("auto.hawaiiTimeHonolulu_36f78", "Hawaii Time - Honolulu"); } },
  { value: 'America/Toronto', get label() { return i18n.t("auto.easternTimeToronto_00e9b", "Eastern Time - Toronto"); } },
  { value: 'America/Vancouver', get label() { return i18n.t("auto.pacificTimeVancouver_2e951", "Pacific Time - Vancouver"); } },
  { value: 'America/Mexico_City', get label() { return i18n.t("auto.centralTimeMexicoCity_fb65c", "Central Time - Mexico City"); } },
  { value: 'America/Sao_Paulo', get label() { return i18n.t("auto.brasLiaTimeSO_fc746", "Brasília Time - São Paulo"); } },
  { value: 'America/Buenos_Aires', get label() { return i18n.t("auto.argentinaTimeBuenosAires_17a64", "Argentina Time - Buenos Aires"); } },
  { value: 'Europe/London', get label() { return i18n.t("auto.gmtLondon_49287", "GMT - London"); } },
  { value: 'Europe/Paris', get label() { return i18n.t("auto.cetParis_74008", "CET - Paris"); } },
  { value: 'Europe/Berlin', get label() { return i18n.t("auto.cetBerlin_fe13b", "CET - Berlin"); } },
  { value: 'Europe/Rome', get label() { return i18n.t("auto.cetRome_a9799", "CET - Rome"); } },
  { value: 'Europe/Madrid', get label() { return i18n.t("auto.cetMadrid_a6b76", "CET - Madrid"); } },
  { value: 'Europe/Amsterdam', get label() { return i18n.t("auto.cetAmsterdam_e8a21", "CET - Amsterdam"); } },
  { value: 'Europe/Brussels', get label() { return i18n.t("auto.cetBrussels_3805c", "CET - Brussels"); } },
  { value: 'Europe/Vienna', get label() { return i18n.t("auto.cetVienna_d03c7", "CET - Vienna"); } },
  { value: 'Europe/Warsaw', get label() { return i18n.t("auto.cetWarsaw_00062", "CET - Warsaw"); } },
  { value: 'Europe/Stockholm', get label() { return i18n.t("auto.cetStockholm_b5eaf", "CET - Stockholm"); } },
  { value: 'Europe/Oslo', get label() { return i18n.t("auto.cetOslo_63d98", "CET - Oslo"); } },
  { value: 'Europe/Copenhagen', get label() { return i18n.t("auto.cetCopenhagen_3cf44", "CET - Copenhagen"); } },
  { value: 'Europe/Helsinki', get label() { return i18n.t("auto.eetHelsinki_f5ce6", "EET - Helsinki"); } },
  { value: 'Europe/Athens', get label() { return i18n.t("auto.eetAthens_b6807", "EET - Athens"); } },
  { value: 'Europe/Moscow', get label() { return i18n.t("auto.mskMoscow_1bcae", "MSK - Moscow"); } },
  { value: 'Europe/Istanbul', get label() { return i18n.t("auto.trtIstanbul_77bee", "TRT - Istanbul"); } },
  { value: 'Asia/Dubai', get label() { return i18n.t("auto.gstDubai_f6003", "GST - Dubai"); } },
  { value: 'Asia/Karachi', get label() { return i18n.t("auto.pktKarachi_f2340", "PKT - Karachi"); } },
  { value: 'Asia/Kolkata', get label() { return i18n.t("auto.istMumbaiDelhi_613ed", "IST - Mumbai/Delhi"); } },
  { value: 'Asia/Dhaka', get label() { return i18n.t("auto.bstDhaka_9193a", "BST - Dhaka"); } },
  { value: 'Asia/Bangkok', get label() { return i18n.t("auto.ictBangkok_c5fbe", "ICT - Bangkok"); } },
  { value: 'Asia/Singapore', get label() { return i18n.t("auto.sgtSingapore_b78a7", "SGT - Singapore"); } },
  { value: 'Asia/Hong_Kong', get label() { return i18n.t("auto.hktHongKong_042fb", "HKT - Hong Kong"); } },
  { value: 'Asia/Shanghai', get label() { return i18n.t("auto.cstShanghaiBeijing_1efc4", "CST - Shanghai/Beijing"); } },
  { value: 'Asia/Tokyo', get label() { return i18n.t("auto.jstTokyo_69893", "JST - Tokyo"); } },
  { value: 'Asia/Seoul', get label() { return i18n.t("auto.kstSeoul_98c8a", "KST - Seoul"); } },
  { value: 'Asia/Manila', get label() { return i18n.t("auto.phtManila_66a4b", "PHT - Manila"); } },
  { value: 'Asia/Jakarta', get label() { return i18n.t("auto.wibJakarta_7dffb", "WIB - Jakarta"); } },
  { value: 'Asia/Kuala_Lumpur', get label() { return i18n.t("auto.mytKualaLumpur_0058a", "MYT - Kuala Lumpur"); } },
  { value: 'Asia/Riyadh', get label() { return i18n.t("auto.astRiyadh_ea4ac", "AST - Riyadh"); } },
  { value: 'Asia/Tehran', get label() { return i18n.t("auto.irstTehran_8b3b2", "IRST - Tehran"); } },
  { value: 'Asia/Jerusalem', get label() { return i18n.t("auto.istJerusalem_c25f2", "IST - Jerusalem"); } },
  { value: 'Africa/Cairo', get label() { return i18n.t("auto.eetCairo_64dc2", "EET - Cairo"); } },
  { value: 'Africa/Lagos', get label() { return i18n.t("auto.watLagos_98a36", "WAT - Lagos"); } },
  { value: 'Africa/Johannesburg', get label() { return i18n.t("auto.sastJohannesburg_8a8ef", "SAST - Johannesburg"); } },
  { value: 'Africa/Nairobi', get label() { return i18n.t("auto.eatNairobi_c9047", "EAT - Nairobi"); } },
  { value: 'Australia/Sydney', get label() { return i18n.t("auto.aestSydney_f167e", "AEST - Sydney"); } },
  { value: 'Australia/Melbourne', get label() { return i18n.t("auto.aestMelbourne_fdf23", "AEST - Melbourne"); } },
  { value: 'Australia/Brisbane', get label() { return i18n.t("auto.aestBrisbane_15a6b", "AEST - Brisbane"); } },
  { value: 'Australia/Perth', get label() { return i18n.t("auto.awstPerth_6c488", "AWST - Perth"); } },
  { value: 'Pacific/Auckland', get label() { return i18n.t("auto.nzstAuckland_48aba", "NZST - Auckland"); } },
  { value: 'Pacific/Fiji', get label() { return i18n.t("auto.fjtFiji_26b27", "FJT - Fiji"); } },
];

const REPEAT_OPTIONS: { value: EventRepeatType; label: string }[] = [
  { value: 'never', get label() { return i18n.t("auto.never_80c30", "Never"); } },
  { value: 'daily', get label() { return i18n.t("auto.daily_72829", "Daily"); } },
  { value: 'weekly', get label() { return i18n.t("auto.weekly_158f3", "Weekly"); } },
  { value: 'monthly', get label() { return i18n.t("auto.monthly_d31ed", "Monthly"); } },
  { value: 'yearly', get label() { return i18n.t("auto.yearly_7622e", "Yearly"); } },
];

const REMINDER_OPTIONS: { value: EventReminderType; label: string }[] = [
  { value: 'at_time', get label() { return i18n.t("auto.atExactTimeOfEvent_4214a", "At exact time of event"); } },
  { value: '5min', get label() { return i18n.t("auto.5MinutesBefore_c777f", "5 minutes before"); } },
  { value: '10min', get label() { return i18n.t("auto.10MinutesBefore_b1e2c", "10 minutes before"); } },
  { value: '15min', get label() { return i18n.t("auto.15MinutesBefore_4bba5", "15 minutes before"); } },
  { value: '30min', get label() { return i18n.t("auto.30MinutesBefore_3eef0", "30 minutes before"); } },
  { value: '1hour', get label() { return i18n.t("auto.1HourBefore_f2a1e", "1 hour before"); } },
  { value: '1day', get label() { return i18n.t("auto.1DayBefore_0ef8e", "1 day before"); } },
];

export const EventEditor = ({ event, isOpen, onClose, onSave, defaultDate }: EventEditorProps) => {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [allDay, setAllDay] = useState(false);
  const [startDate, setStartDate] = useState<Date>(defaultDate || new Date());
  const [startTime, setStartTime] = useState('09:00');
  const [endDate, setEndDate] = useState<Date>(defaultDate || new Date());
  const [endTime, setEndTime] = useState('10:00');
  const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [repeat, setRepeat] = useState<EventRepeatType>('never');
  const [reminder, setReminder] = useState<EventReminderType>('15min');

  useHardwareBackButton({ onBack: onClose, enabled: isOpen, priority: 'sheet' });

  useEffect(() => {
    if (event) {
      setTitle(event.title);
      setDescription(event.description || '');
      setLocation(event.location || '');
      setAllDay(event.allDay);
      setStartDate(new Date(event.startDate));
      setStartTime(format(new Date(event.startDate), 'HH:mm'));
      setEndDate(new Date(event.endDate));
      setEndTime(format(new Date(event.endDate), 'HH:mm'));
      setTimezone(event.timezone);
      setRepeat(event.repeat);
      setReminder(event.reminder);
    } else {
      // Reset for new event
      setTitle('');
      setDescription('');
      setLocation('');
      setAllDay(false);
      setStartDate(defaultDate || new Date());
      setStartTime('09:00');
      setEndDate(defaultDate || new Date());
      setEndTime('10:00');
      setTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
      setRepeat('never');
      setReminder('15min');
    }
  }, [event, defaultDate, isOpen]);

  const handleSave = () => {
    if (!title.trim()) {
      toast.error(t('events.enterTitle'));
      return;
    }

    const [startHour, startMinute] = startTime.split(':').map(Number);
    const [endHour, endMinute] = endTime.split(':').map(Number);

    const finalStartDate = new Date(startDate);
    finalStartDate.setHours(startHour, startMinute, 0, 0);

    const finalEndDate = new Date(endDate);
    finalEndDate.setHours(endHour, endMinute, 0, 0);

    if (finalEndDate < finalStartDate) {
      toast.error(t('events.endBeforeStart'));
      return;
    }

    onSave({
      title: title.trim(),
      description: description.trim() || undefined,
      location: location.trim() || undefined,
      allDay,
      startDate: finalStartDate,
      endDate: finalEndDate,
      timezone,
      repeat,
      reminder,
    });

    onClose();
    toast.success(event ? t('events.eventUpdated') : t('events.eventCreated'));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col" style={{ paddingTop: 'var(--safe-top, 0px)', paddingLeft: 'var(--safe-left, 0px)', paddingRight: 'var(--safe-right, 0px)', paddingBottom: 'var(--safe-bottom, 0px)' }}>
      {/* Header */}
      <header className="bg-background sticky top-0 z-10">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" onClick={onClose}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
              <h1 className="text-lg font-semibold">{event ? t('events.editEvent') : t('events.newEvent')}</h1>
            </div>
            <Button onClick={handleSave} size="sm">
              <Save className="h-4 w-4 mr-2" />
              {t('common.save')}
            </Button>
          </div>
        </div>
      </header>

      {/* Content */}
      <ScrollArea className="flex-1">
        <div className="container mx-auto px-4 py-6 max-w-lg space-y-6">
          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title" className="text-base font-medium">{t('editor.title')}</Label>
            <Input
              id="title"
              placeholder={t('events.eventTitle')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="text-base"
            />
          </div>

          {/* All Day Toggle */}
          <div className="flex items-center justify-between py-2">
            <Label htmlFor="allDay" className="text-base font-medium">{t('events.allDay')}</Label>
            <Switch id="allDay" checked={allDay} onCheckedChange={setAllDay} />
          </div>

          {/* Start Date & Time */}
          <div className="space-y-2">
            <Label className="text-base font-medium flex items-center gap-2">
              <CalendarIcon className="h-4 w-4" />
              {t('events.starts')}
            </Label>
            <div className="flex gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="flex-1 justify-start">
                    {format(startDate, 'PPP')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-background" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={(date) => date && setStartDate(date)}
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
              {!allDay && (
                <Input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-32"
                />
              )}
            </div>
          </div>

          {/* End Date & Time */}
          <div className="space-y-2">
            <Label className="text-base font-medium flex items-center gap-2">
              <Clock className="h-4 w-4" />
              {t('events.ends')}
            </Label>
            <div className="flex gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="flex-1 justify-start">
                    {format(endDate, 'PPP')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-background" align="start">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={(date) => date && setEndDate(date)}
                    className="pointer-events-auto"
                  />
                </PopoverContent>
              </Popover>
              {!allDay && (
                <Input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-32"
                />
              )}
            </div>
          </div>

          {/* Repeat */}
          <div className="space-y-2">
            <Label className="text-base font-medium flex items-center gap-2">
              <Repeat className="h-4 w-4" />
              {t('events.repeat')}
            </Label>
            <Select value={repeat} onValueChange={(v) => setRepeat(v as EventRepeatType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background">
                <SelectItem value="never">{t('events.repeatNever')}</SelectItem>
                <SelectItem value="daily">{t('events.repeatDaily')}</SelectItem>
                <SelectItem value="weekly">{t('events.repeatWeekly')}</SelectItem>
                <SelectItem value="monthly">{t('events.repeatMonthly')}</SelectItem>
                <SelectItem value="yearly">{t('events.repeatYearly')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Reminder */}
          <div className="space-y-2">
            <Label className="text-base font-medium flex items-center gap-2">
              <Bell className="h-4 w-4" />
              {t('events.reminder')}
            </Label>
            <Select value={reminder} onValueChange={(v) => setReminder(v as EventReminderType)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background">
                <SelectItem value="at_time">{t('events.reminderAtTime')}</SelectItem>
                <SelectItem value="5min">{t('events.reminder5min')}</SelectItem>
                <SelectItem value="10min">{t('events.reminder10min')}</SelectItem>
                <SelectItem value="15min">{t('events.reminder15min')}</SelectItem>
                <SelectItem value="30min">{t('events.reminder30min')}</SelectItem>
                <SelectItem value="1hour">{t('events.reminder1hour')}</SelectItem>
                <SelectItem value="1day">{t('events.reminder1day')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Timezone */}
          <div className="space-y-2">
            <Label className="text-base font-medium flex items-center gap-2">
              <Globe className="h-4 w-4" />
              {t('events.timeZone')}
            </Label>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-background max-h-60">
                {TIMEZONES.map((tz) => (
                  <SelectItem key={tz.value} value={tz.value}>
                    {tz.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <Label className="text-base font-medium flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              {t('events.location')}
            </Label>
            <Input
              placeholder={t('events.addLocation')}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label className="text-base font-medium">{t('events.description')}</Label>
            <Textarea
              placeholder={t('events.addDescription')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
            />
          </div>
        </div>
      </ScrollArea>
    </div>
  );
};

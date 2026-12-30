const UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };
const days = (unit: unknown, count: unknown): number => {
  const size = UNIT_DAYS[String(unit || '').toUpperCase()];
  const amount = Number(count);
  return size && Number.isFinite(amount) && amount > 0 ? Math.round(size * amount) : 0;
};

/**
 * Length in days of the free trial the store itself attaches to a product for this buyer; 0 when there is none.
 * The paywall may promise a free trial only from this value, never from a number written in the app.
 */
export function storeTrialDays(product: unknown, eligible = true): number {
  if (!eligible || !product || typeof product !== 'object') return 0;
  const item = product as Record<string, any>;
  // Google Play: the option the purchase will use carries a free phase.
  const free = item.defaultOption?.freePhase?.billingPeriod;
  const fromPlay = free ? days(free.unit, free.value) : 0;
  if (fromPlay) return fromPlay;
  // App Store: an introductory offer that costs nothing.
  const intro = item.introPrice;
  if (!intro || Number(intro.price) !== 0) return 0;
  return days(intro.periodUnit, Number(intro.periodNumberOfUnits || 1) * Number(intro.cycles || 1));
}

/** Display-only rules for the first moments in the app. */

export type GreetingKey = 'goodMorning' | 'goodAfternoon' | 'goodEvening';

export const greetingKey = (hour: number): GreetingKey =>
  hour >= 5 && hour < 12 ? 'goodMorning' : hour >= 12 && hour < 17 ? 'goodAfternoon' : 'goodEvening';

import type { HabitFrequencyType } from '@/types/habit';
import { SHORT_GOAL_EXAMPLES } from './shortGoalExamples';

// Original hints and explicit semantics for ranges, limits and compound numeric phrases.
export interface HabitExample { text: string; emoji: string; target: number; unit: string; frequency: HabitFrequencyType; intervalDays?: number; weeklyCount?: number; avoid?: boolean }
export const HABIT_EXAMPLES: HabitExample[] = [
  { text: 'Drink 8 glasses of water daily.', emoji: '💧', target: 8, unit: 'Glass', frequency: 'daily' },
  { text: 'Walk 10,000 steps every day.', emoji: '🚶', target: 10000, unit: 'Step', frequency: 'daily' },
  { text: 'Sleep 7 to 8 hours every night.', emoji: '🌙', target: 8, unit: 'Hour', frequency: 'daily' },
  { text: 'Stand up for 5 minutes every hour of desk work.', emoji: '🧍', target: 5, unit: 'Minute', frequency: 'daily' },
  { text: 'Exercise for 30 minutes 5 days a week.', emoji: '💪', target: 30, unit: 'Minute', frequency: 'weekly', weeklyCount: 5 },
  { text: 'Do 20 push-ups every morning.', emoji: '💪', target: 20, unit: 'Push-up', frequency: 'daily' },
  { text: 'Hold a 1 minute plank daily.', emoji: '💪', target: 1, unit: 'Minute', frequency: 'daily' },
  { text: 'Stretch for 10 minutes before bed.', emoji: '🤸', target: 10, unit: 'Minute', frequency: 'daily' },
  { text: 'Chew each mouthful of food 20 times.', emoji: '🍽️', target: 20, unit: 'Time', frequency: 'daily' },
  { text: 'Take 3 deep diaphragmatic breaths when stressed.', emoji: '🌬️', target: 3, unit: 'Breath', frequency: 'daily' },
  { text: 'Floss 2 times a day.', emoji: '🦷', target: 2, unit: 'Time', frequency: 'daily' },
  { text: 'Fast for 12 hours between dinner, breakfast.', emoji: '⏳', target: 12, unit: 'Hour', frequency: 'daily' },
  { text: 'Eat 5 servings of fruits, vegetables daily.', emoji: '🥗', target: 5, unit: 'Serving', frequency: 'daily' },
  { text: 'Limit added sugar to under 25 grams per day.', emoji: '🍬', target: 25, unit: 'Gram', frequency: 'daily', avoid: true },
  { text: 'Cook 4 home-cooked meals per week.', emoji: '🍳', target: 4, unit: 'Meal', frequency: 'weekly' },
  { text: 'Drink 1 green smoothie every morning.', emoji: '🥤', target: 1, unit: 'Smoothie', frequency: 'daily' },
  { text: 'Eat 2 servings of fatty fish per week.', emoji: '🐟', target: 2, unit: 'Serving', frequency: 'weekly' },
  { text: 'Consume 30 grams of fiber daily.', emoji: '🌾', target: 30, unit: 'Gram', frequency: 'daily' },
  { text: 'Limit caffeine intake to 2 cups of coffee per day.', emoji: '☕', target: 2, unit: 'Cup', frequency: 'daily', avoid: true },
  { text: 'Snack on 1 handful of raw nuts daily.', emoji: '🥜', target: 1, unit: 'Handful', frequency: 'daily' },
  { text: 'Drink 0 sugary sodas, juice boxes.', emoji: '🚫', target: 0, unit: 'Soda', frequency: 'daily', avoid: true },
  { text: 'Include 20 grams of protein in every meal.', emoji: '🥚', target: 20, unit: 'Gram', frequency: 'daily' },
  { text: 'Meditate for 10 minutes every morning.', emoji: '🧘', target: 10, unit: 'Minute', frequency: 'daily' },
  { text: 'Write down 3 things you are grateful for daily.', emoji: '🙏', target: 3, unit: 'Thing', frequency: 'daily' },
  { text: 'Read 10 pages of a non-fiction book every day.', emoji: '📚', target: 10, unit: 'Page', frequency: 'daily' },
  { text: 'Spend 20 minutes in nature, sunlight daily.', emoji: '🌳', target: 20, unit: 'Minute', frequency: 'daily' },
  { text: 'Journal for 1 page to clear your mind before sleep.', emoji: '✍️', target: 1, unit: 'Page', frequency: 'daily' },
  { text: 'Take a 0 screen-time break for the first 30 minutes of the day.', emoji: '📵', target: 30, unit: 'Minute', frequency: 'daily' },
  { text: 'Unplug from all digital devices 1 hour before bedtime.', emoji: '🔌', target: 1, unit: 'Hour', frequency: 'daily' },
  { text: 'List your top 3 priorities every morning.', emoji: '📋', target: 3, unit: 'Priority', frequency: 'daily' },
  { text: 'Say 1 positive affirmation aloud in the mirror daily.', emoji: '😊', target: 1, unit: 'Affirmation', frequency: 'daily' },
  { text: 'Listen to 1 educational podcast episode per week.', emoji: '🎧', target: 1, unit: 'Podcast', frequency: 'weekly' },
  { text: 'Work in 25 minute focused intervals using the Pomodoro technique.', emoji: '🍅', target: 25, unit: 'Minute', frequency: 'daily' },
  { text: 'Clear your email inbox to 0 unread messages every Friday.', emoji: '📨', target: 0, unit: 'Message', frequency: 'weekly', avoid: true },
  { text: 'Save 10% of every paycheck immediately.', emoji: '💰', target: 10, unit: 'Percentage', frequency: 'daily' },
  { text: 'Track 100% of your daily expenses in a budget app.', emoji: '📊', target: 100, unit: 'Percentage', frequency: 'daily' },
  { text: 'Dedicate 60 minutes a week to reviewing your financial goals.', emoji: '💹', target: 60, unit: 'Minute', frequency: 'weekly' },
  { text: 'Declutter 1 item from your home every day.', emoji: '🧹', target: 1, unit: 'Item', frequency: 'daily' },
  { text: 'Arrive 5 minutes early to every scheduled meeting.', emoji: '⏰', target: 5, unit: 'Minute', frequency: 'daily' },
  { text: 'Spend 0 dollars on non-essential items 1 day a week.', emoji: '💸', target: 0, unit: '$', frequency: 'weekly', weeklyCount: 1, avoid: true },
  { text: 'Spend 45 minutes on a side hustle, passion project daily.', emoji: '🛠️', target: 45, unit: 'Minute', frequency: 'daily' },
  { text: "Plan your next day's schedule 15 minutes before finishing work.", emoji: '🗓️', target: 15, unit: 'Minute', frequency: 'daily' },
  { text: 'Call 1 close friend, family member each week.', emoji: '📞', target: 1, unit: 'Call', frequency: 'weekly' },
  { text: 'Give 1 genuine compliment to someone every day.', emoji: '💬', target: 1, unit: 'Compliment', frequency: 'daily' },
  { text: 'Perform 1 random act of kindness each week.', emoji: '🤝', target: 1, unit: 'Act', frequency: 'weekly' },
  { text: 'Eat 1 meal together with family, loved ones daily without phones.', emoji: '👨‍👩‍👧', target: 1, unit: 'Meal', frequency: 'daily' },
  { text: 'Send 1 thank-you note, message of appreciation per week.', emoji: '💌', target: 1, unit: 'Message', frequency: 'weekly' },
  { text: 'Schedule 1 dedicated date night, social outing every two weeks.', emoji: '❤️', target: 1, unit: 'Outing', frequency: 'interval', intervalDays: 14 },
  { text: 'Reply to personal messages within 24 hours.', emoji: '📱', target: 24, unit: 'Hour', frequency: 'daily' },
  { text: 'Volunteer for 2 hours in your local community every month.', emoji: '🤲', target: 2, unit: 'Hour', frequency: 'monthly' },
  { text: 'Learn 5 new vocabulary words every week.', emoji: '📘', target: 5, unit: 'Word', frequency: 'weekly' },
  { text: 'Practice a new language for 15 minutes daily.', emoji: '🗣️', target: 15, unit: 'Minute', frequency: 'daily' },
  { text: 'Review your 1-year goals once every month.', emoji: '🎯', target: 1, unit: 'Time', frequency: 'monthly' },
  { text: 'Make your bed within 5 minutes of waking up.', emoji: '🛏️', target: 5, unit: 'Minute', frequency: 'daily' },
  { text: 'Wipe down kitchen counters for 3 minutes every night.', emoji: '🧽', target: 3, unit: 'Minute', frequency: 'daily' },
  { text: 'Empty the sink so there are 0 dirty dishes before sleeping.', emoji: '🍽️', target: 0, unit: 'Dish', frequency: 'daily', avoid: true },
  { text: 'Back up your digital files 1 time per month.', emoji: '💾', target: 1, unit: 'Time', frequency: 'monthly' },
  { text: "Clean out your phone's photo gallery for 10 minutes a week.", emoji: '🖼️', target: 10, unit: 'Minute', frequency: 'weekly' },
  { text: 'Try 1 completely new recipe every month.', emoji: '🍲', target: 1, unit: 'Recipe', frequency: 'monthly' },
  { text: 'Spend 30 minutes every Sunday planning the upcoming week.', emoji: '🗓️', target: 30, unit: 'Minute', frequency: 'weekly' },
];
const normalize = (text: string) => text.toLowerCase().replace(/[.,]/g, '').replace(/\s+/g, ' ').trim();
export const findHabitExample = (text: string) => [...HABIT_EXAMPLES, ...SHORT_GOAL_EXAMPLES].find(example => normalize(example.text) === normalize(text));
let hintIndex = -1;
export function nextHabitExample(maxWidth = 240): HabitExample {
  const context = typeof CanvasRenderingContext2D === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (context) context.font = '16.5px sans-serif';
  const short = HABIT_EXAMPLES.filter(example =>
    (context?.measureText(`e.g. ${example.text}`).width ?? example.text.length * 8.5 + 32) <= maxWidth);
  // Later supplied titles must all appear; do not discard longer ones by width.
  const choices = [...SHORT_GOAL_EXAMPLES, ...short];
  hintIndex = (hintIndex + 1 + (hintIndex < 0 ? Math.floor(Math.random() * choices.length) : 0)) % choices.length;
  return choices[hintIndex];
}
import { describe, expect, it } from 'vitest';
import { parseTaskGoal, TASK_GOAL_UNITS, validateTaskGoal } from '@/utils/taskGoal';
import { parseNaturalLanguageTask } from '@/utils/naturalLanguageParser';

const metrics = [
  ['minutes', 'Minute'], ['hr', 'Hour'], ['sec', 'Second'], ['days', 'Day'], ['times', 'Time'], ['occurrences', 'Occurrence'],
  ['pages', 'Page'], ['chapters', 'Chapter'], ['words', 'Word'], ['lines', 'Line'], ['commits', 'Commit'], ['lessons', 'Lesson'],
  ['modules', 'Module'], ['courses', 'Course'], ['videos', 'Video'], ['podcasts', 'Podcast'], ['audio tracks', 'Audio Track'], ['flashcards', 'Flashcard'], ['prompts', 'Prompt'],
  ['steps', 'Step'], ['km', 'Kilometer'], ['mi', 'Mile'], ['m', 'Meter'], ['yd', 'Yard'], ['repetitions', 'Rep'], ['sets', 'Set'], ['laps', 'Lap'], ['rounds', 'Round'], ['floors', 'Floor'], ['flights', 'Flight'],
  ['kg', 'Kilogram'], ['lbs', 'Pound'], ['L', 'Liter'], ['ml', 'Milliliter'], ['oz', 'Ounce'], ['glasses', 'Glass'], ['kcal', 'Calorie'], ['kJ', 'Kilojoule'], ['%', 'Percentage'], ['g', 'Gram'], ['mg', 'Milligram'], ['hours of sleep', 'Hours of Sleep'], ['BPM', 'BPM'], ['blood pressure', 'Blood Pressure'], ['blood sugar levels', 'Blood Sugar'],
  ['$', '$'], ['€', '€'], ['£', '£'], ['₨', '₨'], ['leads', 'Lead'], ['prospects', 'Prospect'], ['sales', 'Sale'], ['conversions', 'Conversion'], ['clients', 'Client'], ['customers', 'Customer'], ['calls', 'Call'], ['emails sent', 'Email Sent'], ['subscribers', 'Subscriber'], ['followers', 'Follower'], ['views', 'View'], ['tasks', 'Task'], ['tickets', 'Ticket'], ['projects', 'Project'],
  ['points', 'Point'], ['score', 'Score'], ['level', 'Level'], ['grade', 'Grade'], ['rating', 'Rating'], ['stars', 'Star'], ['scale', 'Scale'],
] as const;
describe('shared Habit and Task goal metrics', () => {
  it.each(metrics)('offers and detects %s as %s', (alias, unit) => {
    expect(TASK_GOAL_UNITS).toContain(unit);
    expect(validateTaskGoal({ current: 0, target: 4, unit })?.unit).toBe(unit);
    expect(parseTaskGoal(`Track 4 ${alias} daily`)?.goal).toMatchObject({ target: 4, unit, period: 'daily' });
    const parsed = parseNaturalLanguageTask(`Track 4 ${alias} daily`);
    expect(parsed.goal).toMatchObject({ target: 4, unit });
    expect(parsed.text).toBe(`Track 4 ${alias}`);
  });
  it.each(['$', '€', '£', '₨', 'PKR'])('detects prefixed %s and formatted quantities', currency => {
    expect(parseTaskGoal(`Save ${currency}1,500 daily`)?.goal).toMatchObject({ target: 1500, unit: currency });
    expect(parseNaturalLanguageTask(`Save ${currency}1,500 daily`).text).toBe(`Save ${currency}1,500`);
  });
  it.each(['in 4 days', 'after 4 seconds', 'in 4 min'])('leaves relative reminder %s untouched', reminder => {
    expect(parseTaskGoal(`Call ${reminder}`)).toBeUndefined();
  });
  it('does not interpret a unit abbreviation inside another word', () => {
    expect(parseTaskGoal('Read 10 messages')).toBeUndefined();
  });
});
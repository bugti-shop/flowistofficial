export const agentSections = { tasks: '/todo/today', notes: '/notes', habits: '/todo/habits', calendar: '/todo/calendar', profile: '/profile' } as const;
export function agentSectionPath(section: unknown) {
  if (typeof section !== 'string' || !Object.prototype.hasOwnProperty.call(agentSections, section)) throw new Error('Unknown section; expected tasks, notes, habits, calendar or profile.');
  return agentSections[section as keyof typeof agentSections];
}

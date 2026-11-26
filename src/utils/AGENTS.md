# Task visibility

- Calendar task rendering uses calendarTaskList for date-first ordering without excluding other dates or unscheduled tasks; all views mutate individual stored tasks so unrelated records survive concurrent edits.

- taskExecution owns editable offline micro-step suggestions and completion-transition detection; reuse existing subtasks and never turn timer expiry into task completion.
- Task quadrant is stored separately from priority (quadrant falls back to priority); taskPinNotification reconciles ongoing pinned-task notifications from stored tasks on tasksUpdated/resume so completion or deletion anywhere removes them.
- taskAccountability owns launcher badge (open high-priority tasks with reminders)/early-alert/aging rules; alerts report real remaining time. Blur App was removed at the user's request.
- taskPressure owns display-only deadline/occurrence windows and opt-in Tough Love review; native pressure cards and permission-controlled bubbles consume stored task projections, never mutate task authority or infer completion.

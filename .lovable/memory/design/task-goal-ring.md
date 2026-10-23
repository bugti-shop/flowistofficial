---
name: Task quantity goal rings
description: Goal ring maximum size inside the current task card
type: design
---

Goal rings sit on the right side of task rows, same-size as the completion ring column, priority-colored, current/target inside. Never enlarge the task card: the ring is a 42px dial (compact rows 30px) centered on the 24px (20px compact) button, the largest size that fits the 52px row with margin. Ring label renders ~12px; SVG text/stroke use viewBox units (multiply on-screen px by 24/dialSize) — never set on-screen px directly in viewBox attributes or the label spills out of the circle.

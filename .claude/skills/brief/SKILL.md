---
name: brief
description: Turn a rough request about Habit Sync into a clear, checkable brief before building it. The owner types /brief followed by whatever is on their mind.
---
The owner typed a rough request after `/brief`:

$ARGUMENTS

1. Start the `brief` agent (`.claude/agents/brief.md`) with that text word for word, plus the paths of any files or screenshots that came with it. If that agent type is not available, start a general agent and tell it to follow `.claude/agents/brief.md`.
2. Show the owner "The brief", "Done when" and "The prompt" from its answer.
3. If its "Ask the owner" part has a question, ask that first. If it says "Nothing, build it.", build it now and check it against "Done when".

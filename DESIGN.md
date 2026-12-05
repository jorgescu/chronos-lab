# Temporal workbench · IDS 1.0.0

[Canonical source and design rules](https://github.com/jorgescu/jorgescu.github.io/tree/main/brand/ids). Pinned CSS [source revision](https://github.com/jorgescu/jorgescu.github.io/blob/0b21a7b7abcc06b316fd17f9aaa211c2c489a5ae/brand/ids/generated/chronos.css). This is a local projection. The offline build does not fetch tokens.

Read AGENTS.md and docs/design-qa.md. Keep the light task colors, legend, deadline and preemption marks, axis units, replay and timing engine. Local accent, control sizes and surrounding light surfaces remain independent for lane readability and existing player contracts. Imports in apps/web/tokens.css expose the pinned roles under existing names. Do not reassign a task color to brand.

To upgrade, copy generated/chronos.css as apps/web/ids.css from a reviewed revision. Compare the mappings with the current light palette and adjust the pinned version and digest together. Run npm run typecheck, npm test, npm run test:design, npm run build -- chronos.html and npx playwright test. Repeat with CHRONOS_FILE set to the absolute standalone path. Review keyboard, contrast and replay at desktop and phone widths. Roll back the whole change if schedules or lane semantics drift.

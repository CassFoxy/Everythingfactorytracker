# Everything Factory Tracker & TEFI

Two browser-based personal projects exploring game-related tools, incremental game design and AI-assisted software development.

[**Open the tracker**](https://everythingfactorytracker.com/) · [**Play TEFI**](https://everythingfactorytracker.com/game/) · [**Development history**](https://github.com/CassFoxy/Everythingfactorytracker/pulls?q=is%3Apr) · [**Automated checks**](https://github.com/CassFoxy/Everythingfactorytracker/actions)

## Everything Factory Tracker

A community utility that started as a Stardust calculator and grew into a broader progression and collection management tool for Everything Factory. Its purpose is to reduce the time players spend manually calculating upgrade costs, recording discoveries and planning progression.

Features include:

- Resource and upgrade cost calculators across multiple progression systems.
- Searchable item collection indexes, filters and completion tracking.
- Progress summaries and resource planning.
- Import/export of progress data and automation resources.

**Explore the implementation:** [Tracker interface and calculations](index.html) · [Item data](items-data.js) · [Macro resources](macros/)

## Everything Factory Incremental (TEFI)

An ongoing browser-based incremental factory game. Players gather resources, unlock and upgrade machines, discover rare ores and progress through increasingly complex production systems.

![TEFI desktop dashboard and machine processing — actual browser capture](game/docs/game25/processing-1920x1080.webp)

*Development screenshot from a controlled browser test fixture.*

The project explores:

- Resource rarity, mining, crafting, machine production and economy balancing.
- Factory levels, milestones, achievements and collection progression.
- Save-data compatibility, transaction accounting and recovery.
- Responsive dashboards, notifications and accessible visual feedback, including reduced-motion support.

[Game source](game/) · [Game Bible](game/docs/GAME_BIBLE.md) · [Development roadmap](game/V1_ROADMAP.md) · [Desktop and mobile UI review](game/docs/ui02/README.md)

TEFI is still in active development. The documentation distinguishes implemented features from planned systems.

## My development approach

I am a self-taught, project-led tools creator interested in game development, workflow improvements and practical problem-solving. These projects are built using AI-assisted coding workflows, with much of the implementation produced by coding assistants. I lead the project direction, define requirements and expected behaviour, review changes and test the resulting software. I am continuing to develop my independent programming and debugging skills.

My typical workflow:

1. Identify a user problem or gameplay requirement.
2. Define the behaviour, constraints and acceptance criteria.
3. Break work into structured implementation tasks for AI coding assistants.
4. Review pull requests, reproduce bugs and validate behaviour through manual checks and automated test results.
5. Refine the solution and document decisions for subsequent development.

## Selected development case studies

| Area | Evidence |
| --- | --- |
| Interface design | [Dashboard overhaul, responsive layouts and before/after screenshots](game/docs/ui02/README.md) |
| Data integrity | [Save versioning and compatibility](game/docs/SAVE_VERSIONING.md) |
| Progression systems | [Milestone specification](game/docs/MILESTONE_CONTRACT.md) and [ore collection](game/docs/game22/README.md) |
| Game feedback | [Mining animations](game/docs/game24/README.md) and [factory feedback](game/docs/game25/README.md) |
| Quality assurance | [Regression test source](game/docs/tests/) and [GitHub Actions workflow](.github/workflows/tests.yml) |

The GAME25 documentation records a suite of 23 JavaScript syntax checks, 611 Node tests and 162 Chromium scenarios, together with screenshots across seven viewport sizes. These figures describe that documented development milestone; current run results are available in [Actions](https://github.com/CassFoxy/Everythingfactorytracker/actions).

## Technology and local development

The applications use HTML, CSS and JavaScript, with Node.js and Playwright for TEFI regression testing and GitHub Actions for continuous integration.

To explore locally, clone the repository and serve its root with a static HTTP server. The tracker is at `/` and TEFI is at `/game/`.

The existing test workflow uses Node.js 24 and the locked npm dependencies:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm test
npx --no-install playwright install --with-deps --only-shell chromium
npm run test:browser
```

See [package.json](package.json) and the [CI workflow](.github/workflows/tests.yml) for the exact scripts.

## About this repository

Both projects are personal learning and development projects, with an emphasis on useful tooling, clear requirements, iterative design, testing and transparent AI-assisted development.

Maintained by [CassFoxy](https://github.com/CassFoxy).

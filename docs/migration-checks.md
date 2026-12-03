# Migration checks

- JSX parsed/transpiled using the preinstalled TypeScript compiler: all four JSX files passed.
- JSON config validation (`make check`): passed.
- Python source compilation and Vite config syntax: passed.
- API HTTP smoke test: health, bootstrap (ten topics, three simulations) and demo admin authentication passed.
- npm dependency installation: blocked by DNS (`EAI_AGAIN` for registry.npmjs.org). No package-lock was generated. Run `npm install` and `npm run build` in the team's network-enabled environment.
- Chromium navigation to the local test server was blocked by the sandbox browser policy. End-to-end UI behavior and responsive appearance are not verified. Test onboarding, dashboard, mission completion, simulation, review, mentor, language switch and admin before submission.

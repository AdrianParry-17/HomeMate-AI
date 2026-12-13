# SCRUM-71 | PR frontend checks

The workflow runs on pull requests with read-only repository access. It requires one Vite app, a committed npm lockfile, `lint` and `build` scripts, ESLint, Vitest, and a compatible coverage provider. Candidate paths are defined in `.github/scripts/locate-web.mjs`.

The checked team baseline `bf1bc5d` has no Vite app. The workflow **fails at the prerequisite check** with a message explaining that no application tests ran. Do not treat a skipped test, a sample fixture, or a green lint of this workflow as the Jira acceptance result. After the frontend lands, open a PR, let all three checks run, and link that successful Actions run with the coverage summary. The Playwright browser tests belong to SCRUM-81; they are not included in the current Vitest gate.

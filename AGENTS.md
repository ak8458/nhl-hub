# AGENTS.md

This is an Adobe Experience Manager Edge Delivery Services project: semantic
HTML, framework-less CSS, and vanilla JavaScript. It is not the AEM Sites
Java/JCR/OSGi stack.

## Agent context
- Run `./.agents/discover-skills` to list the checked-in Adobe EDS and browser
  skills. Use `content-driven-development` for authored content-model changes,
  `building-blocks` for code-only block work, and `testing-blocks` for
  verification.
- Treat `https://www.aem.live/llms.txt` as the starting index for AEM questions.
  Search `www.aem.live` or use `docs-search`/Helix MCP; do not mix in results for
  the classic AEM stack.
- Read `blocks/<name>/` before changing that block. Follow its content model
  and existing naming, accessibility, responsive, and decoration patterns.
- Use the checked-in MCP configuration in `.mcp.json` and
  `.vscode/mcp.json`. Never place API keys, Adobe IMS tokens, or admin tokens in
  tracked files.

## Setup and verification
- Bootstrap with `npm ci`.
- Run `npm run lint` before handing off changes.
- Run `npm run ai:check` to verify documented agent CLIs, skills, and MCP
  configuration.
- Start the local preview with `npx -y @adobe/aem-cli up`.
- Inspect authored markup with `curl localhost:3000/<path>.plain.html` before
  changing decoration code.
- Use `npx playwright-cli` (with `.agents/skills/playwright-cli`) to inspect and
  screenshot the rendered page when behavior or styling changes.

## Avoid
- `scripts/aem.js` is vendored. Never edit.
- `buildAutoBlocks` rewrites content before your block runs.
- Authors omit and add cells. Decorate defensively.
- No build step; devDependencies only.
- Scope CSS to `.blockname`; `-wrapper`/`-container` are section classes.
- `fragment/fragment.js` is the only cross-block import. Otherwise use `/scripts/`.

## Outdated
- `fstab.yaml`, `helix-query.yaml`, `paths.json` are retired. Config lives at tools.aem.live.

## Remember
- Merging `main` ships code; content publishes separately.
- A PR without a `{branch}--nhl-hub--ak8458.aem.page/{path}` link is rejected.
- All committed files are served. Use `.hlxignore`.

## Code Review Rules
- Flag edits to vendored `scripts/aem.js`.
- Require block decoration to tolerate missing, extra, empty, and reordered
  authored cells; do not assume backend markup beyond the plain HTML contract.
- Require block CSS to stay scoped to the block's root class and preserve the
  distinction between block classes and section `-wrapper`/`-container` classes.
- Flag regressions to Core Web Vitals, keyboard access, focus visibility,
  semantic markup, reduced-motion behavior, responsive layout, and author
  editing.
- Require a preview URL and browser validation for visible or interactive
  changes. Do not accept a code-only proxy for rendered behavior.
- Never approve committed secrets or environment-specific credentials.

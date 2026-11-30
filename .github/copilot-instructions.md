# Repository instructions

- This repository is an AEM Edge Delivery Services site, not an AEM Sites
  Java/JCR project. Use semantic HTML, vanilla JavaScript, and framework-less
  CSS.
- Read the root `AGENTS.md` before changing code. It is the source of truth for
  EDS conventions, commands, and review rules.
- Discover repository skills with `./.agents/discover-skills`. Skills under
  `.agents/skills` include the full Adobe EDS catalog and Playwright CLI
  workflows. Use `content-driven-development` for authored-structure changes,
  `building-blocks` for code-only changes, `testing-blocks` before writing
  browser tests, and `code-review` before a pull request.
- For AEM documentation, start with `https://www.aem.live/llms.txt`, search only
  `www.aem.live`, or use the configured Helix/Context7 MCP tools. Do not confuse
  Edge Delivery Services with AEM Cloud Service or Edge Computing/CDN products.
- Inspect `blocks/<name>/<name>.js` and `blocks/<name>/<name>.css` before
  editing a block. Do not edit vendored `scripts/aem.js`.
- Fetch authored content from `curl localhost:3000/<path>.plain.html` before
  changing decoration logic. Assume authors can omit, reorder, or add cells.
- Scope block CSS to `.blockname`; `-wrapper` and `-container` suffixes belong
  to section classes. Keep keyboard, focus, reduced-motion, responsive, and
  Core Web Vitals behavior intact.
- Install dependencies with `npm ci`. Validate every change with
  `npm run lint`, and run `npm run ai:check` for this agent setup. For visible or
  interactive changes, start `npx -y @adobe/aem-cli up` and validate with
  `npx playwright-cli` against real preview content.
- Put secrets only in local environment variables or approved secret stores.
  The MCP configs contain no credentials. `HELIX_ADMIN_API_TOKEN` and
  `RUM_DOMAIN_KEY` are optional Helix/RUM credentials, not tracked values.
- Every committed file can be served by AEM unless `.hlxignore` excludes it.
  Agent-only files belong in dot-directories already excluded from delivery.

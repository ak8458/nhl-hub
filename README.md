# Your Project's Title...
Your project's description...

## Environments
- Preview: https://main--nhl-hub--ak8458.aem.page/
- Live: https://main--nhl-hub--ak8458.aem.live/

## Documentation

Before using the aem-boilerplate, we recommend you to go through the documentation on https://www.aem.live/docs/ and more specifically:
1. [Developer Tutorial](https://www.aem.live/developer/tutorial)
2. [The Anatomy of a Project](https://www.aem.live/developer/anatomy-of-a-project)
3. [Web Performance](https://www.aem.live/developer/keeping-it-100)
4. [Markup, Sections, Blocks, and Auto Blocking](https://www.aem.live/developer/markup-sections-blocks)

## Page authoring

- To use a looping hero video, add an MP4 link to the hero image cell or link the image to the MP4. The image remains the fallback when the video cannot play or reduced motion is enabled.
- To hide the masthead and navigation on a page, add `header: off` to its metadata. The home page remains headerless by default.
- Add `side-navigation: on` to page metadata to automatically build a sidebar from non-empty H2 headings and their H3 subsections, excluding hero and card headings. Existing heading IDs are retained when unique; missing or duplicate IDs get unique anchors. Keep heading text stable to preserve automatically generated deep links.
- The sidebar highlights the current section and reveals its subsections. It is sticky on desktop (900px and above) and appears expanded above the article on smaller screens. Keyboard focus also reveals a section's subsection links.
- Optionally author an Anchor Nav (related) block with links to related pages. On opted-in pages those links appear below the generated section links; no authored hash list is needed. Use `side-navigation: off` or remove the metadata to restore the normal page layout; the related links render inline. Ordinary Anchor Nav blocks retain their existing hash-only behavior.
- Author a Journey Library as one repeating block row per journey with four cells: metadata (`ID`, level, source, readiness), summary (heading plus labeled journey fields), details (overview, audience, activation), and examples (example audiences plus optional related journeys). `Value` and `Complexity` are optional; missing values are filterable as `Not rated`. Use exact related journey titles so dialog-to-dialog navigation can resolve them.
- Author an Audience Designer as one `Audience Designer` block with a fully qualified link to its configuration. A DA page can provide `Table (settings)`, `Table (objectives)`, and `Table (signals)` blocks; a previewed multi-sheet JSON source with the same tab names is also supported. Settings control UI/copy labels, objectives supply recommendation metadata and comma-separated default signal IDs, and signals define category groups and selectable qualifications. IDs must remain stable; extra columns and optional qualification, activation, KPI, or audience-size values are accepted. Keep the block in `/fragments/audience-designer` and reference the fragment from pages that need the application. The draft integration is `/drafts/akshay/audience-designer`.

## Installation

```sh
npm ci
```

## Linting

```sh
npm run lint
```

## AI coding-agent setup

The repository includes the current Adobe Edge Delivery Services skill catalog,
the guide-listed `docs-search` and `block-inventory` compatibility skills, and
the Playwright CLI skill under `.agents/skills`. List them with:

```sh
./.agents/discover-skills
```

Agent-specific context is provided by `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, and
`.github/copilot-instructions.md`. For AEM questions, use
`https://www.aem.live/llms.txt` and search only `www.aem.live` so agents do not
confuse Edge Delivery Services with the AEM Sites Java/JCR stack.

Install or verify the command-line tools named by the
[AEM AI coding agents guide](https://www.aem.live/developer/ai-coding-agents):

```sh
brew install ripgrep jq gh ast-grep httpie fzf fd bat
npm ci
npm run ai:check
```

`curl` is provided by macOS, and Playwright CLI is locked as a development
dependency so `npx playwright-cli` works without a global install.

### MCP capabilities

The following MCP servers are configured for shared MCP clients, VS Code,
Cursor, and Codex:

| Server | Capability |
| --- | --- |
| `context7` | Current library/API documentation indexed for agents |
| `helix-mcp-server` | AEM docs, block references, page status, audit, and RUM tools |
| `da-prod-mcp` | Experience Workspace/DA source, version, copy, move, and media tools |
| `browsermcp` | Browser control and screenshots in an agent-controlled Chrome tab |

MCP server credentials are deliberately not committed. For Helix admin and
RUM tools, export these values before launching the client:

```sh
export HELIX_ADMIN_API_TOKEN='...'
export RUM_DOMAIN_KEY='...'
```

Experience Workspace authenticates with Adobe IMS when the MCP client first
connects. Browser MCP additionally requires the
[Chrome extension](https://chromewebstore.google.com/detail/bjfgambnhccakkhmkepdoekmckoijdlc)
and a one-time **Allow** approval in its popup. Disable MCP servers you do not
currently need to reduce agent context usage.

### AI code reviews

- GitHub Copilot reviews require no repository workflow; request Copilot from a
  pull request and enable automatic reviews in the repository ruleset if
  desired. The checked-in Copilot and `AGENTS.md` instructions guide its review.
- Claude workflows are present for `@claude` requests and automatic pull
  request reviews. A repository administrator must install the
  [Claude GitHub App](https://github.com/apps/claude) and configure either
  `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN` as an Actions secret.
- Codex review is enabled by the checked-in `AGENTS.md` review rules after the
  repository is connected in
  [Codex code review settings](https://chatgpt.com/settings/code-review).
  Mention `@codex review` or `@codex security review` in a pull request.
- The hosted
  [AEM Experience Modernization Agent](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/ai-in-aem/agents/modernization/overview)
  is an account-level service rather than a repository dependency.

The side-navigation browser tests use Node's test runner, Playwright, and an installed Google Chrome. Start the local server, then run without adding project dependencies:

```sh
npx --yes --package=playwright -c 'NODE_PATH="$(dirname "$(dirname "$(command -v playwright)")")" node --test test/side-navigation.test.cjs'
```

Run the Journey Library interaction tests against the same local server:

```sh
npx --yes --package=playwright -c 'NODE_PATH="$(dirname "$(dirname "$(command -v playwright)")")" node --test test/journey-library.test.cjs'
```

Run the Audience Designer interaction tests against the local authored fixture:

```sh
npx --yes --package=playwright -c 'NODE_PATH="$(dirname "$(dirname "$(command -v playwright)")")" node --test test/audience-designer.test.cjs'
```

Set `TEST_BASE_URL` to run the same checks against a branch preview containing the draft guide.

## Local development

1. Create a new repository based on the `aem-boilerplate` template
1. Add the [AEM Code Sync GitHub App](https://github.com/apps/aem-code-sync) to the repository
1. Install the [AEM CLI](https://github.com/adobe/helix-cli): `npm install -g @adobe/aem-cli`
1. Start AEM Proxy: `aem up` (opens your browser at `http://localhost:3000`)
1. Open the `nhl-hub` directory in your favorite IDE and start coding :)

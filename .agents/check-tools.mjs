import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const failures = [];

const commands = [
  ['ripgrep', 'rg'],
  ['jq', 'jq'],
  ['GitHub CLI', 'gh'],
  ['curl', 'curl'],
  ['ast-grep', 'sg'],
  ['HTTPie', 'http'],
  ['fzf', 'fzf'],
  ['fd', 'fd'],
  ['bat', 'bat'],
  ['Playwright CLI', 'playwright-cli'],
];

for (const [name, command] of commands) {
  const result = spawnSync(command, ['--version'], {
    cwd: root,
    encoding: 'utf8',
    shell: false,
  });
  if (result.error?.code === 'ENOENT' || result.status !== 0) {
    failures.push(`${name} (${command}) is unavailable`);
  } else {
    const version = `${result.stdout || result.stderr}`.trim().split('\n')[0];
    console.log(`PASS ${name}: ${version}`);
  }
}

const requiredSkills = [
  'aem-block-library',
  'aem-cli',
  'aem-layout-view',
  'authoring-analysis',
  'block-collection-and-party',
  'block-inventory',
  'brand-setup',
  'building-blocks',
  'code-review',
  'content-driven-development',
  'content-modeling',
  'create-site',
  'da-auth',
  'da-content',
  'docs-search',
  'figma-to-content',
  'find-test-content',
  'generate-import-html',
  'identify-page-structure',
  'migrate-header',
  'page-decomposition',
  'page-import',
  'playwright-cli',
  'preview-import',
  'scrape-webpage',
  'slicc-handoff',
  'snowflake',
  'testing-blocks',
  'ue-component-model',
];

for (const skill of requiredSkills) {
  const skillFile = path.join(root, '.agents', 'skills', skill, 'SKILL.md');
  if (!fs.existsSync(skillFile)) failures.push(`skill ${skill} is missing`);
}

if (failures.every((failure) => !failure.startsWith('skill '))) {
  console.log(`PASS skills: ${requiredSkills.length} required skills`);
}

const jsonConfigs = [
  ['.mcp.json', 'mcpServers'],
  ['.vscode/mcp.json', 'servers'],
  ['.cursor/mcp.json', 'mcpServers'],
];
const requiredServers = [
  'browsermcp',
  'context7',
  'da-prod-mcp',
  'helix-mcp-server',
];

for (const [relativeFile, serverKey] of jsonConfigs) {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(root, relativeFile), 'utf8'));
    for (const server of requiredServers) {
      if (!config[serverKey]?.[server]) {
        failures.push(`${relativeFile} is missing ${server}`);
      }
    }
  } catch (error) {
    failures.push(`${relativeFile} is invalid JSON: ${error.message}`);
  }
}

const codexConfig = fs.readFileSync(path.join(root, '.codex', 'config.toml'), 'utf8');
for (const server of requiredServers) {
  if (!codexConfig.includes(`[mcp_servers.${server}]`)) {
    failures.push(`.codex/config.toml is missing ${server}`);
  }
}

if (failures.length === 0) {
  console.log('PASS MCP configuration: 4 clients/servers');
  console.log('AI coding-agent toolchain is ready.');
} else {
  console.error('\nAI coding-agent setup is incomplete:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
}

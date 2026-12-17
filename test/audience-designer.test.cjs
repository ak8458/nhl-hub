const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { chromium } = require('playwright');

const baseURL = process.env.TEST_BASE_URL || 'http://localhost:3000';
const libraryPath = '/docs/library/blocks/audience-designer';
const draftPath = '/drafts/akshay/audience-designer';
let browser;

function normalizeRow(row) {
  return Object.entries(row).reduce((values, [key, value]) => {
    values[key.toLowerCase().replace(/[^a-z0-9]/g, '')] = String(value ?? '').trim();
    return values;
  }, {});
}

function rowsFromPayload(payload, tab) {
  if (Array.isArray(payload[tab])) return payload[tab];
  if (Array.isArray(payload[tab]?.data)) return payload[tab].data;
  return payload.data || [];
}

async function readConfiguration() {
  const tabs = await Promise.all(['settings', 'objectives', 'signals'].map(async (tab) => {
    const response = await fetch(`${baseURL}/data/audience-designer.json?sheet=${tab}`);
    assert.equal(response.ok, true, `could not load ${tab} test data`);
    const payload = await response.json();
    return rowsFromPayload(payload, tab);
  }));
  const settings = tabs[0].reduce((values, rawRow) => {
    const row = normalizeRow(rawRow);
    values[row.key] = row.value;
    return values;
  }, {});
  return {
    settings,
    objectives: tabs[1].map(normalizeRow),
    signals: tabs[2].map(normalizeRow),
  };
}

function setting(configuration, key) {
  return configuration.settings[key];
}

function defaultsFor(configuration) {
  return configuration.objectives[0].defaultsignals.split(',').map((id) => id.trim());
}

function expectedCopy(configuration, operator = 'AND') {
  const objective = configuration.objectives[0];
  const selectedIds = new Set(defaultsFor(configuration));
  const signals = configuration.signals.filter((signal) => selectedIds.has(signal.id));
  const heading = [
    setting(configuration, 'copyHeader'),
    `${setting(configuration, 'clubLabel')}: ${setting(configuration, 'clubName')}`,
    `${setting(configuration, 'objectiveLabel')}: ${objective.label}`,
    `${setting(configuration, 'audienceLabel')}: ${objective.audiencetitle}`,
  ].join('\n');
  const qualification = [
    `${setting(configuration, 'qualificationLabel')}:`,
    signals
      .map((signal) => signal.qualificationlabel || signal.label)
      .join(`\n${operator}\n`),
  ].join('\n');
  const details = [
    `${setting(configuration, 'activationLabel')}: ${objective.activation}`,
    `${setting(configuration, 'kpiLabel')}: ${objective.kpi}`,
    `${setting(configuration, 'audienceSizeLabel')}: ${objective.audiencesize}`,
  ].join('\n');
  return [
    heading,
    qualification,
    details,
    setting(configuration, 'disclaimer'),
  ].filter(Boolean).join('\n\n');
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function copyButton(page, configuration) {
  const labels = [
    setting(configuration, 'copyButtonLabel'),
    setting(configuration, 'copiedButtonLabel'),
  ].map(escapeRegExp);
  return page.getByRole('button', { name: new RegExp(`^(?:${labels.join('|')})$`) });
}

before(async () => {
  browser = await chromium.launch({ channel: 'chrome' });
});

after(async () => {
  await browser?.close();
});

async function openDesigner(path = libraryPath, expectedState = 'ready', preparePage) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await preparePage?.(page);
  await page.goto(`${baseURL}${path}`);
  await page.locator(
    `.audience-designer[data-audience-designer-state="${expectedState}"]`,
  ).waitFor();
  return { context, page, errors };
}

test('loads the configured example, updates the operator, and copies exact brief text', async () => {
  const configuration = await readConfiguration();
  const { context, page, errors } = await openDesigner();
  try {
    const objective = configuration.objectives[0];
    const defaults = defaultsFor(configuration);
    assert.equal(
      await page.getByRole('combobox', {
        name: setting(configuration, 'objectiveLabel'),
      }).inputValue(),
      objective.id,
    );
    assert.equal(await page.locator('input[type="checkbox"]:checked').count(), defaults.length);
    for (const id of defaults) {
      const signal = configuration.signals.find((item) => item.id === id);
      assert.equal(
        await page.getByRole('checkbox', { name: signal.label, exact: true }).isChecked(),
        true,
      );
    }
    assert.equal(
      await page.locator('.audience-designer-preview-count').textContent(),
      `${defaults.length} signals`,
    );
    assert.equal(
      await page.getByRole('heading', { name: objective.audiencetitle, exact: true }).count(),
      1,
    );

    await copyButton(page, configuration).click();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      expectedCopy(configuration),
    );
    await page.getByRole('radio', { name: 'OR', exact: true }).check();
    await copyButton(page, configuration).click();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      expectedCopy(configuration, 'OR'),
    );
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('lists every business objective and applies an objective-specific example', async () => {
  const expectedLabels = [
    'Single-Game Ticket Sales',
    'Season Ticket Acquisition',
    'Partial Plan Sales',
    'Premium and Group Sales',
    'Season Ticket Renewal',
    'Lapsed Ticket Buyer Reactivation',
    'Merchandise Revenue',
    'Sponsor Activation',
    'Fan Acquisition',
  ];
  const { context, page, errors } = await openDesigner();
  try {
    const objective = page.getByRole('combobox', { name: 'Business objective' });
    assert.deepEqual(await objective.locator('option').allTextContents(), expectedLabels);

    await objective.selectOption({ label: 'Season Ticket Acquisition' });
    assert.equal(
      await page.getByRole('heading', {
        name: 'Prospective season ticket members',
        exact: true,
      }).count(),
      1,
    );
    await page.getByRole('button', { name: 'Load example' }).click();
    assert.equal(
      await page.getByRole('checkbox', {
        name: 'Season ticket interest form submitted',
        exact: true,
      }).isChecked(),
      true,
    );
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('reset, example load, keyboard selection, and re-decoration preserve one block instance', async () => {
  const configuration = await readConfiguration();
  const { context, page, errors } = await openDesigner(draftPath);
  try {
    const defaults = defaultsFor(configuration);
    await page.getByRole('button', { name: setting(configuration, 'resetLabel') }).click();
    assert.equal(await page.locator('input[type="checkbox"]:checked').count(), 0);
    assert.equal(await copyButton(page, configuration).isDisabled(), true);
    assert.equal(
      await page.getByText(setting(configuration, 'emptyPreview'), { exact: true }).isVisible(),
      true,
    );

    const firstSignal = configuration.signals.find(
      (signal) => signal.enabled.toLowerCase() !== 'false',
    );
    const firstCheckbox = page.getByRole('checkbox', { name: firstSignal.label, exact: true });
    await firstCheckbox.focus();
    await page.keyboard.press('Space');
    assert.equal(await firstCheckbox.isChecked(), true);
    assert.equal(await copyButton(page, configuration).isEnabled(), true);

    await page.getByRole('button', { name: setting(configuration, 'loadExampleLabel') }).click();
    assert.equal(await page.locator('input[type="checkbox"]:checked').count(), defaults.length);
    await page.evaluate(async () => {
      const { default: decorate } = await import('/blocks/audience-designer/audience-designer.js');
      decorate(document.querySelector('.audience-designer'));
    });
    await page.locator(
      '.audience-designer[data-audience-designer-state="ready"]',
    ).waitFor();
    assert.equal(await page.locator('.audience-designer-application').count(), 1);
    assert.equal(
      await page.locator('.audience-designer-preview').count(),
      1,
    );
    assert.equal(await page.locator('.audience-designer-source').count(), 1);
    assert.equal(await page.locator('input[type="checkbox"]:checked').count(), defaults.length);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('tolerates reordered and extra configuration fields while ignoring invalid duplicate rows', async () => {
  const configuration = await readConfiguration();
  const { context, page, errors } = await openDesigner(libraryPath, 'ready', async (target) => {
    await target.route('**/data/audience-designer.json?*', async (route) => {
      const tab = new URL(route.request().url()).searchParams.get('sheet');
      if (tab !== 'signals') {
        await route.continue();
        return;
      }
      const first = configuration.signals[0];
      const reordered = Object.fromEntries(Object.entries(first).reverse());
      const rows = [
        reordered,
        first,
        {
          id: '',
          label: '',
          categoryid: 'ignored',
          categorylabel: 'Ignored',
        },
        ...configuration.signals.slice(1),
        { unexpected: 'column' },
      ];
      await route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({ data: rows }),
      });
    });
  });
  try {
    assert.equal(
      await page.getByRole('checkbox').count(),
      configuration.signals.length,
    );
    assert.equal(await page.locator('input[type="checkbox"]:checked').count(), 5);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

test('shows a retryable error when the configuration sheet fails', async () => {
  let failing = true;
  const { context, page } = await openDesigner(libraryPath, 'error', async (target) => {
    await target.route('**/data/audience-designer.json?*', async (route) => {
      const tab = new URL(route.request().url()).searchParams.get('sheet');
      if (failing && tab === 'objectives') {
        await route.fulfill({ status: 503, body: 'Unavailable' });
      } else {
        await route.continue();
      }
    });
  });
  try {
    const alert = page.getByRole('alert');
    assert.equal(await alert.isVisible(), true);
    assert.equal(await alert.getByRole('button', { name: 'Try again' }).isVisible(), true);
    failing = false;
    await alert.getByRole('button', { name: 'Try again' }).click();
    await page.locator(
      '.audience-designer[data-audience-designer-state="ready"]',
    ).waitFor();
  } finally {
    await context.close();
  }
});

test('fits mobile, tablet, and desktop viewports without horizontal overflow', async () => {
  const { context, page, errors } = await openDesigner();
  try {
    for (const width of [375, 768, 1200, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const overflow = await page.evaluate(() => (
        document.documentElement.scrollWidth > window.innerWidth
      ));
      assert.equal(overflow, false, `page overflows at ${width}px`);
      assert.equal(
        await page.locator('.audience-designer-preview').isVisible(),
        true,
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
});

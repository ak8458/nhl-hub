const SHEET_TABS = ['settings', 'objectives', 'signals'];

const DEFAULT_SETTINGS = Object.freeze({
  objectiveLabel: 'Business objective',
  loadExampleLabel: 'Load example',
  resetLabel: 'Reset demo',
  combineLabel: 'Combine selected signals',
  previewEyebrow: 'Audience brief',
  activationLabel: 'Recommended activation',
  kpiLabel: 'Primary KPI',
  audienceSizeLabel: 'Audience size',
  copyButtonLabel: 'Copy Audience Brief',
  copiedButtonLabel: 'Copied',
  copyHeader: 'NHL Engagement Hub | Audience Brief',
  clubLabel: 'Club',
  clubName: 'NHL CLUB',
  audienceLabel: 'Audience',
  qualificationLabel: 'Audience qualification',
  emptyPreview: 'Select audience signals to build the preview.',
  loadingLabel: 'Loading audience designer...',
  errorLabel: 'Audience Designer could not be loaded. Try again.',
  retryLabel: 'Try again',
  copySuccess: 'Audience brief copied to the clipboard.',
  copyFailure: 'Audience brief could not be copied. Select the preview text and copy it manually.',
  disclaimer: 'Illustrative only. Validate available fields, consent, eligibility and exclusions in AEP.',
  autoLoadExample: 'true',
  defaultOperator: 'AND',
});

let instanceCount = 0;

function createElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

function normalizeRow(row) {
  if (!row || typeof row !== 'object') return {};

  return Object.entries(row).reduce((values, [key, value]) => {
    if (typeof key !== 'string') return values;
    const normalizedKey = key.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normalizedKey) return values;
    values[normalizedKey] = typeof value === 'object'
      ? ''
      : String(value ?? '').trim();
    return values;
  }, {});
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function asBoolean(value, fallback = false) {
  if (value === '' || value === undefined || value === null) return fallback;
  return !['0', 'false', 'no', 'off'].includes(String(value).trim().toLowerCase());
}

function asOrder(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function splitIds(value) {
  return [...new Set(String(value || '')
    .split(/[,;\n]+/)
    .map((id) => id.trim())
    .filter(Boolean))];
}

function getSheetRows(payload, tab) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  if (Array.isArray(payload[tab])) return payload[tab];
  if (Array.isArray(payload[tab]?.data)) return payload[tab].data;
  return Array.isArray(payload.data) ? payload.data : [];
}

async function fetchSheet(baseUrl, tab, signal) {
  const url = new URL(baseUrl);
  url.searchParams.set('sheet', tab);
  const response = await fetch(url, {
    headers: { accept: 'application/json' },
    signal,
  });
  if (!response.ok) {
    throw new Error(`Unable to load the ${tab} sheet (${response.status}).`);
  }

  const payload = await response.json();
  return getSheetRows(payload, tab);
}

function parseSettings(rows) {
  const settings = { ...DEFAULT_SETTINGS };
  const knownKeys = new Map(Object.keys(settings).map((key) => [key.toLowerCase(), key]));

  rows.forEach((rawRow) => {
    const row = normalizeRow(rawRow);
    const normalizedKey = String(row.key || '').toLowerCase();
    const settingKey = knownKeys.get(normalizedKey);
    if (settingKey && row.value !== '') settings[settingKey] = row.value;
  });

  const operator = String(settings.defaultOperator).trim().toUpperCase();
  settings.defaultOperator = operator === 'OR' ? 'OR' : 'AND';
  return settings;
}

function parseObjectives(rows) {
  const objectives = [];
  const ids = new Set();

  rows.forEach((rawRow, index) => {
    const row = normalizeRow(rawRow);
    const { label } = row;
    const id = row.id || slugify(label);
    if (!id || !label) {
      // eslint-disable-next-line no-console
      console.warn(`Audience Designer ignored objective row ${index + 1}: ID and label are required.`);
      return;
    }
    if (ids.has(id)) {
      // eslint-disable-next-line no-console
      console.warn(`Audience Designer ignored duplicate objective "${id}".`);
      return;
    }

    ids.add(id);
    objectives.push({
      id,
      label,
      audienceTitle: row.audiencetitle || label,
      activation: row.activation,
      kpi: row.kpi,
      audienceSize: row.audiencesize,
      defaultSignals: splitIds(row.defaultsignals),
    });
  });

  return objectives;
}

function parseSignals(rows) {
  const categoryMetadata = new Map();
  const normalizedRows = rows.map((row) => normalizeRow(row));

  normalizedRows.forEach((row, index) => {
    const categoryLabel = row.categorylabel;
    const categoryId = row.categoryid || slugify(categoryLabel);
    if (!categoryId) return;

    const current = categoryMetadata.get(categoryId) || {
      id: categoryId,
      label: '',
      badge: '',
      order: index + 1,
    };
    if (categoryLabel) current.label = categoryLabel;
    if (row.categorybadge) current.badge = row.categorybadge;
    current.order = Math.min(
      current.order,
      asOrder(row.categoryorder, index + 1),
    );
    categoryMetadata.set(categoryId, current);
  });

  const categories = [];
  const signalIds = new Set();

  normalizedRows.forEach((row, index) => {
    const { label } = row;
    const id = row.id || slugify(label);
    const categoryLabel = row.categorylabel;
    const categoryId = row.categoryid || slugify(categoryLabel);
    const metadata = categoryMetadata.get(categoryId);

    if (!metadata?.label || !id || !label) {
      // eslint-disable-next-line no-console
      console.warn(`Audience Designer ignored signal row ${index + 1}: category, ID and label are required.`);
      return;
    }
    if (!asBoolean(row.enabled, true)) return;
    if (signalIds.has(id)) {
      // eslint-disable-next-line no-console
      console.warn(`Audience Designer ignored duplicate signal "${id}".`);
      return;
    }

    signalIds.add(id);
    let category = categories.find((item) => item.id === categoryId);
    if (!category) {
      category = {
        ...metadata,
        signals: [],
      };
      categories.push(category);
    }
    category.signals.push({
      id,
      label,
      qualificationLabel: row.qualificationlabel || label,
      order: asOrder(row.order, index + 1),
    });
  });

  categories.sort((first, second) => first.order - second.order);
  categories.forEach((category) => {
    category.signals.sort((first, second) => first.order - second.order);
  });
  return {
    categories,
    signals: categories.flatMap((category) => category.signals),
    signalIds,
  };
}

function parseConfiguration(tabRows) {
  const settings = parseSettings(tabRows[0]);
  const objectives = parseObjectives(tabRows[1]);
  const parsedSignals = parseSignals(tabRows[2]);

  if (objectives.length === 0) {
    throw new Error('The objectives sheet must contain at least one valid row.');
  }
  if (parsedSignals.signals.length === 0) {
    throw new Error('The signals sheet must contain at least one valid row.');
  }

  objectives.forEach((objective) => {
    const configuredDefaults = objective.defaultSignals;
    objective.defaultSignals = configuredDefaults.filter((id) => parsedSignals.signalIds.has(id));
    if (configuredDefaults.length !== objective.defaultSignals.length) {
      // eslint-disable-next-line no-console
      console.warn(`Audience Designer removed unknown default signals from "${objective.id}".`);
    }
  });

  return {
    settings,
    objectives,
    ...parsedSignals,
  };
}

function getAuthoredSource(block) {
  const current = block.querySelector(':scope > .audience-designer-source');
  if (current) return current;

  const source = createElement('div', 'audience-designer-source');
  source.append(...[...block.children]);
  return source;
}

function getConfigurationUrl(source) {
  const link = source.querySelector('a[href]');
  const rawUrl = link ? link.href : source.textContent.trim();
  if (!rawUrl) throw new Error('Audience Designer requires a configuration sheet link.');

  let parsed;
  try {
    parsed = new URL(rawUrl, window.location.href);
  } catch (error) {
    throw new Error('The Audience Designer configuration link is invalid.', { cause: error });
  }

  const path = parsed.pathname.replace(/\/+$/, '');
  if (!path || path === '/') {
    throw new Error('The Audience Designer configuration link must point to a sheet.');
  }
  return new URL(path, window.location.origin);
}

function tableRows(table) {
  const rows = [...table.children]
    .map((row) => [...row.children].map((cell) => cell.textContent.trim()))
    .filter((row) => row.some(Boolean));
  const [columns = [], ...dataRows] = rows;
  return dataRows.map((values) => Object.fromEntries(
    columns.map((column, index) => [column, values[index] || '']),
  ));
}

async function fetchHtmlConfiguration(baseUrl, signal) {
  const path = baseUrl.pathname.replace(/\.html$/, '');
  const response = await fetch(
    new URL(`${path}.plain.html`, window.location.origin),
    { signal },
  );
  if (!response.ok) {
    throw new Error(`Unable to load the Audience Designer table (${response.status}).`);
  }

  const html = await response.text();
  const documentFragment = new DOMParser().parseFromString(html, 'text/html');
  return SHEET_TABS.map((tab) => {
    const table = documentFragment.querySelector(`.table.${tab}`);
    if (!table) throw new Error(`The Audience Designer ${tab} table is missing.`);
    return tableRows(table);
  });
}

function nextInstanceId(block) {
  if (block.dataset.audienceDesignerInstance) return block.dataset.audienceDesignerInstance;
  instanceCount += 1;
  const id = `audience-designer-${instanceCount}`;
  block.dataset.audienceDesignerInstance = id;
  return id;
}

function renderLoading(block, source) {
  const loading = createElement('div', 'audience-designer-loading');
  loading.setAttribute('role', 'status');
  loading.textContent = DEFAULT_SETTINGS.loadingLabel;
  block.dataset.audienceDesignerState = 'loading';
  block.replaceChildren(source, loading);
  return loading;
}

function createObjectiveControl(config, instanceId) {
  const field = createElement('label', 'audience-designer-field');
  const label = createElement(
    'span',
    'audience-designer-field-label',
    config.settings.objectiveLabel,
  );
  const select = document.createElement('select');
  select.name = `${instanceId}-objective`;
  config.objectives.forEach((objective) => {
    select.append(new Option(objective.label, objective.id));
  });
  field.append(label, select);
  return { field, select };
}

function createOperatorControl(config, instanceId) {
  const fieldset = createElement('fieldset', 'audience-designer-operator');
  const legend = createElement('legend', '', config.settings.combineLabel);
  const choices = createElement('div', 'audience-designer-operator-options');
  const inputs = new Map();

  ['AND', 'OR'].forEach((operator) => {
    const label = createElement('label', 'audience-designer-operator-option');
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = `${instanceId}-operator`;
    input.value = operator;
    inputs.set(operator, input);
    label.append(input, createElement('span', '', operator));
    choices.append(label);
  });
  fieldset.append(legend, choices);
  return { fieldset, inputs };
}

function createCategoryGroup(category, signalInputs) {
  const fieldset = createElement('fieldset', 'audience-designer-category');
  const legend = createElement('legend', 'audience-designer-category-header');
  const identity = createElement('span', 'audience-designer-category-identity');
  const badge = createElement('span', 'audience-designer-category-badge', category.badge || category.id.slice(0, 2).toUpperCase());
  badge.setAttribute('aria-hidden', 'true');
  identity.append(badge, createElement('span', '', category.label));
  const count = createElement('span', 'audience-designer-category-count', '0 selected');
  legend.append(identity, count);

  const options = createElement('div', 'audience-designer-options');
  category.signals.forEach((signal) => {
    const label = createElement('label', 'audience-designer-option');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = signal.id;
    input.dataset.signalId = signal.id;
    label.append(input, createElement('span', '', signal.label));
    options.append(label);
    signalInputs.set(signal.id, input);
  });
  fieldset.append(legend, options);
  return { fieldset, count };
}

function createPreview(config, instanceId) {
  const preview = createElement('aside', 'audience-designer-preview');
  const titleId = `${instanceId}-preview-title`;
  preview.setAttribute('aria-labelledby', titleId);

  const previewHeader = createElement('div', 'audience-designer-preview-header');
  const previewEyebrow = createElement(
    'p',
    'audience-designer-preview-eyebrow',
    config.settings.previewEyebrow,
  );
  const previewCount = createElement('span', 'audience-designer-preview-count', '0 signals');
  const previewTitle = createElement('h2', 'audience-designer-preview-title', '');
  previewTitle.id = titleId;
  previewHeader.append(previewEyebrow, previewCount, previewTitle);

  const qualification = createElement(
    'section',
    'audience-designer-preview-qualification',
  );
  const qualificationTitle = createElement(
    'h3',
    'audience-designer-preview-label',
    config.settings.qualificationLabel,
  );
  qualificationTitle.id = `${instanceId}-qualification`;
  qualification.setAttribute('aria-labelledby', qualificationTitle.id);
  const signalList = createElement('ul', 'audience-designer-preview-list');
  const empty = createElement(
    'p',
    'audience-designer-preview-empty',
    config.settings.emptyPreview,
  );
  qualification.append(qualificationTitle, signalList, empty);

  const details = createElement('dl', 'audience-designer-preview-details');
  const detailValues = new Map();
  [
    ['activation', config.settings.activationLabel],
    ['kpi', config.settings.kpiLabel],
    ['audienceSize', config.settings.audienceSizeLabel],
  ].forEach(([key, label]) => {
    const detail = createElement('div', 'audience-designer-preview-detail');
    detail.append(
      createElement('dt', 'audience-designer-preview-detail-label', label),
      createElement('dd', 'audience-designer-preview-detail-value'),
    );
    detailValues.set(key, detail.querySelector('dd'));
    details.append(detail);
  });

  const copyButton = createElement(
    'button',
    'audience-designer-copy',
    config.settings.copyButtonLabel,
  );
  copyButton.type = 'button';
  const disclaimer = createElement(
    'p',
    'audience-designer-disclaimer',
    config.settings.disclaimer,
  );
  const copyStatus = createElement('p', 'audience-designer-copy-status');
  copyStatus.setAttribute('role', 'status');
  copyStatus.setAttribute('aria-live', 'polite');
  preview.append(previewHeader, qualification, details, copyButton, copyStatus, disclaimer);

  return {
    preview,
    previewCount,
    previewTitle,
    signalList,
    empty,
    detailValues,
    copyButton,
    copyStatus,
  };
}

function selectedSignals(config, selectedIds) {
  return config.signals.filter((signal) => selectedIds.has(signal.id));
}

function createCopyText(config, objective, signals, operator) {
  const { settings } = config;
  const heading = [
    settings.copyHeader,
    `${settings.clubLabel}: ${settings.clubName}`,
    `${settings.objectiveLabel}: ${objective.label}`,
    `${settings.audienceLabel}: ${objective.audienceTitle}`,
  ].join('\n');
  const qualification = [
    `${settings.qualificationLabel}:`,
    signals
      .map((signal) => signal.qualificationLabel)
      .join(`\n${operator}\n`),
  ].join('\n');
  const details = [
    objective.activation
      ? `${settings.activationLabel}: ${objective.activation}`
      : '',
    objective.kpi
      ? `${settings.kpiLabel}: ${objective.kpi}`
      : '',
    objective.audienceSize
      ? `${settings.audienceSizeLabel}: ${objective.audienceSize}`
      : '',
  ].filter(Boolean).join('\n');

  return [heading, qualification, details, settings.disclaimer]
    .filter(Boolean)
    .join('\n\n');
}

async function writeClipboard(text) {
  let clipboardError;
  if (navigator.clipboard?.writeText && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (error) {
      clipboardError = error;
    }
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  Object.assign(textarea.style, {
    position: 'fixed',
    left: '-9999px',
    top: '0',
    opacity: '0',
  });
  document.body.append(textarea);
  textarea.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } finally {
    textarea.remove();
  }
  if (!copied) {
    throw new Error('The clipboard write failed.', { cause: clipboardError });
  }
}

function updateCategoryCounts(config, signalInputs, categoryCounts, selectedIds) {
  config.categories.forEach((category) => {
    const count = category.signals.filter((signal) => selectedIds.has(signal.id)).length;
    const label = count === 1 ? '1 selected' : `${count} selected`;
    categoryCounts.get(category.id).textContent = label;
  });
  signalInputs.forEach((input, id) => {
    input.checked = selectedIds.has(id);
  });
}

function buildInteractiveInterface(block, source, config, runtime) {
  const { settings } = config;
  const instanceId = nextInstanceId(block);
  const state = {
    objectiveId: config.objectives[0].id,
    selectedIds: new Set(),
    operator: settings.defaultOperator,
    copying: false,
  };
  if (asBoolean(settings.autoLoadExample, false)) {
    state.selectedIds = new Set(config.objectives[0].defaultSignals);
  }

  const application = createElement('div', 'audience-designer-application');
  const toolbar = createElement('div', 'audience-designer-toolbar');
  const objectiveControl = createObjectiveControl(config, instanceId);
  const loadExample = createElement(
    'button',
    'audience-designer-load-example',
    settings.loadExampleLabel,
  );
  loadExample.type = 'button';
  const reset = createElement('button', 'audience-designer-reset', settings.resetLabel);
  reset.type = 'button';
  toolbar.append(objectiveControl.field, loadExample, reset);

  const workspace = createElement('div', 'audience-designer-workspace');
  const controls = createElement('div', 'audience-designer-controls');
  const signalInputs = new Map();
  const categoryCounts = new Map();
  config.categories.forEach((category) => {
    const group = createCategoryGroup(category, signalInputs);
    categoryCounts.set(category.id, group.count);
    controls.append(group.fieldset);
  });

  const operatorControl = createOperatorControl(config, instanceId);
  const controlFooter = createElement('div', 'audience-designer-control-footer');
  const selectionCount = createElement('span', 'audience-designer-selection-count', '');
  const selectionStatus = createElement('p', 'audience-designer-selection-status');
  selectionStatus.setAttribute('role', 'status');
  selectionStatus.setAttribute('aria-live', 'polite');
  controlFooter.append(operatorControl.fieldset, selectionCount);
  controls.append(controlFooter, selectionStatus);

  const previewRefs = createPreview(config, instanceId);
  workspace.append(controls, previewRefs.preview);
  application.append(toolbar, workspace);
  block.dataset.audienceDesignerState = 'ready';
  block.replaceChildren(source, application);

  const updateInterface = (announcement = '') => {
    const objective = config.objectives.find((item) => item.id === state.objectiveId)
      || config.objectives[0];
    const signals = selectedSignals(config, state.selectedIds);
    const signalCount = signals.length;
    objectiveControl.select.value = objective.id;
    operatorControl.inputs.forEach((input, operator) => {
      input.checked = operator === state.operator;
    });
    updateCategoryCounts(config, signalInputs, categoryCounts, state.selectedIds);

    const countLabel = `${signalCount} ${signalCount === 1 ? 'signal' : 'signals'}`;
    previewRefs.previewCount.textContent = countLabel;
    previewRefs.previewTitle.textContent = objective.audienceTitle;
    previewRefs.signalList.replaceChildren(...signals.map((signal) => {
      const item = createElement('li', 'audience-designer-preview-signal');
      const indicator = createElement('span', 'audience-designer-preview-indicator');
      indicator.setAttribute('aria-hidden', 'true');
      item.append(indicator, createElement('span', '', signal.label));
      return item;
    }));
    previewRefs.signalList.hidden = signalCount === 0;
    previewRefs.empty.hidden = signalCount > 0;
    previewRefs.detailValues.forEach((value, key) => {
      const content = objective[key] || '';
      value.textContent = content;
      value.parentElement.hidden = !content;
    });

    selectionCount.textContent = countLabel === '0 signals'
      ? '0 selected'
      : `${signalCount} selected`;
    previewRefs.copyButton.disabled = signalCount === 0 || state.copying;
    previewRefs.copyButton.textContent = settings.copyButtonLabel;
    previewRefs.copyStatus.textContent = '';
    selectionStatus.textContent = announcement
      || `Audience preview updated: ${countLabel} combined with ${state.operator}.`;
  };

  signalInputs.forEach((input, id) => {
    input.addEventListener('change', () => {
      if (input.checked) state.selectedIds.add(id);
      else state.selectedIds.delete(id);
      updateInterface();
    });
  });
  objectiveControl.select.addEventListener('change', () => {
    state.objectiveId = objectiveControl.select.value;
    updateInterface();
  });
  operatorControl.inputs.forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked) return;
      state.operator = input.value;
      updateInterface();
    });
  });
  loadExample.addEventListener('click', () => {
    const objective = config.objectives.find((item) => item.id === state.objectiveId);
    state.selectedIds = new Set(objective.defaultSignals);
    updateInterface('Example audience loaded.');
  });
  reset.addEventListener('click', () => {
    state.selectedIds.clear();
    state.operator = settings.defaultOperator;
    updateInterface('Audience selections cleared.');
  });
  previewRefs.copyButton.addEventListener('click', async () => {
    const objective = config.objectives.find((item) => item.id === state.objectiveId);
    const signals = selectedSignals(config, state.selectedIds);
    state.copying = true;
    previewRefs.copyButton.disabled = true;
    previewRefs.copyButton.setAttribute('aria-busy', 'true');
    try {
      await writeClipboard(createCopyText(config, objective, signals, state.operator));
      previewRefs.copyButton.textContent = settings.copiedButtonLabel;
      previewRefs.copyStatus.textContent = settings.copySuccess;
      runtime.copyTimer = window.setTimeout(() => {
        previewRefs.copyButton.textContent = settings.copyButtonLabel;
        runtime.copyTimer = null;
      }, 1800);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Audience Designer could not copy the brief.', error);
      previewRefs.copyStatus.textContent = settings.copyFailure;
    } finally {
      state.copying = false;
      previewRefs.copyButton.disabled = signals.length === 0;
      previewRefs.copyButton.removeAttribute('aria-busy');
    }
  });

  updateInterface();
}

function renderError(block, source, error) {
  // eslint-disable-next-line no-console
  console.error('Audience Designer failed to initialize.', error);
  const application = createElement('div', 'audience-designer-error');
  application.setAttribute('role', 'alert');
  application.append(
    createElement('h2', 'audience-designer-error-title', 'Audience Designer unavailable'),
    createElement('p', 'audience-designer-error-message', DEFAULT_SETTINGS.errorLabel),
  );
  const retry = createElement('button', 'audience-designer-retry', DEFAULT_SETTINGS.retryLabel);
  retry.type = 'button';
  // eslint-disable-next-line no-use-before-define
  retry.addEventListener('click', () => decorate(block));
  application.append(retry);
  block.dataset.audienceDesignerState = 'error';
  block.replaceChildren(source, application);
}

function prepareRuntime(block) {
  if (typeof block.audienceDesignerCleanup === 'function') {
    block.audienceDesignerCleanup();
  }

  const controller = new AbortController();
  const runtime = {
    controller,
    observer: null,
    copyTimer: null,
  };
  block.audienceDesignerCleanup = () => {
    controller.abort();
    runtime.observer?.disconnect();
    if (runtime.copyTimer) window.clearTimeout(runtime.copyTimer);
  };
  return runtime;
}

async function loadConfiguration(block, source, runtime) {
  if (!block.isConnected || runtime.controller.signal.aborted) return;
  try {
    const baseUrl = getConfigurationUrl(source);
    const tabRows = baseUrl.pathname.endsWith('.json')
      ? await Promise.all(
        SHEET_TABS.map((tab) => fetchSheet(baseUrl, tab, runtime.controller.signal)),
      )
      : await fetchHtmlConfiguration(baseUrl, runtime.controller.signal);
    if (!block.isConnected || runtime.controller.signal.aborted) return;
    const config = parseConfiguration(tabRows);
    buildInteractiveInterface(block, source, config, runtime);
  } catch (error) {
    if (error.name === 'AbortError' || runtime.controller.signal.aborted) return;
    renderError(block, source, error);
  }
}

export default function decorate(block) {
  const source = getAuthoredSource(block);
  const runtime = prepareRuntime(block);
  renderLoading(block, source);

  const load = () => {
    runtime.observer?.disconnect();
    loadConfiguration(block, source, runtime);
  };

  if ('IntersectionObserver' in window) {
    runtime.observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) load();
    }, { rootMargin: '250px' });
    runtime.observer.observe(block);
  } else {
    load();
  }
}

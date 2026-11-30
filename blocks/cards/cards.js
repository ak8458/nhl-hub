import { createOptimizedPicture } from '../../scripts/aem.js';

const HOME_CARD_ICONS = new Map([
  ['CAPABILITIES', '◫'],
  ['JOURNEYS', '▥'],
  ['GET STARTED', '✣'],
  ['DATA FOUNDATION', '▤'],
  ['ENABLEMENT', '◎'],
]);

function decorateHomeCardIcons(block) {
  if (!block.classList.contains('home-cards')) return;

  block.querySelectorAll('.cards-card-body > p:first-child').forEach((label) => {
    const labelText = label.textContent.trim();
    const glyph = HOME_CARD_ICONS.get(labelText.toUpperCase());
    if (!glyph) return;

    const icon = document.createElement('span');
    icon.className = 'home-card-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = glyph;

    const accessibleLabel = document.createElement('span');
    accessibleLabel.className = 'home-card-label';
    accessibleLabel.textContent = labelText;

    label.classList.add('home-card-icon-wrapper');
    label.replaceChildren(icon, accessibleLabel);
  });
}

export default function decorate(block) {
  /* change to ul, li */
  const ul = document.createElement('ul');
  [...block.children].forEach((row) => {
    const li = document.createElement('li');
    while (row.firstElementChild) li.append(row.firstElementChild);
    [...li.children].forEach((div) => {
      if (div.children.length === 1 && div.querySelector('picture')) div.className = 'cards-card-image';
      else div.className = 'cards-card-body';
    });
    ul.append(li);
  });
  ul.querySelectorAll('picture > img').forEach((img) => img.closest('picture').replaceWith(createOptimizedPicture(img.src, img.alt, false, [{ width: '750' }])));
  block.replaceChildren(ul);
  decorateHomeCardIcons(block);
}

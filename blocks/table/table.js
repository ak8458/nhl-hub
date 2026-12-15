function createCell(isHeader, sourceCell) {
  const cell = document.createElement(isHeader ? 'th' : 'td');
  if (isHeader) cell.scope = 'col';

  const align = sourceCell.getAttribute('data-align');
  const verticalAlign = sourceCell.getAttribute('data-valign');
  if (align) cell.style.textAlign = align;
  if (verticalAlign) cell.style.verticalAlign = verticalAlign;

  cell.append(...sourceCell.childNodes);
  return cell;
}

function getTableLabel(block) {
  const wrapper = block.parentElement;
  const previousSection = wrapper?.previousElementSibling;
  const headings = previousSection?.querySelectorAll('h1, h2, h3, h4, h5, h6');
  const heading = headings?.[headings.length - 1]?.textContent.trim();
  if (!heading) return 'Data table';
  return /table$/i.test(heading) ? heading : `${heading} table`;
}

export default function decorate(block) {
  if (block.firstElementChild?.tagName === 'TABLE') return;

  const rows = [...block.children];
  const hasHeader = !block.classList.contains('no-header');
  const table = document.createElement('table');
  const tbody = document.createElement('tbody');

  if (hasHeader) table.append(document.createElement('thead'));
  table.append(tbody);

  rows.forEach((sourceRow, rowIndex) => {
    const isHeaderRow = hasHeader && rowIndex === 0;
    const row = document.createElement('tr');
    [...sourceRow.children].forEach((sourceCell) => {
      row.append(createCell(isHeaderRow, sourceCell));
    });

    if (isHeaderRow) table.tHead.append(row);
    else tbody.append(row);
  });

  const label = getTableLabel(block);
  table.setAttribute('aria-label', label);
  block.setAttribute('aria-label', label);
  block.setAttribute('role', 'region');
  block.tabIndex = 0;
  block.replaceChildren(table);
}

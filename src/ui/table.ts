export function fillTable(table: HTMLTableElement, titles: readonly string[], rows: readonly (readonly (string | number)[])[]): void {
  table.replaceChildren();
  const heading = table.createTHead().insertRow();
  for (const title of titles) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = title;
    heading.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const value of row) line.insertCell().textContent = String(value);
  }
}

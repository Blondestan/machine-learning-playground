import type { Setting } from '../season';
import type { Words } from '../words';
import { find } from './dom';

const ROLL_MILLISECONDS = 650;

/** The parchment scroll that greets the visitor. It rolls away when they go outside. */
export class Scroll {
  private readonly dialog = find('#scroll', HTMLDialogElement);
  private rolling = 0;

  constructor(
    words: Words,
    { season, automatic, isAutomatic, time }: Setting,
    private readonly calm: boolean,
    private readonly onClose: () => void,
  ) {
    find('#scroll-intro', HTMLElement).textContent = words.intro;
    const begin = find('#begin', HTMLButtonElement);
    begin.textContent = words.begin;
    begin.addEventListener('click', () => this.close());
    find('.seasons a[data-to="auto"]', HTMLAnchorElement).textContent = `Auto (${automatic})`;
    find(`.seasons a[data-to="${isAutomatic ? 'auto' : season}"]`, HTMLAnchorElement).setAttribute('aria-current', 'page');
    if (time !== null) {
      // A chosen time stays while looking at the seasons.
      for (const link of document.querySelectorAll<HTMLAnchorElement>('.seasons a')) link.search += `&time=${time}`;
    }

    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    // Browsers may let Escape close a dialog at once, so everything that follows closing starts here.
    this.dialog.addEventListener('close', () => {
      window.clearTimeout(this.rolling);
      this.rolling = 0;
      this.dialog.classList.remove('unrolled');
      this.onClose();
    });
    this.dialog.addEventListener('click', (event) => {
      if (event.target === this.dialog) this.close();
    });
  }

  open(): void {
    if (this.dialog.open) return;
    this.dialog.showModal();
    // Reading the size first makes the browser animate from the rolled-up state.
    this.dialog.getBoundingClientRect();
    this.dialog.classList.add('unrolled');
  }

  private close(): void {
    if (this.rolling) return;
    this.dialog.classList.remove('unrolled');
    this.rolling = window.setTimeout(() => this.dialog.close(), this.calm ? 0 : ROLL_MILLISECONDS);
  }
}

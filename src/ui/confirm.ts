import { find } from './dom';

/** Asks before anything is saved. Closing the question in any other way than "yes" means no. */
export class Confirm {
  private readonly dialog = find('#confirm', HTMLDialogElement);
  private agreed = false;

  constructor() {
    for (const place of document.querySelectorAll('.privacy')) {
      place.append(find('#privacy-text', HTMLTemplateElement).content.cloneNode(true));
    }
    find('#confirm-yes', HTMLButtonElement).addEventListener('click', () => {
      this.agreed = true;
      this.dialog.close();
    });
    find('#confirm-no', HTMLButtonElement).addEventListener('click', () => this.dialog.close());
  }

  ask(question: string): Promise<boolean> {
    this.agreed = false;
    find('#confirm-question', HTMLElement).textContent = question;
    this.dialog.showModal();
    this.dialog.scrollTop = 0;
    return new Promise((resolve) => {
      this.dialog.addEventListener('close', () => resolve(this.agreed), { once: true });
    });
  }
}

import { FEWEST_PEOPLE, LESSONS, type Lesson, type Study, type View, viewOf } from './lessons/lessons';
import { LIMITS, type Limit, dayOf, isAllowed } from './limits';
import { FEWEST_EARLIER } from './ml/days';
import { findGroups } from './ml/groups';
import { learnLine } from './ml/regression';
import type { Setting } from './season';
import { exampleNumbers } from './store/example';
import type { Person } from './store/numbers';
import type { Known, Saved, Store } from './store/store';
import { Confirm } from './ui/confirm';
import { find } from './ui/dom';
import { Scroll } from './ui/scroll';
import { Stage } from './ui/stage';
import { fillTable } from './ui/table';
import { WORDS, type Words } from './words';

const SOURCES = ['visitors', 'example'] as const;
type Source = (typeof SOURCES)[number];

const LEARNING_STEPS = 60;
const LEARNING_MILLISECONDS = 55;
const ROUND_MILLISECONDS = 800;

const FAILURES = {
  limit: 'That is enough saving for today. You can still try numbers without saving them.',
  unreachable: 'The number could not be saved. It is shown here, but only for you.',
} as const;

/** Connects the lessons, the field, the panel and the store. */
export class Playground {
  private readonly words: Words;
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly stage: Stage;
  private readonly scroll: Scroll;
  private readonly confirm = new Confirm();
  private readonly result = find('#result', HTMLElement);
  private readonly notice = find('#notice', HTMLElement);
  private lesson: Lesson = 'crowd';
  private known: Known | null = null;
  /** Null until the visitor chooses, so the page can pick the more interesting numbers. */
  private source: Source | null = null;
  private myPerson: Person | null = null;
  private myWalk: { minutes: number } | null = null;
  /** Which of the visitor's own numbers the store already counts. */
  private readonly saved = { person: false, minutes: false };
  private strictness = 3.5;
  private groupCount = 3;
  private animation = 0;
  private view: View | null = null;

  constructor(
    setting: Setting,
    private readonly store: Store,
  ) {
    document.documentElement.dataset.season = setting.season;
    this.words = WORDS[setting.season];
    this.stage = new Stage(setting, this.calm, () => this.showReadout());
    this.scroll = new Scroll(this.words, setting, this.calm, () => find('#stage', HTMLElement).focus({ preventScroll: true }));
    find('#crowd-intro', HTMLElement).textContent =
      `Every ${this.words.dot} in the field is one person. Add yourself, and the lessons learn from your numbers too.`;
    find('#save-person', HTMLButtonElement).textContent = this.words.plant;
    this.listen();
  }

  async start(): Promise<void> {
    this.openLesson('crowd');
    this.scroll.open();
    const loaded = await this.store.load();
    // A save can finish before a slow first load, and then it knows more.
    this.known ??= loaded;
    if (this.store.isSetUp && !this.known) this.notice.textContent = 'The visitors’ numbers can’t be reached right now.';
    this.render();
  }

  private listen(): void {
    find('#open-scroll', HTMLButtonElement).addEventListener('click', () => this.scroll.open());
    const tabs = [...document.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => this.openLesson(LESSONS[index] ?? 'crowd'));
      tab.addEventListener('keydown', ({ key }) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
        if (step === undefined) return;
        const next = tabs.at((index + step) % tabs.length);
        next?.focus();
        next?.click();
      });
    });

    onClick('#save-person', () => this.addPerson(true));
    onClick('#try-person', () => this.addPerson(false));
    onClick('#save-walk', () => this.addMinutes(true));
    onClick('#try-walk', () => this.addMinutes(false));
    onClick('#learn-line', () => this.watchLine());
    onClick('#find-groups', () => this.watchGroups());
    onSlide('#strictness', (value) => {
      this.strictness = value;
      this.render();
    });
    onSlide('#group-count', (value) => {
      this.groupCount = value;
      this.render();
    });
    for (const source of SOURCES) {
      find(`input[name="source"][value="${source}"]`, HTMLInputElement).addEventListener('change', () => {
        this.source = source;
        this.render();
      });
    }
    find('#table-details', HTMLDetailsElement).addEventListener('toggle', () => this.showTable());
  }

  private openLesson(lesson: Lesson): void {
    this.lesson = lesson;
    this.notice.textContent = '';
    for (const part of document.querySelectorAll<HTMLElement>('#lesson [data-lesson]')) {
      part.classList.toggle('current', part.dataset.lesson === lesson);
    }
    for (const tab of document.querySelectorAll<HTMLElement>('[role="tab"]')) {
      const isOpen = tab.dataset.lesson === lesson;
      tab.setAttribute('aria-selected', String(isOpen));
      tab.tabIndex = isOpen ? 0 : -1;
    }
    find('#lesson', HTMLElement).setAttribute('aria-labelledby', `tab-${lesson}`);
    find('#lesson', HTMLElement).scrollTop = 0;
    this.render();
  }

  private shownSource(): Source {
    if (!this.known) return 'example';
    if (this.source) return this.source;
    const { people, walks, today } = this.known;
    const isEnough =
      this.lesson === 'days' ? walks.filter(({ day }) => day < today).length >= FEWEST_EARLIER : people.length >= FEWEST_PEOPLE;
    return isEnough ? 'visitors' : 'example';
  }

  private study(): Study {
    const source = this.shownSource();
    const today = this.known?.today ?? dayOf(new Date());
    const numbers = source === 'visitors' && this.known ? this.known : exampleNumbers(today);
    return {
      people: numbers.people,
      walks: numbers.walks,
      today,
      myPerson: this.myPerson,
      myMinutes: this.myWalk?.minutes ?? null,
      isMineIncluded: source === 'visitors' && (this.lesson === 'days' ? this.saved.minutes : this.saved.person),
      strictness: this.strictness,
      groupCount: this.groupCount,
      guess: null,
      round: null,
    };
  }

  /** Shows the lesson. Any running animation stops, because its numbers may be out of date. */
  private render(): void {
    window.clearTimeout(this.animation);
    this.result.removeAttribute('aria-live');
    this.showView(viewOf(this.lesson, this.study()));
    this.showSource();
    this.showTable();
  }

  private showView(view: View): void {
    this.view = view;
    this.stage.show(view.figure);
    this.result.textContent = view.result;
    this.showReadout();
  }

  private showReadout(): void {
    if (this.view) find('#readout', HTMLElement).textContent = this.view.readout(this.stage.spot);
  }

  private showSource(): void {
    const visitors = find('input[name="source"][value="visitors"]', HTMLInputElement);
    visitors.disabled = !this.known;
    const count = this.lesson === 'days' ? this.known?.walks.length : this.known?.people.length;
    find('#visitors-label', HTMLElement).textContent =
      count === undefined ? 'Visitors (not available right now)' : `Visitors (${count} so far)`;
    find(`input[name="source"][value="${this.shownSource()}"]`, HTMLInputElement).checked = true;
  }

  private showTable(): void {
    const table = find('#table', HTMLTableElement);
    if (!find('#table-details', HTMLDetailsElement).open) return;
    const { people, walks } = this.study();
    if (this.lesson === 'days') fillTable(table, ['Day', 'Minutes'], walks.map(({ day, minutes }) => [day, minutes]));
    else fillTable(table, ['Height in cm', 'Weight in kg'], people.map(({ height, weight }) => [height, weight]));
  }

  private async addPerson(isSaving: boolean): Promise<void> {
    const height = this.read('#height', 'Height', LIMITS.height);
    const weight = height === null ? null : this.read('#weight', 'Weight', LIMITS.weight);
    if (height === null || weight === null) return;
    if (isSaving && !(await this.isSure(`${height} cm and ${weight} kg`))) return;
    const person = { height, weight };
    this.myPerson = person;
    this.saved.person = false;
    this.render();
    const isSaved = isSaving && (await this.save('#save-person', person));
    // The visitor may have tried another number while this one was on its way.
    if (this.myPerson === person) this.saved.person = isSaved;
    this.render();
    this.revealResult();
  }

  private async addMinutes(isSaving: boolean): Promise<void> {
    const minutes = this.read('#minutes', 'Minutes', LIMITS.minutes);
    if (minutes === null) return;
    if (isSaving && !(await this.isSure(`${minutes} minutes for today`))) return;
    const walk = { minutes };
    this.myWalk = walk;
    this.saved.minutes = false;
    this.render();
    const isSaved = isSaving && (await this.save('#save-walk', walk));
    if (this.myWalk === walk) this.saved.minutes = isSaved;
    this.render();
    this.revealResult();
  }

  /** On a phone the result can lie below the visible part of the panel. */
  private revealResult(): void {
    this.result.scrollIntoView({ block: 'nearest' });
  }

  private read(selector: string, name: string, limit: Limit): number | null {
    const input = find(selector, HTMLInputElement);
    const value = input.value === '' ? NaN : Number(input.value);
    const isGood = isAllowed(value, limit);
    input.setAttribute('aria-invalid', String(!isGood));
    this.notice.textContent = isGood ? '' : `${name} must be a whole number from ${limit.min} to ${limit.max}.`;
    if (!isGood) input.focus();
    return isGood ? value : null;
  }

  private async isSure(numbers: string): Promise<boolean> {
    // Without a store nothing leaves the page, so there is nothing to ask.
    if (!this.store.isSetUp) return true;
    return this.confirm.ask(`This saves ${numbers} for everybody to see. You can’t delete it yourself later.`);
  }

  private async save(selector: string, entry: Person | { minutes: number }): Promise<boolean> {
    if (!this.store.isSetUp) {
      this.notice.textContent = 'Saving is not switched on yet. Your number is shown here, but only for you.';
      return false;
    }
    const button = find(selector, HTMLButtonElement);
    button.disabled = true;
    const outcome: Saved = await this.store.save(entry);
    button.disabled = false;
    if (!outcome.saved) {
      this.notice.textContent = FAILURES[outcome.reason];
      return false;
    }
    // The first load may have failed while the visitor was still deciding.
    this.notice.textContent = '';
    this.known = outcome.known;
    this.source = 'visitors';
    return true;
  }

  private watchLine(): void {
    const study = this.study();
    const lines = learnLine(study.people.map(({ height, weight }) => ({ x: height, y: weight })), LEARNING_STEPS);
    this.play(lines.length, LEARNING_MILLISECONDS, (step) => {
      const guess = lines[step] ?? null;
      const view = viewOf('line', { ...study, guess });
      return { ...view, result: `Step ${step} of ${LEARNING_STEPS}. ${view.result}` };
    });
  }

  private watchGroups(): void {
    const study = this.study();
    const { rounds } = findGroups(study.people.map(({ height, weight }) => ({ x: height, y: weight })), study.groupCount);
    this.play(rounds.length, ROUND_MILLISECONDS, (step) => {
      const round = rounds[step] ?? null;
      return {
        ...viewOf('groups', { ...study, round }),
        result: `Round ${step + 1}: ${round?.moved ?? 0} people changed group.`,
      };
    });
  }

  /** Shows the frames one after another, and then the finished lesson. */
  private play(count: number, milliseconds: number, frame: (step: number) => View): void {
    this.render();
    this.revealResult();
    if (this.calm || this.study().people.length < FEWEST_PEOPLE) return;
    // Only the end result is read out, not every step.
    this.result.setAttribute('aria-live', 'off');
    const start = performance.now();
    const next = (): void => {
      // Follows the clock, so a slow device skips steps instead of falling behind.
      const step = Math.floor((performance.now() - start) / milliseconds);
      if (step >= count) {
        this.render();
        return;
      }
      this.showView(frame(step));
      this.animation = window.setTimeout(next, milliseconds);
    };
    next();
  }
}

function onClick(selector: string, act: () => unknown): void {
  find(selector, HTMLButtonElement).addEventListener('click', () => void act());
}

function onSlide(selector: string, act: (value: number) => void): void {
  const slider = find(selector, HTMLInputElement);
  const shown = find(`${selector}-shown`, HTMLOutputElement);
  shown.textContent = slider.value;
  slider.addEventListener('input', () => {
    shown.textContent = slider.value;
    act(slider.valueAsNumber);
  });
}

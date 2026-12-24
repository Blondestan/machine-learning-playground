import { type Page, expect, test } from '@playwright/test';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const NUMBERS = '**/numbers';

const result = (page: Page) => page.locator('#result');
const notice = (page: Page) => page.locator('#notice');
const visitors = (page: Page) => page.getByRole('radio', { name: /Visitors/ });

async function goOutside(page: Page, search = ''): Promise<void> {
  await page.goto(`/${search}`);
  await page.locator('#begin').click();
  await expect(page.locator('#scroll')).toBeHidden();
}

async function openLesson(page: Page, name: string): Promise<void> {
  await page.getByRole('tab', { name }).click();
}

async function enterPerson(page: Page, height: string, weight: string): Promise<void> {
  await page.locator('#height').fill(height);
  await page.locator('#weight').fill(weight);
}

async function savePerson(page: Page): Promise<void> {
  await page.locator('#save-person').click();
  await page.getByRole('button', { name: 'Yes, save' }).click();
}

/** Collects script errors and blocked content, which must never happen. */
function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  return problems;
}

for (const season of SEASONS) {
  test(`shows every lesson in ${season}`, async ({ page }) => {
    const problems = watchForProblems(page);
    await goOutside(page, `?season=${season}`);
    await expect(page.locator('html')).toHaveAttribute('data-season', season);
    await expect(page.locator('html')).not.toHaveClass(/flat/);
    for (const [tab, heading] of [
      ['Line', 'Linear regression'],
      ['Outliers', 'Outliers'],
      ['Groups', 'Grouping'],
      ['Days', 'Anomaly detection'],
      ['You', 'Join the crowd'],
    ] as const) {
      await openLesson(page, tab);
      await expect(page.locator('#lesson h2:visible')).toHaveText(heading);
      await expect(result(page)).not.toBeEmpty();
    }
    expect(problems).toEqual([]);
  });
}

test('a saved number counts for the next visitor', async ({ page, browser }) => {
  await goOutside(page);
  await enterPerson(page, '181', '84');
  await savePerson(page);
  await expect(visitors(page)).toBeChecked();
  await expect(result(page)).toContainText('1 person so far. The middle one is 181 cm tall and weighs 84 kg.');
  await openLesson(page, 'Line');
  await expect(result(page)).toHaveText(/needs 7 more people/);

  const next = await browser.newPage();
  await goOutside(next);
  await expect(next.getByText('Visitors (1 so far)')).toBeVisible();
  await visitors(next).check();
  await next.getByText('See the numbers as a table').click();
  await expect(next.locator('#table tbody tr')).toHaveText(['18184']);
  await next.close();
});

test('trying a number sends nothing', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (request) => sent.push(request.method()));
  await goOutside(page);
  await enterPerson(page, '160', '200');
  await page.locator('#try-person').click();
  await openLesson(page, 'Outliers');
  await expect(result(page)).toContainText('Yours is one of the odd ones');
  await openLesson(page, 'Days');
  await page.locator('#minutes').fill('400');
  await page.locator('#try-walk').click();
  await expect(result(page)).toContainText('Your 400 minutes are an anomaly!');
  expect(sent).not.toContain('POST');
});

test('asks before saving, and saves nothing without a yes', async ({ page }) => {
  const sent: string[] = [];
  await page.route(NUMBERS, (route) => {
    if (route.request().method() === 'POST') sent.push(route.request().postData() ?? '');
    return route.fulfill({
      json: { today: '2026-12-24', people: [], walks: [['2026-12-24', 45]] },
      headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' },
    });
  });
  await goOutside(page);
  const question = page.getByRole('dialog', { name: 'Are you sure?' });

  await enterPerson(page, '181', '84');
  await page.locator('#save-person').click();
  await expect(question).toContainText('This saves 181 cm and 84 kg');
  await expect(question).toContainText('nothing shows whose they are');
  await page.getByRole('button', { name: 'Don’t save' }).click();
  await expect(question).toBeHidden();
  await page.locator('#save-person').click();
  await page.keyboard.press('Escape');
  await expect(question).toBeHidden();

  await openLesson(page, 'Days');
  await page.locator('#minutes').fill('45');
  await page.locator('#save-walk').click();
  await expect(question).toContainText('This saves 45 minutes for today');
  expect(sent).toEqual([]);
  await page.getByRole('button', { name: 'Yes, save' }).click();
  await expect(visitors(page)).toBeChecked();
  expect(sent).toEqual(['{"minutes":45}']);
});

test('explains wrong numbers and does not send them', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (request) => sent.push(request.method()));
  await goOutside(page);
  for (const [height, weight, message] of [
    ['', '70', 'Height must be a whole number from 120 to 220.'],
    ['999', '70', 'Height must be a whole number from 120 to 220.'],
    ['170', '70.5', 'Weight must be a whole number from 30 to 250.'],
  ] as const) {
    await enterPerson(page, height, weight);
    await page.locator('#save-person').click();
    await expect(notice(page)).toHaveText(message);
  }
  expect(sent).not.toContain('POST');
});

test('learns step by step and ends with the finished line', async ({ page }) => {
  await goOutside(page);
  await openLesson(page, 'Line');
  const finished = (await result(page).textContent()) ?? '';
  await page.locator('#learn-line').click();
  await expect(result(page)).toContainText(/^Step \d+ of 60/);
  await expect(result(page)).toHaveText(finished);
});

test('keeps to its time on a slow device', async ({ page }) => {
  await goOutside(page);
  await openLesson(page, 'Line');
  // Every step takes ten times as long as planned.
  await page.evaluate(() => {
    const setTimer = window.setTimeout.bind(window);
    window.setTimeout = ((act: () => void, wait = 0) => setTimer(act, wait * 10)) as typeof window.setTimeout;
  });
  const start = Date.now();
  await page.locator('#learn-line').click();
  await expect(result(page)).toContainText(/^Step/);
  await expect(result(page)).toContainText(/^Each extra/, { timeout: 40_000 });
  expect(Date.now() - start).toBeLessThan(25_000);
});

test('a new choice stops a running animation', async ({ page }) => {
  await goOutside(page);
  await openLesson(page, 'Groups');
  await page.locator('#find-groups').click();
  await expect(result(page)).toContainText('Round 1');
  await page.locator('#group-count').fill('2');
  await expect(result(page)).toContainText(/^The groups hold \d+ and \d+ people/);
  await page.waitForTimeout(1000);
  await expect(result(page)).toContainText('The groups hold');
});

test('results are read out again after an animation is cut short', async ({ page }) => {
  await goOutside(page);
  await openLesson(page, 'Line');
  await page.locator('#learn-line').click();
  await expect(result(page)).toHaveAttribute('aria-live', 'off');
  await openLesson(page, 'Groups');
  await expect(result(page)).not.toHaveAttribute('aria-live');
});

test('a slow save does not vouch for a number that was only tried', async ({ page }) => {
  let finish = (): void => undefined;
  const held = new Promise<void>((resolve) => (finish = resolve));
  const headers = { 'Access-Control-Allow-Origin': '*' };
  await page.route(NUMBERS, async (route) => {
    const isSave = route.request().method() === 'POST';
    if (isSave) await held;
    await route.fulfill({ json: { today: '2026-12-24', people: isSave ? [[180, 80]] : [], walks: [] }, headers });
  });
  await goOutside(page);
  await enterPerson(page, '180', '80');
  await savePerson(page);
  await enterPerson(page, '220', '250');
  await page.locator('#try-person').click();
  finish();
  await expect(result(page)).toContainText('1 person so far');
  // The tried number is still an extra one, so the field has to reach up to it.
  await expect(page.locator('#labels')).toContainText('250');
});

/** Answers saves at once, and lets the first load fail only when the test says so. */
async function holdFirstLoad(page: Page): Promise<() => Promise<void>> {
  // Otherwise the page itself gives up on the held load when the machine is slow.
  await page.addInitScript(() => (AbortSignal.timeout = () => new AbortController().signal));
  let fail = (): void => undefined;
  const held = new Promise<void>((resolve) => (fail = resolve));
  await page.route(NUMBERS, async (route) => {
    if (route.request().method() === 'GET') {
      await held;
      await route.abort();
      return;
    }
    await route.fulfill({
      json: { today: '2026-12-24', people: [[180, 80]], walks: [] },
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  });
  return async () => {
    const failed = page.waitForEvent('requestfailed');
    fail();
    await failed;
  };
}

test('a failed first load does not hide a number saved meanwhile', async ({ page }) => {
  const failFirstLoad = await holdFirstLoad(page);
  await goOutside(page);
  await enterPerson(page, '180', '80');
  await savePerson(page);
  await expect(visitors(page)).toBeChecked();
  await failFirstLoad();
  await expect(visitors(page)).toBeChecked();
  await expect(notice(page)).toBeEmpty();
});

test('a save that works clears an earlier failure', async ({ page }) => {
  const failFirstLoad = await holdFirstLoad(page);
  await goOutside(page);
  await enterPerson(page, '180', '80');
  await page.locator('#save-person').click();
  await failFirstLoad();
  await expect(notice(page)).toContainText('can’t be reached');
  await page.getByRole('button', { name: 'Yes, save' }).click();
  await expect(visitors(page)).toBeChecked();
  await expect(notice(page)).toBeEmpty();
});

test('walks with the arrow keys', async ({ page }) => {
  await goOutside(page);
  await openLesson(page, 'Line');
  await page.locator('#stage').focus();
  await expect(page.locator('#readout')).toContainText('At 175 cm');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#readout')).toContainText('At 180 cm');
});

test('keeps working when the store is down', async ({ page }) => {
  await page.route(NUMBERS, (route) => route.abort());
  await goOutside(page);
  await expect(notice(page)).toHaveText('The visitors’ numbers can’t be reached right now.');
  await expect(visitors(page)).toBeDisabled();
  await enterPerson(page, '170', '70');
  await savePerson(page);
  await expect(notice(page)).toHaveText('The number could not be saved. It is shown here, but only for you.');
  await openLesson(page, 'Groups');
  await expect(result(page)).toContainText('You belong to group');
});

test('says so when the day’s saves are used up', async ({ page }) => {
  await page.route(NUMBERS, (route) => (route.request().method() === 'GET' ? route.continue() : route.fulfill({ status: 429, json: {}, headers: { 'Access-Control-Allow-Origin': '*' } })));
  await goOutside(page);
  await enterPerson(page, '170', '70');
  await savePerson(page);
  await expect(notice(page)).toContainText('That is enough saving for today.');
});

test('a hostile answer from the store cannot run anything', async ({ page }) => {
  const hostile = '<img src=x onerror="document.title=1">';
  await page.route(NUMBERS, (route) =>
    route.fulfill({
      json: { today: '2026-12-24', people: [[hostile, 70], [170, 70], [1e9, 1]], walks: [[hostile, 5]] },
      headers: { 'Access-Control-Allow-Origin': '*' },
    }),
  );
  await goOutside(page);
  await visitors(page).check();
  await expect(result(page)).toContainText('1 person so far');
  await expect(page.locator('img')).toHaveCount(0);
  await expect(page).toHaveTitle('Machine learning playground');
});

test('the policy blocks other hosts and inline scripts', async ({ page }) => {
  await page.goto('/');
  const blocked = await page.evaluate(async () => {
    const script = document.createElement('script');
    script.textContent = 'document.title = "hacked"';
    document.head.append(script);
    return fetch('https://example.com/').then(() => false, () => true);
  });
  expect(blocked).toBe(true);
  await expect(page).toHaveTitle('Machine learning playground');
});

test('falls back to a flat chart without 3D', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await goOutside(page);
  await expect(page.locator('html')).toHaveClass(/flat/);
  await openLesson(page, 'Outliers');
  await expect(page.locator('#flat circle')).not.toHaveCount(0);
  await page.locator('#stage').hover({ position: { x: 200, y: 200 } });
  await expect(page.locator('#readout')).toContainText('usual distances from the line');
});

test('fits a phone without a tap flash or sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await goOutside(page);
  await enterPerson(page, '181', '84');
  await page.locator('#try-person').click();
  await expect(result(page)).toBeInViewport();
  await page.locator('#save-person').click();
  for (const name of ['Yes, save', 'Don’t save']) {
    await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  }
  await page.getByRole('button', { name: 'Don’t save' }).click();
  const { overflow, flash } = await page.evaluate(() => {
    const panel = document.querySelector('#lesson');
    return {
      overflow: Math.max(document.documentElement.scrollWidth - innerWidth, panel ? panel.scrollWidth - panel.clientWidth : 1),
      flash: getComputedStyle(document.querySelector('#save-person') ?? document.body).getPropertyValue('-webkit-tap-highlight-color'),
    };
  });
  expect(overflow).toBeLessThanOrEqual(0);
  expect(flash).toBe('rgba(0, 0, 0, 0)');
});

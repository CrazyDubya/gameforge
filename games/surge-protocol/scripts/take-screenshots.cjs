/**
 * Screenshots of the running app, using a real account on the local backend.
 *
 * Setup (from the repo root):
 *   .dev.vars needs JWT_SECRET (any local value)
 *   npm run db:migrate:local && npm run dev      # API on :8787
 *   cd frontend && npm run dev                   # UI on :3000
 *   node scripts/take-screenshots.cjs            # needs Playwright
 *
 * It resets the demo account (ghost@surge.test) in the LOCAL database, signs up
 * and plays a first delivery through the UI, loads scripts/screenshot-fixtures.sql,
 * then visits each page.
 * Each page must show its expected text; otherwise the script exits with 1.
 */

const { execFileSync } = require('child_process');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'screenshots');
const UI = process.env.FRONTEND_URL || 'http://localhost:3000';
const EMAIL = 'ghost@surge.test';
const PASSWORD = 'local-demo-only';
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const MOBILE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

const results = [];

function d1(...args) {
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'surge-protocol-db', '--local', ...args], {
    cwd: ROOT,
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, CI: '1' },
  });
}

/** Wait for the expected text, then save the page. */
async function shot(page, name, expected) {
  let ok = true;
  try {
    await page.getByText(expected).filter({ visible: true }).first().waitFor({ timeout: 10000 });
  } catch {
    ok = false;
  }
  // The Algorithm terminal scrolls itself into view; a full-page capture would
  // then draw the sticky header partway down the page.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600); // let transitions settle
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true });
  const extra = (await page.evaluate(() => document.documentElement.scrollWidth)) - page.viewportSize().width;
  if (extra > 0) ok = false;
  results.push({ name, ok });
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : extra > 0 ? `: ${extra}px too wide` : `: did not show ${expected}`}`);
}

/** Report failed API calls and page errors as they happen. */
function watch(page) {
  page.on('response', (r) => {
    if (r.status() >= 400 && new URL(r.url()).pathname.startsWith('/api/')) {
      console.log(`     HTTP ${r.status()} ${r.request().method()} ${new URL(r.url()).pathname}`);
    }
  });
  page.on('pageerror', (e) => console.log(`     page error: ${e.message}`));
}

async function login(browser, options) {
  const page = await (await browser.newContext(options)).newPage();
  page.setDefaultTimeout(10000);
  watch(page);
  await page.goto(`${UI}/login`);
  await page.fill('#email', EMAIL);
  await page.fill('#password', PASSWORD);
  await page.click('button[type=submit]');
  await page.waitForURL(`${UI}/`);
  return page;
}

async function signUp(browser) {
  const page = await (await browser.newContext(DESKTOP)).newPage();
  page.setDefaultTimeout(10000);
  watch(page);
  await page.goto(`${UI}/login`);
  await shot(page, 'app-login', 'Neural Link Authentication');
  await page.goto(`${UI}/register`);
  await shot(page, 'app-register', /confirm password/i);

  await page.fill('#email', EMAIL);
  await page.fill('#password', PASSWORD);
  await page.fill('#confirmPassword', PASSWORD);
  await page.click('button[type=submit]');
  await shot(page, 'app-character-select-empty', 'No Characters Found');

  await page.getByRole('button', { name: 'Create Character' }).click();
  await page.getByPlaceholder('Your registered identity').fill('Marcus Chen');
  await page.getByPlaceholder('What they call you on the street').fill('Ghost');
  await page.getByPlaceholder('your_handle').fill('gh ost');
  await page.getByLabel('Sex').selectOption('MALE');
  await page.getByLabel('Age').fill('27');
  await page.getByRole('button', { name: 'Next' }).click();
  await shot(page, 'app-character-create-1-identity-error', 'Use 3 to 20 letters');
  await page.getByPlaceholder('your_handle').fill('ghost');
  await shot(page, 'app-character-create-1-identity', 'Who are you in the eyes');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: /^Runner/ }).click();
  await shot(page, 'app-character-create-2-attributes', 'Points Remaining');
  await page.getByRole('button', { name: 'Next' }).click();
  await shot(page, 'app-character-create-3-confirm', 'Review your character');
  await page.getByRole('button', { name: 'Create Character' }).click();
  await shot(page, 'app-dashboard-new-courier', 'Today only');

  await firstDelivery(page);
  d1('--file', path.join('scripts', 'screenshot-fixtures.sql'));

  await page.goto(`${UI}/select-character`);
  await shot(page, 'app-character-select', '@ghost');
  await page.context().close();
}

/** Accept a mission, do every step, and get paid. */
async function firstDelivery(page) {
  await page.getByRole('link', { name: /missions/i }).first().click();
  await page
    .locator('div', { has: page.getByRole('heading', { name: 'Medical Run to Hollows Clinic' }) })
    .filter({ has: page.getByRole('button', { name: 'Accept' }) })
    .last()
    .getByRole('button', { name: 'Accept' })
    .click();
  await page.getByText('Mission Active').waitFor();
  await page.getByRole('button', { name: 'Do it' }).click();
  await page.getByRole('button', { name: 'Attempt' }).waitFor();
  await shot(page, 'app-mission-active', /% chance/);

  // A failed check can be tried again, so keep going until every step is done
  const collect = page.getByRole('button', { name: 'Collect Payment' });
  const next = page.getByRole('button', { name: /^(Do it|Go|Attempt)$/ });
  for (let i = 0; i < 30 && !(await collect.isVisible()); i++) {
    await next.or(collect).first().waitFor();
    if (await collect.isVisible()) break;
    await Promise.all([page.waitForResponse(/\/action$/), next.click()]);
    await page.waitForTimeout(100);
  }
  await shot(page, 'app-mission-ready', 'Collect Payment');
  await collect.click();
  await shot(page, 'app-mission-paid', 'Delivered');
}

async function desktop(browser) {
  const page = await login(browser, DESKTOP);
  const tab = (name) => page.locator('main, #app').getByRole('button', { name }).first().click();

  await shot(page, 'app-dashboard', 'Today only');
  await page.goto(`${UI}/missions`);
  await shot(page, 'app-missions', /more min$/); // the weather
  await page.goto(`${UI}/character`);
  await shot(page, 'app-character', 'Being harder to hit');
  await tab(/^skills/i);
  await page.getByRole('button', { name: 'Train Hacking' }).click();
  await page.getByText('Hacking went up').waitFor();
  await shot(page, 'app-character-skills', '1 skill point to spend.');
  await tab(/^track/i);
  await shot(page, 'app-character-track', 'Speed is survival');
  await page.getByRole('button', { name: 'Choose Sentinel' }).click();
  await page.getByRole('button', { name: 'Yes, for good' }).click();
  await shot(page, 'app-character-track-chosen', 'Bulwark');
  await tab(/^augment/i);
  await shot(page, 'app-character-augmentations', /augment/i);
  await tab(/^factions/i);
  await shot(page, 'app-character-factions', "Courier's Union");
  await page.goto(`${UI}/inventory`);
  await shot(page, 'app-inventory', 'Lockpick Set');
  await page.goto(`${UI}/factions`);
  await shot(page, 'app-factions', 'Shadow Circuit');
  await page.goto(`${UI}/factions/fact-union`);
  await shot(page, 'app-faction-detail', 'Trusted Couriers');
  await page.goto(`${UI}/factions/fact-saints`);
  await shot(page, 'app-faction-join', /^Join Digital Saints/);
  await page.goto(`${UI}/algorithm`);
  await shot(page, 'app-algorithm', /Both are data/);
  await tab(/archive/i);
  await shot(page, 'app-algorithm-history', /Forty-one deliveries/);
  // "Live" needs the WebSocket, so this also checks the connection
  await page.goto(`${UI}/war`);
  await page.getByText('The Dispatch War').first().waitFor();
  await shot(page, 'app-war-theater', /^Live$/);
  await page.getByRole('button', { name: 'Go' }).first().click(); // supplies: no roll
  await shot(page, 'app-war-operation', /^Ready in/);
  await page.goto(`${UI}/market`);
  await shot(page, 'app-market', 'Courier Helmet');
  await page.getByRole('button', { name: 'One more' }).first().click();
  await page.getByRole('button', { name: /^Buy 2/ }).click();
  await page.getByText(/^Bought 2×/).waitFor();
  await page.getByRole('button', { name: /^The Quiet Crate/ }).click();
  await page.getByRole('button', { name: /^Haggle/ }).click();
  await shot(page, 'app-market-black', /^(You haggled|Your haggling)/);
  await page.goto(`${UI}/market/sell`);
  await shot(page, 'app-market-sell', 'Kestrel');
  await page.goto(`${UI}/market/ledger`);
  await shot(page, 'app-market-ledger', 'Ambulance');
  await page.context().close();
}

/** The first story, and the race with Jin up to the roll. */
async function people(page) {
  const answer = async (text) => {
    await Promise.all([page.waitForResponse(/\/say$/), page.getByRole('button', { name: text }).click()]);
  };
  await page.goto(`${UI}/people/chen`);
  await shot(page, 'app-people-talk', 'Tell me about the job.');
  await answer('I just need work.');
  await page.getByText('New story: First Run').waitFor();
  d1('--command', "UPDATE characters SET total_deliveries = total_deliveries + 1 WHERE handle = 'ghost'");
  await page.getByRole('link', { name: '← People' }).click();
  await page.goto(`${UI}/people`);
  await shot(page, 'app-people', 'Wants to talk');
  await page.getByRole('link', { name: 'Talk to Dispatcher Chen' }).click();
  await page.getByText(/^Story finished: First Run/).waitFor();
  await page.goto(`${UI}/people/jin`);
  await answer(/^We'll see about that/);
  await shot(page, 'app-people-check', /^Driving \d+%$/);

  const phone = await login(page.context().browser(), MOBILE);
  await phone.goto(`${UI}/people/jin`);
  await shot(phone, 'mobile-people-talk', /^Driving \d+%$/);
  await phone.goto(`${UI}/people`);
  await shot(phone, 'mobile-people', 'Fresh Meat');
  await phone.context().close();

  await answer(/^Open the throttle/);
  await shot(page, 'app-people-roll', /^Driving: \d+ against 4/);
}

/** Sign a contract, borrow, and end up late. */
async function deals(page) {
  await page.goto(`${UI}/missions`);
  await page.getByRole('link', { name: /^Contracts/ }).click();
  await page.getByRole('button', { name: 'Sign Picket Line' }).click();
  await page.getByText(/^Signed “Picket Line”/).waitFor();
  await shot(page, 'app-contracts', '0 / 6');
  await page.getByRole('link', { name: '← Mission board' }).click();
  await shot(page, 'app-missions-contract', 'Breaks your contract “Picket Line”.');

  await page.goto(`${UI}/market/loans`);
  await page.getByLabel('How much to borrow from Stripes Credit').fill('400');
  await page.getByText('You pay back ¥500.').waitFor();
  await page.getByRole('button', { name: 'Borrow from Stripes Credit' }).click();
  await shot(page, 'app-market-loans', 'You owe Stripes Credit ¥500');
  d1('--command', "UPDATE courier_loans SET taken_on = date('now', '-6 days'), due_on = date('now', '-2 days')");
  await page.reload();
  await shot(page, 'app-market-loans-late', 'Face the Tiger collectors');

  const phone = await login(page.context().browser(), MOBILE);
  await phone.goto(`${UI}/missions/contracts`);
  await shot(phone, 'mobile-contracts', '0 / 6');
  await phone.goto(`${UI}/market/loans`);
  await shot(phone, 'mobile-market-loans', 'Face the Tiger collectors');
  await phone.context().close();

  // Pay it off, so the rest of the run is not about debts
  await page.getByRole('button', { name: 'Pay it off' }).click();
  await page.getByText('Stripes Credit is paid back.').waitFor();
}

/** Buy two drones, send one away, and take the other along. */
async function drones(page) {
  await page.goto(`${UI}/inventory`);
  await page.getByRole('button', { name: 'Drones' }).click();
  await shot(page, 'app-drones-shop', 'You have 0 of 2.');
  for (const model of ['Magpie', 'Pelican']) {
    await page.getByRole('button', { name: `Buy ${model}` }).click();
    await page.getByText(`The ${model} is yours`).waitFor();
  }
  await page.getByRole('button', { name: 'Send Pelican to Omnideliver overflow' }).click();
  await page.getByText('Pelican is off').waitFor();
  await page.getByRole('button', { name: 'Take Magpie along' }).click();
  await shot(page, 'app-drones', 'With you');

  await page.goto(`${UI}/missions`);
  await page.getByRole('button', { name: 'Accept' }).last().click();
  await shot(page, 'app-mission-drone', /^Magpie is with you/);
  d1('--command', "DELETE FROM character_missions WHERE status = 'IN_PROGRESS'; UPDATE courier_errands SET back_at = '2026-01-01T00:00:00.000Z'");

  const phone = await login(page.context().browser(), MOBILE);
  await phone.goto(`${UI}/inventory/drones`);
  await shot(phone, 'mobile-drones', /^Back$/);
  await phone.context().close();

  await page.goto(`${UI}/inventory/drones`);
  await page.getByRole('button', { name: 'Collect from Pelican' }).click();
  await page.getByText(/^Omnideliver overflow: \+/).waitFor();
}

/** Take a daily job, then look at the record of two busy weeks. */
async function days(page) {
  await page.goto(`${UI}/missions`);
  await page.getByText('Today only').first().waitFor();
  await page.getByRole('button', { name: 'Details' }).first().click();
  await shot(page, 'app-mission-daily', /^This job is only there today/);

  // The API only gives one day of history, so make up the rest
  d1('--command', `
    WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 40)
    INSERT INTO character_missions (id, character_id, mission_definition_id, status, accepted_at, completed_at, completion_rating, final_pay, rating_change, current_state)
    SELECT 'shot-' || i, c.id, CASE i % 3 WHEN 0 THEN 'msn-noodles' WHEN 1 THEN 'msn-clinic' ELSE 'msn-checkpoint' END,
      CASE WHEN i % 7 = 0 THEN 'FAILED' ELSE 'COMPLETED' END, datetime('now', '-' || (i * i % 13) || ' days'),
      strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-' || (i * i % 13) || ' days'), CASE WHEN i % 7 = 0 THEN 'F' ELSE 'A' END,
      CASE WHEN i % 7 = 0 THEN 0 ELSE 90 + i * 3 END, CASE WHEN i % 7 = 0 THEN -0.05 ELSE 0.03 END,
      json_object('weather', CASE i % 5 WHEN 0 THEN 'RAIN' WHEN 1 THEN 'STORM' WHEN 2 THEN 'FOG' ELSE 'CLEAR' END)
    FROM n, characters c WHERE c.handle = 'ghost';
    INSERT INTO financial_transactions (id, character_id, occurred_at, transaction_type, amount, is_income, balance_after)
    SELECT 'shot-' || id, character_id, completed_at, 'DELIVERY_PAYMENT', final_pay, 1, 1000
    FROM character_missions WHERE id LIKE 'shot-%' AND final_pay > 0`);
  await page.goto(`${UI}/achievements/record`);
  await shot(page, 'app-record', 'Deliveries per day');
  await page.getByRole('button', { name: 'Money in', exact: true }).click();
  await page.getByText(/^Show as a table$/).click();
  await page.getByRole('button', { name: /, Money in: ¥[1-9]/ }).first().focus();
  await shot(page, 'app-record-money', 'Money in per day');
}

/** Change settings here and see them on the phone; change the password and back. */
async function settings(page) {
  await page.goto(`${UI}/settings`);
  await page.getByText(EMAIL).waitFor();
  await page.getByLabel('Your name').fill('Marcus');
  await page.getByRole('button', { name: 'Save name' }).click();
  await page.getByText('Hello, Marcus.').waitFor();
  const next = `${PASSWORD}-2`;
  for (const [from, to] of [[PASSWORD, next], [next, PASSWORD]]) {
    await page.getByLabel('Current password').fill(from);
    await page.getByLabel(/^New password/).fill(to);
    await Promise.all([page.waitForResponse(/\/password$/), page.getByRole('button', { name: 'Change password' }).click()]);
    await page.getByLabel('Current password').and(page.locator('[value=""], :placeholder-shown, :invalid')).waitFor();
  }
  await shot(page, 'app-settings', 'Messages stay for');

  await Promise.all([page.waitForResponse(/\/settings$/), page.getByLabel(/^Worn Chrome/).check()]);
  await Promise.all([page.waitForResponse(/\/settings$/), page.getByLabel('Large', { exact: true }).check()]);
  const phone = await login(page.context().browser(), MOBILE);
  await phone.locator('html[data-theme="worn-chrome"][data-text-size="large"]').waitFor();
  await phone.goto(`${UI}/settings`);
  await shot(phone, 'mobile-settings', EMAIL);
  await phone.goto(`${UI}/achievements/record`);
  await shot(phone, 'mobile-record', 'Deliveries per day');
  await phone.goto(`${UI}/missions`);
  await shot(phone, 'mobile-missions-large-text', /more min$/);
  await phone.goto(`${UI}/settings`);
  await phone.getByRole('button', { name: 'Sign out', exact: true }).click();
  await phone.waitForURL(`${UI}/login`);
  await phone.context().close();
  await Promise.all([page.waitForResponse(/\/settings$/), page.getByLabel(/^Neon Decay/).check()]);
  await Promise.all([page.waitForResponse(/\/settings$/), page.getByLabel('Normal', { exact: true }).check()]);
}

/** The balance report, for an operator with a city full of couriers. */
async function balance(page) {
  d1('--command', `
    UPDATE users SET role = 'ADMIN' WHERE email = '${EMAIL}';
    UPDATE character_missions SET current_state = json_set(COALESCE(current_state, '{}'), '$.tier', 1 + length(id) % 3) WHERE id LIKE 'shot-%';
    UPDATE combat_instances SET turn_order = '{"tier":3}' WHERE id LIKE 'shot-%';
    WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 240)
    INSERT INTO mission_log (id, mission_instance_id, event_type, event_data)
    SELECT 'shot-log-' || i, 'shot-' || (1 + i % 40), 'ACTION', json_object('action', json_object('actionType', 'SKILL_CHECK'), 'result', json_object('details',
      json_object('skill', CASE i % 5 WHEN 0 THEN 'DRIVING' WHEN 1 THEN 'STEALTH' WHEN 2 THEN 'HACKING' WHEN 3 THEN 'STREETWISE' ELSE 'OBSERVATION' END,
        'difficulty', 5 + i % 3, 'totalBonus', i % 2, 'checkpointCompleted', json(CASE WHEN i * 7 % 10 < 6 THEN 'true' ELSE 'false' END),
        'cargoDamage', CASE WHEN i * 7 % 10 < 6 THEN 0 ELSE 10 END)))
    FROM n`);
  await page.goto(`${UI}/settings`);
  await page.getByRole('link', { name: 'Balance report' }).click();
  await shot(page, 'app-balance', 'Skill checks passed');
  const phone = await login(page.context().browser(), MOBILE);
  await phone.goto(`${UI}/balance`);
  await shot(phone, 'mobile-balance', 'Skill checks passed');
  await phone.context().close();
}

/** One fight: started on the desktop, picked up on the phone, finished on the desktop. */
async function combat(browser) {
  const page = await login(browser, DESKTOP);
  await page.goto(`${UI}/achievements`);
  await page.getByRole('button', { name: 'Claim First Drop' }).click();
  await page.getByText('First Drop: +10 XP').waitFor();
  await shot(page, 'app-achievements', '✓ Claimed');
  await page.getByRole('link', { name: 'Rankings', exact: true }).click();
  await shot(page, 'app-achievements-rankings', 'ghost (you)');
  await people(page);
  await deals(page);
  await drones(page);
  await days(page);
  await settings(page);
  await balance(page);
  await page.goto(`${UI}/combat`);
  await shot(page, 'app-combat', 'Stripes on Chrome Row');
  await page.getByRole('button', { name: 'Fight', exact: true }).first().click();
  const attack = page.getByRole('button', { name: /^Attack/ });
  const enabled = attack.and(page.locator(':enabled'));
  await attack.first().waitFor();
  await Promise.all([
    page.waitForResponse(/\/turn$/),
    page.getByRole('button', { name: /^Move to/ }).last().click(),
  ]);
  if (await enabled.count()) {
    await Promise.all([page.waitForResponse(/\/turn$/), enabled.first().click()]);
  }
  await shot(page, 'app-combat-fight', /^Round/);

  const phone = await login(browser, MOBILE);
  await phone.goto(`${UI}/combat`);
  await shot(phone, 'mobile-combat-fight', /^Round/);
  await phone.context().close();

  await page.reload();
  const over = page.getByRole('button', { name: 'Continue' });
  const end = page.getByRole('button', { name: 'End turn' });
  for (let i = 0; i < 40; i++) {
    await over.or(end).first().waitFor();
    if (await over.isVisible()) break;
    const button = (await enabled.count()) ? enabled.first() : end;
    await Promise.all([page.waitForResponse(/\/turn$/), button.click()]);
    await page.waitForTimeout(100);
  }
  await shot(page, 'app-combat-result', /^You (won|went down)$/);
  await over.click();
  await page.getByRole('heading', { name: 'Loadout' }).waitFor();
  await page.context().close();
}

async function mobile(browser) {
  const page = await login(browser, MOBILE);
  await shot(page, 'mobile-dashboard', 'Today only');
  await page.goto(`${UI}/missions`);
  await shot(page, 'mobile-missions', /more min$/);
  await page.goto(`${UI}/character`);
  await shot(page, 'mobile-character', 'Velocity');
  await page.goto(`${UI}/factions/fact-union`);
  await shot(page, 'mobile-faction-detail', 'Trusted Couriers');
  await page.goto(`${UI}/war`);
  await shot(page, 'mobile-war-theater', /^Live$/);
  await page.goto(`${UI}/combat`);
  await shot(page, 'mobile-combat', 'Stripes on Chrome Row');
  await page.goto(`${UI}/market`);
  await shot(page, 'mobile-market', 'Courier Helmet');
  await page.goto(`${UI}/achievements`);
  await shot(page, 'mobile-achievements', 'First Drop');
  await page.context().close();
}

(async () => {
  d1('--command', `DELETE FROM characters WHERE handle = 'ghost'; DELETE FROM users WHERE email = '${EMAIL}'`);
  const browser = await chromium.launch();
  try {
    await signUp(browser);
    await Promise.all([desktop(browser), mobile(browser)]);
    await combat(browser);
  } finally {
    await browser.close();
  }
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} of ${results.length} pages showed the expected content`);
  if (failed.length) process.exitCode = 1;
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

#!/usr/bin/env node
/**
 * Step-by-step end-to-end test of the booking flow + confirmation emails.
 *
 * Prerequisites (see README "Testing"):
 *   1. node scripts/mock-brevo.mjs                         (captures emails)
 *   2. BREVO_API_KEY=test BREVO_API_URL=http://localhost:4010/v3/smtp/email BOOKING_RATE_LIMIT=100 npm run dev
 *   3. node scripts/e2e-booking.mjs [baseUrl] [outDir]
 *
 * Uses Playwright (installed globally or as a dev dependency).
 */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const OUT = path.resolve(process.argv[3] || 'e2e-results');
const MOCK = process.env.MOCK_BREVO_URL || 'http://localhost:4010';
mkdirSync(OUT, { recursive: true });

const results = [];
let shot = 0;
function record(step, ok, detail = '', screenshot = null) {
  results.push({ step, ok, detail, screenshot });
  console.log(`${ok ? '✅' : '❌'} ${step}${detail ? ` — ${detail}` : ''}`);
}
async function snap(page, name, opts = {}) {
  shot += 1;
  const file = `${String(shot).padStart(2, '0')}-${name}.png`;
  await page.screenshot({ path: path.join(OUT, file), ...opts });
  return file;
}
async function emails() {
  const res = await fetch(`${MOCK}/emails`);
  return res.json();
}
async function check(step, fn) {
  try {
    const out = await fn();
    record(step, true, out?.detail ?? '', out?.screenshot ?? null);
    return out;
  } catch (err) {
    record(step, false, err.message.split('\n')[0]);
    return null;
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('pageerror', (e) => consoleErrors.push(e.message));

const emailsBefore = (await emails()).length;
const customerEmail = `e2e+${Date.now()}@example.com`;
let chosen = {};

// ------------------------------------------------------------------ 1. Home
await check('1. Home page loads with no phone number and a Book Now button', async () => {
  await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { level: 1 }).waitFor();
  await page.waitForTimeout(1500); // hydration
  const html = await page.content();
  assert(!/774|tel:\+1|sms:/.test(html), 'phone number found on page');
  assert(await page.getByRole('button', { name: 'Book Now' }).first().isVisible(), 'no Book Now button');
  return { screenshot: await snap(page, 'home') };
});

// ------------------------------------------------------------------ 2. Chat → booking
await check('2. Chatbot opens from "Chat with us" and links to fast booking', async () => {
  await page.getByRole('button', { name: /chat with us/i }).first().click();
  const chat = page.locator('[class*=chatWindow]');
  await chat.getByRole('button', { name: /book online in 60 seconds/i }).waitFor({ timeout: 5000 });
  const file = await snap(page, 'chat-open');
  await chat.getByRole('button', { name: /book online in 60 seconds/i }).click();
  await page.getByRole('dialog', { name: /book your mobile detail/i }).waitFor({ timeout: 5000 });
  return { detail: 'modal opened from chat', screenshot: file };
});
const dialog = page.getByRole('dialog', { name: /book your mobile detail/i });

// ------------------------------------------------------------------ 3. Service (no ZIP up front)
await check('3. Step 1 has no ZIP field; vehicle, package and extra selected', async () => {
  assert((await dialog.getByLabel(/zip/i).count()) === 0, 'ZIP field still on step 1');
  await dialog.getByRole('radio', { name: /Mid-Size SUV/ }).click();
  await dialog.getByRole('tab', { name: 'Exterior' }).click();
  await dialog.getByRole('radio', { name: /Premium Exterior Detail/ }).click();
  await dialog.getByRole('button', { name: /add extras/i }).click();
  await dialog.getByRole('button', { name: /Spray Wax/ }).click();
  const total = await dialog.locator('footer strong').textContent();
  return { detail: `total shown ${total}`, screenshot: await snap(page, 'step1-service') };
});

// ------------------------------------------------------------------ 4. Time
await check('4. Real availability loads and the earliest time is pre-selected', async () => {
  await dialog.getByRole('button', { name: /^continue$/i }).click();
  const continueBtn = dialog.getByRole('button', { name: /^continue ·/i });
  await continueBtn.waitFor({ timeout: 8000 });
  assert(await continueBtn.isEnabled(), 'continue not enabled — nothing pre-selected');
  // pick the second open day and its last slot to exercise the picker
  const days = dialog.getByRole('radiogroup', { name: 'Day' }).getByRole('radio');
  const open = [];
  for (let i = 0; i < (await days.count()); i++) if (await days.nth(i).isEnabled()) open.push(i);
  await days.nth(open[1] ?? open[0]).click();
  await dialog.locator('button[aria-pressed]').last().click();
  chosen.label = await continueBtn.textContent();
  return { detail: chosen.label, screenshot: await snap(page, 'step2-time') };
});

// ------------------------------------------------------------------ 5. Out of area (optional ZIP at the end)
await check('5. Optional ZIP: a New York ZIP (10001) shows a clear warning', async () => {
  await dialog.getByRole('button', { name: /^continue ·/i }).click();
  await dialog.getByLabel(/^name/i).fill('Taylor E2E');
  await dialog.getByLabel(/^email/i).fill(customerEmail);
  await dialog.getByLabel(/^address/i).fill('500 Bellevue Way NE, Bellevue');
  await dialog.getByLabel(/^zip/i).fill('10001');
  await dialog.getByText(/only detail cars in the Greater Seattle area/i).first().waitFor({ timeout: 3000 });
  return { screenshot: await snap(page, 'zip-new-york') };
});

// ------------------------------------------------------------------ 6. Details
await check('6. Mobile number is required; contact details and submit', async () => {
  await dialog.getByLabel(/^zip/i).fill('98004');
  await dialog.getByRole('button', { name: /^book$/i }).click();
  await dialog.getByText(/enter your mobile number/i).waitFor({ timeout: 3000 });
  await dialog.getByLabel(/^mobile number/i).fill('(206) 555-0142');
  const file = await snap(page, 'step3-details');
  await dialog.getByRole('button', { name: /^book$/i }).click();
  await dialog.getByText(/we sent a link/i).waitFor({ timeout: 15000 });
  const code = (await dialog.getByText(/Booking #ESM-/).textContent())?.replace('Booking #', '');
  chosen.code = code;
  return { detail: `booking ${code}`, screenshot: file };
});
await check('7. Success screen asks the customer to confirm by email', async () => {
  assert(chosen.code, 'booking was not completed');
  return { screenshot: await snap(page, 'step4-done') };
});

// ------------------------------------------------------------------ 8. Emails
let confirmLink = null;
await check('8. Confirmation-request email sent to the customer (with link, no phone)', async () => {
  const all = (await emails()).slice(emailsBefore);
  const mail = all.find((m) => m.to.some((t) => t.email === customerEmail));
  assert(mail, 'no email to customer');
  assert(/confirm your detailing appointment/i.test(mail.subject), `unexpected subject: ${mail.subject}`);
  assert(!/774|tel:/.test(mail.html), 'phone number in email');
  confirmLink = mail.html.match(/https?:\/\/[^"'\s<]+\/booking\/confirm\?token=[\w-]+/)?.[0];
  assert(confirmLink, 'no confirmation link in email');
  assert(mail.html.includes(chosen.code), 'booking code missing in email');
  const p2 = await ctx.newPage();
  await p2.setViewportSize({ width: 680, height: 900 });
  await p2.setContent(mail.html);
  const file = `${String(++shot).padStart(2, '0')}-email-confirm-request.png`;
  await p2.screenshot({ path: path.join(OUT, file), fullPage: true });
  await p2.setViewportSize({ width: 375, height: 800 });
  await p2.screenshot({ path: path.join(OUT, `${String(++shot).padStart(2, '0')}-email-confirm-request-mobile.png`), fullPage: true });
  await p2.close();
  return { detail: mail.subject, screenshot: file };
});
await check('9. Team notification email sent (reply-to = customer)', async () => {
  const all = (await emails()).slice(emailsBefore);
  const mail = all.find((m) => /awaiting email confirmation/i.test(m.subject) && m.replyTo?.email === customerEmail);
  assert(mail, 'no company notification');
  return { detail: mail.subject };
});

// ------------------------------------------------------------------ 10. Confirm
await check('10. Customer opens the link and confirms', async () => {
  assert(confirmLink, 'no link');
  await page.goto(confirmLink.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1000);
  const before = await snap(page, 'confirm-page');
  await page.getByRole('button', { name: /confirm my appointment/i }).click();
  await page.getByText(/your appointment is confirmed/i).waitFor({ timeout: 10000 });
  await snap(page, 'confirmed');
  return { screenshot: before };
});
await check('11. "Appointment confirmed" email sent with Add-to-Google-Calendar link', async () => {
  const all = (await emails()).slice(emailsBefore);
  const mail = all.find((m) => m.to.some((t) => t.email === customerEmail) && /appointment confirmed/i.test(m.subject));
  assert(mail, 'no confirmed email');
  assert(/calendar\.google\.com\/calendar\/render/.test(mail.html), 'no Google Calendar link');
  assert(!/774|tel:/.test(mail.html), 'phone number in email');
  const p2 = await ctx.newPage();
  await p2.setViewportSize({ width: 680, height: 900 });
  await p2.setContent(mail.html);
  const file = `${String(++shot).padStart(2, '0')}-email-confirmed.png`;
  await p2.screenshot({ path: path.join(OUT, file), fullPage: true });
  await p2.close();
  return { detail: mail.subject, screenshot: file };
});
await check('12. Clicking the link again is safe (already confirmed)', async () => {
  await page.goto(confirmLink.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /appointment confirmed/i }).waitFor({ timeout: 5000 });
});

// ------------------------------------------------------------------ 13. Mobile /book
await check('13. Mobile: full booking on /book page (iPhone, no ZIP)', async () => {
  const m = await browser.newContext({ ...devices['iPhone 13'] });
  const mp = await m.newPage();
  await mp.goto(`${BASE}/book`, { waitUntil: 'domcontentloaded' });
  await mp.waitForTimeout(1500);
  await mp.getByRole('tab', { name: 'Interior' }).click();
  await mp.getByRole('radio', { name: /Premium Interior Detail/ }).click();
  await mp.screenshot({ path: path.join(OUT, `${String(++shot).padStart(2, '0')}-mobile-step1.png`) });
  await mp.getByRole('button', { name: /^continue$/i }).click();
  await mp.getByRole('button', { name: /^continue ·/i }).waitFor({ timeout: 8000 });
  await mp.screenshot({ path: path.join(OUT, `${String(++shot).padStart(2, '0')}-mobile-step2.png`) });
  await mp.getByRole('button', { name: /^continue ·/i }).click();
  await mp.getByLabel(/^name/i).fill('Mobile Tester');
  await mp.getByLabel(/^email/i).fill(`m-${customerEmail}`);
  await mp.getByLabel(/^mobile number/i).fill('425-555-0177');
  await mp.getByLabel(/^address/i).fill('16000 NE 85th St, Redmond');
  await mp.screenshot({ path: path.join(OUT, `${String(++shot).padStart(2, '0')}-mobile-step3.png`) });
  await mp.getByRole('button', { name: /^book$/i }).click();
  await mp.getByText(/we sent a link/i).waitFor({ timeout: 15000 });
  const file = `${String(++shot).padStart(2, '0')}-mobile-done.png`;
  await mp.screenshot({ path: path.join(OUT, file) });
  await m.close();
  return { screenshot: file };
});

// ------------------------------------------------------------------ 14. Double booking
await check('14. Server requires a phone (400) and blocks double booking (409)', async () => {
  const res = await fetch(`${BASE}/api/availability?days=14&package=premium-full-detail`);
  const data = await res.json();
  const day = data.days.find((d) => d.slots.length);
  const body = { firstName: 'A', email: 'a@example.com', phone: '206-555-0100', address: '1 Pine St', zip: '98101', packageId: 'premium-full-detail', vehicleSize: 'sedan', date: day.date, time: day.slots[0] };
  const { phone: _omit, ...noPhone } = body;
  const r0 = await fetch(`${BASE}/api/booking`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(noPhone) });
  const r0body = await r0.json();
  assert(r0.status === 400 && r0body.fields?.phone, `booking without phone returned ${r0.status}`);
  const r1 = await fetch(`${BASE}/api/booking`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const r2 = await fetch(`${BASE}/api/booking`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, email: 'b@example.com' }) });
  assert(r1.status === 200 && r2.status === 409, `got ${r1.status} then ${r2.status}`);
  return { detail: `${day.date} ${day.slots[0]}: first 200, second 409; no phone → 400` };
});

await check('15. No JavaScript errors in the browser', async () => {
  const relevant = consoleErrors.filter((e) => !/leadbridge|socket|sslip|ERR_TUNNEL/i.test(e));
  assert(relevant.length === 0, relevant.join(' | '));
});

await browser.close();
writeFileSync(path.join(OUT, 'report.json'), JSON.stringify({ base: BASE, date: new Date().toISOString(), results }, null, 2));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} steps passed. Screenshots and report in ${OUT}`);
process.exit(failed ? 1 : 0);

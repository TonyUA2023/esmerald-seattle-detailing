#!/usr/bin/env node
/**
 * Local stand-in for Brevo's transactional email API, for testing the email flow
 * without sending real emails.
 *
 *   node scripts/mock-brevo.mjs [port=4010] [outDir=.email-outbox]
 *
 * Then run the app with:
 *   BREVO_API_KEY=test BREVO_API_URL=http://localhost:4010/v3/smtp/email npm run dev
 *
 * Every email is saved as <n>-<slug>.html (+ .json) in outDir, and
 * GET http://localhost:4010/emails lists them (newest last).
 */
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2] || 4010);
const outDir = path.resolve(process.argv[3] || '.email-outbox');
mkdirSync(outDir, { recursive: true });

const emails = [];

const server = createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/emails') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(emails));
    return;
  }
  if (req.method === 'POST' && req.url === '/v3/smtp/email') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        if (!req.headers['api-key']) {
          res.writeHead(401, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ code: 'unauthorized', message: 'Key not found' }));
          return;
        }
        for (const field of ['sender', 'to', 'subject', 'htmlContent']) {
          if (!data[field]) throw new Error(`missing ${field}`);
        }
        const n = String(emails.length + 1).padStart(2, '0');
        const slug = String(data.subject).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 50);
        const file = path.join(outDir, `${n}-${slug}.html`);
        writeFileSync(file, data.htmlContent);
        writeFileSync(file.replace(/\.html$/, '.json'), JSON.stringify({ ...data, htmlContent: undefined }, null, 2));
        const record = { n: emails.length + 1, to: data.to, sender: data.sender, replyTo: data.replyTo, subject: data.subject, file, html: data.htmlContent };
        emails.push(record);
        console.log(`✉  #${record.n} to ${data.to.map((t) => t.email).join(', ')} — ${data.subject}`);
        res.writeHead(201, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ messageId: `<mock-${record.n}@local>` }));
      } catch (err) {
        res.writeHead(400, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ code: 'invalid_parameter', message: err.message }));
      }
    });
    return;
  }
  res.writeHead(404);
  res.end();
});

server.listen(port, () => console.log(`Mock Brevo listening on http://localhost:${port} — saving emails to ${outDir}`));

'use strict';

// The email reader for the reply parts check (MailService.replyMessages,
// docs/designs/mixed-topic-messages.md S14, S22, eng E2): which incoming
// messages a reply answers, back to the office's own last reply.
const test = require('node:test');
const assert = require('node:assert/strict');
const loadTs = require('./load-ts.cjs');
const { MailService } = loadTs('src/main/mail.ts');

const server = { host: 'h', port: 993, secure: true };
const OWN = 'ops@business.example';

function msg({ id, from = 'Brad <brad@client.example>', refs = [], body, date = 'Mon, 14 Dec 2026 09:00:00 +0000', subject = 'Re: testimonial', extra = '' }) {
  return Buffer.from(`From: ${from}\r\nTo: ${OWN}\r\nSubject: ${subject}\r\nMessage-ID: ${id}\r\n${refs.length ? `References: ${refs.join(' ')}\r\nIn-Reply-To: ${refs.at(-1)}\r\n` : ''}Date: ${date}\r\n${extra}Content-Type: text/plain; charset=utf-8\r\n\r\n${body}\r\n`);
}

/** folders: { INBOX: [{ uid, src }], Sent: [...], Archive: [...] } */
function fake(folders) {
  const config = { mailboxes: [{ id: 'ops', address: OWN, provider: 'other', imap: server, smtp: server, status: 'connected', createdAt: 1, updatedAt: 1 }] };
  const list = [{ path: 'INBOX' }, { path: 'Archive', specialUse: '\\Archive' }, { path: 'Sent', specialUse: '\\Sent' }];
  const parsedHeader = (src, name) => {
    const m = new RegExp(`^${name}: (.*)$`, 'mi').exec(src.toString());
    return m ? m[1].trim() : '';
  };
  const deps = {
    getConfig: () => config, getPassword: () => 'pw', markStatus: () => {},
    createImap: () => {
      let current = null;
      return {
        async connect() {}, async logout() {}, close() {},
        async list() { return list; },
        async getMailboxLock(p) { current = p; return { release() {} }; },
        async search(q) {
          const box = folders[current] ?? [];
          if (q.header?.['message-id']) return box.filter((m) => parsedHeader(m.src, 'Message-ID') === q.header['message-id']).map((m) => m.uid);
          if (q.header?.references) return box.filter((m) => parsedHeader(m.src, 'References').includes(q.header.references)).map((m) => m.uid);
          return [];
        },
        async fetchOne(uid, q) {
          const m = (folders[current] ?? []).find((x) => String(x.uid) === String(uid));
          if (!m) return false;
          if (q.source) return { uid, source: m.src, flags: new Set() };
          if (q.headers) return { uid, headers: Buffer.from(`Message-ID: ${parsedHeader(m.src, 'Message-ID')}\r\n`) };
          return { uid, size: m.src.length };
        },
        fetch() { throw new Error('not used'); }
      };
    }
  };
  return new MailService(deps);
}

test('the messages back to the office\'s last reply, oldest first, with that reply as earlier', async () => {
  const office = msg({ id: '<o1@business.example>', from: `Ops <${OWN}>`, refs: ['<b0@client.example>'], body: 'We sent the testimonial page.' });
  const b1 = msg({ id: '<b1@client.example>', refs: ['<b0@client.example>', '<o1@business.example>'], body: 'Here is the new wording.' });
  const b2 = msg({ id: '<b2@client.example>', refs: ['<b0@client.example>', '<o1@business.example>', '<b1@client.example>'], body: 'Also, a client sync?\n\nOn Mon, Dec 14, 2026 at 9:00 AM Brad <brad@client.example> wrote:\n> Here is the new wording.', date: 'Mon, 14 Dec 2026 10:00:00 +0000' });
  const svc = fake({ INBOX: [{ uid: 2, src: b1 }, { uid: 3, src: b2 }], Sent: [{ uid: 9, src: office }] });
  const got = await svc.replyMessages('ops', { ref: { mailbox: 'ops', id: '3' } });
  assert.deepEqual(got.messages.map((m) => m.text), ['Here is the new wording.', 'Also, a client sync?'], 'quoted history stripped');
  assert.equal(got.earlier, 'We sent the testimonial page.');
  assert.equal(got.key, '<b2@client.example>');
});

test('a later email from the sender that references the one answered is included', async () => {
  const b1 = msg({ id: '<b1@client.example>', body: 'Wording attached.' });
  const b2 = msg({ id: '<b2@client.example>', refs: ['<b1@client.example>'], body: 'And forward it to GAACC please.', date: 'Mon, 14 Dec 2026 11:00:00 +0000' });
  const svc = fake({ INBOX: [{ uid: 1, src: b1 }, { uid: 2, src: b2 }] });
  const got = await svc.replyMessages('ops', { ref: { mailbox: 'ops', id: '1' } });
  assert.deepEqual(got.messages.map((m) => m.text), ['Wording attached.', 'And forward it to GAACC please.']);
});

test('by Message-ID (answers or a Send only thread) reads the same way', async () => {
  const b1 = msg({ id: '<b1@client.example>', body: 'Two things: wording and a sync.' });
  const svc = fake({ Archive: [{ uid: 5, src: b1 }] });
  const got = await svc.replyMessages('ops', { messageId: '<b1@client.example>' });
  assert.equal(got.messages.length, 1);
  assert.match(got.messages[0].from, /Brad/);
});

test('a follow up to the office\'s own email has nothing incoming', async () => {
  const office = msg({ id: '<o1@business.example>', from: `Ops <${OWN}>`, body: 'Checking in.' });
  const svc = fake({ Sent: [{ uid: 4, src: office }] });
  const got = await svc.replyMessages('ops', { ref: { mailbox: 'ops', id: 'sent:4' } });
  assert.deepEqual(got.messages, []);
});

test('unreadable: not found, or more than five messages', async () => {
  const svc = fake({ INBOX: [] });
  assert.deepEqual(await svc.replyMessages('ops', { messageId: '<gone@x>' }), { unreadable: 'not-found' });
  const refs = Array.from({ length: 6 }, (_, i) => `<b${i}@client.example>`);
  const inbox = refs.map((id, i) => ({ uid: i + 1, src: msg({ id, refs: refs.slice(0, i), body: `ask ${i}` }) }));
  const many = fake({ INBOX: inbox });
  assert.deepEqual(await many.replyMessages('ops', { ref: { mailbox: 'ops', id: '6' } }), { unreadable: 'too-many' });
});

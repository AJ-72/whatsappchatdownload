'use strict';
const assert = require('assert');
const fmt = require('../lib/format');
const { parseArgs, isWanted } = require('../export-chats');

const t = (y, mo, d, h, mi) => Math.floor(new Date(y, mo - 1, d, h, mi).getTime() / 1000);

// timestamps
assert.strictEqual(fmt.formatTimestamp(t(2025, 3, 1, 14, 5)), '2025-03-01 14:05:00');

// bodies
assert.strictEqual(fmt.messageBody({ type: 'chat', body: 'Hi' }), 'Hi');
assert.strictEqual(fmt.messageBody({ type: 'image', body: 'cover' }), '[image] cover');
assert.strictEqual(fmt.messageBody({ type: 'image', body: '' }), '[image]');
assert.strictEqual(fmt.messageBody({ type: 'ptt' }), '[voice note]');
assert.strictEqual(
    fmt.messageBody({ type: 'document', body: 'book.pdf', _data: { filename: 'book.pdf' } }),
    '[document: book.pdf]'
);
assert.strictEqual(fmt.messageBody({ type: 'revoked' }), '[deleted message]');

// one message line
assert.strictEqual(
    fmt.formatMessage({ type: 'chat', body: 'Line1\nLine2', fromMe: true, timestamp: t(2025, 1, 2, 9, 0) }),
    '[2025-01-02 09:00:00] AVOCADO: Line1\n    Line2'
);

// whole chat: sorted, system messages dropped, counts right
const chatText = fmt.formatChat({ name: 'Ravi', phone: '+919800000000', index: 1, total: 2 }, [
    { type: 'chat', body: 'Thanks', fromMe: true, timestamp: t(2025, 1, 1, 10, 1) },
    { type: 'e2e_notification', timestamp: t(2025, 1, 1, 9, 0) },
    { type: 'chat', body: 'Price?', fromMe: false, timestamp: t(2025, 1, 1, 10, 0) },
]);
assert.ok(chatText.includes('CHAT 1 of 2'));
assert.ok(chatText.includes('Messages      : 2 (customer 1, avocado 1)'));
assert.ok(chatText.indexOf('CUSTOMER: Price?') < chatText.indexOf('AVOCADO: Thanks'));
assert.ok(!chatText.includes('e2e'));

// helpers
assert.strictEqual(fmt.phoneFromId('919800000000@c.us'), '+919800000000');
assert.strictEqual(fmt.phoneFromId('12345@lid'), '');
assert.strictEqual(fmt.batchFileName(51, 100, 237), 'chats_051-100.txt');
assert.strictEqual(fmt.batchFileName(1, 50, 1200), 'chats_0001-0050.txt');

// options + chat filter
assert.strictEqual(parseArgs([]).perFile, 50);
assert.strictEqual(parseArgs(['--per-file', '20']).perFile, 20);
assert.throws(() => parseArgs(['--nope']));
assert.strictEqual(isWanted({ id: { server: 'c.us' }, isGroup: false }, { includeGroups: false }), true);
assert.strictEqual(isWanted({ id: { server: 'g.us' }, isGroup: true }, { includeGroups: false }), false);
assert.strictEqual(isWanted({ id: { server: 'broadcast' }, isGroup: false }, { includeGroups: false }), false);

console.log('All tests passed.');

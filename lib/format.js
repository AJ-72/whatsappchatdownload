'use strict';

// Pure helpers that turn WhatsApp chats/messages into plain text.
// Kept free of whatsapp-web.js calls so they can be unit-tested.

const pad = (n) => String(n).padStart(2, '0');

/** Format a unix timestamp (seconds) as "YYYY-MM-DD HH:MM:SS" in local time. */
function formatTimestamp(unixSeconds) {
    if (!unixSeconds) return '----------- --:--:--';
    const d = new Date(unixSeconds * 1000);
    return (
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
        `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    );
}

/** Message types that are system events, not conversation. */
const SYSTEM_TYPES = new Set([
    'e2e_notification',
    'notification',
    'notification_template',
    'gp2',
    'broadcast_notification',
    'protocol',
    'ciphertext',
    'debug',
    'unknown',
]);

function isConversationMessage(msg) {
    if (!msg) return false;
    if (msg.isNotification) return false;
    return !SYSTEM_TYPES.has(msg.type);
}

/** Turn one message into its text body, with a placeholder for media. */
function messageBody(msg) {
    const caption = (msg.body || '').trim();
    const withCaption = (tag) => (caption ? `${tag} ${caption}` : tag);
    const data = msg._data || {};

    switch (msg.type) {
        case 'chat':
            return caption;
        case 'image':
            return withCaption('[image]');
        case 'video':
            return withCaption(data.isGif ? '[gif]' : '[video]');
        case 'ptt':
            return '[voice note]';
        case 'audio':
            return '[audio]';
        case 'document': {
            const name = data.filename || msg.filename;
            const tag = name ? `[document: ${name}]` : '[document]';
            // For documents the body is often just the file name again.
            return caption && caption !== name ? `${tag} ${caption}` : tag;
        }
        case 'sticker':
            return '[sticker]';
        case 'location': {
            const loc = msg.location || {};
            const coords =
                loc.latitude !== undefined ? ` ${loc.latitude},${loc.longitude}` : '';
            const desc = loc.description ? ` ${loc.description}` : '';
            return `[location${coords}]${desc}`;
        }
        case 'vcard':
        case 'multi_vcard':
            return '[contact card]';
        case 'revoked':
            return '[deleted message]';
        case 'call_log':
            return '[call]';
        case 'poll_creation':
            return withCaption('[poll]');
        case 'list':
        case 'list_response':
        case 'buttons_response':
        case 'template_button_reply':
        case 'interactive':
        case 'buttons':
        case 'template':
            return withCaption(`[${msg.type}]`);
        case 'order':
        case 'product':
            return withCaption(`[${msg.type}]`);
        default:
            return caption ? caption : `[${msg.type || 'unknown'}]`;
    }
}

/** Collapse multi-line bodies so every message stays on one logical block. */
function indentContinuation(text) {
    return text.replace(/\r\n/g, '\n').split('\n').join('\n    ');
}

/**
 * One line (or block) per message:
 *   [2025-03-01 14:05:09] CUSTOMER: Hello
 *   [2025-03-01 14:06:00] AVOCADO: Hi! How can I help?
 */
function formatMessage(msg, labels = {}) {
    const me = labels.me || 'AVOCADO';
    const them = labels.them || 'CUSTOMER';
    const who = msg.fromMe ? me : them;
    const fwd = msg.isForwarded ? '(forwarded) ' : '';
    const reply = msg.hasQuotedMsg ? '(reply) ' : '';
    return `[${formatTimestamp(msg.timestamp)}] ${who}: ${fwd}${reply}${indentContinuation(
        messageBody(msg)
    )}`;
}

/** Header block for one chat inside a batch file. */
function formatChatHeader(info) {
    const line = '='.repeat(72);
    const rows = [
        line,
        `CHAT ${info.index} of ${info.total}`,
        `Customer name : ${info.name || '(no name)'}`,
        `Phone number  : ${info.phone || '(unknown)'}`,
        `Messages      : ${info.messageCount}` +
            (info.messageCount
                ? ` (customer ${info.customerCount}, avocado ${info.ownCount})`
                : ''),
        `First message : ${info.first ? formatTimestamp(info.first) : '-'}`,
        `Last message  : ${info.last ? formatTimestamp(info.last) : '-'}`,
        line,
    ];
    return rows.join('\n');
}

/** Full text for one chat (header + messages). */
function formatChat(info, messages, labels) {
    const msgs = messages.filter(isConversationMessage);
    msgs.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    const own = msgs.filter((m) => m.fromMe).length;
    const header = formatChatHeader({
        ...info,
        messageCount: msgs.length,
        ownCount: own,
        customerCount: msgs.length - own,
        first: msgs.length ? msgs[0].timestamp : null,
        last: msgs.length ? msgs[msgs.length - 1].timestamp : null,
    });
    const body = msgs.length
        ? msgs.map((m) => formatMessage(m, labels)).join('\n')
        : '(no messages)';
    return `${header}\n${body}\n\n`;
}

/** "+919812345678" from "919812345678@c.us". */
function phoneFromId(serializedId) {
    if (!serializedId) return '';
    const user = serializedId.split('@')[0];
    const server = serializedId.split('@')[1] || '';
    // @lid ids are hidden numbers, not phone numbers.
    if (server !== 'c.us' || !/^\d+$/.test(user)) return '';
    return `+${user}`;
}

/** chats_001-050.txt */
function batchFileName(startChat, endChat, totalChats) {
    const width = Math.max(3, String(totalChats).length);
    const p = (n) => String(n).padStart(width, '0');
    return `chats_${p(startChat)}-${p(endChat)}.txt`;
}

/** Remove characters Windows does not allow in file/folder names. */
function safeName(name) {
    return String(name).replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
}

module.exports = {
    formatTimestamp,
    isConversationMessage,
    messageBody,
    formatMessage,
    formatChatHeader,
    formatChat,
    phoneFromId,
    batchFileName,
    safeName,
};

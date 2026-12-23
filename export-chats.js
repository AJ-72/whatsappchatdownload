#!/usr/bin/env node
'use strict';

/**
 * WhatsApp chat exporter.
 *
 * Logs in to WhatsApp Web (scan the QR code once with the phone that runs the
 * avocadopublishing WhatsApp Business number), then writes every one-to-one
 * customer chat to text files on the Desktop, 50 chats per file.
 *
 * Usage:  node export-chats.js [options]
 *   --per-file <n>      chats per text file (default 50)
 *   --out <folder>      output folder (default: Desktop\WhatsApp Chats <date>)
 *   --include-groups    also export group chats (default: customers only)
 *   --max-chats <n>     stop after n chats (useful for a quick test)
 *   --sync-history      ask the phone for older history before reading each chat
 *   --logout            forget the saved login and exit
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync, spawn } = require('child_process');
const qrcode = require('qrcode-terminal');
const { Client, LocalAuth } = require('whatsapp-web.js');
const fmt = require('./lib/format');

// ---------------------------------------------------------------- options --

function parseArgs(argv) {
    const opts = {
        perFile: 50,
        out: null,
        includeGroups: false,
        maxChats: Infinity,
        syncHistory: false,
        logout: false,
    };
    for (let i = 0; i < argv.length; i++) {
        const a = argv[i];
        const next = () => {
            if (i + 1 >= argv.length) throw new Error(`Missing value for ${a}`);
            return argv[++i];
        };
        if (a === '--per-file') opts.perFile = parseInt(next(), 10);
        else if (a === '--out') opts.out = next();
        else if (a === '--include-groups') opts.includeGroups = true;
        else if (a === '--max-chats') opts.maxChats = parseInt(next(), 10);
        else if (a === '--sync-history') opts.syncHistory = true;
        else if (a === '--logout') opts.logout = true;
        else if (a === '-h' || a === '--help') {
            console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0]);
            process.exit(0);
        } else throw new Error(`Unknown option: ${a}`);
    }
    if (!(opts.perFile > 0)) throw new Error('--per-file must be a positive number');
    if (!(opts.maxChats > 0)) throw new Error('--max-chats must be a positive number');
    return opts;
}

/** Real Desktop folder (handles Desktops moved into OneDrive on Windows). */
function desktopDir() {
    if (process.platform === 'win32') {
        try {
            const p = execSync(
                'powershell -NoProfile -Command "[Environment]::GetFolderPath(\'Desktop\')"',
                { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
            ).trim();
            if (p && fs.existsSync(p)) return p;
        } catch (_) {
            /* fall through */
        }
        if (process.env.OneDrive) {
            const od = path.join(process.env.OneDrive, 'Desktop');
            if (fs.existsSync(od)) return od;
        }
    }
    const home = path.join(os.homedir(), 'Desktop');
    return fs.existsSync(home) ? home : os.homedir();
}

/**
 * Path of a browser that is already installed on this computer.
 * Google Chrome first, then Microsoft Edge. Set CHROME_PATH to override.
 * Returns undefined when none is found, so Puppeteer uses its own Chrome.
 */
function findInstalledBrowser(env = process.env, platform = process.platform, exists = fs.existsSync) {
    if (env.CHROME_PATH && exists(env.CHROME_PATH)) return env.CHROME_PATH;
    const candidates = [];
    if (platform === 'win32') {
        const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA, 'C:\\Program Files', 'C:\\Program Files (x86)'];
        for (const root of roots) {
            if (root) candidates.push(path.win32.join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'));
        }
        for (const root of roots) {
            if (root) candidates.push(path.win32.join(root, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
        }
    } else if (platform === 'darwin') {
        candidates.push(
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
            '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'
        );
    } else {
        candidates.push('/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser');
    }
    return candidates.find((c) => exists(c));
}

function today() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ---------------------------------------------------------------- export --

function isWanted(chat, opts) {
    const server = chat.id && chat.id.server;
    if (server === 'broadcast' || server === 'newsletter') return false; // status, channels
    if (chat.isGroup) return opts.includeGroups;
    return true;
}

async function chatInfo(chat) {
    let name = chat.name || '';
    let phone = fmt.phoneFromId(chat.id._serialized);
    try {
        const contact = await chat.getContact();
        if (contact) {
            const saved = contact.name || contact.verifiedName;
            const push = contact.pushname;
            name = saved || name || push || '';
            if (push && push !== name) name = `${name} (${push})`;
            if (!phone && contact.number) phone = `+${contact.number}`;
        }
    } catch (_) {
        /* contact lookup is best effort */
    }
    if (chat.isGroup) name = `[GROUP] ${name}`;
    return { name: name || phone, phone };
}

async function fetchAllMessages(chat, opts) {
    if (opts.syncHistory) {
        try {
            await chat.syncHistory();
            await new Promise((r) => setTimeout(r, 3000));
        } catch (_) {
            /* not supported for every chat */
        }
    }
    // A very large limit makes whatsapp-web.js keep loading earlier messages
    // until the start of the chat is reached.
    const msgs = await chat.fetchMessages({ limit: Number.MAX_SAFE_INTEGER });
    const seen = new Set();
    return msgs.filter((m) => {
        const id = m.id && m.id._serialized;
        if (!id || seen.has(id)) return !id;
        seen.add(id);
        return true;
    });
}

async function runExport(client, opts) {
    console.log('STEP 4 of 4: Export the customer chats');
    console.log('  Reading the chat list...');
    const allChats = await client.getChats();
    let chats = allChats.filter((c) => isWanted(c, opts));
    // Most recent conversation first (getChats is usually sorted already).
    chats.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    if (chats.length > opts.maxChats) chats = chats.slice(0, opts.maxChats);

    const total = chats.length;
    const outDir = opts.out || path.join(desktopDir(), `WhatsApp Chats ${today()}`);
    fs.mkdirSync(outDir, { recursive: true });

    console.log(
        `Found ${allChats.length} chats, exporting ${total} ` +
            `(${opts.includeGroups ? 'customers + groups' : 'customers only'}).`
    );
    console.log(`Output folder: ${outDir}\n`);

    const index = [
        `WhatsApp chat export - ${new Date().toString()}`,
        `Chats exported: ${total}  |  ${opts.perFile} chats per file`,
        '',
        'No.   File                     Messages  Phone              Name',
        '-'.repeat(90),
    ];
    let failed = 0;
    let totalMessages = 0;
    const started = Date.now();

    for (let start = 0; start < total; start += opts.perFile) {
        const end = Math.min(start + opts.perFile, total);
        const fileName = fmt.batchFileName(start + 1, end, total);
        const filePath = path.join(outDir, fileName);
        fs.writeFileSync(
            filePath,
            `WhatsApp chats ${start + 1}-${end} of ${total}\n` +
                `Exported ${new Date().toString()}\n` +
                `Line format: [date time] CUSTOMER|AVOCADO: message\n\n`,
            'utf8'
        );

        for (let i = start; i < end; i++) {
            const chat = chats[i];
            const n = i + 1;
            let info = { name: chat.name, phone: '' };
            let text;
            let count = 0;
            try {
                info = await chatInfo(chat);
                const msgs = await fetchAllMessages(chat, opts);
                count = msgs.filter(fmt.isConversationMessage).length;
                text = fmt.formatChat({ ...info, index: n, total }, msgs);
            } catch (err) {
                failed++;
                text =
                    fmt.formatChat({ ...info, index: n, total }, []) +
                    `!! ERROR while reading this chat: ${err.message}\n\n`;
                console.error(`  ! chat ${n} (${info.name}): ${err.message}`);
            }
            fs.appendFileSync(filePath, text, 'utf8');
            totalMessages += count;
            index.push(
                `${String(n).padEnd(5)} ${fileName.padEnd(24)} ${String(count).padStart(8)}  ` +
                    `${(info.phone || '-').padEnd(18)} ${info.name || ''}`
            );
            console.log(`  [${n}/${total}] ${info.name || info.phone} - ${count} messages`);
        }
        console.log(`Saved ${fileName}`);
    }

    index.push('', `Total messages: ${totalMessages}`);
    fs.writeFileSync(path.join(outDir, '_index.txt'), index.join('\n') + '\n', 'utf8');

    const mins = ((Date.now() - started) / 60000).toFixed(1);
    console.log(
        `\nDone in ${mins} min. ${total} chats, ${totalMessages} messages` +
            (failed ? `, ${failed} chats had errors (see files)` : '') +
            `.\nFiles are in: ${outDir}`
    );
    return outDir;
}

// ------------------------------------------------------------------ main --

async function main() {
    const opts = parseArgs(process.argv.slice(2));
    const authPath = path.join(__dirname, '.wwebjs_auth');

    if (opts.logout) {
        fs.rmSync(authPath, { recursive: true, force: true });
        console.log('Saved WhatsApp login removed.');
        return;
    }

    console.log('STEP 3 of 4: Connect to WhatsApp');
    const browserPath = findInstalledBrowser();
    if (!browserPath) {
        console.error('  ERROR: Google Chrome or Microsoft Edge is not installed in the usual folder.');
        console.error('  Install Google Chrome from https://www.google.com/chrome and run start.bat again.');
        console.error('  Or set CHROME_PATH to the full path of chrome.exe.');
        process.exitCode = 1;
        return;
    }
    console.log(`  Using the installed browser: ${browserPath}`);

    const client = new Client({
        authStrategy: new LocalAuth({ dataPath: authPath }),
        puppeteer: { headless: true, args: ['--no-sandbox'], executablePath: browserPath },
    });

    client.on('qr', (qr) => {
        console.log('\n  Scan this QR code with the phone that has the avocadopublishing number:');
        console.log('    1. Open WhatsApp Business on the phone.');
        console.log('    2. Tap the 3 dots (Android) or Settings (iPhone).');
        console.log('    3. Tap Linked devices, then Link a device.');
        console.log('    4. Point the phone camera at this QR code.\n');
        qrcode.generate(qr, { small: true });
    });
    client.on('authenticated', () => console.log('\n  OK: Logged in.'));
    client.on('auth_failure', (m) => {
        console.error('Login failed:', m);
        process.exit(1);
    });
    client.on('loading_screen', (percent) => process.stdout.write(`\r  Loading WhatsApp ${percent}%  `));

    client.on('ready', async () => {
        console.log('\n  OK: WhatsApp is ready.\n');
        // Give WhatsApp Web a moment to finish syncing the chat list.
        await new Promise((r) => setTimeout(r, 5000));
        let code = 0;
        let outDir = null;
        try {
            outDir = await runExport(client, opts);
        } catch (err) {
            console.error('\nExport failed:', err);
            code = 1;
        }
        try {
            await client.destroy(); // keeps the saved login for next time
        } catch (_) {
            /* ignore */
        }
        if (outDir && process.platform === 'win32') {
            // Open the result folder for the user.
            spawn('explorer', [outDir], { detached: true, stdio: 'ignore' }).unref();
        }
        process.exit(code);
    });

    console.log('  Starting WhatsApp Web. The first start can take a minute...');
    await client.initialize();
}

if (require.main === module) {
    main().catch((err) => {
        console.error(err.message || err);
        process.exit(1);
    });
}

module.exports = { parseArgs, isWanted, findInstalledBrowser };

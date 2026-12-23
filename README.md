# WhatsApp chat download

Downloads every one-to-one customer chat from the **avocadopublishing WhatsApp
Business** number into plain text files on your Windows Desktop, **50 chats per
file**. The output is meant for reviewing real customer conversations and
comparing them with the Avocado bot.

It works through WhatsApp Web (via the unofficial
[whatsapp-web.js](https://github.com/pedroslopez/whatsapp-web.js) library): you
link it once as a device by scanning a QR code, exactly like opening WhatsApp
Web in a browser.

## Requirements

- Windows 10 or 11 with an internet connection
- The phone with the avocadopublishing WhatsApp Business account, for the QR scan

Node.js is **not** required in advance. If Node.js 18 or newer is missing,
`start.bat` downloads the official portable Node.js LTS ZIP from nodejs.org
into a `node` folder inside this utility folder, checks its SHA-256 checksum,
and uses it. No admin rights are needed, and nothing outside this folder is
changed. To remove it, delete the `node` folder.

## How to run

1. Download this repository (Code → Download ZIP) and unzip it, or `git clone` it.
2. Double-click **`start.bat`**. It runs 4 fixed steps:

   | Step | What happens |
   | --- | --- |
   | 1. Check Node.js | Uses the installed Node.js, or downloads the portable copy (first time only). |
   | 2. Prepare the program | Runs `npm install`, which also downloads a browser (first time only, 2–5 min). |
   | 3. Connect to WhatsApp | Shows a QR code. On the phone: **WhatsApp Business → ⋮ / Settings → Linked devices → Link a device**, and scan it. Skipped when already logged in. |
   | 4. Export the customer chats | Shows progress (`[12/240] Ravi - 85 messages`), writes the files, then opens the folder. |

   Large accounts can take a long time, because every chat is loaded back to
   its first message.
3. When it says **Done**, the folder `WhatsApp Chats YYYY-MM-DD` on your
   Desktop opens.

If a step fails, the window stops and shows what went wrong; fix it (usually
the internet connection) and double-click `start.bat` again.

The login is saved in the `.wwebjs_auth` folder, so next time no QR scan is
needed. To remove the linked login: `start.bat --logout` (and/or remove the
device under *Linked devices* on the phone).

## Output

```
Desktop\WhatsApp Chats 2026-12-21\
  _index.txt            list of all chats: number, file, message count, phone, name
  chats_001-050.txt     chats 1–50
  chats_051-100.txt     chats 51–100
  ...
```

Chats are ordered most recent first. Inside each file:

```
========================================================================
CHAT 1 of 240
Customer name : Ravi Kumar (Ravi)
Phone number  : +919800000000
Messages      : 4 (customer 2, avocado 2)
First message : 2025-01-01 10:00:00
Last message  : 2025-01-01 10:05:12
========================================================================
[2025-01-01 10:00:00] CUSTOMER: Hi, what is the price of the book?
[2025-01-01 10:01:30] AVOCADO: Hello! It is Rs 499.
[2025-01-01 10:04:00] CUSTOMER: [image] is this the one?
[2025-01-01 10:05:12] AVOCADO: (reply) Yes, that is correct.
```

- `CUSTOMER` = messages from the other person, `AVOCADO` = messages sent from the business number.
- Media is not downloaded; it appears as a tag with its caption:
  `[image]`, `[video]`, `[voice note]`, `[audio]`, `[document: name.pdf]`,
  `[sticker]`, `[location ...]`, `[contact card]`, `[deleted message]`.
- System notices (security code changed, etc.) are left out.
- Group chats, Status updates and Channels are skipped.

## Options

Add options after `start.bat` in a command prompt, or run `node export-chats.js` directly:

| Option | Meaning |
| --- | --- |
| `--per-file 50` | Chats per text file (default 50) |
| `--out "D:\exports"` | Different output folder |
| `--max-chats 5` | Export only the 5 most recent chats (quick test) |
| `--include-groups` | Also export group chats |
| `--sync-history` | Ask the phone for older history before reading each chat (try this if old messages are missing) |
| `--logout` | Remove the saved login and exit |

Tip: run `start.bat --max-chats 5` first to check the output before the full export.

## Notes

- The program uses the Google Chrome that is already installed on the computer.
  If Chrome is missing, it uses Microsoft Edge. To use another browser, set
  `CHROME_PATH` to its `.exe` file before you run `start.bat`.
- WhatsApp Web only has the history that the phone synced to linked devices.
  Very old messages may be missing; `--sync-history` can help.
- whatsapp-web.js is unofficial. Use it only for your own account. If WhatsApp
  changes its web app, update the library with `npm update whatsapp-web.js`.
- The exported files contain customer phone numbers and messages. Store and
  share them carefully.

## Development

`npm test` runs the formatting tests (no WhatsApp connection needed).

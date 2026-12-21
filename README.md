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

- Windows with Node.js 18 or newer (`node -v` to check)
- The phone with the avocadopublishing WhatsApp Business account, for the QR scan

## How to run

1. Download this repository (Code → Download ZIP) and unzip it, or `git clone` it.
2. Double-click **`start.bat`**.
   - The first time, it runs `npm install` (downloads a browser, ~2–3 min).
3. A QR code appears in the window. On the phone open **WhatsApp Business →
   ⋮ / Settings → Linked devices → Link a device** and scan it.
4. Wait. The window shows progress (`[12/240] Ravi - 85 messages`). Large
   accounts can take a long time because every chat is loaded back to its
   first message.
5. When it says **Done**, open the folder on your Desktop:
   `WhatsApp Chats YYYY-MM-DD`.

The login is saved in the `.wwebjs_auth` folder, so next time no QR scan is
needed. To remove the linked login: `node export-chats.js --logout` (and/or
remove the device under *Linked devices* on the phone).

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

- WhatsApp Web only has the history that the phone synced to linked devices.
  Very old messages may be missing; `--sync-history` can help.
- whatsapp-web.js is unofficial. Use it only for your own account. If WhatsApp
  changes its web app, update the library with `npm update whatsapp-web.js`.
- The exported files contain customer phone numbers and messages. Store and
  share them carefully.

## Development

`npm test` runs the formatting tests (no WhatsApp connection needed).

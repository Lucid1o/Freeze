# ❄️ Freeze

**A Chrome extension that makes your Google Meet connection look weak, with one key.**

<p align="center">
  <img src="popup.png" alt="Freeze popup" width="280">
</p>

## Features

- **Three levels:** Weak (small hiccups), Bad (choppy voice, laggy video), Lost (frozen and silent)
- **Voice, video or both**
- **Auto-stop** after 10, 20 or 45 seconds, or no limit
- **One shortcut:** `Alt+Q` starts and stops
- **Clean:** controls live in the toolbar popup, nothing is drawn on the Meet page

## Install

1. Download this repository (**Code → Download ZIP**) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Pin **Freeze** to the toolbar, then reload Google Meet.

If `Alt+Q` does nothing, set it at `chrome://extensions/shortcuts`.

## How it works

The extension sits between your camera/microphone and Meet. When switched on, it drops and delays sound and picture frames before Meet receives them.

## Privacy

Audio and video are processed inside your browser. The extension does not record or upload them. It only runs on `meet.google.com` and saves your settings locally.

## Limits

- Google Meet in Chrome only.
- In Weak and Bad, some real sound and picture still gets through.
- Early version: tested with a fake camera and microphone. More real-call testing is needed.

## Use it responsibly

A fun experiment in browser media processing. Don't use it in interviews, exams or anywhere it would mislead people in a way that matters.

---

Built with AI assistance.

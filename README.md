# Block Google AI Follow-ups

Chrome extension that lets you get **one** Google AI Mode answer, then blocks continuing the conversation.

## What it does

- Allows the first AI Mode answer (`/async/folwr`)
- Blocks follow-up answers (`/async/folif`)
- Locks the **Ask anything** box, microphone, and “Ask about” chips after the first reply
- Shows a small banner explaining that follow-ups are blocked
- Still allows **New thread** so you can ask a fresh one-shot question

## Install (unpacked)

1. Open Chrome → `chrome://extensions`
2. Turn on **Developer mode**
3. Click **Load unpacked**
4. Select this folder: `block-google-ai-followup`
5. Open [Google AI Mode](https://www.google.com/search?udm=50), ask something once, then try a follow-up — it should be blocked

## Toggle

Click the extension icon and use the **Enabled** checkbox.

## Notes

Google can change AI Mode’s UI/endpoints. If follow-ups start working again, the network rule or selectors may need a small update.

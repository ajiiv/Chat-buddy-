# ChatBuddy

An AI customer care chatbot that reads a website and answers visitors' questions about it, with an animated, interactive robot mascot. Built with Node.js, Express and the Claude API.

## How it works

- `crawler.js` reads the website (same site only, respects robots.txt) and caches the text in `site-cache.json` for 24 hours.
- `server.js` serves the chat page and sends each conversation, plus the website text, to Claude. Facts about the organization come only from the website; Claude can still help with related questions.
- `public/` is the chat UI. `robot.js` animates the robot: eyes follow the pointer, it blinks, reacts to the chat's state (listening, thinking, talking), and can be clicked ("booped").
- `public/embed.js` adds a floating chat button to any website.

## Run it

1. Install Node.js 20 or newer, then:
   ```
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Anthropic API key and the website to answer about.
3. Start it:
   ```
   npm start
   ```
4. Open http://localhost:3000

To re-read the website now instead of waiting 24 hours: `npm run crawl`.

## Add it to a website

```html
<script src="https://YOUR-CHATBUDDY-SERVER/embed.js" defer></script>
```
See `public/embed-demo.html` for an example.

## Other folders

- `art-source/`: original robot images generated with Higgsfield (red and the earlier mint version).
- `legacy-scripted/`: the first version, a scripted bot with no AI.

# AI Deal Digest — Merry Shipmas Submission

**Challenge:** Open build (main) + Nebius · Run it on open models (Power-Up)
**Builder:** caishen (Builder Nº1545, @caishenjia2023)
**Live link:** _TODO — fill in after deployment (required)_
**Public GitHub repo:** _TODO — fill in after publishing (required)_

## What it does

Deal posts are long, hype-heavy, and bury the traps. **AI Deal Digest** turns a
pasted deal post into five clear cards in one model call:

1. 🎁 **Perks** — what you actually get
2. 🚪 **Requirements** — who qualifies, thresholds, conditions
3. 👣 **Claim steps** — how to redeem it
4. ⏰ **Deadline** — when it ends
5. 💳 **Card & auto-renewal terms** — card binding, renewal price, cancellation

Every card shows a verbatim excerpt from the original post as evidence. If the
post does not state a field, the card says **「未说明」 (not stated)** — the app
never invents a deadline or a condition. Card-binding / auto-renewal terms are
highlighted as a warning. A one-click "copy summary" button produces a plain-text
digest to share.

Try the three built-in samples: a complete post, a post with **no deadline**
(the deadline card correctly stays "not stated"), and a **card-binding
auto-renewal** post (renewal terms highlighted).

## How it works

- Zero-dependency Node.js (≥ 18) server + single static page. No build step,
  no crawler, no login, no database; pasted text is not stored.
- `POST /api/analyze {text}` makes **one** chat-completions call with a strict
  extraction prompt (temperature 0, JSON-only output, evidence must be a
  verbatim quote, missing fields must be "not stated"), then normalizes the
  result server-side before returning it.
- Input is capped at 8,000 characters; empty/overlong input and upstream
  failures return clear, user-facing errors. The UI is mobile-friendly.

## Nebius usage (Power-Up)

Inference runs on **Nebius Token Factory** open models through its
OpenAI-compatible API:

- Base URL: `https://api.tokenfactory.us-north1.nebius.com/v1/`
  (overridable via `NEBIUS_BASE_URL`)
- Default model: `Qwen/Qwen3-30B-A3B-Instruct-2507` — a cheap instruct model
  (public Nebius model page lists ~$0.10 / 1M input and ~$0.30 / 1M output
  tokens); switchable via `NEBIUS_MODEL` (e.g. GLM-5.3-Flash). Exact model IDs
  and prices should be confirmed in the Token Factory console.
- The API key is read **only** from the server environment variable
  `NEBIUS_API_KEY`. It never reaches the browser and is never committed
  (`.gitignore` excludes `.env`; `.env.example` holds placeholders only).
- Without a key the app runs in a clearly labelled **mock demo mode**
  (rule-based extraction, banner on the page) so the flow can be tried offline;
  mock output is never presented as real AI output.

## Run it locally

```bash
# Mock demo mode (no key needed)
npm start            # http://localhost:3000

# Real model mode (key only in the environment)
NEBIUS_API_KEY=<your Token Factory key> npm start

npm test             # 3 sample posts, 16 assertions, mock mode
```

## Deploy (free tier)

`render.yaml` is included: connect the public GitHub repo in Render as a
Blueprint, set `NEBIUS_API_KEY` in the Render dashboard (it is declared with
`sync: false`, so no secret lives in the repo), and deploy. Start command is
just `node server.js`; health check is `/api/health`. Note the free instance
sleeps when idle, so the first load can take ~30–60 s to wake.

## 60-second demo script

- **0:00–0:10** — "Deal posts bury the catch. Paste one in…" Paste sample C
  (¥1 first month membership) and hit 分析 (Analyze).
- **0:10–0:30** — Point at the five cards; zoom on the highlighted
  card/auto-renewal card: card binding required, renews at ¥29/month, cancel
  24 h before expiry — each with the original sentence quoted underneath.
- **0:30–0:45** — Load sample B (no deadline in the post) and analyze: the
  deadline card says 「未说明」. "It refuses to invent a deadline."
- **0:45–0:55** — Load sample A (complete post): all five cards filled,
  "no card, no auto-renewal". Click 复制摘要 (copy summary) and paste it.
- **0:55–1:00** — "One Nebius Token Factory open-model call, key stays on the
  server, zero dependencies. That's AI Deal Digest."

## Status / honesty notes

- Built and tested in mock mode (16/16 assertions pass). Real-model mode is
  implemented against the Token Factory OpenAI-compatible API and will be
  verified end-to-end once the Nebius Builder credits/API key are active;
  the model ID may need a one-line env-var adjustment per the console.
- Live link and public repo URL above must be filled in before final submit
  (both are required fields), after the Ship + 2/2/1 feedback gate.

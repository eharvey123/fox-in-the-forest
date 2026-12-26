# The Fox in the Forest

A real-time multiplayer web clone of the 2-player fairy-tale trick-taking card game **The Fox in the Forest**.

## Features

- **Authoritative Rules Engine** (`shared/`): Full 33-card deck (**Red Bells**, **Green Keys**, **Blue Moons**, ranks 1–11), 13/13/1/6 deal, alternating dealer, and strict per-player state sanitization (no hand or deck leakage).
- **All 6 Odd-Card Powers**:
  - **1 – Swan**: If you lose the trick, you lead the next trick.
  - **3 – Fox**: Optionally exchange the Decree (trump) card with a card in your hand.
  - **5 – Woodcutter**: Draw 1 card from the deck, then tuck 1 card from your hand onto the bottom.
  - **7 – Treasure**: Trick winner immediately gains +1 point per 7 in the trick.
  - **9 – Witch**: A lone 9 in a trick counts as trump when resolving the winner (without changing the suit to follow).
  - **11 – Monarch**: When led, the opponent must play the 1 (Swan) or their highest card of that suit if able.
- **Scoring & Tie-Breakers**: Live Trick Meter tracking Humble (0–3: 6 pts), Defeated (4–6: 1–3 pts), Victorious (7–9: 6 pts), and Greedy (10–13: 0 pts) tiers, configurable target score (16 / 21 / 35), last-round tie-breaker, and double-tie continuation.
- **Multiplayer & Solo AI**: 4-character room codes, shareable invite links (`?room=XXXX`), token-based reconnect on refresh/disconnect, in-game log & chat drawer, ready-sync between rounds, rematch support, and a heuristic **Forest Fox AI** opponent.
- **Storybook Artwork & Mobile UX**: Custom ink-and-watercolor woodland illustrations for all characters, suits, and the Swan & Fox card back, Web Audio sound effects (with mute toggle), and a responsive phone layout featuring a tap-to-inspect & confirm card action bar, wrapped 2-row hand, and Web Share API invite support.

## Deploy to Render (Free, No Card Required)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/eharvey123/fox-in-the-forest)

Render's free web service tier supports Node.js and persistent WebSockets for Socket.IO multiplayer. Note that free services spin down after ~15 minutes of inactivity and take about a minute to wake up on the next visit.

## Getting Started

```bash
npm install
```

### Development (hot reload)

```bash
npm run dev
```

### Production Build & Start

```bash
npm run build
PORT=3101 npm start
```

Open `http://localhost:3101` in your browser. Share the room code or invite link with a friend (or open it from a phone on the same Wi-Fi network) to play multiplayer.

### Tests & Typechecking

```bash
npm test
npm run typecheck
```

## Tech Stack

- **Frontend**: React 18, Vite, TypeScript
- **Backend**: Node.js, Express, Socket.IO, TypeScript
- **Testing**: Vitest (rules engine unit tests + Socket.IO multiplayer integration tests)

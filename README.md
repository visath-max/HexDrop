<div align="center">
  <img src="public/wordmark.png" alt="HexDrop" width="260" />

  <h3>Zero-login, 0 MB internet local Wi-Fi P2P file sharing — with a built-in 2-player arcade while you wait.</h3>

  <p>
    <a href="https://hexdrp.web.app"><strong>🚀 Try Live Demo</strong></a>
    ·
    <a href="#features">Features</a>
    ·
    <a href="#how-it-works">How It Works</a>
    ·
    <a href="#self-hosting">Self-Hosting</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Live-hexdrp.web.app-D4774E?style=for-the-badge" alt="Live Demo" />
    <img src="https://img.shields.io/badge/WebRTC-Direct%20P2P-9BACA5?style=for-the-badge" alt="WebRTC P2P" />
    <img src="https://img.shields.io/badge/React-19-252A2B?style=for-the-badge&logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5-252A2B?style=for-the-badge&logo=typescript" alt="TypeScript" />
    <img src="https://img.shields.io/badge/License-MIT-D4774E?style=for-the-badge" alt="MIT License" />
  </p>
</div>

---

## Why HexDrop?

Sharing a 2 GB movie or folder of photos between an **Android phone, iPhone, Windows PC, Mac, Tablet, or Smart TV** shouldn't require accounts, cloud uploads, cables, or installing apps on every device.

**HexDrop** is an Apple-inspired Progressive Web App (PWA) that pairs any two browsers in seconds via **4-digit PIN, QR code, Nearby Discovery, or NFC** and streams files **directly over your local Wi-Fi** using **WebRTC DataChannels** — **end-to-end DTLS encrypted, 0 MB internet data, and zero cloud file storage**.

And while a huge GB-size file transfers? Tap **Play** to challenge the other device in **3 built-in 0 MB local 2-player games** right over the same P2P connection — with zero impact on transfer speed.

---

## Features

- **Direct Local Wi-Fi P2P (0 MB Internet)** — Files stream straight from device to device over WebRTC (`RTCPeerConnection`) with end-to-end DTLS encryption. Never uploaded to any server.
- **GB-Size Direct-to-Disk Streaming (OPFS)** — Files over 64 MB stream directly to Origin Private File System in 4 MB batches so even 2 GB+ transfers never crash mobile browser RAM.
- **Zero-Copy 64 KB Pipeline + Strict 1-File Queue** — Raw `Uint8Array` views with an 8 MB / 4 MB zero-starve buffer and strict sequential queuing (`Queued` -> `Transferring`).
- **4 Ways to Pair** — 4-digit PIN, instant QR Code scan, automatic same-network Nearby Discovery, and Web NFC tap.
- **Built-in 2-Player P2P Arcade (0 MB, Zero Slowdown)** — Play together while large files transfer over a dedicated low-overhead game channel:
  - **Basketball Shootout** — 45-second swipe-to-swish arcade battle
  - **3D Ice Air Hockey** — Real-time perspective stadium rink, first to 5 goals
  - **Infinity Tic-Tac-Toe** — Max 3 marks each; your 4th move fades the oldest (zero draws)
- **Instant Text & Link Drop** — Send clipboard notes, URLs, or snippets with `Ctrl+V` paste support and 1-tap copy/open.
- **Installable Cross-Platform PWA** — Works across Smartwatch, Android, iPhone, iPad, Windows, macOS, Linux, and Smart TV with Warm Cream Light & Graphite Dark themes + automatic seasonal ambience.

---

## How It Works

```mermaid
sequenceDiagram
    participant A as Device A (Host)
    participant F as Firebase Firestore (Signaling Only)
    participant B as Device B (Guest)

    A->>F: Create 4-digit PIN room + SDP Offer
    B->>F: Join via PIN / QR / Nearby + SDP Answer
    A-->>B: Direct Local Wi-Fi WebRTC (DTLS Encrypted)
    Note over A,B: 0 MB Internet • Zero-Copy 64 KB File Stream + Live 2P Arcade
```

Firebase Firestore is used **strictly** for the tiny (~5 KB) WebRTC signaling handshake and ephemeral same-network presence. All file bytes, text drops, and game inputs flow **directly peer-to-peer**.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 6, Tailwind CSS v4 |
| P2P Engine | Native WebRTC `RTCDataChannel`, OPFS Disk Streaming |
| Signaling | Firebase Firestore + strict `firestore.rules` |
| PWA & Offline UI | `vite-plugin-pwa`, Workbox, Web Wake Lock API |
| Pairing | `qrcode.react`, `html5-qrcode`, Web NFC API |
| Testing | Vitest + Testing Library |

---

## Self-Hosting

### 1. Clone & Install

```bash
git clone https://github.com/visath-max/HexDrop.git
cd HexDrop
npm install
```

### 2. Configure Firebase Signaling

Copy `.env.example` to `.env` and fill in your Firebase project config:

```bash
cp .env.example .env
```

Deploy the included zero-trust Firestore security rules:

```bash
npx -y firebase-tools@latest deploy --only firestore:rules
```

### 3. Run Locally or Build

```bash
npm run dev
npm run test
npm run build
```

---

## Support

If **HexDrop** saved you from emailing yourself files or installing heavy transfer apps, please give this repo a **Star ⭐** — it helps more developers discover it!

## License

MIT © 2026 [Visath Hani (ThePhylax)](https://github.com/visath-max)

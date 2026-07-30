# ChatWave — Real-Time Chat Application

A full-stack real-time chat app built with **React (Vite)**, **Node.js/Express**, **Socket.io**, and **MongoDB**.

## Features

- **Authentication** — JWT-based register/login, sessions persisted in `localStorage`
- **One-on-one chat** — start a direct conversation from a user search
- **Group chat** — create named groups with multiple members
- **Message encryption at rest** — every message body is encrypted with **AES-256-GCM** before being written to MongoDB, and decrypted only for authorized conversation members (see `backend/utils/encryption.js`)
- **Read receipts** — double-check ("✓✓ Read") indicators per message
- **Online/offline presence** — live status dot + "last seen" timestamps
- **Typing indicators**
- **Real-time delivery** via Socket.io rooms (one room per conversation)

## Architecture

```
chat-app/
├── backend/
│   ├── server.js              # Express + Socket.io bootstrap
│   ├── config/db.js           # Mongoose connection
│   ├── models/                # User, Conversation, Message schemas
│   ├── routes/                # REST: auth, users, conversations
│   ├── middleware/auth.js     # JWT guard for REST routes
│   ├── socket/index.js        # Realtime: presence, messaging, typing, read receipts
│   └── utils/encryption.js    # AES-256-GCM encrypt/decrypt helpers
└── frontend/
    └── src/
        ├── context/           # AuthContext, SocketContext
        ├── services/api.js    # Axios client with JWT interceptor
        └── components/        # Login, Register, ChatList, ChatWindow, MessageInput, GroupCreateModal
```

**Flow:** REST is used for auth, fetching conversation lists, and paginated message history (all decrypted server-side just before the response is sent). Once authenticated, the client opens a single Socket.io connection (JWT verified in the `io.use` middleware) and joins a room per conversation. New messages, typing state, and read receipts are pushed over that socket to everyone in the room in real time.

## Prerequisites

- Node.js 18+
- MongoDB running locally or a connection string (e.g. MongoDB Atlas)

## Setup

### 1. Backend

```bash
cd backend
cp .env.example .env
```

Edit `.env` and set:
- `MONGO_URI` — your MongoDB connection string
- `JWT_SECRET` — any long random string
- `MESSAGE_ENCRYPTION_KEY` — generate one with:
  ```bash
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```

Install and run:

```bash
npm install
npm run dev   # nodemon, or `npm start` for a plain run
```

Server starts on `http://localhost:5000`.

### 2. Frontend

```bash
cd frontend
cp .env.example .env   # defaults already point at localhost:5000
npm install
npm run dev
```

App runs on `http://localhost:5173`.

### 3. Try it out

Open the app in two different browsers (or one normal + one incognito window), register two different users, search for each other, and start chatting — messages, typing indicators, presence, and read receipts all update live.

## Security notes

- Passwords are hashed with bcrypt (never stored in plaintext).
- Message bodies are encrypted at rest with AES-256-GCM; the encryption key lives only in the server's environment and is never sent to the client.
- All REST routes except register/login require a valid JWT (`Authorization: Bearer <token>`); the Socket.io connection is authenticated the same way via the handshake `auth.token`.
- This is a learning/reference implementation, not a hardened production deployment — before shipping, you'd want things like rate limiting, refresh tokens, input sanitization, HTTPS/WSS termination, and key rotation for the encryption key.

## Possible extensions

- File/image attachments
- Message editing & deletion
- Push notifications for offline users
- Per-message end-to-end encryption (public-key based) instead of server-side-only encryption at rest
- Pagination/infinite scroll on message history (the backend already supports a `before` cursor param)

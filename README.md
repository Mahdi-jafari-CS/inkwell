# Inkwell

**A real-time collaborative markdown editor.** Several people edit the same document at once,
with live cursors, presence, role-based sharing, version history with diffs, full-text search
and offline editing. The sync layer scales horizontally: any number of collaboration servers
share documents through Redis.

[![CI](https://github.com/Mahdi-jafari-CS/inkwell/actions/workflows/ci.yml/badge.svg)](https://github.com/Mahdi-jafari-CS/inkwell/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Mahdi-jafari-CS/inkwell/actions/workflows/codeql.yml/badge.svg)](https://github.com/Mahdi-jafari-CS/inkwell/actions/workflows/codeql.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Next.js](https://img.shields.io/badge/Next.js-16-000)

![Two people editing the same document, with a live cursor and presence avatars](docs/screenshots/editor.png)

| Version history with line diff and restore       | Role-based sharing and public links             |
| ------------------------------------------------ | ----------------------------------------------- |
| ![Version history](docs/screenshots/history.png) | ![Share dialog](docs/screenshots/share.png)     |
| **Full-text search with highlighted matches**    | **Dark theme**                                  |
| ![Search](docs/screenshots/search.png)           | ![Dark theme](docs/screenshots/editor-dark.png) |

## Features

- **Live collaboration.** Edits merge through a CRDT (Yjs), so there are no conflicts and no locking.
  Everyone sees each other's cursors, selections and who is in the document.
- **Offline first.** Documents are cached in IndexedDB. Keep typing without a connection; changes sync
  when you're back.
- **Sharing with roles.** Invite people as editors or viewers, or publish a read-only public page that
  is rendered on the server (no JavaScript needed, good for SEO).
- **Version history.** Automatic snapshots every 10 minutes while people write, named versions on demand,
  a line-by-line diff against the current text and one-click restore. Restoring is an ordinary edit,
  so it syncs to everyone and can be undone.
- **Search.** Postgres full-text search across everything you can read, with prefix matching
  (search-as-you-type), title matches ranked first, highlighted snippets, and support for any
  script (Persian, Arabic, Cyrillic…).
- **Accessible.** Keyboard friendly, native `<dialog>` modals, screen-reader labels and live regions,
  WCAG AA contrast in both themes, checked by axe in the end-to-end suite.

## Tech stack

| Layer     | Choices                                                                                                                      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Frontend  | Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript, Tailwind CSS 4, CodeMirror 6               |
| Real-time | Yjs CRDT, Hocuspocus WebSocket server, y-codemirror (cursors), y-indexeddb (offline)                                         |
| Backend   | Better Auth (email + password, sessions, rate limiting), Drizzle ORM, Zod validation, JWT (jose)                             |
| Data      | PostgreSQL 16 (generated `tsvector` + GIN index, advisory locks), Redis 7 (pub/sub, distributed locks)                       |
| Testing   | Vitest (unit + integration against real Postgres and Redis), Playwright (end-to-end), axe-core (accessibility)               |
| Ops       | Docker multi-stage builds, Docker Compose, Nginx (WebSocket load balancing), GitHub Actions, GHCR, Trivy, CodeQL, Dependabot |

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React + CodeMirror + Y.Doc] -->|HTTPS| N[Nginx]
  B -->|WebSocket| N
  N --> W[Next.js<br/>UI, auth, sharing, search]
  N -->|round robin| C1[Collab node 1]
  N -->|round robin| C2[Collab node 2]
  W --> P[(Postgres)]
  C1 --> P
  C2 --> P
  C1 <--> R[(Redis)]
  C2 <--> R
```

The **web app** owns users, sessions, permissions, sharing, search and version history.
The **collab server** owns live editing: it authenticates sockets with a short-lived signed token
from the web app, keeps documents in memory while people edit, persists them to Postgres and
relays updates between nodes through Redis. The two only share the database and a secret.
Request flows are described in [docs/architecture.md](docs/architecture.md).

```
apps/
  web/        Next.js app: UI, auth, Server Actions, public pages, Playwright tests
  collab/     Hocuspocus server: token auth, persistence, Redis fan-out, metrics
packages/
  db/         Drizzle schema, migrations, queries, test database helper
  shared/     Roles, signed collab tokens, validation schemas (used by both apps)
deploy/       Nginx config
```

## Run it

**With Docker** (everything, including two collab nodes behind Nginx):

```bash
docker compose up --build
docker compose run --rm migrate node seed.mjs   # optional demo data
```

Open http://localhost:8080 and sign in as `demo@inkwell.dev` / `inkwell-demo`. Open a second
browser as `sam@inkwell.dev` / `inkwell-demo` to see live collaboration.

**For development** (Node 22+, pnpm 10, Postgres and Redis running locally):

```bash
pnpm install
cp .env.example apps/web/.env.local
pnpm db:migrate && pnpm db:seed
pnpm dev                       # web on :3000, collab on :1234
```

## Tests

```bash
pnpm test                      # unit tests (40)
pnpm test:integration          # against real Postgres + Redis (21)
pnpm test:e2e                  # Playwright against a running stack (13)
```

- **Unit:** token signing and expiry, role logic, search query building, markdown sanitizing
  (XSS), diffing, minimal-edit restore, open-redirect protection.
- **Integration:** every test gets its own freshly migrated database. Covers access control,
  search ranking and permissions, version snapshots and trimming, socket authentication,
  read-only viewers, persistence across server restarts, and **two collab nodes syncing a
  document through Redis**.
- **End-to-end:** sign-up and sign-in, two users editing at once with presence and cursors,
  viewer restrictions, strangers getting 404s, search, version restore, public pages that
  strip `<script>`, deletion, and axe scans of every page in light and dark mode.

CI runs lint, types, formatting and unit tests; integration tests with Postgres and Redis
service containers (and fails if the schema changed without a migration); and the end-to-end
suite against the production Docker images, behind Nginx, with two collab nodes. On `main`
it publishes the images to GHCR and scans them with Trivy.

## Design decisions

**Why a CRDT instead of operational transforms or "last write wins"?**
Yjs merges concurrent edits deterministically on every client without a central authority,
which is what makes offline editing and multiple sync servers possible. OT needs one server
to order every operation. Last write wins loses people's work.

**Why a separate collaboration server?**
Long-lived WebSockets and in-memory documents don't fit a request/response server or
serverless functions. Splitting them lets the web app stay stateless and lets the sync layer
scale on its own. They are decoupled by a signed token, so the collab server never reads
the auth tables.

**How does it scale past one node?**
Each node publishes document and awareness updates to Redis and subscribes to the documents
its clients have open. Nginx can therefore balance connections round-robin with no sticky
sessions. A Redis lock makes sure only one node persists a document at a time, and the
integration suite proves two nodes stay in sync.

**Why short-lived tokens checked at connect time?**
The browser fetches a new 5-minute token on every reconnect, so removing someone's access
takes effect at their next reconnect without the collab server querying Postgres on every
message. Viewers are enforced on the server (read-only connections), not just hidden buttons.

**Why store both the Yjs binary and plain text?**
The binary state is the source of truth and keeps the CRDT history needed for merging.
The text copy powers full-text search, previews and public pages without decoding Yjs
in SQL. A generated `tsvector` column keeps the index in sync automatically.

**Why build the search query by hand?**
Search-as-you-type needs prefix matches (`colla` should find "collaborate"), which
`websearch_to_tsquery` can't do. Splitting on Unicode letters and digits drops every tsquery
operator, so user input can never cause a syntax error, and the `simple` dictionary works
for any language instead of only English stemming.

**Why Server Actions for mutations?**
They keep validation (Zod) and authorization next to the data, with no hand-written API
layer to keep in sync. Every action re-checks the caller's role; the UI hiding a button is
never the only protection.

## Security notes

- Passwords hashed by Better Auth (scrypt); sessions in httpOnly cookies; per-IP rate limits on auth.
- Every document read and write checks the role in the database; missing and forbidden both return 404.
- Markdown is rendered with `rehype-sanitize`, so scripts, event handlers and `javascript:` links are stripped.
- Search snippets are escaped before only `<mark>` tags are restored.
- Sign-in redirects only accept same-site paths (no open redirects).
- Security headers on every response; images run as a non-root user.

## License

MIT

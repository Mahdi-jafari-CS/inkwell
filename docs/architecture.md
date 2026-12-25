# Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js UI<br/>React 19 + CodeMirror 6]
    YDoc[(Y.Doc<br/>CRDT)]
    IDB[(IndexedDB<br/>offline copy)]
    UI <--> YDoc
    YDoc <--> IDB
  end

  subgraph Edge
    NGINX[Nginx<br/>/ and /collab]
  end

  subgraph App
    WEB[Next.js server<br/>App Router, Server Actions,<br/>Better Auth]
    C1[Collab node 1<br/>Hocuspocus]
    C2[Collab node 2<br/>Hocuspocus]
  end

  PG[(Postgres 16<br/>users, docs, versions,<br/>full-text index)]
  REDIS[(Redis<br/>pub/sub + locks)]

  UI -- HTTPS --> NGINX
  YDoc -- WebSocket --> NGINX
  NGINX --> WEB
  NGINX -- round robin --> C1
  NGINX -- round robin --> C2
  WEB -- sessions, sharing, search --> PG
  C1 & C2 -- load / store Yjs state --> PG
  C1 <-- updates + awareness --> REDIS
  C2 <-- updates + awareness --> REDIS
```

## Request flows

**Opening a document**

1. The page is a Server Component. It checks the session and the caller's role
   (`owner`, `editor` or `viewer`) in one query and returns 404 for both "missing"
   and "not shared with you", so private documents never leak their existence.
2. The editor asks `GET /api/docs/:id/token` for a signed JWT (HS256, 5 minutes)
   holding the user id, document id, role, display name and cursor color.
3. The browser opens a WebSocket to `/collab`. The collab node verifies the token,
   refuses tokens minted for another document, and marks viewers' connections
   read-only, so the server drops their updates even if the UI is bypassed.
4. Yjs syncs the state vector: the client receives only what it doesn't have yet.

**Typing**

Every keystroke becomes a small CRDT update. The collab node applies it, broadcasts
it to local sockets and publishes it to Redis, where the other nodes pick it up.
Cursors and presence travel the same way as Yjs _awareness_ messages.

**Persisting**

Stores are debounced (2 s, at most every 10 s) and guarded by a Redis lock so only
one node writes a document at a time. Each store writes the binary Yjs state plus a
plain-text projection, which feeds a generated `tsvector` column with a GIN index.
After a store, a transaction takes an automatic version snapshot when the last one
is more than 10 minutes old and the text changed (serialised per document with
`pg_advisory_xact_lock`), then trims old automatic snapshots.

**Graceful shutdown**

On `SIGTERM` the collab server stores every loaded document before closing sockets.
Clients reconnect to the other node, and their offline queue (IndexedDB) fills any gap.

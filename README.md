# ts-sse-stream-hook

Resilient React hook consuming fetch POST Server-Sent Events with abort control, chunk-safe parsing, and optional auto-reconnect.

Built in TypeScript for React and local-first web applications—lightweight, strictly typed, and verified with Vitest.

## Problem

Browser `EventSource` only supports GET and cannot send a JSON body. Streaming chat and agent APIs often need POST SSE. This hook reads `fetch` response bodies incrementally, parses events across chunk boundaries, and exposes connection state.

## Quickstart

1. Install:

```bash
npm install
```

2. Consume a POST stream:

```tsx
import { useSSEStream } from 'ts-sse-stream-hook';

const { events, status, close } = useSSEStream('http://localhost:8080/v1/chat/completions', {
  body: { model: 'llama3.1', messages: [], stream: true },
  reconnect: true,
});
```

3. Run checks:

```bash
npm run lint && npm test && npm run build
```

## Architecture

`SSEParser` is a transport-independent state machine for LF/CRLF, comments, multi-line data, IDs, and retry fields. `useSSEStream` owns an `AbortController`, decodes bytes with `TextDecoder`, caps retained events, and retries with exponential backoff when enabled.

## Usage

```tsx
const { events, status, error, close } = useSSEStream(url, {
  body: { prompt: 'hello' },
  token: '...',
  onEvent: (event) => console.log(event.data),
});
```

Options are `body`, `headers`, `onEvent`, `reconnect`, `maxRetries`, and `token`. The hook returns `events`, `status`, `error`, `close`, and `retries`.

## License

Apache-2.0. See [LICENSE](LICENSE).

import { useCallback, useEffect, useRef, useState } from "react";
import { SSEParser, type SSEEvent } from "./parser.js";

export type SSEStatus = "idle" | "connecting" | "open" | "closed" | "error";

export interface UseSSEStreamOptions {
  body?: unknown;
  headers?: Record<string, string>;
  onEvent?: (event: SSEEvent) => void;
  reconnect?: boolean;
  maxRetries?: number;
  token?: string;
}

const baseDelay = 500;
const maxDelay = 10_000;

export function useSSEStream(url: string | null, options: UseSSEStreamOptions = {}) {
  const [events, setEvents] = useState<SSEEvent[]>([]);
  const [status, setStatus] = useState<SSEStatus>("idle");
  const [error, setError] = useState<Error | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const retryRef = useRef(0);

  const close = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus("closed");
  }, []);

  useEffect(() => {
    if (!url) return undefined;
    let cancelled = false;
    const controller = new AbortController();
    abortRef.current = controller;
    const parser = new SSEParser();

    async function consume() {
      let attempt = 0;
      while (!cancelled) {
        setStatus("connecting");
        setError(null);
        try {
          const headers: Record<string, string> = {
            Accept: "text/event-stream",
            ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
            ...options.headers,
          };
          const init: RequestInit = {
            method: options.body !== undefined ? "POST" : "GET",
            headers,
            signal: controller.signal,
          };
          if (options.body !== undefined) {
            headers["Content-Type"] = "application/json";
            init.body = JSON.stringify(options.body);
          }
          const response = await fetch(url as string, init);
          if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
          setStatus("open");
          retryRef.current = 0;
          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            const parsed = parser.push(decoder.decode(value, { stream: true }));
            for (const event of parsed) {
              setEvents((prev) => [...prev.slice(-499), event]);
              options.onEvent?.(event);
            }
          }
          const tail = parser.flush();
          for (const event of tail) {
            setEvents((prev) => [...prev.slice(-499), event]);
            options.onEvent?.(event);
          }
          if (!options.reconnect) break;
        } catch (err) {
          if (cancelled || controller.signal.aborted) break;
          setStatus("error");
          setError(err instanceof Error ? err : new Error(String(err)));
          const maxRetries = options.maxRetries ?? 5;
          if (!options.reconnect || attempt >= maxRetries) break;
          attempt += 1;
          retryRef.current = attempt;
          await new Promise((resolve) =>
            setTimeout(resolve, Math.min(maxDelay, baseDelay * 2 ** attempt)),
          );
          continue;
        }
        break;
      }
      if (!cancelled) setStatus((prev) => (prev === "open" ? "closed" : prev));
    }

    void consume();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // Reconnect intentionally depends on url/body identity from the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, JSON.stringify(options.body ?? null), options.token]);

  return { events, status, error, close, retries: retryRef.current };
}

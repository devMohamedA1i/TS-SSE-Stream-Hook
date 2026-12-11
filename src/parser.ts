export interface SSEEvent {
  event: string;
  data: string;
  id?: string;
  retry?: number;
}

export class SSEParser {
  private buffer = "";
  private dataLines: string[] = [];
  private eventType = "message";
  private lastId: string | undefined;
  private retryMs: number | undefined;

  push(chunk: string): SSEEvent[] {
    this.buffer += chunk.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const events: SSEEvent[] = [];
    let boundary = this.buffer.indexOf("\n\n");
    while (boundary >= 0) {
      const block = this.buffer.slice(0, boundary);
      this.buffer = this.buffer.slice(boundary + 2);
      const event = this.parseBlock(block);
      if (event) events.push(event);
      boundary = this.buffer.indexOf("\n\n");
    }
    return events;
  }

  flush(): SSEEvent[] {
    if (!this.buffer && this.dataLines.length === 0) return [];
    const block = this.buffer;
    this.buffer = "";
    const event = this.parseBlock(block);
    return event ? [event] : [];
  }

  private parseBlock(block: string): SSEEvent | null {
    let hasData = false;
    for (const line of block.split("\n")) {
      if (!line || line.startsWith(":")) continue;
      const colon = line.indexOf(":");
      const field = colon >= 0 ? line.slice(0, colon) : line;
      const value = colon >= 0 ? line.slice(colon + 1).replace(/^ /, "") : "";
      if (field === "data") {
        this.dataLines.push(value);
        hasData = true;
      } else if (field === "event") {
        this.eventType = value || "message";
      } else if (field === "id") {
        this.lastId = value;
      } else if (field === "retry") {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) this.retryMs = parsed;
      }
    }
    if (!hasData && this.dataLines.length === 0) {
      this.eventType = "message";
      return null;
    }
    const event: SSEEvent = {
      event: this.eventType,
      data: this.dataLines.join("\n"),
      ...(this.lastId !== undefined ? { id: this.lastId } : {}),
      ...(this.retryMs !== undefined ? { retry: this.retryMs } : {}),
    };
    this.dataLines = [];
    this.eventType = "message";
    return event;
  }
}

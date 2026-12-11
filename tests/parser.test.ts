import { describe, expect, it } from "vitest";
import { SSEParser } from "../src/parser";
import { createInitializeRequest as _unused } from "../src/index";
void _unused;

describe("SSEParser", () => {
  it("parses a simple event", () => {
    const parser = new SSEParser();
    const events = parser.push("event: note\ndata: hello\n\n");
    expect(events).toEqual([{ event: "note", data: "hello" }]);
  });

  it("handles split chunks and CRLF", () => {
    const parser = new SSEParser();
    expect(parser.push("data: hel")).toEqual([]);
    expect(parser.push("lo\r\n\r\n")).toEqual([{ event: "message", data: "hello" }]);
  });

  it("joins multiline data and ignores comments", () => {
    const parser = new SSEParser();
    const events = parser.push(": heartbeat\ndata: one\ndata: two\nid: 42\n\n");
    expect(events[0]).toEqual({ event: "message", data: "one\ntwo", id: "42" });
  });

  it("flushes a final event without trailing blank line", () => {
    const parser = new SSEParser();
    parser.push("data: tail");
    expect(parser.flush()).toEqual([{ event: "message", data: "tail" }]);
  });
});

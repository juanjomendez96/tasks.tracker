import { expect, test } from "@playwright/test";
import {
  LIMITS,
  cachedDrafts,
  countWithPrefix,
  putDraft,
  readDrafts,
  removeAllDrafts,
  removeDraft,
  removeDraftsWithPrefix,
} from "../../frontend/src/lib/drafts";

// TT-072: the draft store is plain TypeScript, so these tests need no browser: they run in Node against a
// fake localStorage that can be made to fail, like a blocked or full browser store.

class FakeStorage {
  data = new Map<string, string>();
  fail: "none" | "get" | "set" | "all" = "none";
  getItem(k: string) {
    if (this.fail === "get" || this.fail === "all") throw new Error("blocked");
    return this.data.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    if (this.fail === "set" || this.fail === "all") throw new Error("full");
    this.data.set(k, v);
  }
  removeItem(k: string) {
    if (this.fail === "all") throw new Error("blocked");
    this.data.delete(k);
  }
}

let store: FakeStorage;
test.beforeEach(() => {
  store = new FakeStorage();
  (globalThis as unknown as { localStorage: FakeStorage }).localStorage = store;
});

const DAY = 86_400_000;

test("TEST-TT-072-01 drafts are kept per person under tt.drafts.<username>", () => {
  // TEST-TT-072-01 verifies REQ-TT-072-01.
  expect(putDraft("ana", "task:1:description", "hello", "")).toBe("kept");
  expect(putDraft("bo", "task:1:description", "other", "")).toBe("kept");
  expect([...store.data.keys()].sort()).toEqual(["tt.drafts.ana", "tt.drafts.bo"]);
  expect(readDrafts("ana")["task:1:description"].text).toBe("hello");
  expect(readDrafts("bo")["task:1:description"].text).toBe("other");
  expect(readDrafts("cy")).toEqual({});
});

test("TEST-TT-072-01 blocked, full or malformed storage means no drafts and never throws", () => {
  // TEST-TT-072-01 verifies REQ-TT-072-01.
  store.fail = "all";
  expect(readDrafts("ana")).toEqual({});
  expect(putDraft("ana", "task:1:output", "x", "")).toBe("unavailable");
  expect(() => removeDraft("ana", "task:1:output")).not.toThrow();
  expect(() => removeAllDrafts("ana")).not.toThrow();
  store.fail = "none";
  for (const junk of ["not json", "[]", "null", "3", '{"a":1}', '{"a":{"text":1,"base":"","at":1}}']) {
    store.data.set("tt.drafts.ana", junk);
    expect(readDrafts("ana")).toEqual({});
  }
  // A good entry beside a bad one survives.
  store.data.set(
    "tt.drafts.ana",
    JSON.stringify({ bad: 1, good: { text: "t", base: "", at: Date.now() } }),
  );
  expect(Object.keys(readDrafts("ana"))).toEqual(["good"]);
  // Reads work while only writes fail, and writes report it.
  store.fail = "set";
  expect(readDrafts("ana").good.text).toBe("t");
  expect(putDraft("ana", "other", "x", "")).toBe("unavailable");
});

test("TEST-TT-072-02 a draft over the size limit is refused, not cut", () => {
  // TEST-TT-072-02 verifies REQ-TT-072-02.
  expect(putDraft("ana", "k", "a".repeat(LIMITS.chars), "")).toBe("kept");
  expect(putDraft("ana", "k", "a".repeat(LIMITS.chars + 1), "")).toBe("too-large");
  expect(readDrafts("ana").k.text).toHaveLength(LIMITS.chars); // the earlier text stays
});

test("TEST-TT-072-02 at most 50 drafts: the oldest go first", () => {
  // TEST-TT-072-02 verifies REQ-TT-072-02.
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < LIMITS.count + 5; i++) putDraft("ana", `k${i}`, `t${i}`, "", "", t0 + i);
  const keys = Object.keys(readDrafts("ana", t0 + 1000));
  expect(keys).toHaveLength(LIMITS.count);
  expect(keys).not.toContain("k0");
  expect(keys).toContain(`k${LIMITS.count + 4}`);
});

test("TEST-TT-072-02 drafts older than 30 days are dropped", () => {
  // TEST-TT-072-02 verifies REQ-TT-072-02.
  const t0 = 1_700_000_000_000;
  putDraft("ana", "old", "x", "", "", t0);
  putDraft("ana", "new", "y", "", "", t0 + 29 * DAY);
  expect(Object.keys(readDrafts("ana", t0 + 30 * DAY + 1))).toEqual(["new"]);
  expect(Object.keys(readDrafts("ana", t0 + 60 * DAY))).toEqual([]);
});

test("TEST-TT-072-03 text equal to the saved value, or empty, is no draft", () => {
  // TEST-TT-072-03 verifies REQ-TT-072-03.
  expect(putDraft("ana", "k", "typed", "saved")).toBe("kept");
  expect(putDraft("ana", "k", "saved", "saved")).toBe("removed");
  expect(readDrafts("ana")).toEqual({});
  putDraft("ana", "k", "typed", "saved");
  expect(putDraft("ana", "k", "", "")).toBe("removed");
  expect(readDrafts("ana")).toEqual({});
});

test("TEST-TT-072-03 a draft remembers the saved text it started from", () => {
  // TEST-TT-072-03 verifies REQ-TT-072-03.
  putDraft("ana", "k", "one", "saved v1");
  putDraft("ana", "k", "one two", "saved v1");
  expect(readDrafts("ana").k).toMatchObject({ text: "one two", base: "saved v1" });
});

test("TEST-TT-072-14 removing an item's drafts, one draft, or all of a person's", () => {
  // TEST-TT-072-14 verifies REQ-TT-072-14.
  putDraft("ana", "task:7:description", "a", "");
  putDraft("ana", "task:7:comment", "b", "");
  putDraft("ana", "task:70:description", "c", "");
  putDraft("ana", "idea:7:title", "d", "x");
  expect(countWithPrefix(readDrafts("ana"), "task:7:")).toBe(2);
  removeDraftsWithPrefix("ana", "task:7:");
  expect(Object.keys(readDrafts("ana")).sort()).toEqual(["idea:7:title", "task:70:description"]);
  removeDraft("ana", "idea:7:title");
  expect(Object.keys(readDrafts("ana"))).toEqual(["task:70:description"]);
  putDraft("bo", "task:7:description", "mine", "");
  removeAllDrafts("ana");
  expect(store.data.has("tt.drafts.ana")).toBe(false);
  expect(readDrafts("bo")["task:7:description"].text).toBe("mine");
});

test("TEST-TT-072-03 a stale draft edited back to its old base text stays a draft; only the current saved text ends it", () => {
  // TEST-TT-072-03 verifies REQ-TT-072-03.
  // The draft started from "v1"; someone saved "v2" since. Typing "v1" again is still different from "v2".
  expect(putDraft("ana", "k", "v1 and more", "v1", "v2")).toBe("kept");
  expect(putDraft("ana", "k", "v1", "v1", "v2")).toBe("kept");
  expect(readDrafts("ana").k).toMatchObject({ text: "v1", base: "v1" });
  // Typing the current saved text ends it.
  expect(putDraft("ana", "k", "v2", "v1", "v2")).toBe("removed");
  expect(readDrafts("ana")).toEqual({});
});

test("TEST-TT-072-05 one parse of the drafts is shared by every reader of the same stored text", () => {
  // TEST-TT-072-05 verifies REQ-TT-072-05 (the markers on many cards must stay cheap).
  putDraft("ana", "task:1:title", "a", "b");
  const raw = store.data.get("tt.drafts.ana")!;
  expect(cachedDrafts(raw)).toBe(cachedDrafts(raw));
  putDraft("ana", "task:2:title", "c", "d");
  const next = store.data.get("tt.drafts.ana")!;
  expect(cachedDrafts(next)).not.toBe(cachedDrafts(raw));
  expect(Object.keys(cachedDrafts(next)).sort()).toEqual(["task:1:title", "task:2:title"]);
  expect(cachedDrafts("")).toEqual({});
});

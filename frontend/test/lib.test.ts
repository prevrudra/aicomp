import assert from "node:assert/strict";
import { test } from "node:test";
import { getJson, postJson, stormQuery } from "../lib/api.ts";
import { DEPTH_CLASSES, drawDepth } from "../lib/depth.ts";
import { fill, KIND, LEVEL, RAIN, STRINGS, translator } from "../lib/i18n.ts";

const answerWith = (response: Response) => {
  const calls: [string, RequestInit | undefined][] = [];
  globalThis.fetch = async (url, init) => {
    calls.push([String(url), init]);
    return response;
  };
  return calls;
};

/** Draws one frame of a 2 x 2 grid and returns the pixel colours. */
const draw = (depths: number[], frame = 0) => {
  const size = 6;
  const data = new Uint8ClampedArray(size * size * 4);
  const context = { createImageData: () => ({ data }), putImageData: () => {} };
  const canvas = { width: size, height: size, getContext: () => context } as unknown as HTMLCanvasElement;
  drawDepth(canvas, { nx: 2, ny: 2, west: 0, south: 0, east: 1, north: 1 }, new Uint8Array(depths), frame);
  return data;
};

test("every text has English and Hindi with the same blanks to fill", () => {
  const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, text] of Object.entries({ ...STRINGS, ...KIND, ...RAIN, ...LEVEL })) {
    assert.ok(text.en.trim() && text.hi.trim(), key);
    assert.deepEqual(blanks(text.hi), blanks(text.en), key);
  }
});

test("translator picks the language and fills in values", () => {
  assert.equal(translator("hi")("retry"), STRINGS.retry.hi);
  assert.equal(translator("en")("repPeople", { n: 4 }), "4 people");
  assert.equal(fill("{a} and {a}", { a: 1 }), "1 and 1");
});

test("dry ground is transparent and deep water takes the darkest class", () => {
  assert.ok(draw([0, 0, 0, 0]).every((v) => v === 0));
  const deep = draw([60, 60, 60, 60]); // 60 units of 2 cm
  assert.deepEqual([...deep.slice(0, 3)], [...DEPTH_CLASSES.at(-1)!.colour]);
  assert.ok(deep[3] > 0);
});

test("each frame is read from its own part of the data", () => {
  const twoFrames = [0, 0, 0, 0, 10, 10, 10, 10]; // dry, then 20 cm
  assert.equal(draw(twoFrames, 0)[3], 0);
  assert.deepEqual([...draw(twoFrames, 1).slice(0, 3)], [...DEPTH_CLASSES[1].colour]);
});

test("a storm becomes a query the server understands", () => {
  assert.equal(
    stormQuery({ rainMm: 60, hours: 3, blockage: 0.9, wet: false }),
    "rainMm=60&hours=3&blockage=0.9&wet=false",
  );
});

test("the server's own explanation is shown when a request fails", async () => {
  answerWith(Response.json({ detail: "That point is outside Jabalpur" }, { status: 400 }));
  await assert.rejects(postJson("/api/reports", {}), { message: "That point is outside Jabalpur" });
  answerWith(new Response("<html>", { status: 502, statusText: "Bad Gateway" }));
  await assert.rejects(getJson("/api/city"), { message: "502 Bad Gateway" });
});

test("posts are sent as JSON", async () => {
  const calls = answerWith(Response.json({ id: 1 }));
  assert.deepEqual(await postJson("/api/reports", { kind: "OPEN_CHAMBER" }), { id: 1 });
  assert.equal(calls[0][1]?.method, "POST");
  assert.equal(calls[0][1]?.body, '{"kind":"OPEN_CHAMBER"}');
});

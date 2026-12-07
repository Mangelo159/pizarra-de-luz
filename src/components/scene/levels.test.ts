import assert from "node:assert/strict";
import { test } from "node:test";
import { levelFor } from "./createScene.ts";

test("elige la animación según los nombres en cola", () => {
  assert.deepEqual([1, 2, 3, 5, 6, 15, 16, 120].map(levelFor), [0, 0, 1, 1, 2, 2, 3, 3]);
});

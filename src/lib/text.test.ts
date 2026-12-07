import assert from "node:assert/strict";
import { test } from "node:test";
import { firstInvalidChar, normalize, validateText } from "./text.ts";

test("acepta letras, tildes, ñ y espacios", () => {
  assert.equal(validateText("  María   Núñez ", 15), null);
  assert.equal(normalize("  María   Núñez "), "María Núñez");
});

test("rechaza números y símbolos e indica cuál", () => {
  assert.equal(firstInvalidChar("Ana-María"), "-");
  assert.match(validateText("Ana2", 15)!, /«2»/);
  assert.match(validateText("O'Neil", 15)!, /«'»/);
});

test("respeta el máximo de caracteres", () => {
  assert.equal(validateText("a".repeat(15), 15), null);
  assert.match(validateText("a".repeat(16), 15)!, /Máximo 15/);
  assert.match(validateText("   ", 15)!, /Escribe/);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_QR, contrast, qrCenterImage, qrStyleOf, qrWarning } from "./qr.ts";

test("contraste: negro sobre blanco es 21", () => {
  assert.equal(Math.round(contrast("#000000", "#FFFFFF")), 21);
});

test("el estilo por defecto se lee bien", () => {
  assert.equal(qrWarning(DEFAULT_QR), null);
});

test("avisa si los puntos son claros o invertidos", () => {
  assert.match(qrWarning({ ...DEFAULT_QR, color: "#FDC80A" })!, /contraste/);
  assert.match(qrWarning({ ...DEFAULT_QR, color: "#FFFFFF", cornerColor: "#FFFFFF", background: "#120A1F" })!, /claros/);
});

test("elige la imagen del centro", () => {
  assert.equal(qrCenterImage(DEFAULT_QR, "/logo.png"), "/logo.png");
  assert.equal(qrCenterImage({ ...DEFAULT_QR, center: "image", image: "/mia.png" }, "/logo.png"), "/mia.png");
  assert.equal(qrCenterImage({ ...DEFAULT_QR, center: "none" }, "/logo.png"), undefined);
  assert.equal(qrCenterImage(DEFAULT_QR, null), undefined);
});

test("las pizarras viejas sin estilo usan el de por defecto", () => {
  assert.deepEqual(qrStyleOf({}), DEFAULT_QR);
  assert.equal(qrStyleOf({ dots: "dots" }).dots, "dots");
});

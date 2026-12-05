import { test, expect } from "@playwright/test";
import { appPayLink, platformOf, upiLink } from "../../src/lib/events/upi";

const link = upiLink({ upiId: "hana.test@okaxis", payee: "Hana", pricePaise: 80000, note: "Pay night Ravi" });
const query = link.split("?")[1];

test("Android opens the named app through an intent with its package", () => {
  expect(appPayLink("gpay", link, "android")).toBe(
    `intent://pay?${query}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;end`,
  );
  expect(appPayLink("phonepe", link, "android")).toContain(";package=com.phonepe.app;end");
  expect(appPayLink("paytm", link, "android")).toContain(";package=net.one97.paytm;end");
});

test("iPhone opens each app by its own scheme, with the same payment", () => {
  expect(appPayLink("gpay", link, "ios")).toBe(`gpay://upi/pay?${query}`);
  expect(appPayLink("phonepe", link, "ios")).toBe(`phonepe://pay?${query}`);
  expect(appPayLink("paytm", link, "ios")).toBe(`paytmmp://pay?${query}`);
});

test("anything else keeps the plain UPI link", () => {
  expect(appPayLink("gpay", link, "other")).toBe(link);
});

test("platform from the user agent; iPadOS reports a Mac with touch", () => {
  expect(platformOf("Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120 Mobile")).toBe("android");
  expect(platformOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("ios");
  expect(platformOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605", 5)).toBe("ios");
  expect(platformOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605", 0)).toBe("other");
});

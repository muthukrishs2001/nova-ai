import { test, expect } from "@playwright/test";

const BASE_URL = "http://localhost:5173";
const API_URL = "http://localhost:5000/api";

test.describe("N.O.V.A. Mark III HUD & Security Audit", () => {
  test("1. Login Screen & Circular Brand Emblem Load", async ({ page }) => {
    await page.goto(BASE_URL);
    await expect(page.locator("h2.nova-title")).toHaveText("N.O.V.A.");
    await expect(page.locator('img[alt="N.O.V.A."]')).toBeVisible();
  });

  test("2. Security Check: Wrong Password Triggers Intruder Alert", async ({ page }) => {
    await page.goto(BASE_URL);
    await page.fill('input[placeholder*="Username"]', "hacker_test");
    await page.fill('input[type="password"]', "wrong_pass_999");
    await page.click('button[type="submit"]');

    await expect(page.locator("text=ACCESS DENIED")).toBeVisible({ timeout: 6000 });
  });

  test("3. Security Check: Unauthenticated API Access Blocked (401)", async ({ request }) => {
    const res = await request.get(`${API_URL}/control/admin-overview`);
    expect([401, 403]).toContain(res.status());
  });

  test("4. Security Check: NoSQL Injection Payload Rejected", async ({ request }) => {
    const res = await request.post(`${API_URL}/auth/login`, {
      data: {
        username: { $gt: "" },
        password: { $gt: "" },
      },
    });
    // Must NEVER return 200 OK (Token granted) for NoSQL operator payloads
    expect(res.status()).not.toBe(200);
    const body = await res.json();
    expect(body.token).toBeUndefined();
  });

  test("5. Admin HUD Split Layout, Arc Reactor & Responsive Check", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("nova_token", "test_mock_token");
      localStorage.setItem(
        "nova_user",
        JSON.stringify({
          id: "admin_1",
          username: "Muthu Krishnan",
          email: "moro19122001@gmail.com",
          role: "owner",
          deviceLinkMode: true,
        })
      );
    });

    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(BASE_URL);

    await expect(page.locator("h1.nova-title")).toHaveText("N.O.V.A");
    await expect(page.locator(".nova-subtitle")).toHaveText("AI SYSTEM");
    await expect(page.locator(".role-pill-label")).toHaveText("ADMIN");
    await expect(page.locator("svg.reactor-svg")).toBeVisible();

    await page.click(".module-dropdown-btn");
    await expect(page.locator(".module-dropdown-menu")).toBeVisible();
    await page.click('button:has-text("HISTORY")');
    await expect(page.locator(".history-modal")).toBeVisible();
    await page.click('button:has-text("CLOSE")');

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator("svg.reactor-svg")).toBeVisible();
    await expect(page.locator(".whatsapp-input-bar")).toBeVisible();
  });

  test("6. Guest Isolation Check: Admin Controls Hidden for Guests", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("nova_token", "guest_mock_token");
      localStorage.setItem(
        "nova_user",
        JSON.stringify({
          id: "guest_1",
          username: "GuestUser",
          role: "guest",
          deviceLinkMode: false,
        })
      );
    });

    await page.goto(BASE_URL);
    await expect(page.locator(".role-pill-label")).toHaveText("GUEST");
    await expect(page.locator('button:has-text("PERMISSIONS & ADMIN")')).toHaveCount(0);
    await expect(page.locator('button:has-text("MY PROFILE & VOICE")')).toBeVisible();
  });
});
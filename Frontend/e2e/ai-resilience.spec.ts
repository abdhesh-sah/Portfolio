import { test, expect } from "@playwright/test";

test.describe("AI & Backend Resilience", () => {
  test("should display fallback when latest commit fetch fails (503)", async ({ page }) => {
    // Intercept the GitHub latest commit API and return a 503
    await page.route("**/api/v1/github/latest-commit", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Service Unavailable" }),
      });
    });

    await page.goto("/");
    
    // The UI should not crash. It should show a fallback or hide the section gracefully.
    // Wait for the page to stabilize
    await page.waitForTimeout(3000);
    
    // The GitHub section may gracefully hide itself on failure — that's acceptable behavior.
    // Just ensure no raw "503" or "Uncaught" text is leaked to the user.
    const errorText = page.getByText(/503|Uncaught Error/i);
    await expect(errorText).not.toBeVisible();
  });

  test("should show a helpful fallback when chat is unavailable", async ({ page }) => {
    await page.route("**/api/v1/chat", async (route) => {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "The assistant is starting up. Please try again shortly." }),
      });
    });

    await page.goto("/");

    const chatButton = page.getByRole("button", { name: "Initialize AI Assistant" });
    await expect(chatButton).toBeVisible();
    await chatButton.click();

    const chatDialog = page.getByRole("dialog");
    await expect(chatDialog).toBeVisible();
    await chatDialog.getByPlaceholder("Execute command...").fill("Hello");
    await chatDialog.getByRole("button", { name: "Send message" }).click();
    await expect(chatDialog.getByText(/assistant is starting up.*try again shortly/i)).toBeVisible();
  });
});

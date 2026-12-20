import { expect, test } from "@playwright/test";

test("arranca sin red tras la primera visita", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator(".sync")).toContainText("Sincronizado");
  await page.locator("nav").getByText("Equipos").click();
  await page.getByRole("button", { name: "Nuevo equipo" }).click();
  await page.locator('input[name="name"]').fill("Cadete B");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator(".sync")).toContainText("Sincronizado");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // la página queda controlada por el service worker
  await expect(page.locator(".sync")).toContainText("Sincronizado");

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Handball Coach").first()).toBeVisible();
  await expect(page.getByLabel("Equipo activo")).toContainText("Cadete B");
  await expect(page.locator(".sync")).toContainText("Sin conexión");
});

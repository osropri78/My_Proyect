import { expect, test } from "@playwright/test";

const status = (page: import("@playwright/test").Page) => page.locator(".sync");

test.describe.serial("sincronización", () => {
  test("crea un equipo y persiste tras recargar", async ({ page }) => {
    await page.goto("/");
    await expect(status(page)).toContainText("Sincronizado");
    await page.locator("nav").getByText("Equipos").click();
    await page.getByRole("button", { name: "Nuevo equipo" }).click();
    await page.locator('input[name="name"]').fill("Infantil A");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(status(page)).toContainText("Sincronizado");
    await page.reload();
    await expect(status(page)).toContainText("Sincronizado");
    await expect(page.getByLabel("Equipo activo")).toContainText("Infantil A");
  });

  test("sin conexión muestra la caché y guarda pendientes", async ({ page, context }) => {
    await page.goto("/");
    await expect(status(page)).toContainText("Sincronizado");
    await page.getByLabel("Equipo activo").selectOption({ label: "Infantil A" });
    await context.setOffline(true);
    await page.locator("nav").getByText("Jugadores").click();
    await page.getByRole("button", { name: "Nuevo jugador" }).click();
    await page.locator('input[name="name"]').fill("Ana");
    await page.locator('input[name="number"]').fill("7");
    await page.getByRole("button", { name: "Guardar" }).click();
    await expect(status(page)).toContainText("Sin conexión");
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(status(page)).toContainText("Sincronizado");
    await page.reload();
    await page.getByLabel("Equipo activo").selectOption({ label: "Infantil A" });
    await page.locator("nav").getByText("Jugadores").click();
    await expect(page.locator("table")).toContainText("Ana");
  });
});

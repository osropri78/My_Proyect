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

test.describe.serial("asistente", () => {
  const plan = {
    title: "Defensa 6:0",
    objective: "Mejorar la defensa",
    blocks: [
      { name: "Calentamiento con balón", minutes: 20 },
      { name: "Desplazamientos defensivos", minutes: 40 },
      { name: "Partido condicionado", minutes: 30 },
    ],
  };

  test("genera un plan con IA y lo guarda como entrenamiento", async ({ page }) => {
    let sent: any = null;
    await page.route("**/api/ai/plan", async (route) => {
      sent = route.request().postDataJSON();
      await route.fulfill({ json: plan });
    });
    await page.goto("/");
    await expect(status(page)).toContainText("Sincronizado");
    await page.getByLabel("Equipo activo").selectOption({ label: "Infantil A" });
    await page.locator("nav").getByText("Asistente").click();
    await page.getByPlaceholder("Mejorar el ataque colectivo").fill("Mejorar la defensa");
    await page.getByRole("button", { name: "Generar con IA" }).click();
    await expect(page.getByTestId("plan-block")).toHaveCount(3);
    expect(sent.objective).toBe("Mejorar la defensa");
    await page.getByRole("button", { name: "Guardar entrenamiento" }).click();
    await expect(page.getByRole("heading", { name: "Entrenamientos" })).toBeVisible();
    await expect(page.locator("main")).toContainText("Defensa 6:0");
  });

  test("muestra el error si la IA no está configurada", async ({ page }) => {
    await page.route("**/api/ai/plan", (route) =>
      route.fulfill({ status: 503, json: { error: "La IA no está configurada" } }),
    );
    await page.goto("/");
    await expect(status(page)).toContainText("Sincronizado");
    await page.locator("nav").getByText("Asistente").click();
    await page.getByPlaceholder("Mejorar el ataque colectivo").fill("Mejorar la defensa");
    await page.getByRole("button", { name: "Generar con IA" }).click();
    await expect(page.getByRole("alert")).toContainText("La IA no está configurada");
  });
});

import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const file = process.env.E2E_GALLERY_FIXTURE;
test.skip(!file, "Requires isolated Masterpieces fixture");
test("patrimonial edits stay private until publication, preserve translations and source, and retain errors", async ({
  page,
  browserName,
}) => {
  test.setTimeout(60000);
  const site = JSON.parse(readFileSync(file!, "utf8")).sites[0],
    item = site.masterpieces.items[0],
    descriptionText =
      "Description patrimoniale privée de recette " + browserName;
  await page.goto("/");
  await page.getByRole("button", { name: /se connecter/i }).click();
  await page
    .getByRole("button", { name: /continuer avec le compte de test/i })
    .click();
  await page.goto("/masterpieces");
  await expect(
    page.getByRole("button", {
      name: "Figure de reliquaire Kota",
      exact: true,
    }),
  ).toBeVisible({ timeout: 15000 });
  await page
    .getByRole("button", { name: "Figure de reliquaire Kota", exact: true })
    .click();
  const description = page.getByRole("textbox", {
      name: "Description",
      exact: true,
    }),
    save = page.getByRole("button", {
      name: "Enregistrer le brouillon",
      exact: true,
    });
  await description.fill(descriptionText);
  await save.click();
  await expect(save).toBeDisabled();
  const publicDocument = async () =>
    await (
      await page.request.get(
        site.apiOrigin + "/v1/public/masterpieces/" + item.slug + "?locale=fr",
      )
    ).json();
  expect(JSON.stringify(await publicDocument())).not.toContain(descriptionText);
  await page
    .getByRole("button", { name: "Prévisualiser", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(descriptionText);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Fermer l’aperçu", exact: true })
    .click();
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await expect
    .poll(async () => JSON.stringify(await publicDocument()))
    .toContain(descriptionText);
  await page
    .getByRole("button", { name: "Créer une Masterpiece", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Titre", exact: true }),
  ).toHaveValue("");
  await page
    .getByRole("textbox", { name: "Titre", exact: true })
    .fill("Fiche sans couverture");
  await save.click();
  await expect(save).toBeDisabled();
  await page.getByRole("button", { name: "Publier", exact: true }).click();
  await expect(
    page.locator("[data-publication-notification][role=alert]"),
  ).toContainText(/media|required|photograph/i);
  await expect(
    page.getByRole("textbox", { name: "Titre", exact: true }),
  ).toHaveValue("Fiche sans couverture");
  await page
    .getByRole("textbox", { name: "Titre de rubrique", exact: true })
    .fill("Masterpieces de recette");
  const published = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/masterpieces/configuration/publish") &&
      r.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: "Publier la rubrique", exact: true })
    .click();
  expect((await published).status()).toBe(200);
  const feed = await page.request.get(
    site.apiOrigin + "/v1/public/masterpieces?locale=fr",
  );
  expect((await feed.json()).configuration.translations.fr.title).toBe(
    "Masterpieces de recette",
  );
});

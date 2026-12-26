import { chromium } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const base = "http://127.0.0.1:5217";
const directory = ".impeccable/review";
mkdirSync(directory, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
  });
  page.on("response", (res) => {
    if (res.status() >= 400) console.error(res.status(), res.url());
  });
  page.on("pageerror", (error) => console.error(error));
  page.on("console", (message) => {
    if (message.type() === "error") console.error(message.text());
  });
  page.setDefaultTimeout(10000);
  const visit = async (route) => page.goto(base + "/#" + route);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const capture = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: directory + "/" + name + ".png",
      fullPage: true,
    });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  };
  await page.goto(base);
  await page
    .locator("#password")
    .fill(readFileSync(process.env.DATA_DIR + "/local-password.txt", "utf8"));
  await button("Sign in").click();
  await page.locator(".feature").waitFor();
  await capture("desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  await capture("mobile");
  await button("Expand all").click();
  await page.locator(".unit").first().waitFor();
  assert.equal(await page.locator(".unit").count(), 22);
  await button("Collapse all").click();
  await button("Search lessons").click();
  await page
    .getByRole("searchbox")
    .or(page.getByRole("textbox"))
    .first()
    .fill("padding");
  await page.locator("dialog .library a").first().click();
  await button("Move price first").click();
  await page.getByText("8 bytes", { exact: true }).waitFor();
  await capture("lesson");
  await page.locator(".prediction summary").first().click();
  await page.locator(".prediction p").first().waitFor();
  await button("Bookmark lesson").click();
  await button("Continue to quiz").click();
  if (await button("Restart quiz").isVisible())
    await button("Restart quiz").click();
  for (const index of [1, 0, 2]) {
    await page.locator(".options button").nth(index).click();
    await button("Check answer").click();
    if (index !== 2) await button("Next question").click();
  }
  await button("Start coding drill").click();
  await page.locator(".drill").waitFor();
  await page.setViewportSize({ width: 1280, height: 900 });
  await capture("drill");
  const editor = page.locator(".drill>.code .cm-content");
  async function enterCode(code) {
    await editor.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.insertText(code);
    await button("Run tests").click();
    await page.locator(".result").waitFor({ timeout: 70000 });
    console.log(await page.locator(".result").innerText());
  }
  await enterCode(
    "#include <cstdint>\nstruct Tick { char side; std::uint32_t price; char venue; };",
  );
  await page
    .locator(".result")
    .getByText("Tick occupies 8 bytes", { exact: true })
    .waitFor();
  await enterCode(
    "#include <cstdint>\nstruct Tick { std::uint32_t price; char side; char venue; };",
  );
  await page.getByText("All tests passed").waitFor();
  await page.locator(".saving").waitFor({ state: "hidden" });
  await page.reload();
  await page.locator(".drill").waitFor();
  assert.match(await editor.innerText(), /price; char side/);
  await visit("progress");
  await page.getByText("3 of 66", { exact: false }).waitFor();

  await visit("simd-mask/2");
  await page.getByText("Filter four price levels").waitFor();
  const starter = await editor.innerText();
  await enterCode(starter.replace("wasm_i32x4_lt", "wasm_u32x4_le"));
  await page.getByText("All tests passed").waitFor();
  await page.locator(".saving").waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 390, height: 844 });
  await visit("best-bid/0");
  await page.getByText("Best bid with a bitmap", { exact: true }).waitFor();
  await capture("best-bid");
  await page.setViewportSize({ width: 1280, height: 900 });
  await visit("progress");
  await page.getByText("4 of 66", { exact: false }).waitFor();

  await visit("quizzes");
  await button("Start quiz").waitFor();
  await capture("quizzes");
  await button("Start quiz").click();
  await page.setViewportSize({ width: 390, height: 844 });
  const prompts = new Set();
  let correct = 0;
  for (let number = 1; number <= 11; number++) {
    await page.getByText(`Question ${number} of 11`).waitFor();
    const prompt = await page.locator(".quiz h2").innerText();
    prompts.add(prompt);
    assert.ok(await button("Check answer").isDisabled());
    await page.locator(".options button").first().click();
    await button("Check answer").click();
    const feedback = page.locator(".quiz [aria-live] strong");
    if ((await feedback.innerText()) === "Correct.") correct++;
    if (number === 1) {
      await page.locator(".review > summary").click();
      await page.locator(".review > p").first().waitFor();
      await page.locator(".review > summary").click();
      await capture("general-mobile");
      await page.locator(".saving").waitFor({ state: "detached" });
      await page.reload();
      await feedback.waitFor();
      await page.locator(".general-quiz > a").click();
      await button("Resume quiz").click();
      assert.equal(await page.locator(".quiz h2").innerText(), prompt);
      await feedback.waitFor();
    }
    await button(number === 11 ? "See results" : "Next question").click();
  }
  assert.equal(prompts.size, 11);
  await page.getByText(`${correct} of 11 correct`).waitFor();
  assert.equal(await page.locator(".missed a").count(), 11 - correct);
  await button("New round").click();
  await page.getByText("Question 1 of 11").waitFor();
  assert.ok(!prompts.has(await page.locator(".quiz h2").innerText()));
  await page.setViewportSize({ width: 1280, height: 900 });
  await visit("progress");
  await page.getByText("4 of 66", { exact: false }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await visit("views/0");
  await button("strlen(v.data())").click();
  await page.getByText(/^1 byte\. The C string/).waitFor();
  await button("v.size()").click();
  await page.getByText(/^3 bytes\. The view/).waitFor();
  await capture("views");
  await button("Continue to quiz").click();
  for (const index of [2, 1, 3]) {
    await page.locator(".options button").nth(index).click();
    await button("Check answer").click();
    if (index !== 3) await button("Next question").click();
  }
  await page.getByText("3 of 3 correct").waitFor();
  await page.locator(".review > summary").click();
  await page
    .locator(".review p")
    .getByText("std::fwrite", { exact: true })
    .waitFor();
  await button("strlen(v.data())").click();
  await capture("review");
  await visit("path");
  const tracks = page.getByRole("navigation", { name: "Learning tracks" });
  await tracks.getByRole("link", { name: "AWS" }).click();
  await tracks
    .getByRole("link", { name: "AWS" })
    .and(page.locator('[aria-current="page"]'))
    .waitFor();
  await capture("aws-mobile");
  await button("Expand all").click();
  assert.equal(await page.locator(".unit").count(), 12);
  await page
    .getByRole("link", { name: "Compute, scaling & availability" })
    .click();
  await button("Bookmark lesson").click();
  await button("Continue to quiz").click();
  for (const [position, answer] of [1, 2, 1].entries()) {
    await page.locator(".options button").nth(answer).click();
    await button("Check answer").click();
    if (position < 2) await button("Next question").click();
  }
  await button("Start scenario").click();
  await page.getByRole("heading", { name: "Choose a compute model" }).waitFor();
  await page.locator(".options button").first().click();
  await button("Check answer").click();
  await page.getByText("Incorrect.", { exact: true }).waitFor();
  await button("Try again").click();
  await page.locator(".options button").nth(2).click();
  await button("Check answer").click();
  await page.getByRole("link", { name: "Next lesson" }).waitFor();
  await page.locator(".saving").waitFor({ state: "hidden" });
  await page.reload();
  await page.getByRole("link", { name: "Next lesson" }).waitFor();
  await visit("aws/progress");
  await page.getByText("3 of 36", { exact: false }).waitFor();
  await tracks.getByRole("link", { name: "C++" }).click();
  await page.getByText("6 of 66", { exact: false }).waitFor();
  await visit("aws/bookmarks");
  await page
    .getByRole("link", { name: /Compute, scaling & availability/ })
    .waitFor();
  await visit("aws/quizzes");
  await button("Start quiz").click();
  await page.getByText("Question 1 of 6").waitFor();
  await page.setViewportSize({ width: 1280, height: 900 });
  await visit("aws/path");
  await page.locator(".aws-feature").waitFor();
  await capture("aws-desktop");
  await visit("quizzes/general");
  await page.getByText("Question 1 of 11").waitFor();
  await page.setViewportSize({ width: 1280, height: 900 });
  await button("Sign out").click();
  await page.locator("#password").waitFor();
  assert.equal((await page.request.get(base + "/api/progress")).status(), 401);
  console.log("Browser checks passed");
} finally {
  await browser.close();
}

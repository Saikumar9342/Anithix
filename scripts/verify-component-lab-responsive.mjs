import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium} from "playwright";

const origin = new URL(process.env.STUDIO_PREVIEW_ORIGIN || "http://127.0.0.1:4267");
assert(["127.0.0.1", "localhost"].includes(origin.hostname), "Only run against a loopback mock preview");
const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined, headless:true});
try {
  for (const width of [320,390,768,1024,1536]) {
    for (const appearance of ["dark","light"]) {
      const context = await browser.newContext({viewport:{width,height:900},acceptDownloads:true,permissions:["clipboard-read","clipboard-write"],reducedMotion:"reduce"});
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error=>errors.push(error.message));
      await context.route("**/*", route=>new URL(route.request().url()).origin===origin.origin ? route.continue() : route.abort());
      await page.addInitScript(theme=>localStorage.setItem("anithix-studio:atelier-appearance",theme),appearance);
      await page.goto(new URL("/admin/ui?tab=components",origin).href);
      const lab = page.locator("#workspace-panel-components");
      await lab.waitFor({state:"visible",timeout:60000});
      await page.locator(".studio-halo[data-studio-appearance="+appearance+"]").waitFor();
      const footer = lab.locator(".lab-bottom-bar");
      const details = footer.locator("summary");
      const copy = footer.getByRole("button",{name:"Copy",exact:true});
      const json = footer.getByRole("button",{name:"JSON",exact:true});
      await footer.scrollIntoViewIfNeeded();
      for (const target of [details,copy,json]) {
        await target.scrollIntoViewIfNeeded();
        assert(await target.isVisible(),"Export control hidden");
        const b=await target.boundingBox();
        const bounds=await footer.boundingBox();
        assert(b.x>=Math.max(0,bounds.x)-1 && b.x+b.width<=Math.min(width,bounds.x+bounds.width)+1,
          JSON.stringify({width,appearance,b,bounds}));
        await target.focus();
        assert(await target.evaluate(el=>document.activeElement===el),"Keyboard focus unavailable");
      }
      await details.focus();
      await page.keyboard.press("Enter");
      const recipe=footer.locator("pre");
      await recipe.waitFor({state:"visible"});
      const popup=await recipe.boundingBox();
      assert(popup.x>=-1 && popup.x+popup.width<=width+1, "Recipe JSON popover clipped");
      const payload=JSON.parse(await recipe.textContent());
      await details.press("Enter");
      await copy.press("Enter");
      const clipboard=await page.evaluate(()=>navigator.clipboard.readText());
      assert.deepEqual(JSON.parse(clipboard),payload);
      const [file]=await Promise.all([page.waitForEvent("download"),json.press("Enter")]);
      assert.deepEqual(JSON.parse(await readFile(await file.path(),"utf8")),payload);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"Horizontal document overflow");
      assert.deepEqual(errors,[]);
      console.log("PASS",width,appearance,"keyboard, recipe popup, clipboard and JSON download");
      await context.close();
    }
  }
} finally { await browser.close(); }
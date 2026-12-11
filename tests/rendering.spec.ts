import { test, expect } from '@playwright/test';
const base=process.env.JOURNAL_TEST_URL||'http://localhost:4321';
test.use({reducedMotion:'reduce'});
for(const lowPower of [false,true])test(`scene sleeps after resize (${lowPower?'low power':'standard'})`,async({page})=>{
 test.setTimeout(90000);
 const errors:string[]=[];
 page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(low=>{
  Object.defineProperty(navigator,'hardwareConcurrency',{get:()=>low?4:8});
  Object.defineProperty(navigator,'deviceMemory',{get:()=>low?4:8});
 },lowPower);
 await page.setViewportSize(lowPower?{width:390,height:844}:{width:1440,height:900});
 await page.goto(`${base}/?renderStats=1`);
 const scene=page.locator('#scene');
 await expect(scene).toHaveAttribute('data-render-stats',/frames/, {timeout:60000});
 const stats=async()=>JSON.parse((await scene.getAttribute('data-render-stats'))!);
 await expect.poll(async()=>(await stats()).lowPower).toBe(lowPower);
 // Reduced-motion setup settles physics immediately. No effect may keep it awake.
 await page.waitForTimeout(2000);
 const settled=await stats();
 await page.waitForTimeout(1200);
 expect((await stats()).frames).toBe(settled.frames);
 await page.setViewportSize(lowPower?{width:844,height:390}:{width:1280,height:800});
 await expect.poll(async()=>(await stats()).frames).toBeGreaterThan(settled.frames);
 await page.waitForTimeout(1500);
 const resized=await stats();
 await page.waitForTimeout(1200);
 expect((await stats()).frames).toBe(resized.frames);
 expect(errors).toEqual([]);
});

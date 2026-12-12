"use strict";
// Optional real-browser regression check. Requires Playwright and its Chromium browser.
const { chromium } = require(process.env.TEFI_PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const root = path.resolve(__dirname, "../..");
const files = new Map(["index.html", "game.js", "ores.js", "style.css", "compact-ui.css", "compact-ui.js", "notification-model.js", "notifications.js", "milestone-model.js", "milestone-ui.js", "collection-model.js", "collection-ui.js", "achievement-model.js", "achievement-ui.js", "mining-feedback-model.js", "mining-feedback.js", "factory-feedback-model.js", "factory-feedback.js", "preferences-model.js", "player-settings.js", "audio-feedback-model.js", "audio-feedback.js", "statistics-model.js", "statistics-ui.js", "inventory-view-model.js", "inventory-ui.js", "furnace-view-model.js", "furnace-ui.js", "shop-view-model.js", "shop-ui.js", "factory-view-model.js", "factory-ui.js"].map(name =>
    ["/" + name, fs.readFileSync(path.join(root, name))]));
for (const name of fs.readdirSync(path.join(root, 'assets/ui'))) {
    files.set('/assets/ui/' + name, fs.readFileSync(path.join(root, 'assets/ui', name)));
}
const server = http.createServer((req, res) => {
    if (req.url === "/favicon.ico") { res.writeHead(204); return res.end(); }
    const requestPath = req.url.replace(/^\/game\//, '/');
    const name = requestPath === "/" ? "/index.html" : requestPath;
    if (!files.has(name)) { res.writeHead(404); return res.end(); }
    res.setHeader("Content-Type", name.endsWith(".js") ? "text/javascript; charset=utf-8" :
        name.endsWith(".css") ? "text/css; charset=utf-8" : name.endsWith('.svg') ? 'image/svg+xml' : name.endsWith('.webp') ? 'image/webp' : "text/html; charset=utf-8");
    res.end(files.get(name));
});

(async () => {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    let browser;
    try {
        browser = await chromium.launch({ headless: true,
            ...(process.env.TEFI_BROWSER_CHANNEL ? { channel: process.env.TEFI_BROWSER_CHANNEL } : {}) });
        const url = "http://127.0.0.1:" + server.address().port;
        // Prior-ticket scenarios deliberately exercise supported pre-GAME13 private saves.
const inheritedFurnaceFixtureScript = `const currentFreshSave=createMinerDevelopmentSave;
createMinerDevelopmentSave=function(){const state=currentFreshSave();delete state.factory.furnace;
const defaults=createDefaultSave();for(const key of furnaceLegacyKeys())state[key]=defaults[key];return state;};`;
        async function session(raw, canonical = false) {
            const context = await browser.newContext();
            if(raw === null && !canonical) await context.route("**/game.js", route => route.fulfill({contentType:"text/javascript",body:files.get("/game.js").toString().replace("\nattemptSaveLoad();", "\n"+inheritedFurnaceFixtureScript+"\nattemptSaveLoad();")}));
            await context.addInitScript(raw => {
                if (raw !== null && !sessionStorage.getItem("seeded")) {
                    localStorage.setItem("ef_incremental", raw);
                    sessionStorage.setItem("seeded", "yes");
                }
                Math.random = () => 0.5;
                window.testNow = 1700000000000;
                Date.now = () => window.testNow;
                window.testIntervals = [];
                window.setInterval = (callback, ms) => {
                    window.testIntervals.push({ callback, ms });
                    return window.testIntervals.length;
                };
            }, raw);
            const page = await context.newPage();
            const errors = [];
            page.on("pageerror", error => errors.push(error.message));
            page.on("console", message => {
                if (message.type() === "error") errors.push(message.text());
            });
            await page.goto(url + '/game/');
            // Existing gameplay scenarios target stable IDs. Navigate their new category
            // through its actual tab before interacting, preserving normal actionability.
            const originalLocator = page.locator.bind(page);
            page.locator = (...args) => {
                const locator = originalLocator(...args);
                for (const method of ['click', 'fill', 'selectOption', 'check', 'uncheck', 'scrollIntoViewIfNeeded']) {
                    const action = locator[method].bind(locator);
                    locator[method] = async (...params) => {
                        if (await locator.count() === 1) {
                            const category = await locator.evaluate(n => {
                                const p = n.closest('[data-ui-group]');
                                return p ? [p.dataset.uiGroup, p.dataset.uiCategory] : null;
                            });
                            if (category) await originalLocator('#ui-' + category.join('-')).click();
                        }
                        return action(...params);
                    };
                }
                return locator;
            };
            return { context, page, errors };
        }
        // Regression: miner-1 reset cancellation, failed removal and autosave race.
        {
            const app = await session(null, true), { page } = app;
            await page.evaluate(() => addDeveloperCash(1000));
            const before = await page.evaluate(() => localStorage.getItem("ef_incremental"));
            await page.locator(".dev-tools summary").click();
            page.once("dialog", dialog => dialog.dismiss());
            await page.getByRole("button", { name: "⚠ Reset Save", exact: true }).click();
            assert.equal(await page.evaluate(() => localStorage.getItem("ef_incremental")), before);
            await page.evaluate(() => {
                window.originalRemoveItem = Storage.prototype.removeItem;
                Storage.prototype.removeItem = function(){ throw Error("blocked"); };
            });
            page.once("dialog", dialog => dialog.accept());
            await page.getByRole("button", { name: "⚠ Reset Save", exact: true }).click();
            assert.equal(await page.evaluate(() => localStorage.getItem("ef_incremental")), before);
            assert.match(await page.locator("#devFeedback").textContent(), /Reset failed/);
            assert.equal(await page.evaluate(() => gameStarted && !recoveryState.active), true);
            await page.evaluate(() => {
                Storage.prototype.removeItem = function(key){
                    originalRemoveItem.call(this, key);
                    if(key === SAVE_KEY){
                        testIntervals.find(t => t.ms === 5000).callback();
                        updateDevelopmentMiner();
                    }
                };
            });
            page.once("dialog", dialog => dialog.accept());
            await page.getByRole("button", { name: "⚠ Reset Save", exact: true }).click();
            await page.waitForFunction(() => save.cash === 0 && localStorage.getItem("ef_incremental") === null);
            assert.equal(await page.evaluate(() => save.developmentProfile), "miner-1");
            assert.deepEqual(app.errors, []);
            await app.context.close();
            console.log("PASS Miner developer reset: cancel, blocked storage, autosave race and fresh reload.");
        }

        async function normalLoop(legacyBaseline = false) {
            // Seed an existing funded save to compare unchanged gameplay outside the new baseline.
            const app = await session(JSON.stringify({ cash: 100, factoryXP: 100, factoryLevel: 1,
                droppers: 0, adders: 0, multipliers: 0 }));
            const { page } = app;
            // Older baseline scripts predate the gated game wrapper.
            if (legacyBaseline) await page.evaluate(() => {
                document.getElementById("gameRoot").hidden = false;
                document.getElementById("gameRoot").inert = false;
            });
            await page.locator("#mineButton").click();
            await page.locator("#buyDropper").click();
            await page.evaluate(() => testIntervals.find(t => t.ms === 1000).callback());
            await page.getByRole("button", { name: "🔥 Open Furnace", exact: true }).click();
            await page.getByRole("button", { name: "Select", exact: true }).click();
            await page.getByRole("button", { name: "100%", exact: true }).click();
            await page.getByRole("button", { name: "Confirm", exact: true }).click();
            await page.evaluate(() => testIntervals.find(t => t.ms === 5000).callback());
            const before = await page.evaluate(() => JSON.parse(localStorage.getItem("ef_incremental")));
            assert.equal(before.cash, 92);
            assert.equal(before.inventory.stone, 0);
            assert.equal(before.factoryXP, 104);
            await page.reload();
            const after = await page.evaluate(() => JSON.parse(JSON.stringify(save)));
            assert.deepEqual(after, before);
            for (const [open, close] of [["openInventory", "closeInventory"], ["openCollection", "closeCollection"],
                ["openStats", "closeStats"], ["openAchievements", "closeAchievements"],
                ["openMilestones", "closeMilestones"]]) {
                await page.evaluate(([a, b]) => { window[a](); window[b](); }, [open, close]);
            }
            assert.deepEqual(app.errors, []);
            await app.context.close();
            return before;
        }






        // GAME31: use the real commands and controlled GAME25 clock.
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;
            await page.setViewportSize({width,height});
            if(width<=768)await page.emulateMedia({reducedMotion:'reduce'});
            const view=async(key,name)=>{
                await page.locator('#ui-factory-'+key).click();
                await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
                assert.deepEqual(app.errors,[]);
                assert.equal(await page.evaluate(()=>{
                    const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);
                    return ids.length===new Set(ids).size&&document.documentElement.scrollWidth<=innerWidth&&
                      (innerWidth<1280||document.documentElement.scrollHeight<=innerHeight);
                }),true);
                if(name&&process.env.TEFI_UI_SCREENSHOTS){
                    if(width<1280)await page.locator('#ui-factory-'+key).evaluate(n=>n.scrollIntoView({block:'start'}));
                    await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game31-'+name+'-'+width+'x'+height+'.png')});
                }
            };
            await view('miners',width===1366?'fresh':null);
            assert.equal(await page.locator('.miner-slots .miner-slot').count(),5);
            assert.equal(await page.locator('.polisher-slots .miner-slot').count(),3);
            assert.match(await page.locator('#minerOverview').textContent(),/Power I required/);
            await page.evaluate(()=>{
                addDeveloperCash(1000000);buyMiningPower();unlockDevelopmentMiner();buyDevelopmentMiner(1);unlockDevelopmentMinerSlot(2);buyDevelopmentMiner(2);
                for(const m of save.factory.miners)advanceDevelopmentMiner(m.id,testNow);
                buyDevelopmentPolisher(1);buyDevelopmentPolisher(2);buyDevelopmentRefiner();
                developmentCommand(n=>{n.inventory.ruby=12;n.processedInventory.polished=[PolisherModel.createPolishedLot('ruby',3,100)]});
                const p=save.factory.polishers[0],r=save.factory.refiner;
                setDevelopmentPolisherOre(p.id,'ruby');queueDevelopmentPolisher(p.id,8);
                reserveDevelopmentPolisher(p.id,{kind:'queue',queueId:save.factory.polishers[0].queue[0].id},testNow);
                setDevelopmentRefinerSelection(r.id,processedSelection(save.processedInventory.polished[0]));advanceDevelopmentRefiner(r.id,testNow);
                testNow+=1200;updateUI();TEFINotifications.clear();
            });
            const bytes=()=>page.evaluate(()=>localStorage.getItem(SAVE_KEY)),before=await bytes();
            await page.locator('#minerSlotAction2').focus();await page.keyboard.press('Enter');
            await page.evaluate(()=>{window.card31=document.getElementById('minerSlot2');updateUI();updateUI()});
            await page.waitForSelector('#minerSlotAction2[aria-pressed=true]');
            assert.equal(await page.evaluate(()=>card31===document.getElementById('minerSlot2')&&document.activeElement.id==='minerSlotAction2'),true);
            await page.locator('#minerOverview .station-jump').click();
            assert.equal(await page.evaluate(()=>document.activeElement.id),'minerDetailTitle');
            await page.evaluate(()=>document.querySelector('.factory-panel .ui-panel-scroll').scrollTop=0);
            await view('miners','miners');
            assert.match(await page.locator('#minerOverview').textContent(),/Reserved/);
            await view('polishers');
            await page.locator('#polisherAction1').focus();await page.keyboard.press('Enter');
            await page.waitForSelector('#polisherAction1[aria-pressed=true]');
            assert.equal(await page.evaluate(()=>document.activeElement.id),'polisherAction1');
            await view('polishers',width===1920||width===390?'queue':null);
            assert.match(await page.locator('#polisherOverview').textContent(),/Held input/);
            await view('refiner',width===1280&&height===720?'risk':null);
            assert.match(await page.locator('#refinerOverview').textContent(),/Dust.*Destruction/);
            await view('furnace',width===768?'furnace':null);
            assert.match(await page.locator('#furnaceOverview').textContent(),/Manual only/);
            assert.equal(await bytes(),before);
            await view('miners');
            await page.locator('#sellMiner').click();
            if(width===1366&&process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game31-sale-1366x768.png')});
            await page.evaluate(()=>{window.write31=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')}});
            await page.locator('#confirmMinerSale').click();assert.equal(await bytes(),before);
            const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
            await page.evaluate(()=>{Storage.prototype.setItem=write31;retryDevelopmentWrite();retryDevelopmentWrite()});
            assert.equal(await bytes(),pending);assert.equal(await page.evaluate(()=>document.activeElement.id),'buyMiner');
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME31 '+width+'x'+height+' Factory slots, read-only keyboard navigation, cycles, resale retry and focus.');
        }
        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>{addDeveloperCash(100000);buyDevelopmentPolisher(1);developmentCommand(n=>{n.inventory.ruby=2});const id=save.factory.polishers[0].id;setDevelopmentPolisherOre(id,'ruby');advanceDevelopmentPolisher(id,testNow);testNow+=10000;advanceDevelopmentPolisher(id,testNow);TEFIUI.selectFactory('polishers')});
            await page.waitForFunction(()=>document.getElementById('polisherOverview').textContent.includes('Pending output'));
            assert.equal(await page.evaluate(()=>save.processedInventory.polished.length),0);
            await page.evaluate(()=>advanceDevelopmentPolisher(save.factory.polishers[0].id,testNow));
            await page.locator('#polisherOverview .station-link:not(.station-jump)').click();
            assert.equal(await page.locator('#inventoryModal').isVisible(),true);
            assert.equal(await page.evaluate(()=>save.processedInventory.polished.length),1);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME31 pending output, settlement and Inventory navigation.');
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game31')return;

        // GAME30: existing purchase commands with exact, cached presentation.
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            assert.equal(await page.evaluate(()=>typeof ShopView),'object');
            await page.evaluate(()=>addDeveloperCash(10000));await page.locator('#ui-shop-mining').click();
            const capture=async name=>{if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game30-'+name+'-'+width+'x'+height+'.png')});};
            for(const id of ['miningPower','miningLuck','miningDuplication']){
                const expected=await page.evaluate(id=>ManualShopModel.quote(id,save.shop[id],10,save.cash),id);
                assert.match(await page.locator('#'+id+'Quote10').textContent(),new RegExp('0 → '+expected.target));
                assert.match(await page.locator('#'+id+'Quote10').textContent(),new RegExp(String(expected.levels)+' levels'));
            }
            await capture('quotes');const target=await page.evaluate(()=>ManualShopModel.quote('miningPower',0,10,save.cash).target);await page.locator('#buyMiningPower10').focus();await page.keyboard.press('Enter');
            assert.equal(await page.evaluate(()=>save.shop.miningPower),target);assert.match(await page.locator('#shopFeedback').textContent(),/Level.*spent/);assert.equal(await page.locator('#shopFeedback').isVisible(),true);assert.equal(await page.evaluate(()=>document.activeElement.id),'miningPowerCard');
            const snapshot=await page.evaluate(()=>{const b=document.getElementById('buyMiningLuck'),n=ShopView.snapshot().renders;updateUI();updateUI();ShopView.render();return [n,ShopView.snapshot().renders,b===document.getElementById('buyMiningLuck')];});assert.deepEqual(snapshot,[snapshot[0],snapshot[0],true]);
            await page.evaluate(()=>addDeveloperCash(10000));await page.locator('#buyMiningLuck').click();assert.equal(await page.evaluate(()=>save.shop.miningLuck),1);assert.equal(await page.evaluate(()=>document.activeElement.id),'buyMiningLuck');
            await page.locator('#ui-shop-machines').click();for(const id of ['dropperCard','adderCard','multiplierCard'])assert.equal(await page.locator('#'+id).isVisible(),false);
            await page.locator('#ui-shop-mining').click();await page.emulateMedia({reducedMotion:'reduce'});await capture('purchased');
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
            if(width>=1280)assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight),true);
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return ids.length===new Set(ids).size}),true);
            await page.reload();assert.equal(await page.evaluate(()=>save.shop.miningPower),target);assert.equal(await page.evaluate(()=>save.shop.miningLuck),1);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME30 '+width+'x'+height+': quotes, bulk purchase, focus/cache, retirement, reload, reduced motion and fit.');
        }
        {
            const app=await session(null,true),{page}=app;await page.evaluate(()=>addDeveloperCash(1000));await page.locator('#ui-shop-mining').click();const before=await page.evaluate(()=>JSON.stringify(save));
            await page.evaluate(()=>{window.write30=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};});await page.locator('#buyMiningPower10').click();
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);assert.doesNotMatch(await page.locator('#shopFeedback').textContent(),/spent/);
            await page.evaluate(()=>ShopView.render());assert.match(await page.locator('#miningPowerQuote').textContent(),/Save pending Retry/);const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>retryDevelopmentWrite());assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),pending);
            await page.evaluate(()=>{Storage.prototype.setItem=write30;retryDevelopmentWrite();});assert.equal(await page.evaluate(()=>JSON.stringify(save)),pending);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);
            await page.evaluate(()=>{addDeveloperCash(10000);save.cash=100000;});const level=await page.evaluate(()=>save.shop.miningPower);await page.locator('#buyMiningPower').click();assert.equal(await page.evaluate(()=>save.shop.miningPower),level);assert.match(await page.locator('#shopFeedback').textContent(),/changed.*review/i);
            await page.locator('#buyMiningPower').click();assert.equal(await page.evaluate(()=>save.shop.miningPower),level+1);
            await page.evaluate(()=>document.getElementById('buyMiningPower').dispatchEvent(new MouseEvent('click',{bubbles:true,detail:2})));assert.equal(await page.evaluate(()=>save.shop.miningPower),level+1);
            await page.evaluate(()=>developmentCommand(n=>{n.shop.miningPower=74;n.cash=1e15;}));assert.match(await page.locator('#miningPowerQuote10').textContent(),/1 level.*74 → 75/);await page.locator('#buyMiningPower10').click();assert.match(await page.locator('#miningPowerStatus').textContent(),/75 \/ 75/);assert.equal(await page.locator('#buyMiningPower').isDisabled(),true);
            await page.evaluate(()=>{prepareDevelopmentRebirth();confirmDevelopmentRebirth();});assert.equal(await page.evaluate(()=>save.shop.miningPower),0);assert.match(await page.locator('#miningPowerQuote').textContent(),/Insufficient Cash/);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME30 failure, exact retry, stale quote, repeated activation, cap and Rebirth.');
        }
        {
            const app=await session(null,true),{page}=app;await page.evaluate(()=>developmentCommand(n=>{n.cash=10000;n.adders=3;n.multipliers=2;n.factoryXP=100000;}));
            await page.locator('#ui-shop-machines').click();for(const id of ['dropperCard','adderCard','multiplierCard','legacyDropperOverview'])assert.equal(await page.locator('#'+id).isVisible(),false);const before=await page.evaluate(()=>JSON.stringify(save));await page.evaluate(()=>{for(const id of ['buyDropper','buyAdder','buyMultiplier'])document.getElementById(id).onclick();produceStone();});assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);assert.equal(await page.evaluate(()=>save.stoneValue),4);
            await page.reload();assert.equal(await page.evaluate(()=>save.adders),3);assert.equal(await page.evaluate(()=>save.multipliers),2);assert.deepEqual(app.errors,[]);await app.context.close();
            const old=await session(JSON.stringify({cash:100000,factoryXP:100000,factoryLevel:1,droppers:1,adders:1,multipliers:1}));
            for(const id of ['dropper','adder','multiplier']){const key=id==='multiplier'?'multipliers':id+'s';const cost=await old.page.evaluate(id=>({dropper:getDropperCost,adder:getAdderCost,multiplier:getMultiplierCost})[id](),id);const previous=await old.page.evaluate(key=>[save.cash,save[key]],key);await old.page.locator('#buy'+id[0].toUpperCase()+id.slice(1)).click();assert.deepEqual(await old.page.evaluate(key=>[save.cash,save[key]],key),[previous[0]-cost,previous[1]+1]);}
            assert.equal(await old.page.locator('#miningPowerCard').isVisible(),false);assert.match(await old.page.locator('#shopModeSummary').textContent(),/Legacy/);assert.deepEqual(old.errors,[]);await old.context.close();console.log('PASS GAME30 private restrictions, historical ownership/Stone value and legacy costs/purchases.');
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game30')return;
        // GAME29: existing Furnace commands behind a cached, mode-aware interface.
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            const capture=async name=>{if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game29-'+name+'-'+width+'x'+height+'.png')});};
            await page.evaluate(()=>{developmentCommand(n=>{n.inventory.stone=80;n.inventory.amber=1;n.processedInventory.polished=[InventoryModel.createLot({resourceId:'ruby',stage:'polished',refineCount:0,amount:8,polishedValue:30,preRefinerValue:null,refineBonus:null}),InventoryModel.createLot({resourceId:'ruby',stage:'polished',refineCount:0,amount:8,polishedValue:33,preRefinerValue:null,refineBonus:null})];n.processedInventory.refined=[InventoryModel.createLot({resourceId:'ruby',stage:'refined',refineCount:7,amount:4,polishedValue:null,preRefinerValue:40,refineBonus:-.18})]});TEFINotifications.clear();});
            const before=await page.evaluate(()=>JSON.stringify(save));await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();
            assert.match(await page.locator('#furnaceOverviewTitle').textContent(),/Tier 1/);assert.equal(await page.locator('.furnace-stock-card').count(),5);
            assert.equal(await page.locator('#furnaceItems .furnace-stock-card').filter({hasText:'Raw Amber'}).getByRole('button',{name:'25%',exact:true}).isDisabled(),true);
            const builds=await page.evaluate(()=>{window.focus29=document.querySelector('#furnaceItems button:not([hidden]):not(:disabled)');focus29.focus();return FurnaceView.snapshot().builds});
            await page.evaluate(()=>{for(let i=0;i<50;i++){updateUI();renderCanonicalFurnace();}});assert.equal(await page.evaluate(()=>FurnaceView.snapshot().builds),builds);assert.equal(await page.evaluate(()=>document.activeElement===focus29),true);
            await capture('stock');await page.locator('#furnaceStageFilters button[data-stage="polished"]').click();await capture('polished');
            const row=page.locator('#polishedFurnaceItems .furnace-stock-card').filter({hasText:'Captured unit value: $33'});await row.getByRole('button',{name:'50%',exact:true}).click();
            assert.equal(await page.locator('#confirmTotal').textContent(),'132');assert.equal(await page.locator('#confirmAmount').textContent(),'4');assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);
            await page.keyboard.press('Tab');assert.equal(await page.locator('#furnaceConfirmAction').evaluate(n=>n===document.activeElement),true);await page.keyboard.press('Shift+Tab');assert.equal(await page.locator('#furnaceCancelAction').evaluate(n=>n===document.activeElement),true);
            await capture('confirmation');await page.keyboard.press('Escape');assert.equal(await row.getByRole('button',{name:'50%',exact:true}).evaluate(n=>n===document.activeElement),true);
            await page.locator('#furnaceStageFilters button[data-stage="refined"]').click();assert.match(await page.locator('#polishedFurnaceItems .furnace-stock-card:visible').textContent(),/Pre-Refiner basis.*40.*Saved bonus/);if(width===1920)await capture('refined');
            await page.locator('#furnaceStageFilters button[data-stage="raw"]').click();await page.locator('#furnaceItems .furnace-stock-card').filter({hasText:'Raw Stone'}).getByRole('button',{name:'100%',exact:true}).click();assert.equal(await page.locator('#confirmAmount').textContent(),'50');await page.locator('#furnaceConfirmAction').click();
            assert.equal(await page.evaluate(()=>save.cash),0);assert.equal(await page.evaluate(()=>save.inventory.stone),30);await page.evaluate(()=>{testNow+=5000;renderCanonicalFurnace();TEFIFactoryFeedback.sync(save)});assert.match(await page.locator('#furnaceTiming').textContent(),/50%.*5.0s/);await capture('processing');
            await page.evaluate(()=>{testNow+=5000;renderCanonicalFurnace()});assert.match(await page.locator('#furnaceTiming').textContent(),/awaiting settlement/);assert.equal(await page.evaluate(()=>save.cash),0);
            await page.evaluate(()=>{advanceCanonicalFurnace(testNow);advanceCanonicalFurnace(testNow)});assert.equal(await page.evaluate(()=>save.cash),50);assert.equal(await page.evaluate(()=>confirmSmelt()),false);assert.equal(await page.evaluate(()=>save.cash),50);
            await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>FurnaceView.render());if(width===1920)await capture('settled');
            const layout=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,scroll:document.documentElement.scrollHeight>innerHeight+1,ids:[...document.querySelectorAll('[id]')].map(n=>n.id)}));assert.equal(layout.overflow,false);if(width>=1280)assert.equal(layout.scroll,false);assert.equal(new Set(layout.ids).size,layout.ids.length);
            await page.keyboard.press('Escape');await page.reload();assert.equal(await page.evaluate(()=>save.cash),50);assert.equal(await page.evaluate(()=>save.factory.furnace.cycle),null);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME29 '+width+'x'+height+': stock, cohorts, quotes, cancellation, keyboard, cache, timed processing, settlement, reload and reduced motion.');
        }
        {
            const app=await session(null,true),{page}=app;await page.evaluate(()=>{developmentCommand(n=>{n.inventory.stone=100});openFurnace();prepareDevelopmentSmelt('stone',1);developmentCommand(n=>{n.inventory.stone=99});});
            assert.equal(await page.evaluate(()=>confirmSmelt()),false);assert.match(await page.locator('#smeltFeedback').textContent(),/changed/);assert.equal(await page.evaluate(()=>save.factory.furnace.cycle),null);
            await page.evaluate(()=>{closeSmeltConfirm();prepareDevelopmentSmelt('stone',1);window.write29=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};confirmSmelt()});
            const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);assert.equal(await page.evaluate(()=>save.inventory.stone),99);assert.equal(await page.evaluate(()=>save.factory.furnace.cycle),null);assert.equal(await page.evaluate(()=>confirmSmelt()),false);
            await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>save.inventory.stone),99);await page.evaluate(()=>Storage.prototype.setItem=write29);await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem(SAVE_KEY)),bytes);assert.equal(await page.evaluate(()=>save.inventory.stone),49);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);
            await page.reload();await page.evaluate(()=>openFurnace());assert.match(await page.locator('#furnaceTiming').textContent(),/processing/);assert.equal(await page.locator('#furnaceItems button').filter({hasText:'100%'}).isDisabled(),true);
            await page.evaluate(()=>{testNow+=10000;advanceCanonicalFurnace(testNow);window.write29=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};advanceCanonicalFurnace(testNow)});assert.equal(await page.evaluate(()=>save.cash),0);await page.evaluate(()=>{Storage.prototype.setItem=write29;retryDevelopmentWrite()});assert.equal(await page.evaluate(()=>save.cash),50);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME29 stale quote, failed reservation and output commits, exact retry, no speculative payout and active reload.');
        }
        {
            const app=await session(null),{page}=app;await page.evaluate(()=>{developmentCommand(n=>{n.inventory.stone=20});openFurnace()});assert.match(await page.locator('#furnaceWorkflow').textContent(),/Inherited.*raw stock only/);await page.locator('#furnaceItems').getByRole('button',{name:'Select',exact:true}).click();await page.locator('#furnaceItems').getByRole('button',{name:'100%',exact:true}).click();assert.equal(await page.locator('#confirmAmount').textContent(),'10');await page.locator('#furnaceConfirmAction').click();assert.equal(await page.evaluate(()=>save.cash),10);assert.equal(await page.evaluate(()=>confirmSmelt()),false);assert.equal(await page.evaluate(()=>save.cash),10);
            await page.evaluate(()=>{setDeveloperFurnace(true);prepareDevelopmentSmelt('stone',1)});assert.equal(await page.locator('#confirmTotal').textContent(),'10,000');await page.locator('#furnaceCancelAction').click();assert.equal(await page.evaluate(()=>save.inventory.stone),10);assert.deepEqual(app.errors,[]);await app.context.close();
            const legacy=await session(JSON.stringify({cash:0,factoryXP:0,factoryLevel:1,droppers:0,adders:0,multipliers:0}));await legacy.page.evaluate(()=>{save.inventory.stone=20;openFurnace()});assert.equal(await legacy.page.locator('#polishedFurnaceSection').isVisible(),false);assert.match(await legacy.page.locator('#furnaceWorkflow').textContent(),/Legacy mode: raw/);await legacy.page.evaluate(()=>{prepareSmelt('stone',save.stoneValue,1);save.inventory.stone=0});assert.equal(await legacy.page.evaluate(()=>confirmSmelt()),false);assert.equal(await legacy.page.evaluate(()=>save.cash),0);assert.deepEqual(legacy.errors,[]);await legacy.context.close();console.log('PASS GAME29 inherited and untagged legacy boundaries, capacity, testing quote, duplicate and stale guards.');
        }
        {
            const app=await session(null,true),{page}=app;await page.setViewportSize({width:1920,height:1080});await page.evaluate(()=>{addDeveloperCash(1100);upgradeFurnace();upgradeFurnace();setCanonicalFurnacePreference('autoEnabled',false);developmentCommand(n=>{n.inventory.stone=200});openInventory();InventoryView.navigate('furnace','raw','raw:stone')});assert.equal(await page.locator('#furnaceItems .furnace-stock-card').evaluate(n=>n===document.activeElement),true);assert.equal(await page.evaluate(()=>save.factory.furnace.cycle),null);
            await page.locator('#furnaceManagePreferences').click();await page.locator('#canonicalFurnaceAuto').check();await page.locator('#canonicalFurnaceResources').selectOption('stoneOnly');await page.locator('#canonicalFurnaceBatch').selectOption('full');if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game29-automation-1920x1080.png')});await page.evaluate(()=>{advanceCanonicalFurnace(testNow);openFurnace()});assert.match(await page.locator('#furnacePreferencesSummary').textContent(),/On.*Stone only.*Full capacity/);assert.equal(await page.evaluate(()=>save.factory.furnace.cycle.inputs[0].amount),150);await page.evaluate(()=>{testNow+=10000;advanceCanonicalFurnace(testNow);advanceCanonicalFurnace(testNow);advanceCanonicalFurnace(testNow)});assert.equal(await page.evaluate(()=>save.factory.furnace.cycle),null);assert.equal(await page.evaluate(()=>save.inventory.stone),50);
            await page.evaluate(()=>{closeFurnace();addDeveloperCash(1000000);prepareDevelopmentRebirth();confirmDevelopmentRebirth();openFurnace()});assert.match(await page.locator('#furnaceItems').textContent(),/No available raw/);assert.equal(await page.evaluate(()=>save.factory.furnace.tier),1);if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game29-empty-1920x1080.png')});await page.evaluate(()=>{closeFurnace();developmentCommand(n=>{n.factory.furnace.tier=20});setDeveloperFurnace(true);openFurnace()});await page.locator('#furnaceManagePreferences').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'furnaceCard');assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME29 Inventory hint, supported automatic preference controls, full batch selection and Rebirth cleanup.');
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game29')return;
        // GAME28: current inventory, immutable cohorts and navigation without transactions.
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            const capture=async name=>{if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,name+'-'+width+'x'+height+'.png')});};
            const initial=await page.evaluate(()=>localStorage.getItem(SAVE_KEY));
            await page.getByRole('button',{name:'Inventory',exact:true}).first().click();
            assert.equal(await page.locator('[data-ui-inventory="raw"] .inventory-entry').count(),21);
            assert.equal(await page.evaluate(()=>localStorage.getItem(SAVE_KEY)),initial);
            if(width===1920)await capture('fresh');
            await page.keyboard.press('Escape');
            await page.evaluate(()=>{
                developmentCommand(n=>{
                    n.cash=1000000;for(const id of ['stone',...ORE_KEYS])n.inventory[id]=80;n.inventory.diamond=1e21;
                    n.materials={wood:80,scrap:32,metal:16};
                    const lot=(value,amount)=>InventoryModel.createLot({resourceId:'ruby',stage:'polished',refineCount:0,amount,polishedValue:value,preRefinerValue:null,refineBonus:null});
                    n.processedInventory.polished=[lot(30,5),lot(33,8)];
                    n.processedInventory.refined=[1,7,15].map(pass=>InventoryModel.createLot({resourceId:'ruby',stage:'refined',refineCount:pass,amount:2,polishedValue:null,preRefinerValue:30,refineBonus:pass<=5?.5*(5-pass)/4:-.09*(pass-5)}));
                    n.oreCollection.ruby=99;
                });craftDevelopmentPickaxe(1);craftDevelopmentPickaxe(1);TEFINotifications.clear();
            });
            await page.evaluate(()=>openInventory());const before=await page.evaluate(()=>JSON.stringify(save));
            await page.locator('[data-tier="4"] > summary').click();await page.locator('[data-ui-inventory="raw"] .inventory-entry').filter({hasText:'Diamond'}).click();
            assert.match(await page.locator('#inventoryDetail').textContent(),/1,000,000,000,000,000,000,000/);
            assert.match(await page.locator('#inventoryDetail').textContent(),/not a guaranteed payout/);await capture('raw');
            await page.locator('#ui-inventory-polished').click();assert.equal(await page.locator('#polishedInventoryList .inventory-entry').count(),2);
            await page.locator('#polishedInventoryList .inventory-entry').last().click();assert.match(await page.locator('#inventoryDetail').textContent(),/\$33/);await capture('polished');
            const builds=await page.evaluate(()=>InventoryView.snapshot().builds);await page.evaluate(()=>{for(let i=0;i<100;i++)InventoryView.render();});assert.equal(await page.evaluate(()=>InventoryView.snapshot().builds),builds);
            await page.locator('#ui-inventory-refined').click();await page.locator('#refinedInventoryList .inventory-entry').last().click();
            assert.match(await page.locator('#inventoryDetail').textContent(),/Terminal/);assert.equal(await page.getByRole('button',{name:'Open Refiner controls'}).count(),0);await capture('refined');
            await page.locator('#ui-inventory-materials').click();assert.match(await page.locator('[data-ui-inventory="materials"]').textContent(),/Wood/);if(width===1920)await capture('materials');
            await page.keyboard.press('ArrowRight');assert.equal(await page.evaluate(()=>document.activeElement.id),'ui-inventory-pickaxes');
            assert.equal(await page.locator('[data-ui-inventory="pickaxes"] .inventory-entry').count(),3);await page.locator('[data-ui-inventory="pickaxes"] .inventory-entry').last().click();if(width===1920)await capture('pickaxes');
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);
            await page.locator('#inventoryModal .close-button').focus();await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.getElementById('inventoryModal').contains(document.activeElement)),true);
            await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#ui-inventory-polished').click();
            const layout=await page.evaluate(()=>{const r=document.querySelector('#inventoryModal .modal-content').getBoundingClientRect();return {fit:r.top>=0&&r.bottom<=innerHeight+1,overflow:document.documentElement.scrollWidth>innerWidth,scroll:innerWidth>=1100&&document.documentElement.scrollHeight>innerHeight+1,duplicates:[...document.querySelectorAll('[id]')].length!==new Set([...document.querySelectorAll('[id]')].map(n=>n.id)).size};});
            assert.deepEqual(layout,{fit:true,overflow:false,scroll:false,duplicates:false});
            await page.keyboard.press('Escape');await page.reload();await page.evaluate(()=>openInventory());assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);
            await page.locator('#ui-inventory-polished').click();await page.locator('#polishedInventoryList .inventory-entry').first().click();
            const navBefore=await page.evaluate(()=>JSON.stringify(save));await page.getByRole('button',{name:'Open Furnace selection'}).click();assert.equal(await page.locator('#furnaceModal').isVisible(),true);assert.equal(await page.evaluate(()=>JSON.stringify(save)),navBefore);await page.evaluate(()=>closeFurnace());
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME28 '+width+'x'+height+': five sections, exact cohorts, readonly navigation, cache, keyboard, reduced motion and reload.');
        }
        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>{developmentCommand(n=>{n.cash=1000000;n.inventory.ruby=8;n.oreCollection.ruby=99;n.processedInventory.polished=[InventoryModel.createLot({resourceId:'ruby',stage:'polished',refineCount:0,amount:2,polishedValue:30,preRefinerValue:null,refineBonus:null})];});buyDevelopmentRefiner();const m=save.factory.refiner;setDevelopmentRefinerSelection(m.id,processedSelection(save.processedInventory.polished[0]));advanceDevelopmentRefiner(m.id,Date.now());openInventory();InventoryView.select('polished');});
            assert.match(await page.locator('#polishedInventoryList').textContent(),/Polished ×1/);await page.locator('#inventoryWork > summary').click();assert.match(await page.locator('#inventoryWork').textContent(),/Reserved input/);
            await page.evaluate(()=>{const m=save.factory.refiner;testNow=m.cycle.startedAtMs+m.cycle.durationMs;Math.random=()=>.99;advanceDevelopmentRefiner(m.id,testNow);});
            assert.match(await page.locator('#inventoryWork').textContent(),/Pending output/);assert.equal(await page.locator('#refinedInventoryList .inventory-entry').count(),0);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'reservations-1280x720.png')});
            await page.evaluate(()=>{window.originalSet28=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===SAVE_KEY)throw Error('GAME28 blocked');return originalSet28.call(this,k,v);};advanceDevelopmentRefiner(save.factory.refiner.id,testNow);});
            assert.equal(await page.locator('#refinedInventoryList .inventory-entry').count(),0);
            await page.evaluate(()=>{Storage.prototype.setItem=originalSet28;retryDevelopmentWrite();retryDevelopmentWrite();});
            assert.equal(await page.locator('#refinedInventoryList .inventory-entry').count(),1);assert.equal(await page.evaluate(()=>save.processedInventory.refined[0].amount),1);
            const result=await page.evaluate(()=>{const key=InventoryViewModel.create(ORES,InventoryModel,PickaxeModel,StatisticsViewModel.create(ORES,GameplayStatisticsModel).format).identity(save.processedInventory.polished[0]);developmentCommand(n=>{n.processedInventory.polished=[];});const before=JSON.stringify(save);InventoryView.navigate('furnace','polished',key);return {same:before===JSON.stringify(save),collection:save.oreCollection.ruby};});assert.deepEqual(result,{same:true,collection:99});assert.match(await page.locator('#inventoryMessage').textContent(),/no longer available/);
            await page.evaluate(()=>closeInventory());assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME28 reserved/resolved ownership, failed commit exact retry and stale cohort navigation.');
        }
        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>{developmentCommand(n=>{n.cash=1000000;n.inventory.amber=32;n.materials.wood=20;n.oreCollection.amber=100;});craftDevelopmentPickaxe(1);openInventory();InventoryView.select('pickaxes');});
            const retained=await page.evaluate(()=>JSON.stringify([save.materials,save.manual,save.oreCollection]));
            await page.evaluate(()=>{prepareDevelopmentRebirth();confirmDevelopmentRebirth();});
            assert.equal(await page.evaluate(()=>JSON.stringify([save.materials,save.manual,save.oreCollection])),retained);
            assert.equal(await page.evaluate(()=>InventoryView.snapshot().stage),'pickaxes');assert.equal(await page.locator('[data-ui-inventory="pickaxes"] .inventory-entry').count(),2);
            assert.equal(await page.evaluate(()=>Object.values(save.inventory).every(n=>n===0)),true);assert.deepEqual(app.errors,[]);const legacyRaw=await page.evaluate(()=>{const n=createDefaultSave();n.cash=100;n.inventory.stone=4;n.inventory.ruby=2;return JSON.stringify(n);});await app.context.close();
            const legacy=await session(legacyRaw);await legacy.page.evaluate(()=>openInventory());assert.match(await legacy.page.locator('#invStone').textContent(),/4/);await legacy.page.locator('#ui-inventory-materials').click();assert.match(await legacy.page.locator('[data-ui-inventory="materials"]').textContent(),/unavailable in legacy/);assert.deepEqual(legacy.errors,[]);await legacy.context.close();
            console.log('PASS GAME28 Rebirth clears stock while materials/Pickaxes/Collection persist; legacy inventory remains supported.');
        }
        {
            const base=await session(null,true);const raw=await base.page.evaluate(()=>{const n=copySaveData(save);n.processedInventory.polished=[{resourceId:'ruby',stage:'polished',refineCount:0,amount:-1,polishedValue:30,preRefinerValue:null,refineBonus:null}];return JSON.stringify(n);});await base.context.close();
            const app=await session(raw,true);assert.equal(await app.page.evaluate(()=>recoveryState.active),true);assert.equal(await app.page.evaluate(()=>localStorage.getItem(SAVE_KEY)),raw);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME28 malformed processed stock retains original recovery bytes.');
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game28')return;

        // GAME27: read-only statistics, persistent expansion and exact display.
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            const initial=await page.evaluate(()=>localStorage.getItem(SAVE_KEY));
            await page.getByRole('button',{name:/Statistics/}).click();
            assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('close-button')),true);
            assert.equal(await page.locator('#statistics-card-clicks abbr').textContent(),'0');
            await page.locator('#statistics-group-history > summary').click();assert.match(await page.locator('#statistics-group-history').textContent(),/No observations recorded/);
            assert.equal(await page.evaluate(()=>localStorage.getItem(SAVE_KEY)),initial);
            if(process.env.TEFI_UI_SCREENSHOTS&&width===1920){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'fresh-1920x1080.png')});}
            await page.keyboard.press('Escape');assert.match(await page.evaluate(()=>document.activeElement.textContent),/Statistics/);
            await page.evaluate(()=>{mineDevelopmentOre();addDeveloperCash(1000000);prepareDevelopmentRebirth();confirmDevelopmentRebirth();mineDevelopmentOre();addDeveloperCash(2000000);prepareDevelopmentRebirth();confirmDevelopmentRebirth();
                developmentCommand(n=>{
                    const facts=[{type:'manual',resourceId:'ruby',base:9,duplicates:4,material:'wood',xp:52},{type:'resourceAcquired',resourceId:'stone',amount:5,xp:5},{type:'refiner',dust:8,events:[{type:'refineAttempt',resourceId:'ruby',refineCount:7,amount:10},{type:'refineSurvived',resourceId:'ruby',refineCount:7,amount:3},{type:'refineDestroyed',resourceId:'ruby',refineCount:7,amount:7}]},{type:'smelted',entries:[{resourceId:'ruby',stage:'refined',refineCount:7,amount:3,cash:'123456789012345678901.125'}],cash:'123456789012345678901.125',xp:3,testing:false}];
                    for(const f of facts)GameplayStatisticsModel.increment(n.statistics,f);
                    for(const scope of ['lifetime','thisRebirth'])n.statistics[scope].polishedOutput.ruby=42;
                    n.oreCollection.ruby=13;n.gemDust=8;
                });TEFINotifications.clear();
            });
            await page.getByRole('button',{name:/Statistics/}).click();
            const state=await page.evaluate(()=>JSON.stringify(save));
            assert.match(await page.locator('#statistics-card-earned abbr').getAttribute('aria-label'),/123,456,789,012,345,678,901.125/);
            await page.locator('#statistics-group-resources > summary').click();await page.locator('#statistics-group-resource-3 > summary').click();
            const builds=await page.evaluate(()=>StatisticsView.snapshot().builds);
            await page.evaluate(()=>{window.statSummary27=document.querySelector('#statistics-group-resource-3 > summary');for(let i=0;i<100;i++)renderDevelopmentStatistics()});
            assert.equal(await page.evaluate(()=>StatisticsView.snapshot().builds),builds);
            await page.locator('#statisticsRebirth').click();assert.equal(await page.locator('#statisticsRebirth').getAttribute('aria-pressed'),'true');
            assert.equal(await page.evaluate(()=>document.activeElement.id),'statisticsRebirth');
            assert.equal(await page.locator('#statistics-card-clicks abbr').textContent(),'1');
            if(process.env.TEFI_UI_SCREENSHOTS&&width===1920){await page.locator('#statsModal .modal-content').evaluate(n=>n.scrollTop=0);await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'this-rebirth-1920x1080.png')});}
            assert.equal(await page.evaluate(()=>document.getElementById('statistics-group-resource-3').open),true);
            assert.equal(await page.evaluate(()=>statSummary27===document.querySelector('#statistics-group-resource-3 > summary')),true);
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),state);
            assert.equal(await page.evaluate(()=>{const r=document.querySelector('#statsModal .modal-content').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight}),true);
            assert.equal(await page.locator('#statistics-card-collection svg').count(),1);
            await page.locator('#statisticsLifetime').click();assert.equal(await page.locator('#statistics-card-clicks abbr').textContent(),'3');
            await page.locator('#statistics-group-economy > summary').click();await page.locator('#statistics-group-refiner > summary').click();await page.locator('#statistics-group-refine-ruby > summary').click();
            await page.locator('#statistics-group-furnace > summary').click();await page.locator('#statistics-group-sales-refined > summary').click();
            assert.match(await page.locator('#statistics-group-sales-refined').textContent(),/123,456,789,012,345,678,901.125/);
            await page.emulateMedia({reducedMotion:'reduce'});
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
            if(width>=1280)assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),true);
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return new Set(ids).size===ids.length}),true);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.locator('#statsModal .modal-content').evaluate(n=>n.scrollTop=0);await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`overview-${width}x${height}.png`)});await page.locator('#statistics-group-refine-ruby').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`processing-${width}x${height}.png`)});}
            if(process.env.TEFI_UI_SCREENSHOTS&&width===1920){for(const id of ['economy','history']){await page.locator('#statistics-group-'+id).evaluate(n=>n.open=true);await page.locator('#statistics-group-'+id).scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,id+'-1920x1080.png')});}}
            await page.locator('#statsModal .close-button').focus();await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.closest('#statsModal')!==null),true);
            await page.keyboard.press('Escape');await page.reload();assert.equal(await page.evaluate(()=>JSON.stringify(save)),state);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log(`PASS GAME27 ${width}x${height}: scope, exact values, two Rebirths, persistent expansion, cached rendering, keyboard, layout and reload.`);
        }
        {
            const app=await session(null,true),{page}=app;
            await page.getByRole('button',{name:/Statistics/}).click();const before=await page.locator('#statistics-card-clicks abbr').textContent();
            await page.evaluate(()=>{window.write27=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};mineDevelopmentOre()});
            assert.equal(await page.locator('#statistics-card-clicks abbr').textContent(),before);
            await page.evaluate(()=>{Storage.prototype.setItem=write27;retryDevelopmentWrite()});assert.equal(await page.locator('#statistics-card-clicks abbr').textContent(),'1');
            await page.evaluate(()=>retryDevelopmentWrite());assert.equal(await page.locator('#statistics-card-clicks abbr').textContent(),'1');
            const corrupt=await page.evaluate(()=>{const n=JSON.parse(JSON.stringify(save));n.statistics.lifetime.gameplay.manualOutput.ruby=1;return JSON.stringify(n)});
            const old=await page.evaluate(()=>{const n=JSON.parse(JSON.stringify(save));n.statistics=GameplayStatisticsModel.polished(n.statistics);n.statistics.lifetime.polishedOutput.ruby=44;return JSON.stringify(n)});
            assert.deepEqual(app.errors,[]);await app.context.close();
            const prior=await session(old,true);await prior.page.getByRole('button',{name:/Statistics/}).click();assert.match(await prior.page.locator('#statisticsCoverage').textContent(),/retained GAME09/);assert.equal(await prior.page.evaluate(()=>localStorage.getItem(SAVE_KEY)),old);assert.deepEqual(prior.errors,[]);await prior.context.close();
            const invalid=await session(corrupt,true);assert.equal(await invalid.page.evaluate(()=>recoveryState.active),true);assert.equal(await invalid.page.evaluate(()=>localStorage.getItem(SAVE_KEY)),corrupt);assert.deepEqual(invalid.errors,[]);await invalid.context.close();
            console.log('PASS GAME27 failure/exact retry, retained Polished observations, no load-time write and malformed statistics recovery.');
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game27')return;

        // GAME26: the cosmetic record is independent of gameplay persistence.
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]) {
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            const original=await page.evaluate(()=>JSON.stringify(save));
            assert.equal(await page.evaluate(()=>localStorage.getItem(PreferencesModel.key)),null);
            await page.locator('#settingsButton').click();
            assert.equal(await page.evaluate(()=>document.activeElement.id),'settingsClose');
            await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'settingsDefaults');
            await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'settingsClose');
            await page.locator('#settingsAnimation').selectOption('off');
            assert.equal(await page.evaluate(()=>TEFISettings.effective()),'off');
            await page.emulateMedia({reducedMotion:'reduce'});await page.locator('#settingsAnimation').selectOption('standard');
            assert.equal(await page.evaluate(()=>TEFISettings.effective()),'reduced');assert.match(await page.locator('#settingsMotionStatus').textContent(),/feedback: reduced/);
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),original);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
            if(width>=1280)assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),true);
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return new Set(ids).size===ids.length}),true);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.locator('#settingsClose').focus();await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`settings-${width}x${height}.png`)});}
            await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'settingsButton');
            await page.reload();assert.equal(await page.evaluate(()=>TEFISettings.get().animation),'standard');
            assert.equal(await page.evaluate(()=>TEFIAudio.snapshot().activated),false);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log(`PASS GAME26 Settings ${width}x${height}: layout, focus, reduced motion, persistence and unchanged gameplay.`);
        }
        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>{
                window.audioStarts=0;window.audioContexts=0;
                window.AudioContext=class {
                    constructor(){audioContexts++;this.state='running';this.currentTime=0;this.destination={}}
                    resume(){this.state='running';return Promise.resolve()}
                    suspend(){this.state='suspended';return Promise.resolve()}
                    close(){this.state='closed';return Promise.resolve()}
                    createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}}}
                    createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(){audioStarts++},stop(){}}}
                };
            });
            await page.evaluate(()=>mineDevelopmentOre());assert.equal(await page.evaluate(()=>audioStarts),0);
            await page.locator('#settingsButton').click();await page.locator('#settingsSound').check();
            await page.locator('#settingsPreview').click();assert.equal(await page.evaluate(()=>audioStarts),1);
            await page.locator('#settingsVolume').fill('40');assert.equal(await page.evaluate(()=>TEFIAudio.snapshot().active),0);
            await page.locator('#settingsClose').click();
            await page.evaluate(()=>{TEFINotifications.clear();window.write26=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};mineDevelopmentOre()});
            assert.equal(await page.evaluate(()=>audioStarts),1);assert.equal(await page.evaluate(()=>!!pendingDevelopmentWrite),true);
            await page.evaluate(()=>{Storage.prototype.setItem=write26;retryDevelopmentWrite()});
            assert.equal(await page.evaluate(()=>audioStarts),2);
            await page.evaluate(()=>retryDevelopmentWrite());assert.equal(await page.evaluate(()=>audioStarts),2);
            await page.waitForTimeout(160);
            await page.evaluate(()=>{TEFISettings.set({animation:'off'});TEFINotifications.clear();mineDevelopmentOre()});
            assert.equal(await page.evaluate(()=>audioStarts),3);assert.equal(await page.locator('.mining-particle').count(),0);
            assert.equal(await page.evaluate(()=>TEFIMiningFeedback.snapshot().activeAnimations),0);assert.ok(await page.locator('.mining-reward').count()>0);
            await page.evaluate(()=>TEFISettings.set({particles:false}));assert.ok(await page.locator('.mining-reward').count()>0);
            await page.locator('#settingsButton').click();await page.locator('#settingsSound').uncheck();
            assert.equal(await page.evaluate(()=>TEFIAudio.snapshot().active),0);
            await page.locator('#settingsDefaults').click();assert.deepEqual(await page.evaluate(()=>TEFISettings.get()),await page.evaluate(()=>PreferencesModel.defaults()));
            await page.locator('#settingsClose').click();
            await page.evaluate(()=>{window.write26=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===PreferencesModel.key)throw Error('settings quota');return write26.call(this,k,v)}});
            await page.locator('#settingsButton').click();await page.locator('#settingsAnimation').selectOption('off');
            assert.match(await page.locator('#settingsStorageStatus').textContent(),/visit only/);await page.locator('#settingsClose').click();
            await page.evaluate(()=>mineDevelopmentOre());assert.equal(await page.evaluate(()=>!!pendingDevelopmentWrite),false);
            await page.evaluate(()=>{Storage.prototype.setItem=write26;localStorage.setItem(PreferencesModel.key,'broken')});
            const saved=await page.evaluate(()=>localStorage.getItem(SAVE_KEY));await page.reload();
            assert.equal(await page.evaluate(()=>localStorage.getItem(SAVE_KEY)),saved);assert.equal(await page.evaluate(()=>recoveryState.active),false);
            assert.equal(await page.evaluate(()=>localStorage.getItem(PreferencesModel.key)),'broken');
            assert.equal(await page.evaluate(()=>TEFIAudio.snapshot().activated),false);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME26 instrumented audio: explicit enable/preview, volume/mute, failed write/exact retry, Off mode, defaults, blocked/corrupt preferences and silent reload.');
        }
        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>{window.soundEvents=[];window.originalAudio26=TEFIAudio;window.TEFIAudio={...TEFIAudio,play:name=>{soundEvents.push(name);return true}};developmentCommand(n=>{n.inventory.stone=20});TEFINotifications.clear()});
            await page.locator('#ui-factory-furnace').click();
            await page.evaluate(()=>{prepareCanonicalSmelt(furnaceRawLot('stone',1),1);confirmSmelt()});
            assert.ok((await page.evaluate(()=>soundEvents)).includes('ignition'));
            await page.evaluate(()=>{soundEvents=[];testNow+=10000;advanceCanonicalFurnace(testNow)});
            assert.deepEqual(await page.evaluate(()=>soundEvents),[]);
            await page.evaluate(()=>advanceCanonicalFurnace(testNow));
            assert.ok((await page.evaluate(()=>soundEvents)).includes('output'));
            await page.evaluate(()=>{TEFINotifications.clear();soundEvents=[];addDeveloperCash(1000000);prepareDevelopmentRebirth();confirmDevelopmentRebirth()});
            await page.waitForFunction(()=>soundEvents.includes('rebirth'));
            await page.evaluate(()=>{TEFINotifications.clear();soundEvents=[];developmentCommand(n=>{n.factoryXP=10000000000;n.achievementStats.totalOresMined=1000;prepareDevelopmentProgress(n)})});
            while(await page.evaluate(()=>!!TEFINotifications.snapshot().current)) {
                const current=await page.evaluate(()=>TEFINotifications.snapshot().current.type);
                if(['achievement','milestone','level'].includes(current)) {
                    assert.ok((await page.evaluate(()=>soundEvents)).includes(current));
                    const count=await page.evaluate(()=>soundEvents.length);
                    await page.evaluate(()=>TEFIFactoryFeedback.notice(TEFINotifications.snapshot().current,document.getElementById('notificationRegion')));
                    assert.equal(await page.evaluate(()=>soundEvents.length),count);
                }
                await page.locator('#notificationDismiss').click();
            }
            const types=await page.evaluate(()=>soundEvents);for(const t of ['achievement','milestone','level'])assert.ok(types.includes(t));
            await page.evaluate(()=>{soundEvents=[];Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));mineDevelopmentOre();delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
            assert.deepEqual(await page.evaluate(()=>soundEvents),[]);
            await page.evaluate(()=>{window.TEFIAudio=originalAudio26;showSaveRecovery(saveLoadError('VALIDATION_ERROR','GAME26 test'))});
            assert.equal(await page.evaluate(()=>TEFIAudio.snapshot().active),0);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME26 committed Furnace activation/output, Rebirth, grouped achievement/milestone/level audio hooks, no notice replay, hidden-tab suppression and recovery.');
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game26')return;

        // GAME25: genuine committed cycles, presentation-only progress and exact retry.
        if(process.env.TEFI_SMOKE_SCOPE!=="game25extra")
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            await page.locator('#ui-factory-furnace').click();
            await page.evaluate(()=>{developmentCommand(n=>{n.inventory.stone=20});TEFINotifications.clear();TEFIFactoryFeedback.clear()});
            assert.equal(await page.locator('#factoryFurnaceTiming').textContent(),'Idle');
            await page.evaluate(()=>{prepareCanonicalSmelt(InventoryModel.createLot({resourceId:'stone',stage:'raw',refineCount:0,amount:1,polishedValue:null,preRefinerValue:null,refineBonus:null}),1);confirmSmelt()});
            assert.equal(await page.evaluate(()=>save.factory.furnace.cycle.phase),'reserved');
            assert.match(await page.locator('#furnaceCard .factory-effect-label').textContent(),/Ignition/);
            const before=await page.evaluate(()=>JSON.stringify(save));
            await page.evaluate(()=>{testNow+=5000;renderCanonicalFurnace();TEFIFactoryFeedback.sync(save)});
            assert.match(await page.locator('#factoryFurnaceTiming').textContent(),/50%.*5.0s/);
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.locator('#factoryFurnaceTiming').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game25-processing-${width}x${height}.png`)});}
            await page.evaluate(()=>{testNow+=5000;advanceCanonicalFurnace(testNow);TEFIFactoryFeedback.clear()});
            assert.equal(await page.evaluate(()=>save.cash),0);assert.equal(await page.locator('.factory-effect').count(),0);
            await page.evaluate(()=>{window.write25=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};advanceCanonicalFurnace(testNow)});
            assert.equal(await page.locator('.factory-effect').count(),0);assert.equal(await page.evaluate(()=>save.cash),0);
            const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
            await page.evaluate(()=>{Storage.prototype.setItem=write25;retryDevelopmentWrite()});
            assert.equal(await page.evaluate(()=>localStorage.getItem(SAVE_KEY)),bytes);
            assert.match(await page.locator('#furnaceCard .factory-effect-label').textContent(),/Batch delivered/);
            assert.equal(await page.evaluate(()=>save.factory.furnace.cycle),null);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);
            if(process.env.TEFI_UI_SCREENSHOTS){await page.locator('#furnaceName').scrollIntoViewIfNeeded();await page.evaluate(()=>{for(const a of document.querySelector('#furnaceCard').getAnimations({subtree:true})){a.pause();a.currentTime=450}});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game25-completion-${width}x${height}.png`)});if(width===1920)for(const time of [100,450,850]){await page.evaluate(time=>{for(const a of document.querySelector('#furnaceCard').getAnimations({subtree:true})){a.pause();a.currentTime=time}},time);await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game25-frame-${time}.png`)});}}
            await page.emulateMedia({reducedMotion:'reduce'});
            await page.evaluate(()=>{TEFINotifications.clear();TEFIFactoryFeedback.clear();mineDevelopmentOre()});
            assert.equal(await page.locator('.factory-effect i').count(),0);
            assert.ok(await page.evaluate(()=>TEFIFactoryFeedback.snapshot().effects<=4));
            await page.waitForTimeout(1200);assert.equal(await page.locator('.factory-effect').count(),0);
            await page.reload();assert.equal(await page.locator('.factory-effect').count(),0);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
            if(width>=1024)assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),true);
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return ids.length===new Set(ids).size}),true);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log(`PASS GAME25 ${width}x${height}: activation, progress, commit, failed write/retry, reduced motion and reload.`);
        }
        {
            const app=await session(null,true),{page}=app;await page.setViewportSize({width:1920,height:1080});
            await page.evaluate(()=>{addDeveloperCash(1000000);buyDevelopmentShopUpgrade('miningPower',1);unlockDevelopmentMiner();buyDevelopmentMiner(1);buyDevelopmentPolisher(1);buyDevelopmentRefiner();developmentCommand(n=>{n.inventory.ruby=10});TEFINotifications.clear()});
            await page.locator('#ui-factory-miners').click();
            await page.evaluate(()=>{advanceDevelopmentMiner(save.factory.miners[0].id,testNow);testNow+=30000;advanceDevelopmentMiner(save.factory.miners[0].id,testNow);advanceDevelopmentMiner(save.factory.miners[0].id,testNow)});
            assert.match(await page.locator('#minerSlot1 .factory-effect-label').textContent(),/Output delivered/);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.waitForTimeout(180);if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game25-miner.png')});
            await page.locator('#ui-factory-polishers').click();
            await page.evaluate(()=>{setDevelopmentPolisherOre(save.factory.polishers[0].id,'ruby');advanceDevelopmentPolisher(save.factory.polishers[0].id,testNow);testNow+=7500;advanceDevelopmentPolisher(save.factory.polishers[0].id,testNow);advanceDevelopmentPolisher(save.factory.polishers[0].id,testNow);TEFINotifications.clear()});
            assert.match(await page.locator('#polisherPanel .factory-effect-label').textContent(),/Output delivered/);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.waitForTimeout(180);if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game25-polisher.png')});
            await page.locator('#ui-factory-refiner').click();
            await page.evaluate(()=>{setDevelopmentRefinerSelection(save.factory.refiner.id,processedSelection(save.processedInventory.polished[0]));advanceDevelopmentRefiner(save.factory.refiner.id,testNow);testNow+=15000;Math.random=()=>0;advanceDevelopmentRefiner(save.factory.refiner.id,testNow);advanceDevelopmentRefiner(save.factory.refiner.id,testNow)});
            assert.match(await page.locator('#refinerPanel .factory-effect-label').textContent(),/0 survived · 1 destroyed · \+1 Dust/);
            assert.equal(await page.locator('#refinerPanel .factory-effect').getAttribute('data-effect'),'destroyed');
            if(process.env.TEFI_UI_SCREENSHOTS)await page.waitForTimeout(180);if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game25-refiner-destruction.png')});
            await page.evaluate(()=>{TEFIFactoryFeedback.clear();developmentCommand(n=>{n.processedInventory.polished.push(PolisherModel.createPolishedLot('ruby',1,100))});setDevelopmentRefinerSelection(save.factory.refiner.id,processedSelection(save.processedInventory.polished[0]));advanceDevelopmentRefiner(save.factory.refiner.id,testNow);testNow+=15000;Math.random=()=>.99;advanceDevelopmentRefiner(save.factory.refiner.id,testNow);advanceDevelopmentRefiner(save.factory.refiner.id,testNow)});
            assert.match(await page.locator('#refinerPanel .factory-effect-label').textContent(),/1 survived · 0 destroyed/);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.waitForTimeout(180);if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game25-refiner-survivor.png')});
            await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));advanceDevelopmentRefiner(save.factory.refiner.id,testNow)});
            assert.equal(await page.locator('.factory-effect').count(),0);
            await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});assert.equal(await page.locator('.factory-effect').count(),0);
            await page.evaluate(()=>{TEFINotifications.clear();developmentCommand(n=>{n.factoryXP=90000;prepareDevelopmentProgress(n)})});
            assert.equal(await page.evaluate(()=>{const q=TEFINotifications.snapshot();return [q.current,...q.waiting].filter(Boolean).some(n=>n.type==='milestone')}),false);
            await page.evaluate(()=>{addDeveloperCash(1000000);prepareDevelopmentRebirth();confirmDevelopmentRebirth();TEFINotifications.clear();developmentCommand(n=>{n.factoryXP=10000000000;n.achievementStats.totalOresMined=1000;prepareDevelopmentProgress(n)})});
            const types=[];
            while(await page.evaluate(()=>!!TEFINotifications.snapshot().current)){
                const type=await page.evaluate(()=>TEFINotifications.snapshot().current.type);types.push(type);
                if(['achievement','milestone','level'].includes(type)){
                    assert.ok(await page.locator('.factory-effect[data-effect="'+type+'"]').count(), type+': '+JSON.stringify(await page.evaluate(()=>({effects:TEFIFactoryFeedback.snapshot(),notice:TEFINotifications.snapshot(),modal:[...document.querySelectorAll('.modal')].filter(n=>!n.hidden&&getComputedStyle(n).display!=='none').map(n=>n.id)}))));
                    const previous=await page.evaluate(()=>TEFIFactoryFeedback.snapshot());
                    await page.evaluate(()=>{const n=TEFINotifications.snapshot().current;TEFIFactoryFeedback.notice(n,document.getElementById('notificationRegion'))});
                    assert.deepEqual(await page.evaluate(()=>TEFIFactoryFeedback.snapshot()),previous);
                    if(process.env.TEFI_UI_SCREENSHOTS)await page.waitForTimeout(180);if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game25-'+type+'.png')});
                }
                await page.locator('#notificationDismiss').click();
            }
            assert.ok(types.includes('achievement'));assert.ok(types.includes('milestone'));assert.ok(types.includes('level'));
            await page.locator('#ui-factory-miners').click();
            await page.evaluate(()=>{addDeveloperCash(10000);buyDevelopmentShopUpgrade('miningPower',1);unlockDevelopmentMiner();buyDevelopmentMiner(1);TEFINotifications.clear();for(let i=0;i<40;i++){advanceDevelopmentMiner(save.factory.miners[0].id,testNow);testNow+=30000;advanceDevelopmentMiner(save.factory.miners[0].id,testNow);advanceDevelopmentMiner(save.factory.miners[0].id,testNow)}});
            assert.ok(await page.evaluate(()=>TEFIFactoryFeedback.snapshot().effects<=4));assert.ok(await page.evaluate(()=>TEFIFactoryFeedback.snapshot().particles<=24));
            await page.evaluate(()=>openCollection());assert.equal(await page.locator('.factory-effect').count(),0);await page.evaluate(()=>closeCollection());
            await page.evaluate(()=>showSaveRecovery(saveLoadError('VALIDATION_ERROR','GAME25 test')));assert.equal(await page.locator('.factory-effect').count(),0);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME25 machines, destruction/Dust, survival, milestone concealment, grouped progression, deduplication, 40 cycles, hidden tabs and recovery.');
        }

        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));mineDevelopmentOre()});
            await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});
            assert.equal(await page.locator('.factory-effect').count(),0);assert.equal(await page.locator('#notificationRegion').isVisible(),true);
            await page.locator('#ui-factory-furnace').click();
            await page.evaluate(()=>{TEFINotifications.clear();window.write25b=Storage.prototype.setItem;prepareCanonicalSmelt(furnaceRawLot('stone',1),1);Storage.prototype.setItem=()=>{throw Error('quota')};confirmSmelt()});
            assert.equal(await page.evaluate(()=>save.factory.furnace.cycle),null);assert.equal(await page.locator('.factory-effect').count(),0);
            await page.evaluate(()=>{Storage.prototype.setItem=write25b;retryDevelopmentWrite()});
            assert.match(await page.locator('#furnaceCard .factory-effect-label').textContent(),/Ignition/);
            await page.reload();assert.equal(await page.locator('.factory-effect').count(),0);
            await page.evaluate(()=>{testNow+=10000;advanceCanonicalFurnace(testNow)});assert.equal(await page.locator('.factory-effect').count(),0);
            await page.reload();assert.equal(await page.evaluate(()=>save.cash),1);assert.equal(await page.evaluate(()=>save.factory.furnace.cycle),null);
            await page.reload();assert.equal(await page.locator('.factory-effect').count(),0);assert.equal(await page.evaluate(()=>save.cash),1);await page.locator('#ui-factory-furnace').click();
            await page.evaluate(()=>{addDeveloperCash(2000);upgradeFurnace();upgradeFurnace();developmentCommand(n=>{n.inventory.stone=1000});TEFINotifications.clear();TEFIFactoryFeedback.clear();advanceCanonicalFurnace(testNow);testNow+=10000;updateDevelopmentMiner()});
            assert.equal(await page.evaluate(()=>save.factory.furnace.cycle.phase),'reserved');
            assert.match(await page.locator('#furnaceCard .factory-effect-label').textContent(),/Batch delivered/);
            await page.evaluate(()=>{TEFIFactoryFeedback.clear();window.savedEffect25=TEFIFactoryFeedback.committed;TEFIFactoryFeedback.committed=()=>{throw Error('cosmetic failure')};addDeveloperCash(1);TEFIFactoryFeedback.committed=savedEffect25});
            assert.equal(await page.evaluate(()=>!!pendingDevelopmentWrite),false);
            await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));assert.equal(await page.locator('.factory-effect').count(),0);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME25 hidden progression suppression, reservation retry, reserved/resolved reload, consecutive auto batches and cosmetic failure isolation.');
        }

        if(['game25','game25extra'].includes(process.env.TEFI_SMOKE_SCOPE))return;

        // GAME24: committed local effects, real controls, bounded bursts and genuine animation frames.
        for(const [width,height]of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            assert.equal(await page.locator('.ui-float').count(),0);await page.evaluate(()=>{window.before24=save;Math.random=()=>{throw Error('Cosmetic RNG')}});
            await page.locator('#mineButton').click();assert.equal(await page.locator('.mining-reward').textContent(),'+1 Stone');await page.evaluate(()=>TEFIMiningFeedback.committed(before24,save));assert.equal(await page.locator('.mining-reward').getAttribute('data-amount'),'1');assert.equal(await page.locator('.mining-particle').count(),2);assert.equal(await page.locator('.mining-effects').getAttribute('aria-hidden'),'true');assert.equal(await page.locator('.mining-effects').evaluate(n=>getComputedStyle(n).pointerEvents),'none');
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.evaluate(()=>{for(const a of document.querySelector('.mine-scene').getAnimations({subtree:true})){a.pause();a.currentTime=100;}});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game24-stone-${width}x${height}.png`)});}
            await page.evaluate(()=>{TEFIMiningFeedback.clear();save.inventory.malachite=32;save.materials.wood=16;craftDevelopmentPickaxe(2);equipDevelopmentPickaxe('pickaxe:1');TEFINotifications.clear()});
            for(let tier=1;tier<=4;tier++){
                await page.evaluate(tier=>{TEFIMiningFeedback.clear();const p=PickaxeModel.probabilities(2),roll=p.slice(tier+1).reduce((a,b)=>a+b,0)+p[tier]/2;let rolls=[roll,0,.99,.99];Math.random=()=>{if(!rolls.length)throw Error('Unexpected RNG');return rolls.shift()};},tier);
                await page.locator('#mineButton').focus();await page.keyboard.press('Enter');
                assert.equal(await page.locator('.mining-effects').getAttribute('data-tier'),String(tier));assert.equal(await page.locator('.mining-reward').getAttribute('data-amount'),'3');assert.equal(await page.locator('.mining-particle').count(),2+tier*2);assert.equal(await page.locator('.mining-swing use').getAttribute('href'),'assets/ui/icons.svg#pickaxe2');
                if(tier===4&&process.env.TEFI_UI_SCREENSHOTS){await page.evaluate(()=>{for(const a of document.querySelector('.mine-scene').getAnimations({subtree:true})){a.pause();a.currentTime=100;}});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game24-rare-${width}x${height}.png`)});if(width===1920)for(const t of [40,180,700]){await page.evaluate(t=>{for(const a of document.querySelector('.mine-scene').getAnimations({subtree:true}))a.currentTime=t},t);await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game24-frame-${t}.png`)});}}
            }
            assert.equal(await page.evaluate(()=>save.manual.pickaxes[0].remainingDurability),996);assert.equal(await page.evaluate(()=>save.achievementStats.totalOresMined),5);assert.equal(await page.locator('#achievementsButton').isVisible(),true);assert.ok(await page.evaluate(()=>{const q=TEFINotifications.snapshot();return [q.current,...q.waiting].some(x=>x?.type==='discovery')}));
            await page.evaluate(()=>{TEFIMiningFeedback.clear();let rolls=[.99,.99,0,0];Math.random=()=>{if(!rolls.length)throw Error('Unexpected RNG');return rolls.shift()}});await page.locator('#mineButton').click();assert.deepEqual(await page.locator('.mining-reward').evaluateAll(ns=>ns.map(n=>[n.dataset.resource,n.dataset.amount])),[['stone','2'],['wood','1']]);
            await page.evaluate(()=>{window.realWrite24=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('write failure')};Math.random=()=>.99;mineDevelopmentOre()});assert.equal(await page.locator('.ui-float').count(),0);const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>{Math.random=()=>{throw Error('retry RNG')};retryDevelopmentWrite()});assert.equal(await page.locator('.ui-float').count(),0);await page.evaluate(()=>{Storage.prototype.setItem=realWrite24;retryDevelopmentWrite()});assert.equal(await page.locator('.ui-float').count(),1);assert.equal(await page.evaluate(()=>localStorage.getItem(SAVE_KEY)),bytes);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);assert.equal(await page.locator('.mining-reward').getAttribute('data-amount'),'3');
            await page.emulateMedia({reducedMotion:'reduce'});await page.evaluate(()=>{Math.random=()=>.99;mineDevelopmentOre()});assert.equal(await page.locator('.mining-swing,.mining-impact,.mining-particle').count(),0);assert.equal(await page.evaluate(()=>TEFIMiningFeedback.snapshot().activeAnimations),0);assert.match(await page.locator('.ui-float').textContent(),/Stone/);
            await page.evaluate(()=>{TEFIMiningFeedback.clear();for(let i=0;i<60;i++)mineDevelopmentOre()});assert.equal(await page.locator('.ui-float').count(),1);assert.equal(await page.locator('.mining-reward').getAttribute('data-amount'),'180');assert.equal(await page.evaluate(()=>TEFIMiningFeedback.snapshot().timerActive),true);await page.waitForTimeout(1450);assert.equal(await page.locator('.mining-effects').evaluate(n=>n.children.length),0);assert.equal(await page.evaluate(()=>TEFIMiningFeedback.snapshot().timerActive),false);
            await page.evaluate(()=>mineDevelopmentOre());await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'));mineDevelopmentOre()});assert.equal(await page.locator('.ui-float').count(),0);await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))});assert.equal(await page.locator('.ui-float').count(),0);
            await page.reload();assert.equal(await page.locator('.ui-float').count(),0);assert.equal(await page.locator('#notificationRegion').isVisible(),false);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);if(width>=1024)assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),true);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return ids.length===new Set(ids).size}),true);assert.deepEqual(app.errors,[]);await app.context.close();console.log(`PASS GAME24 ${width}x${height}: Stone, tiers, material, retry, input, reduced motion and burst cleanup.`);
        }
        {
            const app=await session(null,true),{page}=app;const touch=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const p=await touch.newPage();await p.goto(url+'/game/');await p.locator('#mineButton').tap();assert.equal(await p.evaluate(()=>save.achievementStats.totalOresMined),1);assert.equal(await p.locator('.mining-reward').textContent(),'+1 Stone');await touch.close();await app.context.close();console.log('PASS GAME24 touch activation retains one committed click and reward.');
        }
        {
            const app=await session(null,true),{page}=app;await page.evaluate(()=>{Math.random=()=>.99;for(let i=0;i<80;i++)mineDevelopmentOre()});
            assert.equal(await page.locator('.ui-float').count(),1);assert.equal(await page.locator('.mining-reward').getAttribute('data-amount'),'80');assert.ok(await page.locator('.mining-particle').count()<=10);assert.ok(await page.evaluate(()=>TEFIMiningFeedback.snapshot().activeAnimations)<=2);
            await page.waitForTimeout(1450);assert.equal(await page.locator('.mining-effects').evaluate(n=>n.children.length),0);assert.equal(await page.evaluate(()=>TEFIMiningFeedback.snapshot().activeAnimations),0);
            await page.evaluate(()=>{mineDevelopmentOre();window.dispatchEvent(new Event('pagehide'))});assert.equal(await page.locator('.ui-float').count(),0);await page.reload();await page.evaluate(()=>{mineDevelopmentOre();showSaveRecovery(saveLoadError('VALIDATION_ERROR','test recovery'))});assert.equal(await page.locator('.ui-float').count(),0);assert.equal(await page.locator('#saveRecovery').isVisible(),true);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME24 full-motion burst caps, simultaneous cleanup, page exit and recovery.');
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game24')return;

        // GAME23: reveal, state-only claims and committed notifications at every supported size.
        for(const [width,height]of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});await page.emulateMedia({reducedMotion:'reduce'});
            assert.equal(await page.locator('#achievementsButton').isVisible(),false);assert.equal(await page.evaluate(()=>openAchievements()),false);assert.equal(await page.evaluate(()=>localStorage.getItem(SAVE_KEY)),null);
            await page.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('test failure')};mineDevelopmentOre()});
            assert.equal(await page.locator('#achievementsButton').isVisible(),false);assert.equal(await page.evaluate(()=>TEFINotifications.snapshot().current),null);
            await page.evaluate(()=>{Storage.prototype.setItem=originalSet;retryDevelopmentWrite()});
            assert.equal(await page.locator('#achievementsButton').isVisible(),true);assert.match(await page.locator('#notificationTitle').textContent(),/First Swing unlocked/);
            await page.locator('#notificationOpen').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'achievement-firstSwing');assert.equal(await page.locator('.achievement-card').count(),6);assert.equal(await page.locator('.achievement-card.locked').count(),5);
            assert.match(await page.locator('#achievement-stoneMiner-progress').textContent(),/1 \/ 100 manual actions/);assert.match(await page.locator('.achievement-note').textContent(),/rewards remain deferred/);
            await page.locator('#claim-firstSwing').focus();await page.keyboard.press('Enter');assert.match(await page.locator('#achievement-firstSwing .achievement-state').textContent(),/Claimed/);assert.equal(await page.evaluate(()=>document.activeElement.id),'achievement-firstSwing');
            await page.keyboard.press('Escape');await page.locator('#achievementsButton').click();await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'achievement-factoryOwner');await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('close-button')),true);await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'achievementsButton');
            await page.evaluate(()=>{TEFINotifications.clear();developmentCommand(next=>{prepareDevelopmentAward(next,'amber',1,false);next.achievementStats.totalOresMined=100;prepareDevelopmentProgress(next);});openAchievements('firstDiscovery')});
            assert.equal(await page.locator('.achievement-card.unlocked').count(),2);assert.equal(await page.locator('.achievement-card.claimed').count(),1);assert.equal(await page.locator('.achievement-card.locked').count(),3);
            const cached=await page.evaluate(()=>{const n=document.getElementById('achievement-firstSwing');buildAchievementsMenu();return n===document.getElementById('achievement-firstSwing')});assert.equal(cached,true);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);if(width>=1024)assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),true);
            const box=await page.locator('#achievementsModal .modal-content').boundingBox();assert.ok(box.x>=0&&box.y>=0&&box.x+box.width<=width+1&&box.y+box.height<=height+1);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game23-achievements-${width}x${height}.png`),animations:'disabled'});}
            await page.evaluate(()=>{window.claimBefore=JSON.stringify(save);Storage.prototype.setItem=function(){throw Error('test claim failure')};claimAchievement('firstDiscovery')});assert.equal(await page.evaluate(()=>JSON.stringify(save)===claimBefore),true);assert.match(await page.locator('#achievement-firstDiscovery .achievement-state').textContent(),/Unlocked/);
            const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>retryDevelopmentWrite());assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),bytes);await page.evaluate(()=>{Storage.prototype.setItem=originalSet;retryDevelopmentWrite()});assert.match(await page.locator('#achievement-firstDiscovery .achievement-state').textContent(),/Claimed/);assert.equal(await page.evaluate(()=>claimAchievement('firstDiscovery')),false);
            await page.evaluate(()=>{closeAchievements();addDeveloperCash(1000000);prepareDevelopmentRebirth();confirmDevelopmentRebirth();TEFINotifications.clear();developmentCommand(next=>{next.factoryXP=10000;next.achievementStats.totalOresMined=1000;next.achievementStats.oresSmelted=1;prepareDevelopmentAward(next,'ruby',1,false);})});
            const events=await page.evaluate(()=>{const q=TEFINotifications.snapshot();return [q.current,...q.waiting].filter(Boolean).map(x=>({type:x.type,id:x.recordId}))});assert.equal(events.filter(e=>e.type==='achievement').length,3);assert.ok(events.some(e=>e.type==='discovery'));assert.ok(events.some(e=>e.type==='milestone'));assert.equal(await page.locator('#achievementToast').isVisible(),false);
            await page.evaluate(()=>{TEFINotifications.clear();developmentCommand(next=>prepareDevelopmentProgress(next))});assert.equal(await page.evaluate(()=>TEFINotifications.snapshot().current),null);
            await page.reload();assert.equal(await page.locator('#achievementsButton').isVisible(),true);assert.equal(await page.evaluate(()=>save.achievements.firstSwing.claimed&&save.achievements.firstDiscovery.claimed),true);assert.equal(await page.evaluate(()=>TEFINotifications.snapshot().current),null);
            await page.locator('#achievementsButton').click();assert.equal(await page.locator('.achievement-card').count(),6);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return ids.length===new Set(ids).size}),true);assert.deepEqual(app.errors,[]);await app.context.close();console.log(`PASS GAME23 achievements ${width}x${height}: reveal, claim, notification focus, retry, permanence and accessibility.`);
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game23')return;

        // GAME22: the real discovery book, hidden identities, durable discoveries and focus routes.
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            await page.locator('#mineButton').focus();await page.evaluate(()=>{window.collectionBefore=localStorage.getItem(SAVE_KEY);openCollection()});
            assert.match(await page.locator('#collectionProgressLabel').textContent(),/0 \/ 20 — 0%/);
            assert.equal(await page.locator('.collection-entry').count(),20);assert.equal(await page.locator('.collection-tiers h3').count(),4);
            const hidden=await page.locator('#collectionBook').innerHTML();for(const id of await page.evaluate(()=>ORE_KEYS))assert.ok(!hidden.toLowerCase().includes(id.toLowerCase()),'unknown identity leaked: '+id);
            assert.equal(await page.locator('.collection-entry button').count(),0);assert.equal(await page.evaluate(()=>localStorage.getItem(SAVE_KEY)===collectionBefore),true);
            await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>document.activeElement.id),'mineButton');await page.locator('#mineButton').click();await page.evaluate(()=>{TEFINotifications.clear();let rolls=[.002,0,.99];Math.random=()=>rolls.shift()??.99});await page.locator('#mineButton').click();
            assert.match(await page.locator('#notificationTitle').textContent(),/Amber discovered/);await page.locator('#notificationOpen').click();
            assert.equal(await page.evaluate(()=>document.activeElement.dataset.oreId),'amber');assert.match(await page.locator('#collectionDetail').textContent(),/Amber/);assert.match(await page.locator('#collectionProgressLabel').textContent(),/1 \/ 20 — 5%/);
            await page.locator('[data-ore-id="amber"]').press('Enter');assert.equal(await page.evaluate(()=>document.activeElement.id),'collectionDetail');assert.match(await page.locator('#collectionDetail').textContent(),/Base ore value.*\$10/s);
            await page.locator('#collectionModal .close-button').focus();await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'collectionDetail');await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('close-button')),true);
            await page.keyboard.press('Escape');
            await page.evaluate(()=>{TEFINotifications.clear();window.collectionWrite=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('GAME22 write')};developmentCommand(n=>{prepareDevelopmentAward(n,'ruby',2,false);prepareDevelopmentAward(n,'diamond',3,false)})});
            assert.equal(await page.evaluate(()=>save.oreCollection.ruby),0);assert.equal(await page.locator('#notificationRegion').isVisible(),false);
            const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>retryDevelopmentWrite());assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),pending);
            await page.evaluate(()=>Storage.prototype.setItem=collectionWrite);await page.locator('#retryDevelopmentWrite').click();
            assert.deepEqual(await page.evaluate(()=>{const q=TEFINotifications.snapshot();return [q.current,...q.waiting].filter(n=>n?.type==='discovery').map(n=>n.resourceId)}),['ruby','diamond']);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);
            await page.locator('#notificationOpen').click();assert.equal(await page.evaluate(()=>document.activeElement.dataset.oreId),'ruby');await page.keyboard.press('Escape');
            await page.evaluate(()=>{TEFINotifications.clear();developmentCommand(n=>{prepareDevelopmentAward(n,'ruby',2,false);for(const id of ['quartz','citrine','spinel','onyx'])prepareDevelopmentAward(n,id,1,false)});TEFINotifications.clear();openCollection('ruby')});
            assert.match(await page.locator('#collectionProgressLabel').textContent(),/7 \/ 20 — 35%/);assert.match(await page.locator('#collectionDetail').textContent(),/Cumulative acquired.*4/s);
            await page.evaluate(()=>{window.collectionEntry=document.querySelector('[data-ore-id="ruby"]');updateUI()});assert.equal(await page.evaluate(()=>collectionEntry===document.querySelector('[data-ore-id="ruby"]')),true);
            const before=await page.evaluate(()=>JSON.stringify(save.oreCollection));await page.evaluate(()=>developmentCommand(n=>{n.inventory.ruby=0}));assert.equal(await page.evaluate(()=>JSON.stringify(save.oreCollection)),before);assert.match(await page.locator('#collectionDetail').textContent(),/Cumulative acquired.*4/s);
            await page.emulateMedia({reducedMotion:'reduce'});
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);if(width>=1000)assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight),false);
            const modal=await page.locator('#collectionModal .modal-content').boundingBox();assert.ok(modal.x>=0&&modal.y>=0&&modal.x+modal.width<=width+1&&modal.y+modal.height<=height+1);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game22-collection-${width}x${height}.png`),animations:'disabled'});}
            await page.keyboard.press('Escape');await page.evaluate(()=>{addDeveloperCash(1000000);TEFINotifications.clear()});await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();assert.equal(await page.evaluate(()=>JSON.stringify(save.oreCollection)),before);
            await page.reload();assert.equal(await page.locator('#notificationRegion').isVisible(),false);assert.equal(await page.evaluate(()=>JSON.stringify(save.oreCollection)),before);
            await page.evaluate(()=>{developmentCommand(n=>{for(const id of ORE_KEYS)if(!n.oreCollection[id])prepareDevelopmentAward(n,id,1,false)});TEFINotifications.clear();openCollection()});assert.match(await page.locator('#collectionProgressLabel').textContent(),/20 \/ 20 — 100%/);
            assert.equal(await page.locator('.collection-entry.unknown').count(),0);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return ids.length!==new Set(ids).size}),false);assert.deepEqual(app.errors,[]);
            await app.context.close();console.log(`PASS GAME22 ${width}x${height}: hidden catalogue, details, notifications, exact retry, retention, keyboard and responsive book.`);
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game22')return;

        // GAME21: canonical tracking, canonical-only compatibility and long-list accessibility.
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            assert.equal(await page.locator('#milestonesButton').isVisible(),false);
            await page.evaluate(()=>developmentCommand(n=>{n.factoryXP=100*95**2;prepareDevelopmentProgress(n)}));
            assert.equal(await page.evaluate(()=>Object.values(save.milestoneProgress.earned).filter(Boolean).length),4);
            assert.equal(await page.evaluate(()=>{const q=TEFINotifications.snapshot();return [q.current,...q.waiting].some(n=>n?.type==='milestone')}),false);
            await page.evaluate(()=>openMilestones());assert.equal(await page.locator('#milestonesModal').isVisible(),false);
            await page.evaluate(()=>addDeveloperCash(1000000));await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();
            assert.equal(await page.locator('#milestonesButton').isVisible(),true);
            assert.equal(await page.evaluate(()=>{const q=TEFINotifications.snapshot();return [q.current,...q.waiting].some(n=>n?.type==='milestone')}),false);
            await page.evaluate(()=>TEFINotifications.clear());await page.locator('#milestonesButton').click();
            assert.equal(await page.locator('#canonicalMilestoneList [role="listitem"]').count(),250);
            assert.match(await page.locator('#milestoneSummary').textContent(),/4 \/ 250/);assert.match(await page.locator('#milestoneNext').textContent(),/100.*5 levels remaining/);
            await page.locator('#milestoneFilter').selectOption('earned');assert.equal(await page.locator('#canonicalMilestoneList [role="listitem"]').count(),4);
            await page.locator('#milestoneJump').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'canonical-milestone-100');
            await page.locator('#milestoneFilter').selectOption('all');await page.locator('#canonical-milestone-10000').scrollIntoViewIfNeeded();assert.equal(await page.locator('#canonical-milestone-10000').isVisible(),true);
            await page.keyboard.press('Escape');assert.equal(await page.locator('#milestonesModal').isVisible(),false);assert.equal(await page.evaluate(()=>document.activeElement.id),'milestonesButton');
            await page.evaluate(()=>{TEFINotifications.clear();developmentCommand(n=>{n.factoryXP=100*200**2;prepareDevelopmentProgress(n)})});
            const small=await page.evaluate(()=>{const q=TEFINotifications.snapshot();return [q.current,...q.waiting].filter(Boolean)});
            assert.deepEqual(small.filter(n=>n.type==='milestone').map(n=>n.level),[100,115,130,150,170,195]);assert.equal(small.filter(n=>n.type==='level').length,1);
            await page.locator('#milestonesButton').click();assert.equal(await page.locator('#notificationRegion').isVisible(),false);
            assert.match(await page.locator('#milestoneSummary').textContent(),/10 \/ 250/);assert.match(await page.locator('#milestoneNext').textContent(),/215.*15 levels remaining/);
            await page.locator('#milestoneFilter').selectOption('all');await page.locator('#canonicalMilestoneList').evaluate(n=>n.scrollTop=0);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game21-milestones-${width}x${height}.png`),animations:'disabled'});}
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
            if(width>1100)assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight),false);
            await page.locator('#milestonesModal .close-button').focus();await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'canonicalMilestoneList');await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.classList.contains('close-button')),true);
            await page.keyboard.press('Escape');await page.evaluate(()=>{TEFINotifications.clear();window.game21Write=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')}});
            const before=await page.evaluate(()=>JSON.stringify(save));await page.evaluate(()=>developmentCommand(n=>{n.factoryXP=100*1000**2;prepareDevelopmentProgress(n)}));
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);assert.equal(await page.locator('#notificationRegion').isVisible(),false);
            const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>retryDevelopmentWrite());assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),pending);
            await page.evaluate(()=>Storage.prototype.setItem=game21Write);await page.locator('#retryDevelopmentWrite').click();
            const grouped=await page.evaluate(()=>{const q=TEFINotifications.snapshot();return [q.current,...q.waiting].find(n=>n?.type==='milestone')});assert.equal(grouped.levels.length,28);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);
            const progress=await page.evaluate(()=>JSON.stringify(save.milestoneProgress));await page.evaluate(()=>addDeveloperCash(1000000));await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();assert.equal(await page.evaluate(()=>JSON.stringify(save.milestoneProgress)),progress);
            await page.reload();assert.equal(await page.locator('#notificationRegion').isVisible(),false);assert.equal(await page.evaluate(()=>JSON.stringify(save.milestoneProgress)),progress);
            await page.locator('#milestonesButton').click();await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('#canonicalMilestoneList [role="listitem"]').count(),250);await page.keyboard.press('Escape');
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return ids.length!==new Set(ids).size}),false);assert.deepEqual(app.errors,[]);
            if(width===390){
                const raw=await page.evaluate(()=>{const n=structuredClone(save);delete n.milestoneProgress;n.factoryMilestones={150:true,200:true,250:true};n.retainedClaimMetadata={claimed:[200]};return JSON.stringify(n)});
                const historical=await session(raw,true);await historical.page.setViewportSize({width,height});assert.equal(await historical.page.evaluate(()=>localStorage.getItem(SAVE_KEY)),raw);
                await historical.page.locator('#milestonesButton').click();assert.equal(await historical.page.locator('#historicalMilestones').count(),0);assert.equal(await historical.page.locator('#canonical-milestone-200').count(),0);assert.equal(await historical.page.locator('#canonical-milestone-250').count(),0);assert.equal(await historical.page.locator('#canonicalMilestoneList [role="listitem"]').count(),250);assert.deepEqual(await historical.page.evaluate(()=>save.retainedClaimMetadata),{claimed:[200]});
                assert.deepEqual(historical.errors,[]);await historical.context.close();
                const legacyRaw=await page.evaluate(()=>JSON.stringify({...createDefaultSave(),factoryXP:902500,factoryLevel:95,factoryMilestones:{150:true,200:true,250:true}}));
                const legacy=await session(legacyRaw,true);await legacy.page.setViewportSize({width,height});assert.equal(await legacy.page.evaluate(()=>localStorage.getItem(SAVE_KEY)),legacyRaw);
                await legacy.page.evaluate(()=>openMilestones());assert.equal(await legacy.page.locator('#canonicalMilestoneList [role="listitem"]').count(),250);assert.equal(await legacy.page.locator('#historicalMilestones').count(),0);assert.match(await legacy.page.locator('#milestoneSummary').textContent(),/5 \/ 250/);assert.equal(await legacy.page.locator('#canonical-milestone-200').count(),0);
                assert.equal(await legacy.page.evaluate(()=>Object.hasOwn(save,'developmentProfile')),false);assert.deepEqual(legacy.errors,[]);await legacy.context.close();

            }
            await app.context.close();console.log(`PASS GAME21 ${width}x${height}: 250 entries, hidden tracking, reveal, retired-flag exclusion, notifications, exact retry, repeat Rebirth and keyboard navigation.`);
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game21')return;

        // GAME20: real committed transitions, priority delivery and critical-overlay safety.
        for(const [width,height] of [[2560,1440],[1920,1080],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            assert.equal(await page.locator('#notificationRegion').isVisible(),false);
            await page.locator('#mineButton').click();
            assert.match(await page.locator('#notificationTitle').textContent(),/First Swing/);
            await page.locator('#notificationDismiss').click();
            await page.evaluate(()=>{let rolls=[.002,0,.99];Math.random=()=>rolls.shift()??.99});await page.locator('#mineButton').click();
            assert.match(await page.locator('#notificationTitle').textContent(),/Amber discovered/);
            assert.equal(await page.locator('#discoveryPopup').isVisible(),false);
            const committed=await page.evaluate(()=>JSON.stringify(save));
            await page.locator('#notificationOpen').click();assert.equal(await page.locator('#collectionModal').isVisible(),true);assert.equal(await page.locator('#notificationRegion').isVisible(),false);
            await page.locator('#collectionModal .close-button').click();
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),committed);
            await page.evaluate(()=>{TEFINotifications.clear();addDeveloperCash(1000000)});
            assert.match(await page.locator('#notificationTitle').textContent(),/Rebirth is available/);
            await page.locator('#rebirthButton').click();assert.equal(await page.locator('#notificationRegion').isVisible(),false);await page.locator('#confirmRebirth').click();
            assert.match(await page.locator('#notificationTitle').textContent(),/Rebirth 1 complete/);
            await page.evaluate(()=>{TEFINotifications.clear();developmentCommand(n=>{n.achievementStats.totalOresMined=1000;n.achievementStats.oresSmelted=1;prepareDevelopmentAward(n,'ruby',1,false);prepareDevelopmentAward(n,'emerald',1,false);n.factoryXP=90000;prepareDevelopmentProgress(n)})});
            const facts=await page.evaluate(()=>{const q=TEFINotifications.snapshot();return [q.current,...q.waiting].filter(Boolean)});
            assert.equal(facts.filter(e=>e.type==='discovery').length,2);
            assert.equal(facts.filter(e=>e.type==='achievement').length,4);
            assert.deepEqual(facts.filter(e=>e.type==='milestone').map(e=>e.level),[10,25]);
            assert.equal(facts.filter(e=>e.type==='level').length,1);
            assert.equal(await page.locator('#notificationRegion').isVisible(),true);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
            if(width>1100)assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight),false);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game20-notifications-${width}x${height}.png`),fullPage:true,animations:'disabled'});}
            const titles=[];while(await page.evaluate(()=>!!TEFINotifications.snapshot().current)){titles.push(await page.locator('#notificationTitle').textContent());await page.locator('#notificationDismiss').click();}assert.equal(titles.length,facts.length);
            await page.evaluate(()=>{addDeveloperCash(100000);TEFINotifications.clear()});await page.locator('#buyMiningPower10').click();assert.match(await page.locator('#notificationBody').textContent(),/0 → 10/);
            await page.locator('#unlockMiner').click();assert.match(await page.locator('#notificationTitle').textContent(),/Miners unlocked/);await page.locator('#notificationOpen').click();assert.equal(await page.locator('#ui-factory-miners').getAttribute('aria-selected'),'true');
            await page.evaluate(()=>{TEFINotifications.clear();buyPermanentPerk('overallLuck',1)});assert.match(await page.locator('#notificationTitle').textContent(),/Overall Luck upgraded/);
            await page.evaluate(()=>{TEFINotifications.clear();window.noticeWrite=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')}});
            const before=await page.evaluate(()=>JSON.stringify(save));await page.locator('#buyMiningLuck').click();assert.equal(await page.locator('#notificationRegion').isVisible(),false);assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);
            await page.evaluate(()=>Storage.prototype.setItem=noticeWrite);await page.locator('#retryDevelopmentWrite').click();assert.match(await page.locator('#notificationTitle').textContent(),/Mining Luck upgraded/);
            assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);
            await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.locator('#notificationRegion').evaluate(n=>getComputedStyle(n).animationName),'none');
            await page.reload();assert.equal(await page.locator('#notificationRegion').isVisible(),false);
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(n=>n.id);return ids.length!==new Set(ids).size}),false);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log(`PASS GAME20 ${width}x${height}: committed queue, multiple records, purchase, Rebirth, recovery, reload and reduced motion.`);
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game20')return;

        // UI02: real category navigation, artwork and viewport fit without state mutation.
        for (const [width,height] of [[2560,1440],[1920,1080],[1440,900],[1366,768],[1280,720],[1280,600],[768,1024],[390,844]]) {
            const app=await session(null,true),{page}=app;
            await page.setViewportSize({width,height});
            await page.evaluate(()=>{
                addDeveloperCash(2000000000000);buyMiningPower();unlockDevelopmentMiner();
                for(let slot=1;slot<=5;slot++){if(slot>1)unlockDevelopmentMinerSlot(slot);buyDevelopmentMiner(slot);}
                for(let slot=1;slot<=3;slot++)buyDevelopmentPolisher(slot);
                buyDevelopmentRefiner();
                developmentCommand(n=>{n.inventory.amber=120;n.inventory.ruby=80;n.materials.wood=16;});
                for(const m of save.factory.miners)advanceDevelopmentMiner(m.id,testNow);
                testNow+=2000;renderDevelopmentMiner();
            });
            await page.waitForTimeout(100);
            const unchanged=await page.evaluate(()=>JSON.stringify(save));
            for(const key of ['polishers','refiner','furnace','miners']){
                await page.getByRole('tab',{name:key==='polishers'?'Polishers':key==='refiner'?'Refiner':key==='furnace'?'Furnace':'Miners',exact:true}).click();
                assert.equal(await page.locator('#ui-factory-'+key).getAttribute('aria-selected'),'true');
                if(process.env.TEFI_UI_SCREENSHOTS&&[1920,390].includes(width)){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.waitForTimeout(150);await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`ui02-${key}-${width}.png`),fullPage:true});}
            }
            for(const key of ['machines','stardust','mining'])await page.locator('#ui-shop-'+key).click();
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),unchanged);
            await page.locator('#ui-factory-miners').focus();await page.keyboard.press('ArrowRight');
            assert.equal(await page.locator('#ui-factory-polishers').getAttribute('aria-selected'),'true');
            await page.locator('#ui-factory-miners').click();
            const dimensions=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,ids:[...document.querySelectorAll('[id]')].map(n=>n.id)}));
            assert.ok(dimensions.width<=width,'No horizontal overflow');
            if(width>1100)assert.ok(dimensions.height<=height,'Desktop shell fits viewport');
            assert.equal(new Set(dimensions.ids).size,dimensions.ids.length);
            assert.equal(await page.locator('.miner-slot .ui-machine-art').count(),8);
            assert.equal(await page.evaluate(async()=>{const img=new Image();img.src='assets/ui/machines.webp';await img.decode();return img.naturalWidth>0}),true);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`ui02-dashboard-${width}x${height}.png`),fullPage:true});}
            await page.locator('#ui-nav-inventory').click();
            for(const stage of ['polished','refined','materials','pickaxes','raw']){await page.locator('#ui-inventory-'+stage).click();assert.equal(await page.locator('[data-ui-inventory="'+stage+'"]').isVisible(),true);}
            if(process.env.TEFI_UI_SCREENSHOTS&&[1920,390].includes(width))await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`ui02-inventory-${width}.png`)});
            await page.keyboard.press('Escape');assert.equal(await page.locator('#inventoryModal').isVisible(),false);
            if(width===390)await page.emulateMedia({reducedMotion:'reduce'});
            await page.locator('#mineButton').click();await page.waitForTimeout(100);
            assert.equal(await page.locator('.ui-float').count(),1);
            if(width===390)assert.equal(await page.locator('.ui-mine-pick').evaluate(n=>getComputedStyle(n).animationName),'none');
            await page.evaluate(()=>{window.uiWrite=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('UI retry test')};});
            await page.waitForTimeout(1500);await page.locator('#mineButton').click();await page.waitForTimeout(100);
            assert.equal(await page.locator('.ui-float').count(),0,'Failed write has no mining celebration');
            await page.evaluate(()=>Storage.prototype.setItem=uiWrite);await page.locator('#retryDevelopmentWrite').click();await page.waitForTimeout(100);
            assert.equal(await page.locator('.ui-float').count(),1,'Committed retry has one celebration');
            assert.deepEqual(app.errors,[]);await app.context.close();console.log(`PASS UI02 ${width}x${height}: tabs, keyboard, assets, inventory, fit and committed-only effects.`);
        }
        if(process.env.TEFI_SMOKE_SCOPE==='ui02')return;

        // GAME19: physical commits feed one durable observation record.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            await page.locator('#mineButton').click();await page.evaluate(()=>addDeveloperCash(2000000));await page.locator('#buyMiningPower').click();await page.locator('#unlockMiner').click();await page.locator('#buyMiner').click();
            await page.evaluate(()=>{let rolls=[.002,0,.99,.99];Math.random=()=>rolls.shift()});await page.locator('#mineButton').click();await page.evaluate(()=>{closeDiscoveryPopup();Math.random=()=>0;advanceDevelopmentMiner('miner:1',testNow);testNow+=5000;advanceDevelopmentMiner('miner:1',testNow);advanceDevelopmentMiner('miner:1',testNow)});
            await page.locator('#polisherAction1').click();await page.locator('#polisherOre').selectOption('amber');
            await page.evaluate(()=>{advanceDevelopmentPolisher('polisher:2',testNow);testNow+=7500;advanceDevelopmentPolisher('polisher:2',testNow);advanceDevelopmentPolisher('polisher:2',testNow)});
            await page.locator('#buyRefiner').click();await page.locator('#refinerSelection').selectOption(await page.evaluate(()=>JSON.stringify(processedSelection(save.processedInventory.polished[0]))));
            await page.evaluate(()=>{advanceDevelopmentRefiner('refiner:3',testNow);testNow+=15000;let rolls=[0,.5,.99];Math.random=()=>rolls.shift();advanceDevelopmentRefiner('refiner:3',testNow);advanceDevelopmentRefiner('refiner:3',testNow);Math.random=()=>.99});
            assert.equal(await page.evaluate(()=>save.statistics.lifetime.gameplay.gemDustEarned),1);
            await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();await page.locator('#polishedFurnaceItems').getByRole('button',{name:'100%',exact:true}).click();await page.getByRole('button',{name:'Confirm',exact:true}).click();await page.evaluate(()=>{closeFurnace();testNow+=10000;advanceCanonicalFurnace(testNow);advanceCanonicalFurnace(testNow)});
            await page.locator('#buyMiningLuck10').click();await page.locator('#sellMiner').click();await page.locator('#confirmMinerSale').click();
            const g=await page.evaluate(()=>save.statistics.lifetime.gameplay);assert.equal(g.manualClicks,2);assert.equal(g.manualOutput.stone,1);assert.equal(g.manualOutput.amber,1);assert.equal(g.minerOutput.stone,1);assert.equal(g.refineAttempts.amber[0],1);assert.equal(g.refineSurvived.amber[0],1);assert.equal(g.sales.refined.amber[0].amount,1);assert.equal(g.cashRefunded,'50');assert.equal(g.cashEarned,'22.5');assert.equal(g.developerCashGranted,'2000000');
            await page.getByRole('button',{name:/Statistics/}).click();assert.match(await page.locator('#statisticsCoverage').textContent(),/Earlier activity is unknown/);
            for(const title of ['Cash and economy','Refiner processing','Furnace sales'])await page.getByText(title,{exact:true}).click();
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length!==new Set(ids).size}),false);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game19-statistics-'+width+'.png')});await page.locator('#statsModal .modal-content').evaluate(e=>e.scrollTop=0);await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game19-overview-'+width+'.png')});}
            await page.locator('#statisticsRebirth').click();assert.equal(await page.locator('#statisticsRebirth').getAttribute('aria-pressed'),'true');await page.evaluate(()=>closeStats());
            const history=await page.evaluate(()=>JSON.stringify(save.statistics.lifetime.polishedOutput));await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();assert.equal(await page.evaluate(()=>save.statistics.thisRebirth.gameplay.manualClicks),0);assert.equal(await page.evaluate(()=>save.statistics.lifetime.gameplay.manualClicks),2);assert.equal(await page.evaluate(()=>JSON.stringify(save.statistics.lifetime.polishedOutput)),history);assert.equal(await page.evaluate(()=>save.statistics.rebirthHistory.length),1);
            const saved=await page.evaluate(()=>JSON.stringify(save.statistics));await page.reload();assert.equal(await page.evaluate(()=>JSON.stringify(save.statistics)),saved);await page.getByRole('button',{name:/Statistics/}).click();await page.getByText('Rebirth history — latest 100 observed completions',{exact:true}).click();assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME19 '+width+'×'+height+': full mining/processing/sale/refund/Rebirth accounting, scope UI and reload.');
        }
        {
            const app=await session(null,true),{page}=app;const original=await page.evaluate(()=>JSON.stringify(save));await page.evaluate(()=>{window.statsWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('failure')}});await page.locator('#mineButton').click();assert.equal(await page.evaluate(()=>JSON.stringify(save)),original);const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>{Storage.prototype.setItem=statsWrite;Math.random=()=>{throw Error('No reroll')};retryDevelopmentWrite()});assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>save.statistics.lifetime.gameplay.manualClicks),1);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);
            const old=await page.evaluate(()=>{const n=JSON.parse(JSON.stringify(save));n.statistics=GameplayStatisticsModel.polished(n.statistics);n.statistics.lifetime.polishedOutput.ruby=44;n.rebirthCount=3;return JSON.stringify(n)});await app.context.close();const prior=await session(old,true);assert.equal(await prior.page.evaluate(()=>localStorage.getItem('ef_incremental')),old);assert.equal(await prior.page.evaluate(()=>save.statistics.rebirthHistory.length),0);assert.equal(await prior.page.evaluate(()=>save.statistics.lifetime.polishedOutput.ruby),44);await prior.page.getByRole('button',{name:/Statistics/}).click();assert.match(await prior.page.locator('#statisticsCoverage').textContent(),/retained GAME09/);assert.deepEqual(prior.errors,[]);await prior.context.close();console.log('PASS GAME19 exact failed-write retry and truthful historical activation without storage rewrite.');
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game19')return;

        // GAME18: actual shared Shop controls and deterministic per-resource mining.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            await page.locator('#mineButton').click();await page.evaluate(()=>addDeveloperCash(1000000));
            await page.locator('#buyMiningPower').click();await page.locator('#unlockMiner').click();
            await page.locator('#buyMiningPower10').click();assert.equal(await page.evaluate(()=>save.shop.miningPower),11);
            await page.locator('#buyMiningLuck10').click();assert.equal(await page.evaluate(()=>save.shop.miningLuck),10);
            await page.evaluate(()=>developmentCommand(n=>{n.inventory.amber=32;n.materials.wood=8}));
            await page.locator('#pickaxesButton').click();await page.locator('#craft-pickaxe-1').click();await page.locator('#equip-pickaxe-1').click();await page.keyboard.press('Escape');
            await page.locator('#buyMiningDuplication10').click();assert.equal(await page.evaluate(()=>save.shop.miningDuplication),10);
            // Amber + Power11 = 7.25. Round down, replace one with Wood, duplicate six independently.
            const before=await page.evaluate(()=>({stone:save.inventory.stone,wood:save.materials.wood,xp:save.factoryXP,clicks:save.achievementStats.totalOresMined}));
            await page.evaluate(()=>{let rolls=[.99,.99,0,0,0,.99,0,.99,0,.99];Math.random=()=>{if(!rolls.length)throw Error('Unexpected RNG');return rolls.shift()}});
            await page.locator('#mineButton').click();
            assert.deepEqual(await page.evaluate(()=>({stone:save.inventory.stone,wood:save.materials.wood,xp:save.factoryXP,clicks:save.achievementStats.totalOresMined})),{stone:before.stone+9,wood:before.wood+1,xp:before.xp+9,clicks:before.clicks+1});
            assert.equal(await page.evaluate(()=>save.manual.pickaxes[0].remainingDurability),499);
            await page.evaluate(()=>{Math.random=()=>.99;addDeveloperCash(1000000000000000)});
            for(const id of ['Power','Luck','Duplication'])await page.locator('#buyMining'+id+'Max').click();
            assert.deepEqual(await page.evaluate(()=>[save.shop.miningPower,save.shop.miningLuck,save.shop.miningDuplication]),[75,150,100]);
            assert.equal(await page.locator('#buyMiningLuck').isDisabled(),true);await page.reload();
            assert.deepEqual(await page.evaluate(()=>[save.shop.miningPower,save.shop.miningLuck,save.shop.miningDuplication]),[75,150,100]);
            await page.locator('#miningLuckCard').scrollIntoViewIfNeeded();
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length!==new Set(ids).size}),false);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game18-shop-'+width+'.png')});}
            const retained=await page.evaluate(()=>JSON.stringify([save.manual,save.materials,save.permanentPerks,save.identity]));
            await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();
            assert.deepEqual(await page.evaluate(()=>save.shop),{miningPower:0,miningLuck:0,miningDuplication:0,minerUnlocked:false});assert.equal(await page.evaluate(()=>JSON.stringify([save.manual,save.materials,save.permanentPerks,save.identity])),retained);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME18 '+width+'×'+height+': bulk Shop, boosted mining, exact max progression, reload and Rebirth retention.');
        }
        {
            const app=await session(null,true),{page}=app;await page.evaluate(()=>{addDeveloperCash(10000);window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('test write failure')}});
            await page.locator('#buyMiningLuck10').click();assert.equal(await page.evaluate(()=>save.shop.miningLuck),0);
            const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>{Storage.prototype.setItem=window.originalSet;retryDevelopmentWrite()});
            assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>save.shop.miningLuck),10);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME18 bulk purchase failed-write publication and exact retry.');
        }
        if(process.env.TEFI_SMOKE_SCOPE==='game18')return;

        // GAME17: real controls, deterministic mining rolls, shared persistence.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            await page.locator('#mineButton').click();assert.equal(await page.evaluate(()=>save.inventory.stone),1);
            // Gather all ingredients through actual manual commands (tier roll, ore roll, substitution).
            await page.evaluate(()=>{for(let i=0;i<8;i++){let rolls=[.5,0,0];Math.random=()=>rolls.shift();mineDevelopmentOre();}
                for(let i=0;i<96;i++){let rolls=[.002,0,.99];Math.random=()=>rolls.shift();mineDevelopmentOre();}Math.random=()=>.99;});
            assert.equal(await page.evaluate(()=>save.materials.wood),8);assert.equal(await page.evaluate(()=>save.inventory.amber),96);await page.evaluate(()=>closeDiscoveryPopup());
            await page.locator('#pickaxesButton').click();assert.equal(await page.locator('#pickaxeRecipes .pickaxe-card').count(),8);
            assert.equal(await page.locator('#craft-pickaxe-8').isDisabled(),true);await page.locator('#craft-pickaxe-1').click();await page.locator('#equip-pickaxe-1').click();
            assert.equal(await page.evaluate(()=>save.manual.equippedPickaxeId),'pickaxe:1');await page.keyboard.press('Escape');
            await page.evaluate(()=>{let rolls=[0,0,0,.99];Math.random=()=>rolls.shift();});await page.locator('#mineButton').click();assert.equal(await page.evaluate(()=>save.tier3Ores),2);assert.equal(await page.evaluate(()=>save.manual.pickaxes[0].remainingDurability),499);
            // Consume the remaining hits through the mining transaction, not a durability mutation.
            await page.evaluate(()=>{closeDiscoveryPopup();Math.random=()=>.99;for(let i=0;i<499;i++)mineDevelopmentOre();});assert.equal(await page.evaluate(()=>save.manual.equippedPickaxeId),'pickaxe:default');
            await page.evaluate(()=>{for(let i=0;i<16;i++){let rolls=[.5,0,0];Math.random=()=>rolls.shift();mineDevelopmentOre();}Math.random=()=>.99;});
            await page.locator('#pickaxesButton').click();await page.locator('#repair-pickaxe-1').click();assert.equal(await page.evaluate(()=>save.manual.pickaxes[0].remainingDurability),500);assert.equal(await page.evaluate(()=>save.manual.equippedPickaxeId),'pickaxe:default');
            await page.locator('#craft-pickaxe-1').click();assert.equal(await page.evaluate(()=>save.manual.pickaxes.length),2);await page.locator('#equip-pickaxe-2').click();await page.locator('#equip-pickaxe-1').click();
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.locator('.pickaxe-modal').evaluate(el=>el.scrollTop=0);await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game17-crafting-'+width+'.png')});await page.locator('#ownedPickaxes').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game17-owned-'+width+'.png')});}
            await page.keyboard.press('Escape');await page.evaluate(()=>developmentCommand(n=>n.stardust=100000));await page.locator('#permanentPerksButton').click();await page.locator('#perk-pickaxeDurability-10').click();assert.equal(await page.evaluate(()=>save.manual.pickaxes[0].remainingDurability),700);await page.keyboard.press('Escape');
            await page.evaluate(()=>{addDeveloperCash(1000000);Math.random=()=>.99;mineDevelopmentOre()});const retained=await page.evaluate(()=>JSON.stringify([save.manual,save.materials,save.identity,save.permanentPerks]));
            await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();assert.equal(await page.evaluate(()=>JSON.stringify([save.manual,save.materials,save.identity,save.permanentPerks])),retained);await page.reload();assert.equal(await page.evaluate(()=>JSON.stringify([save.manual,save.materials,save.identity,save.permanentPerks])),retained);
            await page.locator('#pickaxesButton').click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length!==new Set(ids).size}),false);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME17 '+width+'×'+height+': gather, craft, equip, actual break, repair, duplicate copies, perk and Rebirth/reload retention.');
        }
        for(const action of ['craft','mine']){
            const app=await session(null,true),{page}=app;await page.evaluate(()=>developmentCommand(n=>{n.inventory.amber=64;n.materials.wood=16}));
            if(action==='mine')await page.evaluate(()=>{craftDevelopmentPickaxe(1);equipDevelopmentPickaxe('pickaxe:1')});
            await page.locator('#pickaxesButton').click();if(action==='mine')await page.keyboard.press('Escape');
            const before=await page.evaluate(()=>JSON.stringify(save));await page.evaluate(()=>{window.realWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('test write failure')}});
            await page.locator(action==='craft'?'#craft-pickaxe-1':'#mineButton').click();assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
            await page.evaluate(()=>{Math.random=()=>{throw Error('retry RNG')};Storage.prototype.setItem=realWrite});await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>retryDevelopmentWrite()),false);await page.reload();assert.equal(await page.evaluate(()=>JSON.stringify(save)),bytes);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME17 '+action+' failed write and exact retry.');
        }
        if(process.env.TEFI_BROWSER_SCOPE==='game17')return;

        // GAME15 real controls, timed Furnace earnings and repeatable Rebirth.
        // GAME16: actual UI purchases and rebuilt production, controlled clocks only.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            await page.evaluate(()=>addDeveloperCash(1000000));await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();
            await page.locator('#permanentPerksButton').click();assert.match(await page.locator('#permanentPerksBalance').textContent(),/10.00 Stardust/);
            await page.locator('#perk-overallLuck-1').click();assert.equal(await page.evaluate(()=>save.permanentPerks.overallLuck),1);assert.equal(await page.evaluate(()=>save.stardust),9);
            await page.locator('#perk-oreLuck-10').click();assert.equal(await page.evaluate(()=>save.permanentPerks.oreLuck),3);assert.equal(await page.evaluate(()=>save.stardust),3);
            assert.equal(await page.locator('#perk-oreLuck-1').isDisabled(),true);assert.equal(await page.locator('#perk-pickaxeDurability-1').isDisabled(),true);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.locator('.perk-modal').evaluate(el=>el.scrollTop=0);await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game16-shop-'+width+'.png')});}
            await page.keyboard.press('Escape');assert.equal(await page.locator('#permanentPerksModal').isVisible(),false);
            await page.evaluate(()=>addDeveloperCash(450));await page.locator('#buyMiningPower').click();await page.locator('#unlockMiner').click();await page.locator('#buyMiner').click();
            await page.evaluate(()=>updateDevelopmentMiner());const old=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.miners[0].cycle)));assert.equal(old.effectContext.overallLuck,1.002);assert.equal(old.effectContext.rebirthOreLuckLevel,3);
            await page.locator('#permanentPerksButton').click();await page.locator('#perk-overallLuck-1').click();assert.deepEqual(await page.evaluate(()=>save.factory.miners[0].cycle),old);
            await page.keyboard.press('Escape');await page.evaluate(()=>{Math.random=()=>0;testNow+=5000;updateDevelopmentMiner()});assert.equal(await page.evaluate(()=>save.inventory.stone),1);assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.effectContext.overallLuck),1.004);
            await page.evaluate(()=>addDeveloperCash(1000000));await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();await page.reload();
            assert.deepEqual(await page.evaluate(()=>[save.rebirthCount,save.permanentPerks.overallLuck,save.permanentPerks.oreLuck,save.stardust]),[2,2,3,11]);
            await page.locator('#permanentPerksButton').click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length!==new Set(ids).size}),false);
            const modal=await page.locator('.perk-modal').boundingBox();assert.ok(modal.x>=0&&modal.x+modal.width<=width+1);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME16 '+width+'×'+height+': Rebirth, shop bulk purchase, actual bound Miner output, repeat retention and responsive controls.');
        }
        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>developmentCommand(n=>{n.stardust=10000000000;n.cash=1000000000000000;n.factory.furnace.autoEnabled=false}));await page.locator('#permanentPerksButton').click();
            for(const id of await page.evaluate(()=>Object.keys(PermanentPerkModel.definitions).filter(id=>!PermanentPerkModel.definitions[id].gated)))await page.locator('#perk-'+id+'-max').click();
            assert.match(await page.locator('#perk-preservation').textContent(),/25 \/ 25.*Max Level/s);assert.equal(await page.locator('#perk-preservation button').count(),0);await page.keyboard.press('Escape');
            await page.evaluate(()=>{buyMiningPower();unlockDevelopmentMiner();buyDevelopmentMiner(1);buyDevelopmentPolisher(1);buyDevelopmentRefiner();save.inventory.ruby=10;setDevelopmentPolisherOre(save.factory.polishers[0].id,'ruby');reserveDevelopmentPolisher(save.factory.polishers[0].id,{kind:'inventory'},Date.now())});
            assert.deepEqual(await page.evaluate(()=>[save.factory.miners[0].tier,save.factory.polishers[0].tier,save.factory.refiner.tier]),[25,10,10]);assert.equal(await page.evaluate(()=>save.factory.polishers[0].investment.entries.length),1);
            await page.evaluate(()=>{testNow+=10000;updateDevelopmentMiner()});assert.equal(await page.evaluate(()=>save.processedInventory.polished[0].polishedValue),45000);
            await page.evaluate(()=>{setDevelopmentRefinerSelection(save.factory.refiner.id,processedSelection(save.processedInventory.polished[0]));updateDevelopmentMiner();window.rolls=[0,.1,.99];window.ri=0;Math.random=()=>rolls[(ri++)%3];testNow+=3000;advanceDevelopmentRefiner(save.factory.refiner.id,Date.now());advanceDevelopmentRefiner(save.factory.refiner.id,Date.now())});
            assert.equal(await page.evaluate(()=>save.gemDust),40);const lot=await page.evaluate(()=>save.processedInventory.refined[0]);assert.equal(lot.preRefinerValue,45000);assert.equal(lot.refineBonus,7.5);
            await page.evaluate(()=>{setDeveloperFurnace(true);prepareDevelopmentPolishedSmelt(save.processedInventory.refined[0],1);confirmSmelt()});const c=await page.evaluate(()=>save.factory.furnace.cycle);assert.equal(c.saleUnitValues[0],lot.preRefinerValue*8.5*6*1000);assert.equal(c.durationMs,5000);
            await page.evaluate(()=>{testNow+=5000;advanceCanonicalFurnace(testNow);advanceCanonicalFurnace(testNow)});assert.equal(await page.evaluate(()=>save.achievementStats.oresSmelted),10);await page.reload();assert.equal(await page.evaluate(()=>save.permanentPerks.preservation),25);assert.equal(await page.evaluate(()=>save.gemDust),40);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME16 all thirteen max purchases, preserved machines, Polisher/Refiner effects, Developer Furnace Cash and reload.');
        }
        {
            const app=await session(null,true),{page}=app;await page.evaluate(()=>developmentCommand(n=>n.stardust=100));await page.locator('#permanentPerksButton').click();
            const before=await page.evaluate(()=>JSON.stringify(save));await page.evaluate(()=>{window.realWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('test failure')}});
            await page.locator('#perk-overallLuck-10').click();assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>retryDevelopmentWrite());assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),bytes);
            await page.evaluate(()=>{Storage.prototype.setItem=realWrite;retryDevelopmentWrite()});assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>save.permanentPerks.overallLuck),10);assert.equal(await page.evaluate(()=>save.stardust),45);await page.reload();assert.equal(await page.evaluate(()=>save.stardust),45);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME16 failed bulk purchase stays unpublished; exact retry and reload debit once.');
        }
        if(process.env.TEFI_BROWSER_SCOPE==='game16')return;

        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            assert.equal(await page.locator('#milestonesButton').isVisible(),false);assert.equal(await page.locator('#rebirthButton').isDisabled(),true);
            await page.locator('#mineButton').click();await page.evaluate(()=>{setDeveloperFurnace(true);developmentCommand(n=>{n.inventory.stone=1000})});
            await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();await page.locator('#furnaceItems .furnace-cohort').first().getByRole('button',{name:'100%',exact:true}).click();await page.getByRole('button',{name:'Confirm',exact:true}).click();await page.evaluate(()=>{closeFurnace();testNow+=10000;updateDevelopmentMiner()});
            assert.equal(await page.evaluate(()=>save.cash),1000000);assert.equal(await page.locator('#rebirthAward').textContent(),'10.00');
            await page.locator('#rebirthButton').click();const before=await page.evaluate(()=>JSON.stringify(save));await page.locator('#cancelRebirth').click();assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);
            await page.locator('#rebirthButton').click();await page.evaluate(()=>addDeveloperCash(1));await page.locator('#confirmRebirth').click();assert.equal(await page.evaluate(()=>save.rebirthCount),0);assert.match(await page.locator('#rebirthFeedback').textContent(),/changed/);
            await page.locator('#rebirthButton').click();assert.equal(await page.evaluate(()=>document.activeElement.id),'cancelRebirth');await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'confirmRebirth');await page.keyboard.press('Escape');assert.equal(await page.locator('#rebirthModal').isVisible(),false);
            await page.locator('#rebirthButton').click();if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game15-confirm-'+width+'.png')});}
            const xp=await page.evaluate(()=>save.factoryXP);await page.locator('#confirmRebirth').click();assert.equal(await page.evaluate(()=>save.cash),0);assert.equal(await page.evaluate(()=>save.stardust),10);assert.equal(await page.evaluate(()=>save.factoryXP),xp);assert.equal(await page.locator('#milestonesButton').isVisible(),true);
            await page.locator('#milestonesButton').click();assert.equal(await page.locator('#milestonesModal').isVisible(),true);await page.locator('#milestonesModal').getByRole('button',{name:'Close',exact:true}).click();
            await page.evaluate(()=>addDeveloperCash(10450));await page.locator('#buyMiningPower').click();await page.locator('#unlockMiner').click();await page.locator('#buyMiner').click();await page.locator('#minerSlotAction2').click();await page.evaluate(()=>updateDevelopmentMiner());const identity=await page.evaluate(()=>save.identity.nextEntitySequence);assert.ok(await page.evaluate(()=>save.factory.miners[0].cycle));
            await page.evaluate(()=>addDeveloperCash(2000000));await page.locator('#rebirthButton').click();assert.equal(await page.locator('#rebirthConfirmAward').textContent(),'15.00');await page.locator('#confirmRebirth').click();assert.equal(await page.evaluate(()=>save.factory.miners.length),0);assert.equal(await page.evaluate(()=>save.factory.minerSlots[1]),true);assert.equal(await page.evaluate(()=>save.identity.nextEntitySequence),identity);assert.equal(await page.evaluate(()=>save.stardust),25);
            await page.reload();assert.equal(await page.locator('#stardustBalance').textContent(),'25.00');assert.equal(await page.locator('#rebirthCount').textContent(),'2');assert.equal(await page.evaluate(()=>save.factoryXP),xp);await page.locator('#rebirthPanel').scrollIntoViewIfNeeded();if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game15-after-'+width+'.png')});
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length!==new Set(ids).size}),false);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME15 '+width+'×'+height+': timed earnings, preview/cancel/stale confirmation, Rebirth, rebuild, repeat, milestone reveal and reload.');
        }
        {
            const app=await session(null,true),{page}=app;await page.evaluate(()=>{addDeveloperCash(3000000);buyDevelopmentRefiner();developmentCommand(n=>{const l=PolisherModel.createPolishedLot('ruby',1,100);n.processedInventory.polished.push(l);n.factory.refiner.selection=processedSelection(l)});updateDevelopmentMiner();testNow+=15000;Math.random=()=>0;advanceDevelopmentRefiner(save.factory.refiner.id,Date.now());Math.random=()=>{throw Error('Rebirth cannot reroll')};});
            await page.locator('#rebirthButton').click();const before=await page.evaluate(()=>JSON.stringify(save));await page.evaluate(()=>{window.realWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('test write failure')}});await page.locator('#confirmRebirth').click();assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);assert.equal(await page.locator('#rebirthModal').isVisible(),false);const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>retryDevelopmentWrite());assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),bytes);await page.evaluate(()=>{Storage.prototype.setItem=realWrite});await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>save.gemDust),0);assert.equal(await page.evaluate(()=>save.factory.refiner),null);assert.equal(await page.evaluate(()=>save.rebirthCount),1);await page.reload();assert.equal(await page.evaluate(()=>save.rebirthCount),1);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME15 resolved work clears without Dust, failed reset remains unpublished and exact retry/reload awards once.');
        }
        {
            const app=await session(null),{page}=app;await page.evaluate(()=>addDeveloperCash(1000000));assert.equal(await page.locator('#rebirthButton').isDisabled(),true);assert.match(await page.locator('#rebirthRequirement').textContent(),/Modernise Furnace/);await page.locator('#moderniseFurnace').click();await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();assert.equal(await page.evaluate(()=>save.stardust),10);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME15 inherited Furnace requires explicit Modernise Furnace before Rebirth.');
        }

        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>{
                addDeveloperCash(2000000000000);buyMiningPower();unlockDevelopmentMiner();for(let slot=1;slot<=5;slot++){if(slot>1)unlockDevelopmentMinerSlot(slot);buyDevelopmentMiner(slot)}for(let slot=1;slot<=3;slot++)buyDevelopmentPolisher(slot);buyDevelopmentRefiner();
                if(!developmentCommand(n=>{
                    for(const m of n.factory.miners){m.tier=25;m.oreLuckLevel=50;for(let t=2;t<=25;t++)m.investment.entries.push({kind:'tier',targetLevel:t,cashPaid:MinerTierModel.getTierUpgradePrice(t,0),basis:'actual'});for(let l=1;l<=50;l++)m.investment.entries.push({kind:'oreLuck',targetLevel:l,cashPaid:MinerOreLuckModel.getUpgradePrice(l,0),basis:'actual'})}
                    for(const m of [...n.factory.polishers,n.factory.refiner]){m.tier=10;for(let t=2;t<=10;t++)m.investment.entries.push({kind:'tier',targetLevel:t,cashPaid:(m.id.startsWith('refiner:')?RefinerModel:PolisherModel).getTierUpgradePrice(t,0),basis:'actual'})}
                    n.factory.furnace.tier=20;n.factory.furnace.autoEnabled=false;n.cash=1000000;n.factoryXP=10000;prepareDevelopmentProgress(n);n.inventory.ruby=100;n.processedInventory.polished.push(PolisherModel.createPolishedLot('ruby',10,100));n.factory.refiner.selection=processedSelection(n.processedInventory.polished[0]);n.gemDust=7;
                }))throw Error('Invalid max factory fixture');
                for(const m of save.factory.polishers)setDevelopmentPolisherOre(m.id,'ruby');updateDevelopmentMiner();
            });
            const ids=await page.evaluate(()=>save.identity.nextEntitySequence);await page.locator('#rebirthButton').click();await page.locator('#confirmRebirth').click();assert.deepEqual(await page.evaluate(()=>[save.factory.miners.length,save.factory.polishers.length,save.factory.refiner,save.factory.furnace.tier,save.gemDust,save.factoryXP,save.identity.nextEntitySequence]),[0,0,null,1,7,10000,ids]);assert.equal(await page.evaluate(()=>save.factory.minerSlots.every(Boolean)),true);await page.evaluate(()=>{testNow+=100000;updateDevelopmentMiner()});assert.equal(await page.evaluate(()=>save.cash),0);assert.equal(await page.evaluate(()=>save.gemDust),7);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME15 fully upgraded five-Miner three-Polisher Refiner Furnace factory resets without awards and retains permanent progress.');
        }
        if(process.env.TEFI_BROWSER_SCOPE==='game15') return;
        // GAME14 uses the real canonical page and controls, with controlled stock/time.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            await page.evaluate(()=>{addDeveloperCash(100000);developmentCommand(n=>{n.processedInventory.polished.push(PolisherModel.createPolishedLot('ruby',3,100))})});
            await page.locator('#buyRefiner').click();const old=await page.evaluate(()=>save.factory.refiner.id);
            await page.locator('#refinerSelection').selectOption(await page.evaluate(()=>JSON.stringify(processedSelection(save.processedInventory.polished[0]))));
            await page.evaluate(()=>updateDevelopmentMiner());const reserved=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.refiner.cycle.inputs[0])));
            await page.locator('#sellRefiner').click();assert.match(await page.locator('#refinerSaleRefund').textContent(),/12,500/);assert.match(await page.locator('#refinerSaleInputs').textContent(),/Polished Ruby.*1/);
            assert.equal(await page.evaluate(()=>document.activeElement.id),'cancelRefinerSale');await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'confirmRefinerSale');await page.keyboard.press('Escape');assert.equal(await page.locator('#refinerSaleModal').isVisible(),false);
            await page.locator('#sellRefiner').click();if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game14-confirm-'+width+'.png')});}
            const cash=await page.evaluate(()=>save.cash);await page.locator('#confirmRefinerSale').click();assert.equal(await page.evaluate(()=>save.factory.refiner),null);assert.equal(await page.evaluate(()=>save.cash),cash+12500);assert.equal(await page.evaluate(()=>save.processedInventory.polished[0].amount),3);
            await page.reload();await page.locator('#buyRefiner').click();assert.notEqual(await page.evaluate(()=>save.factory.refiner.id),old);
            await page.locator('#refinerSelection').selectOption(JSON.stringify(Object.fromEntries(Object.entries(reserved).filter(([key])=>key!=='amount'))));
            await page.evaluate(()=>{updateDevelopmentMiner();setDevelopmentRefinerSelection(save.factory.refiner.id,null);testNow+=15000;window.rollIndex=0;Math.random=()=>[0,.5,.99][rollIndex++%3];updateDevelopmentMiner()});
            assert.equal(await page.evaluate(()=>save.gemDust),1);assert.equal(await page.evaluate(()=>save.processedInventory.refined[0].amount),1);
            await page.locator('#sellRefiner').click();await page.locator('#confirmRefinerSale').click();const retained=await page.evaluate(()=>JSON.stringify([save.gemDust,save.processedInventory]));await page.reload();assert.equal(await page.evaluate(()=>JSON.stringify([save.gemDust,save.processedInventory])),retained);
            await page.locator('#refinerPanel').scrollIntoViewIfNeeded();if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game14-vacant-'+width+'.png')});
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length!==new Set(ids).size}),false);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME14 '+width+'×'+height+': reserved restitution, confirmation keyboard, replacement, production and retained output reload.');
        }
        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>{addDeveloperCash(200000);buyDevelopmentRefiner();upgradeDevelopmentRefiner(save.factory.refiner.id);developmentCommand(n=>{const l=PolisherModel.createPolishedLot('ruby',2,100);n.processedInventory.polished.push(l);n.factory.refiner.selection=processedSelection(l)});advanceDevelopmentRefiner(save.factory.refiner.id,Date.now());setDevelopmentRefinerSelection(save.factory.refiner.id,null);testNow+=15000;window.rollIndex=0;Math.random=()=>[0,.5,0,0,.5,.99][rollIndex++%6];advanceDevelopmentRefiner(save.factory.refiner.id,Date.now());Math.random=()=>{throw Error('No reroll')};});
            const result=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.refiner.cycle.result)));
            await page.evaluate(()=>{window.realWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('test failure')}});
            await page.locator('#sellRefiner').click();assert.ok(await page.evaluate(()=>pendingDevelopmentWrite));assert.equal(await page.evaluate(()=>save.gemDust),0);assert.ok(await page.evaluate(()=>save.factory.refiner));
            const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>{Storage.prototype.setItem=realWrite;retryDevelopmentWrite()});assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>save.gemDust),result.gemDustDelta);assert.equal(await page.locator('#refinerSaleModal').isVisible(),false);assert.match(await page.locator('#refinerFeedback').textContent(),/confirm a new sale/);
            await page.locator('#sellRefiner').click();await page.locator('#confirmRefinerSale').click();assert.equal(await page.evaluate(()=>save.factory.refiner),null);assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save.processedInventory.refined))),result.outputs);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME14 resolved outcomes settle with exact retry and fresh confirmation.');
        }
        {
            const app=await session(null,true),{page}=app;await page.evaluate(()=>{addDeveloperCash(25000);buyDevelopmentRefiner();developmentCommand(n=>{const l=PolisherModel.createPolishedLot('ruby',1,100);n.processedInventory.polished.push(l);n.factory.refiner.selection=processedSelection(l)});advanceDevelopmentRefiner(save.factory.refiner.id,Date.now())});
            await page.locator('#sellRefiner').click();const before=await page.evaluate(()=>JSON.stringify(save));await page.evaluate(()=>{window.realWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('test failure')}});await page.locator('#confirmRefinerSale').click();assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);await page.evaluate(()=>{retryDevelopmentWrite();Storage.prototype.setItem=realWrite;retryDevelopmentWrite()});assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>save.factory.refiner),null);assert.equal(await page.evaluate(()=>save.processedInventory.polished[0].amount),1);await page.reload();assert.equal(await page.evaluate(()=>save.cash),12500);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME14 sale failure retains exact input/refund candidate through repeated retry and reload.');
        }
        if(process.env.TEFI_BROWSER_SCOPE==='game14') return;
        // GAME13 uses the actual fresh canonical entry point, not the inherited fixtures below.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null,true),{page}=app;await page.setViewportSize({width,height});
            await page.locator('#mineButton').click();
            await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();
            await page.locator('#furnaceItems .furnace-cohort').first().getByRole('button',{name:'100%',exact:true}).click();
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game13-confirm-'+width+'.png')});}
            await page.getByRole('button',{name:'Confirm',exact:true}).click();
            assert.equal(await page.evaluate(()=>save.cash),0);
            await page.evaluate(()=>{closeFurnace();testNow+=10000;updateDevelopmentMiner()});assert.equal(await page.evaluate(()=>save.cash),1);
            await page.evaluate(()=>{addDeveloperCash(50000);let roll=0;Math.random=()=>[0,0,.99][roll++%3]});
            for(let n=0;n<8;n++){await page.locator('#mineButton').click();if(await page.locator('#discoveryPopup').isVisible())await page.locator('#discoveryPopup button').click();}
            const ore=await page.evaluate(()=>ORE_KEYS.find(id=>save.inventory[id]>0));
            await page.locator('#polisherAction1').click();await page.locator('#polisherOre').selectOption(ore);
            await page.evaluate(()=>{updateDevelopmentMiner();testNow+=7500;updateDevelopmentMiner();setDevelopmentPolisherOre(save.factory.polishers[0].id,null)});
            await page.locator('#buyRefiner').click();
            const selection=await page.evaluate(()=>JSON.stringify(processedSelection(save.processedInventory.polished[0])));
            await page.locator('#refinerSelection').selectOption(selection);
            await page.evaluate(()=>{updateDevelopmentMiner();testNow+=15000;window.refineRoll=0;Math.random=()=>[0,0.5,0.99][refineRoll++%3];updateDevelopmentMiner();setDevelopmentRefinerSelection(save.factory.refiner.id,null)});
            assert.ok(await page.evaluate(()=>save.processedInventory.refined.length)>0);
            await page.locator('#upgradeFurnace').click();await page.locator('#upgradeFurnace').click();
            await page.evaluate(()=>updateDevelopmentMiner());
            const cycle=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.furnace.cycle)));
            assert.equal(cycle.effectContext.tier,3);assert.equal(cycle.inputs[0].stage,'refined');
            await page.locator('#canonicalFurnaceAuto').uncheck();
            const cash=await page.evaluate(()=>save.cash);
            await page.reload();assert.equal(await page.evaluate(()=>save.factory.furnace.cycle.id),cycle.id);
            await page.evaluate(()=>{testNow=save.factory.furnace.cycle.startedAtMs+save.factory.furnace.cycle.durationMs;updateDevelopmentMiner()});
            assert.ok(await page.evaluate(()=>save.cash)>cash);assert.equal(await page.evaluate(()=>save.factory.furnace.cycle),null);
            for(let tier=4;tier<=20;tier++){await page.evaluate(t=>addDeveloperCash(FurnaceModel.getTierUpgradePrice(t,0)),tier);await page.locator('#upgradeFurnace').click();}
            assert.equal(await page.locator('#upgradeFurnace').textContent(),'Max Level');
            assert.match(await page.locator('#furnaceName').textContent(),/20.*20/);
            await page.locator('#furnaceCard').scrollIntoViewIfNeeded();
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game13-furnace-'+width+'.png')});}
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return new Set(ids).size===ids.length}),true);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME13 canonical player flow '+width+'x'+height);
        }
        {
            const app=await session(null),{page}=app;
            await page.evaluate(()=>{save.furnaceTier=2;save.autoFurnaceEnabled=false;save.autoFurnaceStartTime=Date.now();save.autoFurnaceBatch=[{key:'stone',amount:10000,value:2,name:'Stone',emoji:'S'}];saveGame();updateUI()});
            await page.locator('#moderniseFurnace').click();
            assert.equal(await page.evaluate(()=>save.factory.furnace.tier),3);
            assert.equal(await page.evaluate(()=>save.factory.furnace.cycle.inputs[0].amount),10000);
            await page.reload();await page.evaluate(()=>{testNow+=10000;updateDevelopmentMiner()});
            assert.equal(await page.evaluate(()=>save.cash),20000);assert.equal(await page.locator('#furnaceCapacity').textContent(),'150');
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME13 historical conversion and completion');
        }
        {
            const app=await session(null,true),{page}=app;
            await page.evaluate(()=>{addDeveloperCash(10000);save.inventory.amber=2;buyDevelopmentPolisher(1);setDevelopmentPolisherOre(save.factory.polishers[0].id,'amber');updateDevelopmentMiner();setDevelopmentPolisherOre(save.factory.polishers[0].id,null);testNow+=7500;updateDevelopmentMiner();upgradeFurnace();upgradeFurnace();updateDevelopmentMiner()});
            assert.equal(await page.evaluate(()=>save.factory.furnace.cycle.inputs[0].stage),'polished');
            await page.evaluate(()=>{setCanonicalFurnacePreference('autoEnabled',false);testNow+=10000;advanceCanonicalFurnace(Date.now());window.originalStorageWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('test denied')};advanceCanonicalFurnace(Date.now())});
            const before=await page.evaluate(()=>({cash:save.cash,bytes:pendingDevelopmentWrite.serialized}));
            assert.equal(await page.locator('#developmentWriteRecovery').isVisible(),true);
            await page.evaluate(()=>{Storage.prototype.setItem=window.originalStorageWrite;retryDevelopmentWrite()});
            assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),before.bytes);
            assert.ok(await page.evaluate(()=>save.cash)>before.cash);
            const paid=await page.evaluate(()=>save.cash);await page.reload();assert.equal(await page.evaluate(()=>save.cash),paid);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS GAME13 Polished automatic output and exact failed-commit retry');
        }
        if(process.env.TEFI_BROWSER_SCOPE==='game13') return;
        // GAME12: playable manual ore -> Polisher -> Refiner -> Furnace, using real controls.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.evaluate(()=>{let roll=0;Math.random=()=>[0,0,.99][roll++%3];addDeveloperCash(30000)});
            for(let i=0;i<8;i++){await page.locator('#mineButton').click();if(await page.locator('#discoveryPopup').isVisible())await page.locator('#discoveryPopup button').click();}
            const ore=await page.evaluate(()=>ORE_KEYS.find(id=>save.inventory[id]>0));await page.locator('#polisherAction1').click();await page.locator('#polisherOre').selectOption(ore);
            await page.evaluate(()=>{updateDevelopmentMiner();testNow+=7500;updateDevelopmentMiner()});await page.locator('#buyRefiner').click();
            const selection=await page.evaluate(()=>JSON.stringify(processedSelection(save.processedInventory.polished[0])));await page.locator('#refinerSelection').selectOption(selection);await page.evaluate(()=>updateDevelopmentMiner());
            const cycle=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.refiner.cycle)));assert.equal(cycle.inputs[0].amount,1);assert.equal(cycle.durationMs,15000);
            await page.reload();assert.equal(await page.evaluate(()=>save.factory.refiner.cycle.id),cycle.id);
            await page.evaluate(()=>{testNow=save.factory.refiner.cycle.startedAtMs+15000;window.refineRoll=0;Math.random=()=>[0,0.5,0.99][refineRoll++%3];updateDevelopmentMiner()});
            const output=await page.evaluate(()=>JSON.parse(JSON.stringify(save.processedInventory.refined[0])));assert.equal(output.refineCount,1);assert.equal(output.refineBonus,0.5);assert.equal(await page.locator('#gemDustBalance').textContent(),'1');
            await page.evaluate(()=>{setDevelopmentPolisherOre(save.factory.polishers[0].id,null);setDevelopmentRefinerSelection(save.factory.refiner.id,null)});
            // Upgrade all levels through the same visible control, keeping active work untouched.
            for(let tier=2;tier<=10;tier++){await page.evaluate(t=>addDeveloperCash(RefinerModel.getTierUpgradePrice(t,0)),tier);await page.locator('#upgradeRefiner').click();}
            assert.equal(await page.locator('#upgradeRefiner').textContent(),'Max Tier');assert.equal(await page.evaluate(()=>save.factory.refiner.tier),10);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.locator('#refinerPanel').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game12-refiner-'+width+'.png')});}
            await page.evaluate(()=>openInventory());assert.match(await page.locator('#refinedInventoryList').textContent(),/Refined 1/);if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game12-inventory-'+width+'.png')});await page.evaluate(()=>closeInventory());
            await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();const row=page.locator('#polishedFurnaceItems .furnace-cohort').filter({hasText:'Refined 1'});await row.getByRole('button',{name:'Select',exact:true}).click();await row.getByRole('button',{name:'100%',exact:true}).click();assert.equal(await page.evaluate(()=>pendingSmelt.quote.total),output.preRefinerValue*1.5);assert.match(await page.locator('#confirmOre').textContent(),/Refined 1/);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game12-sale-'+width+'.png')});const cash=await page.evaluate(()=>save.cash);await page.getByRole('button',{name:'Confirm',exact:true}).click();assert.equal(await page.evaluate(()=>save.cash),cash+output.preRefinerValue*1.5);assert.equal(await page.evaluate(()=>save.processedInventory.refined.length),0);
            await page.reload();assert.equal(await page.evaluate(()=>save.gemDust),1);assert.equal(await page.evaluate(()=>save.factory.refiner.tier),10);assert.equal(await page.evaluate(()=>save.processedInventory.refined.length),0);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length!==new Set(ids).size}),false);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS Chromium: GAME12 Refiner full economy, Tier 10, Dust, historical sale and reload '+width+'x'+height+'.');
        }
        {
            const app=await session(null),{page}=app;await page.evaluate(()=>{addDeveloperCash(25000);buyDevelopmentRefiner();developmentCommand(n=>{const l=PolisherModel.createPolishedLot('ruby',1,100);n.processedInventory.polished.push(l);n.factory.refiner.selection=processedSelection(l)});updateDevelopmentMiner();testNow+=15000;Math.random=()=>0;advanceDevelopmentRefiner(save.factory.refiner.id,testNow)});
            assert.equal(await page.evaluate(()=>save.factory.refiner.cycle.result.gemDustDelta),1);assert.equal(await page.evaluate(()=>save.factory.refiner.cycle.result.outputs.length),0);assert.equal(await page.evaluate(()=>save.gemDust),0);
            await page.evaluate(()=>{window.originalWrite=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};advanceDevelopmentRefiner(save.factory.refiner.id,testNow)});const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);assert.equal(await page.evaluate(()=>save.gemDust),0);await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>save.gemDust),0);await page.evaluate(()=>{Storage.prototype.setItem=originalWrite;Math.random=()=>{throw Error('reroll')}});await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>save.gemDust),1);assert.equal(await page.evaluate(()=>save.processedInventory.refined.length),0);await page.reload();assert.equal(await page.evaluate(()=>save.gemDust),1);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS Chromium: GAME12 destroyed-only Dust, saved outcomes and exact failed-write retry.');
        }

        if(process.env.TEFI_BROWSER_SCOPE === "game12") return;
        // GAME11: all three slots, explicit queue ownership, completed stock and replacement.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.evaluate(()=>{addDeveloperCash(2105000);developmentCommand(n=>{n.inventory.ruby=30})});
            for(let slot=1;slot<=3;slot++){
                await page.locator('#polisherAction'+slot).click();if(slot>1)await page.locator('#polisherAction'+slot).click();await page.locator('#polisherOre').selectOption('ruby');
                if(!await page.locator('#polisherQueueAmount').isVisible()){
                    await page.locator('#ui-factory-polishers').click();
                    await page.getByText('Queue owned raw input',{exact:true}).click();
                }
                await page.locator('#polisherQueueAmount').fill('5');await page.locator('#queuePolisher').click();await page.locator('#polisherQueue').getByRole('button',{name:'Process batch',exact:true}).click();
            }
            await page.evaluate(()=>{testNow+=7500;updateDevelopmentMiner()});
            assert.equal(await page.evaluate(()=>save.statistics.lifetime.polishedOutput.ruby),3);const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            await page.locator('#polisherAction2').click();await page.locator('#sellPolisher').click();
            assert.equal(await page.locator('#polisherSaleTitle').textContent(),'Sell Slot 2 Polisher?');assert.equal(await page.locator('#polisherSaleRefund').textContent(),'$50,000');assert.equal(await page.locator('#polisherSaleQueued').textContent(),'4 Ruby');assert.equal(await page.locator('#polisherSaleReserved').textContent(),'None');
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game11-confirm-'+width+'.png')});}
            await page.locator('#cancelPolisherSale').click();assert.equal(await page.evaluate(()=>save.factory.polishers.length),3);await page.locator('#sellPolisher').click();await page.locator('#confirmPolisherSale').click();
            const after=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));assert.equal(after.factory.polishers.length,2);assert.equal(after.cash,before.cash+50000);assert.equal(after.inventory.ruby,before.inventory.ruby+4);assert.deepEqual(after.processedInventory,before.processedInventory);assert.deepEqual(after.statistics.lifetime.polishedOutput,before.statistics.lifetime.polishedOutput);assert.deepEqual(after.statistics.thisRebirth.polishedOutput,before.statistics.thisRebirth.polishedOutput);assert.match(await page.locator('#polisherSlotStatus2').textContent(),/Empty/);assert.match(await page.locator('#polisherDetailTitle').textContent(),/polisher:1/);
            await page.reload();assert.equal(await page.evaluate(()=>save.factory.polishers.length),2);await page.evaluate(()=>addDeveloperCash(50000));await page.locator('#polisherAction2').click();await page.locator('#polisherAction2').click();
            assert.equal(await page.evaluate(()=>save.factory.polishers.find(p=>p.slot===2).id),'polisher:4');assert.equal(await page.locator('#polisherOre').inputValue(),'');await page.locator('#polisherOre').selectOption('ruby');await page.evaluate(()=>updateDevelopmentMiner());
            assert.equal(await page.evaluate(()=>save.factory.polishers.find(p=>p.slot===2).cycle.id),'polisher:4/cycle:1');
            if(process.env.TEFI_UI_SCREENSHOTS){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game11-replacement-'+width+'.png'),fullPage:true});}
            await page.reload();assert.equal(await page.evaluate(()=>save.factory.polishers.find(p=>p.slot===2).cycle.id),'polisher:4/cycle:1');
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length!==new Set(ids).size}),false);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS Chromium: GAME11 three-slot queued resale, retained output, replacement and reload '+width+'x'+height+'.');
        }
        {
            const app=await session(null),{page}=app;await page.evaluate(()=>{addDeveloperCash(5000);buyDevelopmentPolisher(1);developmentCommand(n=>{n.inventory.ruby=5});setDevelopmentPolisherOre('polisher:1','ruby');queueDevelopmentPolisher('polisher:1',5);reserveDevelopmentPolisher('polisher:1',{kind:'queue',queueId:'polisher:1/queue:1'},testNow);testNow+=7500;});
            // A due reservation returns raw without resolving, even on exact failed-write retry.
            await page.locator('#sellPolisher').click();assert.equal(await page.locator('#polisherSaleReserved').textContent(),'1 Ruby');
            await page.evaluate(()=>{window.realWrite=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};});await page.locator('#confirmPolisherSale').click();const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);assert.equal(await page.evaluate(()=>save.inventory.ruby),0);assert.equal(await page.evaluate(()=>save.cash),0);await page.locator('#retryDevelopmentWrite').click();
            await page.evaluate(()=>{Storage.prototype.setItem=realWrite});await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>save.inventory.ruby),5);assert.equal(await page.evaluate(()=>save.statistics.lifetime.polishedOutput.ruby),0);
            await page.evaluate(()=>{addDeveloperCash(2500);buyDevelopmentPolisher(1);setDevelopmentPolisherOre('polisher:2','ruby');advanceDevelopmentPolisher('polisher:2',testNow);testNow+=7500;advanceDevelopmentPolisher('polisher:2',testNow);});
            const resolved=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('quota')};});await page.locator('#sellPolisher').click();assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save))),resolved);assert.equal(await page.locator('#polisherSaleModal').isVisible(),false);
            await page.evaluate(()=>{Storage.prototype.setItem=realWrite});await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>save.factory.polishers.length),1);assert.equal(await page.evaluate(()=>save.statistics.lifetime.polishedOutput.ruby),1);assert.match(await page.locator('#polisherFeedback').textContent(),/delivered/);
            await page.locator('#sellPolisher').click();await page.locator('#confirmPolisherSale').click();assert.equal(await page.evaluate(()=>save.inventory.ruby),4);assert.equal(await page.evaluate(()=>save.processedInventory.polished[0].amount),1);assert.equal(await page.evaluate(()=>save.cash),2500);
            await page.reload();assert.equal(await page.evaluate(()=>save.factory.polishers.length),0);assert.equal(await page.evaluate(()=>save.statistics.lifetime.polishedOutput.ruby),1);assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS Chromium: GAME11 due-reserved return, resolved commit-before-sale and exact failed-write recovery.');
        }

        // GAME10: real manual ore -> Polisher -> selected historical cohort -> Furnace -> reload.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.evaluate(()=>{let roll=0;Math.random=()=>[0,0,.99][roll++%3];addDeveloperCash(5000)});
            for(let i=0;i<8;i++){await page.locator('#mineButton').click();if(await page.locator('#discoveryPopup').isVisible())await page.locator('#discoveryPopup button').click();}
            const ore=await page.evaluate(()=>ORE_KEYS.find(id=>save.inventory[id]>0));await page.locator('#polisherAction1').click();await page.locator('#polisherOre').selectOption(ore);
            await page.evaluate(()=>{updateDevelopmentMiner();for(let i=0;i<3;i++){testNow+=7500;updateDevelopmentMiner();}});
            const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save))),lot=before.processedInventory.polished[0];assert.equal(lot.amount,3);
            await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();
            const row=page.locator('#polishedFurnaceItems .furnace-cohort');assert.equal(await row.count(),1);assert.match(await row.textContent(),/Captured unit value/);
            await row.getByRole('button',{name:'Select',exact:true}).click();await row.getByRole('button',{name:'50%',exact:true}).click();
            assert.equal(await page.locator('#confirmAmount').textContent(),'1');assert.equal(await page.evaluate(()=>pendingSmelt.quote.total),lot.polishedValue);assert.match(await page.locator('#confirmOre').textContent(),/Polished/);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.waitForTimeout(7200);await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game10-confirm-'+width+'.png')});}
            await page.getByRole('button',{name:'Confirm',exact:true}).click();
            const after=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));assert.equal(after.cash,before.cash+lot.polishedValue);assert.equal(after.processedInventory.polished[0].amount,2);assert.deepEqual(after.statistics.lifetime.polishedOutput,before.statistics.lifetime.polishedOutput);assert.deepEqual(after.statistics.thisRebirth.polishedOutput,before.statistics.thisRebirth.polishedOutput);assert.deepEqual(after.inventory,before.inventory);assert.equal(after.factoryXP,before.factoryXP+1);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game10-cohorts-'+width+'.png')});
            await page.reload();assert.equal(await page.evaluate(()=>save.cash),after.cash);assert.deepEqual(await page.evaluate(()=>save.processedInventory),after.processedInventory);
            await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();await page.locator('#polishedFurnaceItems').getByRole('button',{name:'Select',exact:true}).click();await page.locator('#polishedFurnaceItems').getByRole('button',{name:'100%',exact:true}).click();await page.getByRole('button',{name:'Confirm',exact:true}).click();
            assert.equal(await page.evaluate(()=>save.processedInventory.polished.length),0);assert.equal(await page.evaluate(()=>save.cash),before.cash+3*lot.polishedValue);assert.equal(await page.evaluate(()=>confirmSmelt()),false);
            await page.reload();assert.equal(await page.evaluate(()=>save.processedInventory.polished.length),0);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length!==new Set(ids).size}),false);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS Chromium: GAME10 Polisher-to-Furnace player flow, partial/full sale and reload '+width+'x'+height+'.');
        }
        {
            const app=await session(null),{page}=app;
            await page.evaluate(()=>developmentCommand(n=>{n.processedInventory.polished=[30,33].map(polishedValue=>InventoryModel.createLot({resourceId:'ruby',stage:'polished',refineCount:0,amount:100,polishedValue,preRefinerValue:null,refineBonus:null}))}));
            await page.locator('summary').filter({hasText:'Dev tools'}).click();await page.locator('#enableDeveloperFurnace').click();await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();
            const rows=page.locator('#polishedFurnaceItems .furnace-cohort');assert.equal(await rows.count(),2);await rows.nth(1).getByRole('button',{name:'Select',exact:true}).click();await rows.nth(1).getByRole('button',{name:'100%',exact:true}).click();assert.equal(await page.locator('#confirmTotal').textContent(),'3,300,000');
            await page.evaluate(()=>developmentCommand(n=>{n.processedInventory.polished.reverse()}));
            await page.evaluate(()=>{window.originalWrite=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};});await page.getByRole('button',{name:'Confirm',exact:true}).click();
            const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);assert.equal(await page.evaluate(()=>save.cash),0);assert.equal(await page.evaluate(()=>save.processedInventory.polished.length),2);await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>save.cash),0);
            await page.evaluate(()=>{Storage.prototype.setItem=originalWrite});await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);assert.equal(await page.evaluate(()=>save.cash),3300000);assert.equal(await page.evaluate(()=>save.processedInventory.polished[0].polishedValue),30);
            await page.evaluate(()=>{closeFurnace();setDeveloperFurnace(false);openFurnace()});await rows.getByRole('button',{name:'Select',exact:true}).click();await rows.getByRole('button',{name:'100%',exact:true}).click();assert.equal(await page.locator('#confirmAmount').textContent(),'10');assert.equal(await page.locator('#confirmTotal').textContent(),'300');
            await page.evaluate(()=>developmentCommand(n=>{n.processedInventory.polished[0].amount++}));await page.getByRole('button',{name:'Confirm',exact:true}).click();assert.match(await page.locator('#smeltFeedback').textContent(),/changed/);assert.equal(await page.evaluate(()=>save.cash),3300000);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS Chromium: GAME10 distinct cohorts, Developer Furnace, authoritative stale rejection and exact sale retry.');
        }

        // GAME09: actual manual ore -> three independent Polishers -> atomic stock/statistics -> reload.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.evaluate(()=>{let roll=0;Math.random=()=>[0,0,.99][roll++%3];addDeveloperCash(2105000);});
            for(let i=0;i<8;i++){await page.locator('#mineButton').click();if(await page.locator('#discoveryPopup').isVisible())await page.locator('#discoveryPopup button').click();}
            const ore=await page.evaluate(()=>ORE_KEYS.find(id=>save.inventory[id]>0));assert.ok(ore);
            for(let slot=1;slot<=3;slot++){await page.locator('#polisherAction'+slot).click();if(slot>1)await page.locator('#polisherAction'+slot).click();await page.locator('#polisherOre').selectOption(ore);}
            const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));assert.equal(before.factory.polishers.length,3);
            await page.evaluate(()=>updateDevelopmentMiner());
            const reserved=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));assert.equal(reserved.inventory[ore],before.inventory[ore]-3);
            assert.equal(reserved.statistics.lifetime.polishedOutput[ore],0);
            await page.evaluate(()=>{testNow+=7500;updateDevelopmentMiner();});
            const after=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));assert.equal(after.processedInventory.polished[0].amount,3);assert.equal(after.statistics.lifetime.polishedOutput[ore],3);assert.equal(after.statistics.thisRebirth.polishedOutput[ore],3);
            for(const key of ['factoryXP','totalOres','achievementStats','oreCollection','cash'])assert.deepEqual(after[key],before[key]);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.waitForTimeout(7200);await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game09-factory-${width}.png`),fullPage:true});}
            await page.getByRole('button',{name:/Inventory/,exact:false}).first().click();assert.match(await page.locator('#polishedInventoryList').textContent(),/Polished ×3/);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game09-inventory-${width}.png`)});
            await page.reload();assert.equal(await page.evaluate(()=>save.processedInventory.polished[0].amount),3);
            await page.evaluate(()=>addDeveloperCash(50000));await page.locator('#upgradePolisher').click();assert.equal(await page.evaluate(()=>save.factory.polishers[0].tier),2);assert.equal(await page.evaluate(()=>save.factory.polishers[0].cycle.effectContext.tier),1);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
            assert.equal(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return new Set(ids).size!==ids.length;}),false);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log(`PASS Chromium: GAME09 three Polisher player flow, atomic statistics, historical effects and reload ${width}x${height}.`);
        }
        {
            const app=await session(null),{page}=app;
            await page.evaluate(()=>{addDeveloperCash(5000);buyDevelopmentPolisher(1);developmentCommand(n=>{n.inventory.ruby=10});setDevelopmentPolisherOre('polisher:1','ruby');queueDevelopmentPolisher('polisher:1',5);});
            await page.locator('#ui-factory-polishers').click();await page.getByText('Queue owned raw input',{exact:true}).click();await page.getByRole('button',{name:'Process batch',exact:true}).click();
            assert.equal(await page.evaluate(()=>save.inventory.ruby),5);assert.equal(await page.evaluate(()=>save.factory.polishers[0].queue[0].lot.amount),4);
            await page.evaluate(()=>{testNow+=7500;advanceDevelopmentPolisher('polisher:1',testNow);});
            const resolved=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));await page.evaluate(()=>{window.realWrite=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('quota')};advanceDevelopmentPolisher('polisher:1',testNow);});
            assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save))),resolved);const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
            await page.locator('#retryDevelopmentWrite').click();assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save))),resolved);
            await page.evaluate(()=>{Storage.prototype.setItem=realWrite;});await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);
            await page.reload();assert.equal(await page.evaluate(()=>save.processedInventory.polished[0].amount),1);assert.equal(await page.evaluate(()=>save.statistics.lifetime.polishedOutput.ruby),1);assert.equal(await page.evaluate(()=>save.factory.polishers[0].queue[0].lot.amount),4);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS Chromium: GAME09 queue partial transfer and exact atomic output/statistics retry.');
        }

        // GAME08: actual selected-Miner resale confirmation and replacement.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]){
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.evaluate(()=>{
                addDeveloperCash(450);buyMiningPower();unlockDevelopmentMiner();buyDevelopmentMiner();
                for(const slot of [2,3,4,5]){addDeveloperCash(MinerCandidateModel.getSlotPrice(slot,0));unlockDevelopmentMinerSlot(slot);addDeveloperCash(100);buyDevelopmentMiner(slot);}
                updateDevelopmentMiner();addDeveloperCash(400);upgradeDevelopmentMiner('miner:3');addDeveloperCash(1000);upgradeDevelopmentMinerOreLuck('miner:3');
            });
            await page.locator('#minerSlotAction3').click();
            const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            assert.match(await page.locator('#minerResaleStatus').textContent(),/Refund: \$750/);
            await page.locator('#sellMiner').click();assert.equal(await page.locator('#minerSaleModal').isVisible(),true);
            assert.match(await page.locator('#minerSaleIdentity').textContent(),/miner:3/);
            assert.equal(await page.locator('#minerSaleRefund').textContent(),'$750');
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game08-confirm-${width}.png`)});}
            await page.locator('#cancelMinerSale').click();assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save))),before);
            await page.locator('#sellMiner').click();await page.keyboard.press('Escape');assert.equal(await page.locator('#minerSaleModal').isVisible(),false);
            // Due but still reserved: clicking Confirm does not force an outcome.
            await page.evaluate(()=>{testNow+=5000;});await page.locator('#sellMiner').click();await page.locator('#confirmMinerSale').click();
            const sold=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            assert.equal(sold.cash,before.cash+750);assert.deepEqual(sold.inventory,before.inventory);
            assert.deepEqual(sold.factory.miners,before.factory.miners.filter(m=>m.id!=='miner:3'));
            assert.deepEqual(sold.factory.minerSlots,before.factory.minerSlots);assert.deepEqual(sold.identity,before.identity);
            assert.match(await page.locator('#minerSlotStatus3').textContent(),/Vacant/);
            await page.locator('#minerSlotAction3').click();const replacement=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.miners.find(m=>m.slot===3))));
            assert.equal(replacement.id,'miner:6');assert.equal(replacement.tier,1);assert.equal(replacement.oreLuckLevel,0);assert.equal(replacement.cycle,null);assert.equal(replacement.investment.entries.length,1);
            await page.locator('#minerSlotAction3').click();assert.equal(await page.locator('#upgradeMiner').getAttribute('data-miner-id'),'miner:6');
            await page.locator('#upgradeMiner').click();assert.equal(await page.evaluate(()=>save.factory.miners.find(m=>m.id==='miner:6').tier),2);
            await page.evaluate(()=>{Math.random=()=>0;updateDevelopmentMiner();});
            assert.equal(await page.evaluate(()=>save.totalOres),before.totalOres+4); // removed due work never paid
            const raw=await page.evaluate(()=>localStorage.getItem('ef_incremental'));await page.reload();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),raw);
            assert.equal(await page.evaluate(()=>save.factory.miners.find(m=>m.slot===3).id),'miner:6');
            await page.locator('#minerSlotAction3').click();
            if(process.env.TEFI_UI_SCREENSHOTS){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game08-replacement-${width}.png`),fullPage:true});}
            // A saved resolved result must commit before a fresh confirmation.
            await page.evaluate(()=>developmentCommand(next=>{const m=next.factory.miners.find(m=>m.id==='miner:2');m.cycle.phase='resolved';m.cycle.result=minerResult('stone');}));
            const stone=await page.evaluate(()=>save.inventory.stone);await page.locator('#minerSlotAction2').click();await page.locator('#sellMiner').click();
            assert.equal(await page.locator('#minerSaleModal').isVisible(),false);assert.equal(await page.evaluate(()=>save.inventory.stone),stone+1);
            assert.equal(await page.evaluate(()=>save.factory.miners.some(m=>m.id==='miner:2')),true);
            await page.locator('#sellMiner').click();await page.locator('#confirmMinerSale').click();assert.equal(await page.evaluate(()=>save.inventory.stone),stone+1);
            assert.equal(await page.evaluate(()=>new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size===document.querySelectorAll('[id]').length),true);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log(`PASS Chromium: GAME08 confirmed resale, reserved/resolved disposition and replacement ${width}x${height}.`);
        }
        {
            const app=await session(null),{page}=app;
            await page.evaluate(()=>{addDeveloperCash(450);buyMiningPower();unlockDevelopmentMiner();buyDevelopmentMiner();updateDevelopmentMiner();});
            for(const resolved of [true,false]){
                if(resolved)await page.evaluate(()=>developmentCommand(next=>{const m=next.factory.miners[0];m.cycle.phase='resolved';m.cycle.result=minerResult('stone');}));
                else await page.locator('#sellMiner').click();
                const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
                await page.evaluate(()=>{window.realWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};});
                await page.locator(resolved?'#sellMiner':'#confirmMinerSale').click();
                assert.equal(await page.locator('#developmentWriteRecovery').isVisible(),true);assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save))),before);
                const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
                await page.evaluate(()=>{confirmDevelopmentMinerSale();buyDevelopmentMiner();updateDevelopmentMiner();Storage.prototype.setItem=realWrite;});
                await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);
                assert.equal(await page.evaluate(()=>save.factory.miners.length),resolved?1:0);
            }
            await page.reload();assert.equal(await page.evaluate(()=>save.factory.miners.length),0);
            await page.evaluate(()=>{addDeveloperCash(50);buyDevelopmentMiner();});
            // Upgrade the replacement with exact quotes, then verify the known Number boundary.
            await page.evaluate(()=>{while(save.factory.miners[0].tier<25){const m=save.factory.miners[0];if(!addDeveloperCash(MinerTierModel.getTierUpgradePrice(m.tier+1,0))||!upgradeDevelopmentMiner(m.id))throw Error('upgrade');}});
            assert.equal(await page.locator('#sellMiner').isDisabled(),true);assert.match(await page.locator('#minerResaleStatus').textContent(),/cannot be represented exactly/);
            const blocked=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));assert.equal(await page.evaluate(()=>prepareDevelopmentMinerSale(save.factory.miners[0].id)),false);
            assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save))),blocked);
            // Local level 7 makes this particular ledger refund exactly representable.
            await page.evaluate(()=>{while(save.factory.miners[0].oreLuckLevel<7){const m=save.factory.miners[0];addDeveloperCash(MinerOreLuckModel.getUpgradePrice(m.oreLuckLevel+1,0));upgradeDevelopmentMinerOreLuck(m.id);}});
            const expected=await page.evaluate(()=>String(save.factory.miners[0].investment.entries.reduce((s,p)=>s+BigInt(p.cashPaid),0n)/2n));
            assert.equal(await page.locator('#sellMiner').isDisabled(),false);await page.locator('#sellMiner').click();await page.locator('#confirmMinerSale').click();
            assert.equal(await page.evaluate(()=>String(BigInt(save.cash))),expected);assert.equal(await page.evaluate(()=>save.factory.miners.length),0);
            await page.reload();assert.equal(await page.evaluate(()=>save.factory.miners.length),0);assert.deepEqual(app.errors,[]);
            await app.context.close();console.log('PASS Chromium: GAME08 result/sale write retry, zero-owner reload and exact high-value refund boundaries.');
        }

        // GAME07: the actual five-slot interface and one shared production writer.
        for(const [width,height] of [[1920,1080],[1366,768],[768,1024],[390,844]]) {
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.locator('.dev-tools summary').click();await page.locator('#devCashAmount').fill('450');await page.locator('#devAddCash').click();
            await page.locator('.dev-tools summary').click();await page.locator('#buyMiningPower').click();await page.locator('#unlockMiner').click();await page.locator('#buyMiner').click();
            await page.evaluate(()=>updateDevelopmentMiner());
            const first=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.miners[0])));
            for(const slot of [5,3,2,4]) {
                await page.evaluate(slot=>{if(!addDeveloperCash(MinerCandidateModel.getSlotPrice(slot,0)))throw Error('fund');},slot);
                const button=page.locator('#minerSlotAction'+slot);await button.click();
                assert.equal(await page.evaluate(slot=>save.factory.minerSlots[slot-1],slot),true);
                assert.equal(await page.evaluate(slot=>save.factory.miners.some(m=>m.slot===slot),slot),false);
                assert.equal(await page.evaluate(slot=>unlockDevelopmentMinerSlot(slot),slot),false);
                await page.evaluate(()=>addDeveloperCash(100));await button.click();
                assert.equal(await page.evaluate(slot=>buyDevelopmentMiner(slot),slot),false);
                assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.miners.find(m=>m.slot===1)))),first);
            }
            await page.evaluate(()=>updateDevelopmentMiner());
            const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            await page.locator('#minerSlotAction5').click();
            assert.equal(await page.locator('#upgradeMiner').getAttribute('data-miner-id'),'miner:2');
            for(const kind of ['tier','oreLuck']) {
                await page.evaluate(kind=>addDeveloperCash(kind==='tier'?MinerTierModel.getTierUpgradePrice(2,0):MinerOreLuckModel.getUpgradePrice(1,0)),kind);
                await page.locator(kind==='tier'?'#upgradeMiner':'#upgradeMinerOreLuck').click();
            }
            const upgraded=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            const m=upgraded.factory.miners.find(m=>m.id==='miner:2');assert.equal(m.tier,2);assert.equal(m.oreLuckLevel,1);
            assert.deepEqual(m.cycle,before.factory.miners.find(m=>m.id==='miner:2').cycle);
            assert.deepEqual(upgraded.factory.miners.filter(m=>m.id!=='miner:2'),before.factory.miners.filter(m=>m.id!=='miner:2'));
            const bytes=await page.evaluate(()=>localStorage.getItem('ef_incremental'));
            await page.locator('#minerSlotAction3').click();await page.locator('#minerSlotAction5').click();
            assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);
            await page.evaluate(()=>{testNow+=5000;Math.random=()=>0;updateDevelopmentMiner();});
            assert.equal(await page.evaluate(()=>save.inventory.stone),before.inventory.stone+5);
            assert.equal(await page.evaluate(()=>save.factoryXP),before.factoryXP+5);
            const fresh=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.miners.find(m=>m.id==='miner:2').cycle)));
            assert.equal(fresh.effectContext.tier,2);assert.equal(fresh.effectContext.localOreLuckLevel,1);assert.equal(fresh.durationMs,4800);
            await page.reload();assert.equal(await page.evaluate(()=>save.factory.miners.length),5);
            // Reopen clock is earlier: valid future reservations must not reset.
            assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.miners.find(m=>m.id==='miner:2').cycle))),fresh);
            await page.locator('#minerSlotAction5').click();
            assert.equal(await page.locator('#minerDetailTitle').textContent(),'Slot 5 · miner:2');
            assert.equal(await page.evaluate(()=>new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size===document.querySelectorAll('[id]').length),true);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
            for(const selector of ['#upgradeMiner','#upgradeMinerOreLuck','#minerSlotAction2','#minerSlotAction5']) assert.equal(await page.locator(selector).isVisible(),true);
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`game07-five-${width}.png`),fullPage:true});}
            // Mixed reserved/resolved reload: exactly one original output per owner.
            await page.evaluate(()=>{developmentCommand(next=>{for(const m of next.factory.miners){m.cycle.startedAtMs=0;if(m.slot%2===0){m.cycle.phase='resolved';m.cycle.result=minerResult('stone');}}});});
            const inventory=await page.evaluate(()=>save.inventory.stone);await page.reload();
            assert.equal(await page.evaluate(()=>save.inventory.stone),inventory+5);
            await page.evaluate(()=>updateDevelopmentMiner());assert.equal(await page.evaluate(()=>save.inventory.stone),inventory+5);
            assert.equal(await page.evaluate(()=>save.identity.nextEntitySequence),6);
            assert.deepEqual(app.errors,[]);await app.context.close();
            console.log(`PASS Chromium: GAME07 five slots, targeted upgrades, independent cycles and reload ${width}x${height}.`);
        }
        {
            const app=await session(null),{page}=app;
            await page.evaluate(()=>{addDeveloperCash(450);buyMiningPower();unlockDevelopmentMiner();buyDevelopmentMiner();updateDevelopmentMiner();});
            for(const operation of ['slot','purchase','upgrade','commit']) {
                await page.evaluate(operation=>{
                    if(operation==='slot')addDeveloperCash(10000);
                    if(operation==='purchase')addDeveloperCash(100);
                    if(operation==='upgrade')addDeveloperCash(400);
                    if(operation==='commit')developmentCommand(next=>{const m=next.factory.miners.find(m=>m.id==='miner:2');m.cycle.phase='resolved';m.cycle.result=minerResult('stone');});
                    window.realWrite=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};
                },operation);
                const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
                if(operation==='slot'||operation==='purchase')await page.locator('#minerSlotAction2').click();
                else if(operation==='upgrade'){await page.locator('#minerSlotAction2').click();await page.locator('#upgradeMiner').click();}
                else await page.evaluate(()=>updateDevelopmentMiner());
                assert.equal(await page.locator('#developmentWriteRecovery').isVisible(),true);
                assert.deepEqual(await page.evaluate(()=>JSON.parse(JSON.stringify(save))),before);
                const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
                await page.evaluate(()=>{unlockDevelopmentMinerSlot(3);buyDevelopmentMiner(3);upgradeDevelopmentMiner('miner:1');updateDevelopmentMiner();Storage.prototype.setItem=realWrite;});
                await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),pending);
                await page.evaluate(()=>updateDevelopmentMiner());
            }
            const correct=await page.evaluate(()=>localStorage.getItem('ef_incremental'));
            await page.evaluate(()=>{const bad=JSON.parse(localStorage.getItem('ef_incremental'));bad.factory.miners[1].id=bad.factory.miners[0].id;localStorage.setItem('ef_incremental',JSON.stringify(bad));});
            await page.reload();assert.equal(await page.locator('#saveRecovery').isVisible(),true);
            await page.evaluate(raw=>localStorage.setItem('ef_incremental',raw),correct);await page.reload();
            assert.equal(await page.locator('#saveRecovery').isVisible(),false);assert.equal(await page.evaluate(()=>save.factory.miners.length),2);
            assert.deepEqual(app.errors,[]);await app.context.close();console.log('PASS Chromium: GAME07 multi-Miner exact failed-write retry and corrupt identity recovery.');
        }

        // GAME06: complete progression through the real controls, funded by DEV01.
        for(const [width,height,order] of [[1920,1080,'tiers'],[1366,768,'luck'],[390,844,'mixed']]) {
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.locator('.dev-tools summary').click();await page.locator('#devCashAmount').fill('450');await page.locator('#devAddCash').click();
            await page.locator('.dev-tools summary').click();await page.locator('#buyMiningPower').click();await page.locator('#unlockMiner').click();await page.locator('#buyMiner').click();
            await page.evaluate(()=>updateDevelopmentMiner());
            const original=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.miners[0])));
            const steps=order==='tiers'?[...Array(24).fill('tier'),...Array(50).fill('oreLuck')]:order==='luck'?
                [...Array(50).fill('oreLuck'),...Array(24).fill('tier')]:[...Array.from({length:24},()=>['oreLuck','tier']).flat(),...Array(26).fill('oreLuck')];
            for(const kind of steps){
                const quote=await page.evaluate(kind=>{
                    const m=save.factory.miners[0],target=(kind==='tier'?m.tier:m.oreLuckLevel)+1;
                    const price=kind==='tier'?MinerTierModel.getTierUpgradePrice(target,0):MinerOreLuckModel.getUpgradePrice(target,0);
                    if(!addDeveloperCash(price))throw Error('Funding failed');return {target,price};
                },kind);
                const control=page.locator(kind==='tier'?'#upgradeMiner':'#upgradeMinerOreLuck');
                assert.equal(await control.isDisabled(),false);
                const fail=width===390&&kind==='tier'&&quote.target===25;
                if(fail)await page.evaluate(()=>{window.realSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};});
                await control.click();
                if(fail){
                    assert.equal(await page.evaluate(()=>save.factory.miners[0].tier),24);
                    assert.equal(await page.evaluate(()=>save.cash),quote.price);
                    const bytes=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
                    await page.evaluate(()=>{upgradeDevelopmentMiner('miner:1');upgradeDevelopmentMinerOreLuck('miner:1');updateDevelopmentMiner();Storage.prototype.setItem=realSetItem;});
                    await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),bytes);
                }
                const state=await page.evaluate(()=>JSON.parse(JSON.stringify(save))),m=state.factory.miners[0];
                assert.equal(state.cash,0);assert.equal(m[kind==='tier'?'tier':'oreLuckLevel'],quote.target);
                assert.deepEqual(m.investment.entries.at(-1),{kind,targetLevel:quote.target,cashPaid:quote.price,basis:'actual'});
                assert.equal(m.id,original.id);assert.equal(m.slot,1);assert.equal(m.nextCycleSequence,original.nextCycleSequence);assert.deepEqual(m.cycle,original.cycle);
                if([6,20,25,50].includes(quote.target)){
                    await page.reload();assert.deepEqual(await page.evaluate(()=>save.factory.miners[0]),m);
                }
            }
            assert.equal(await page.locator('#upgradeMiner').isDisabled(),true);assert.equal(await page.locator('#upgradeMinerOreLuck').isDisabled(),true);
            assert.match(await page.locator('#minerStatus').textContent(),/25 \/ 25/);
            assert.match(await page.locator('#minerOreLuckStatus').textContent(),/50 \/ 50 \(2.00×\)/);
            assert.match(await page.locator('#upgradeMiner').textContent(),/Max Level/);
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMiner('miner:1')),false);assert.equal(await page.evaluate(()=>upgradeDevelopmentMinerOreLuck('miner:1')),false);
            await page.evaluate(()=>{testNow+=2500;renderDevelopmentMiner();scrollTo(0,0);});
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game06-old-cycle-'+width+'.png'),fullPage:true});}
            // Old Tier 1/Luck 0 resolves once; the following operation captures 25/50.
            await page.evaluate(()=>{Math.random=()=>0;const c=save.factory.miners[0].cycle;testNow=Math.ceil(c.startedAtMs+c.durationMs);updateDevelopmentMiner();});
            assert.equal(await page.evaluate(()=>save.inventory.stone),1);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.effectContext.tier),25);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.effectContext.localOreLuckLevel),50);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.durationMs),await page.evaluate(()=>MinerTierModel.getProductionInterval(25,0)*1000));
            await page.reload();
            const expectedId=await page.evaluate(()=>MinerOreLuckModel.selectOreId(4,0,50,0.4));
            await page.evaluate(()=>{let calls=0;Math.random=()=>++calls%2?0.999:0.4;const c=save.factory.miners[0].cycle;testNow=Math.ceil(c.startedAtMs+c.durationMs);updateDevelopmentMiner();});
            assert.equal(await page.evaluate(id=>save.inventory[id],expectedId),1);assert.equal(await page.evaluate(()=>save.tier4Ores),1);
            await page.reload();assert.equal(await page.evaluate(id=>save.inventory[id],expectedId),1);
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+3600000;updateDevelopmentMiner();});
            const total=await page.evaluate(()=>save.totalOres);await page.evaluate(()=>{for(let i=0;i<10;i++)updateDevelopmentMiner();});assert.equal(await page.evaluate(()=>save.totalOres),total);
            if(await page.locator('#discoveryPopup').isVisible())await page.locator('#discoveryPopup').getByRole('button',{name:'Awesome!',exact:true}).click();
            await page.evaluate(()=>{renderDevelopmentMiner();scrollTo(0,0);});
            const layout=await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return {overflow:document.documentElement.scrollWidth>innerWidth,duplicate:ids.length!==new Set(ids).size};});
            assert.deepEqual(layout,{overflow:false,duplicate:false});assert.deepEqual(app.errors,[]);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'game06-max-'+width+'.png'),fullPage:true});
            await app.context.close();console.log('PASS Chromium: GAME06 all tiers and Luck, active binding, T4 output, reload/retry and UI at '+width+'x'+height+'.');
        }
        for(const [width,height] of [[1920,1080],[1366,768],[390,844]]) {
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.locator('.dev-tools summary').click();
            let cash=0;
            for(const [label,amount] of [['Add $1,000',1000],['Add $1,000,000',1000000],['Add $1,000,000,000',1000000000]]){
                await page.getByRole('button',{name:label,exact:true}).click();cash+=amount;
                assert.equal(await page.evaluate(()=>save.cash),cash);
            }
            await page.locator('#devCashAmount').fill('2500000');await page.locator('#devAddCash').click();cash+=2500000;
            assert.equal(await page.evaluate(()=>save.cash),cash);assert.equal(await page.locator('#buyMiningPower').isDisabled(),false);
            for(const invalid of ['0','-1','1.5','NaN','Infinity','abc','9007199254740993']){
                await page.locator('#devCashAmount').fill(invalid);await page.locator('#devAddCash').click();assert.equal(await page.evaluate(()=>save.cash),cash);
            }
            if(width===390){
                await page.evaluate(()=>{window.realSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};});
                await page.locator('#devCashAmount').fill('1000');await page.locator('#devAddCash').click();
                assert.equal(await page.evaluate(()=>save.cash),cash);const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
                await page.evaluate(()=>{addDeveloperCash(1000);setDeveloperFurnace(true);Storage.prototype.setItem=realSetItem;});
                await page.locator('#retryDevelopmentWrite').click();cash+=1000;
                assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),pending);assert.equal(await page.evaluate(()=>save.cash),cash);
            }
            await page.locator('#enableDeveloperFurnace').click();assert.equal(await page.locator('#furnaceCapacity').textContent(),'Unlimited');
            assert.equal(await page.locator('#furnaceName').textContent(),'Developer Furnace');assert.equal(await page.evaluate(()=>save.furnaceTier),0);
            await page.reload();assert.equal(await page.evaluate(()=>save.cash),cash);assert.equal(await page.evaluate(()=>save.developerTools.furnaceEnabled),true);
            await page.locator('.dev-tools summary').click();
            await page.evaluate(()=>{for(let i=0;i<120;i++)document.getElementById('mineButton').click();});
            const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();
            await page.locator('#furnaceItems').getByRole('button',{name:'Select',exact:true}).click();
            await page.locator('#furnaceItems').getByRole('button',{name:'100%',exact:true}).click();
            assert.equal(await page.locator('#confirmAmount').textContent(),'120');assert.equal(await page.locator('#confirmValue').textContent(),'1,000');assert.equal(await page.locator('#confirmTotal').textContent(),'120,000');
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'dev-furnace-confirm-'+width+'.png'),fullPage:true});}
            if(width===390)await page.evaluate(()=>{window.realSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};});
            await page.locator('#smeltConfirmModal').getByRole('button',{name:'Confirm',exact:true}).click();
            if(width===390){
                assert.deepEqual(await page.evaluate(()=>save),before);const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
                await page.evaluate(()=>{confirmSmelt();addDeveloperCash(1000);Storage.prototype.setItem=realSetItem;});
                await page.locator('#retryDevelopmentWrite').click();assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),pending);
            }
            cash+=120000;assert.equal(await page.evaluate(()=>save.cash),cash);assert.equal(await page.evaluate(()=>save.inventory.stone),0);
            assert.equal(await page.evaluate(()=>save.factoryXP),before.factoryXP+120);assert.equal(await page.evaluate(()=>save.achievementStats.oresSmelted),120);
            assert.equal(await page.evaluate(()=>confirmSmelt()),false);assert.equal(await page.locator('#smeltConfirmModal').isVisible(),false);
            await page.locator('#furnaceModal .close-button').click();
            await page.evaluate(()=>{save.furnaceTier=2;save.inventory.stone=25;saveGame();updateUI();testIntervals.find(t=>t.ms===100).callback();});
            assert.equal(await page.evaluate(()=>save.inventory.stone),25);assert.match(await page.locator('#autoFurnaceControls').textContent(),/paused/);
            await page.locator('#restoreNormalFurnace').click();assert.equal(await page.locator('#furnaceName').textContent(),'Auto Furnace');assert.equal(await page.locator('#furnaceCapacity').textContent(),'10000');
            await page.evaluate(()=>testIntervals.find(t=>t.ms===100).callback());assert.equal(await page.evaluate(()=>save.autoFurnaceBatch[0].amount),25);
            assert.equal(await page.evaluate(()=>setDeveloperFurnace(true)),false);
            await page.evaluate(()=>{testNow+=10000;testIntervals.find(t=>t.ms===100).callback();});cash+=25;
            assert.equal(await page.evaluate(()=>save.cash),cash);
            await page.locator('#enableDeveloperFurnace').click();await page.reload();assert.equal(await page.evaluate(()=>save.furnaceTier),2);
            await page.locator('.dev-tools summary').click();await page.locator('#devCashAmount').fill('2500000');
            const layout=await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id),input=document.getElementById('devCashAmount').getBoundingClientRect();return {overflow:document.documentElement.scrollWidth>innerWidth,duplicate:ids.length!==new Set(ids).size,inputFits:input.left>=0&&input.right<=innerWidth};});
            assert.deepEqual(layout,{overflow:false,duplicate:false,inputFits:true});
            await page.evaluate(()=>scrollTo(0,0));
            if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'dev-panel-'+width+'.png'),fullPage:true});
            const valid=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));assert.deepEqual(app.errors,[]);await app.context.close();
            if(width===390){const bad={...valid,developerTools:{furnaceEnabled:'yes'}},raw=JSON.stringify(bad),invalid=await session(raw);assert.equal(await invalid.page.locator('#saveRecovery').isVisible(),true);assert.equal(await invalid.page.evaluate(()=>localStorage.getItem('ef_incremental')),raw);assert.deepEqual(invalid.errors,[]);await invalid.context.close();}
            console.log('PASS Chromium: developer Cash, Furnace, reload/retry, normal Auto restoration and panel at '+width+'x'+height+'.');
        }
        for(const [width,height] of [[1920,1080],[1366,768],[390,844]]) {
            const app=await session(null), {page}=app;
            await page.setViewportSize({width,height});
            assert.equal(await page.locator('#buyMiningPower').isDisabled(),true);
            assert.equal(await page.evaluate(()=>unlockDevelopmentMiner()),false);
            assert.equal(await page.evaluate(()=>buyDevelopmentMiner()),false);
            // Real clicks through the real entry point; deterministic Stone, no injected Cash.
            await page.evaluate(()=>{ for(let i=0;i<450;i++) document.getElementById('mineButton').click(); });
            assert.equal(await page.evaluate(()=>save.inventory.stone),450);
            await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();
            for(let batch=0;batch<45;batch++) {
                await page.getByRole('button',{name:'Select',exact:true}).click();
                await page.getByRole('button',{name:'100%',exact:true}).click();
                await page.getByRole('button',{name:'Confirm',exact:true}).click();
            }
            await page.evaluate(()=>closeFurnace());
            assert.equal(await page.evaluate(()=>save.cash),450);
            await page.locator('#buyMiningPower').click();
            assert.match(await page.locator('#miningPowerStatus').textContent(),/Mining Power 1 \/ 75/);assert.equal(await page.locator('#buyMiningPower').textContent(),'Buy 1');
            assert.match(await page.locator('#manualPowerLink').textContent(),/Mining Power 1 · Cash Shop/);
            await page.locator('#unlockMiner').click();
            assert.equal(await page.evaluate(()=>save.factory.miners.length),0);
            assert.equal(await page.evaluate(()=>unlockDevelopmentMiner()),false);
            await page.locator('#buyMiner').click();
            assert.equal(await page.evaluate(()=>buyDevelopmentMiner()),false);
            assert.equal(await page.evaluate(()=>save.cash),0);
            assert.equal(await page.locator('#dropperCard').isVisible(),false);
            assert.equal(await page.locator('#legacyDropperOverview').isVisible(),false);
            await page.evaluate(()=>testIntervals.find(t=>t.ms===100).callback());
            const reserved=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.miners[0])));
            assert.equal(reserved.cycle.durationMs,5000);
            await page.evaluate(()=>{ testNow+=5000; testIntervals.find(t=>t.ms===100).callback(); });
            assert.equal(await page.evaluate(()=>save.inventory.stone),1);
            assert.equal(await page.evaluate(()=>save.achievementStats.totalOresMined),450);
            const id=await page.evaluate(()=>save.factory.miners[0].id);
            await page.reload();
            assert.equal(await page.evaluate(()=>save.factory.miners[0].id),id);
            await page.evaluate(()=>{ testNow=save.factory.miners[0].cycle.startedAtMs+3600000; testIntervals.find(t=>t.ms===100).callback(); });
            assert.equal(await page.evaluate(()=>save.inventory.stone),2);
            await page.evaluate(()=>{ for(let i=0;i<10;i++) testIntervals.find(t=>t.ms===100).callback(); testIntervals.find(t=>t.ms===1000).callback(); });
            assert.equal(await page.evaluate(()=>save.inventory.stone),2);
            assert.equal(await page.evaluate(()=>save.droppers),0);
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
            await page.evaluate(()=>{testNow+=2500;testIntervals.find(t=>t.ms===100).callback();scrollTo(0,0);});

            // GAME02: earn the upgrade through manual mining/Furnace, not a Cash fixture.
            assert.equal(await page.locator('#upgradeMiner').isDisabled(),true);
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMiner(save.factory.miners[0].id)),false);
            await page.evaluate(()=>{for(let i=0;i<400;i++) document.getElementById('mineButton').click();});
            await page.getByRole('button',{name:'🔥 Open Furnace',exact:true}).click();
            for(let batch=0;batch<40;batch++){
                await page.getByRole('button',{name:'Select',exact:true}).click();
                await page.getByRole('button',{name:'100%',exact:true}).click();
                await page.getByRole('button',{name:'Confirm',exact:true}).click();
            }
            await page.evaluate(()=>closeFurnace());
            assert.equal(await page.evaluate(()=>save.cash),400);
            const beforeUpgrade=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMiner('miner:999')),false);
            await page.locator('#upgradeMiner').click();
            const upgraded=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            assert.equal(upgraded.cash,0); assert.equal(upgraded.factory.miners[0].tier,2);
            assert.deepEqual(upgraded.factory.miners[0].cycle,beforeUpgrade.factory.miners[0].cycle);
            assert.deepEqual(upgraded.identity,beforeUpgrade.identity);
            assert.equal(upgraded.factory.miners[0].id,id);
            assert.deepEqual(upgraded.factory.miners[0].investment.entries[1],{kind:'tier',targetLevel:2,cashPaid:400,basis:'actual'});
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMiner(save.factory.miners[0].id)),false);
            assert.equal(await page.locator('#upgradeMiner').isDisabled(),true);
            assert.match(await page.locator('#minerStatus').textContent(),/Owned Tier 2.*Next cycle: Tier 2/);
            assert.match(await page.locator('#minerCycleStatus').textContent(),/Current cycle: Tier 1.*5s/);
            await page.reload();
            assert.deepEqual(await page.evaluate(()=>save.factory.miners[0]),upgraded.factory.miners[0]);
            await page.evaluate(()=>{
                const c=save.factory.miners[0].cycle; testNow=c.startedAtMs+2500; Math.random=()=>0.955;
                testIntervals.find(t=>t.ms===100).callback();scrollTo(0,0);
            });
            if(process.env.TEFI_UI_SCREENSHOTS){
                fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});
                await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'miner-upgraded-old-cycle-'+width+'.png'),fullPage:true});
            }
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+5000;testIntervals.find(t=>t.ms===100).callback();});
            assert.equal(await page.evaluate(()=>save.inventory.stone),3,'old Tier 1 produces Stone at roll 0.955');
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.effectContext.tier),2);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.durationMs),4800);
            const tier2=await page.evaluate(()=>JSON.parse(JSON.stringify(save.factory.miners[0])));
            await page.reload();
            assert.deepEqual(await page.evaluate(()=>save.factory.miners[0]),tier2);
            await page.evaluate(()=>{
                Math.random=()=>0.955;testNow=save.factory.miners[0].cycle.startedAtMs+4800;
                testIntervals.find(t=>t.ms===100).callback();
            });
            assert.equal(await page.evaluate(()=>save.tier1Ores),1,'Tier 2 same roll produces an ore');
            assert.equal(await page.evaluate(()=>save.tier4Ores),0);
            assert.equal(await page.evaluate(()=>save.inventory[MinerOreLuckModel.selectOreId(1,0,0,0.955)]),1);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].investment.entries.length),2);
            // A persisted resolved result recovers without RNG or duplicate delivery.
            await page.evaluate(()=>{
                const c=save.factory.miners[0].cycle;c.phase='resolved';c.result=minerResult('amber');saveGame();
            });
            const amberBefore=await page.evaluate(()=>save.inventory.amber);
            await page.reload();
            assert.equal(await page.evaluate(()=>save.inventory.amber),amberBefore+1);
            await page.reload();
            assert.equal(await page.evaluate(()=>save.inventory.amber),amberBefore+1);
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+2400;testIntervals.find(t=>t.ms===100).callback();scrollTo(0,0);});
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
            if(process.env.TEFI_UI_SCREENSHOTS){
                fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});
                await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,`miner-${width}.png`),fullPage:true});
            }
            assert.deepEqual(app.errors,[]); await app.context.close();
            console.log(`PASS Chromium: playable Miner opening and Tier 2 upgrade, earned Cash, active binding, resolved reload and no double output at ${width}x${height}.`);
        }
        {
            const app=await session(null),{page}=app;
            await page.evaluate(()=>{save.cash=450;buyMiningPower();unlockDevelopmentMiner();window.realSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};});
            const before=await page.evaluate(()=>JSON.stringify(save));
            await page.locator('#buyMiner').click();
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);
            assert.equal(await page.locator('#developmentWriteRecovery').isVisible(),true);
            await page.evaluate(()=>{Storage.prototype.setItem=realSetItem;});
            await page.locator('#retryDevelopmentWrite').click();
            assert.equal(await page.evaluate(()=>save.factory.miners.length),1);
            assert.equal(await page.evaluate(()=>save.cash),0);
            await page.evaluate(()=>{const bad=JSON.parse(localStorage.getItem('ef_incremental'));bad.developmentProfile='miner-unsupported';localStorage.setItem('ef_incremental',JSON.stringify(bad));});
            const raw=await page.evaluate(()=>localStorage.getItem('ef_incremental'));
            await page.reload();
            assert.equal(await page.locator('#saveRecovery').isVisible(),true);
            assert.match(await page.locator('#recoveryReason').textContent(),/incompatible development save/i);
            const download=page.waitForEvent('download');await page.locator('#exportRawSave').click();await download;
            page.once('dialog',dialog=>dialog.dismiss()); await page.locator('#resetRecoverySave').click();
            assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),raw);
            page.once('dialog',dialog=>dialog.accept()); await page.locator('#resetRecoverySave').click();
            assert.equal(await page.evaluate(()=>save.developmentProfile),'miner-1');
            assert.equal(await page.evaluate(()=>save.factory.miners.length),0);
            assert.deepEqual(app.errors,[]); await app.context.close();
            console.log('PASS Chromium: failed Miner purchase retry and incompatible development export/confirmed reset.');
        }


        {
            const app=await session(null),{page}=app;
            await page.evaluate(()=>{
                save.cash=850;buyMiningPower();unlockDevelopmentMiner();buyDevelopmentMiner();updateDevelopmentMiner();
                window.realSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};
            });
            const before=await page.evaluate(()=>JSON.stringify(save));
            const durable=await page.evaluate(()=>localStorage.getItem('ef_incremental'));
            await page.locator('#upgradeMiner').click();
            assert.equal(await page.evaluate(()=>JSON.stringify(save)),before);
            assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),durable);
            assert.equal(await page.locator('#developmentWriteRecovery').isVisible(),true);
            const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
            await page.evaluate(()=>{testNow+=10000;testIntervals.find(t=>t.ms===100).callback();upgradeDevelopmentMiner('miner:1');});
            assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),pending);
            await page.evaluate(()=>{Storage.prototype.setItem=realSetItem;});
            await page.locator('#retryDevelopmentWrite').click();
            assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),pending);
            assert.equal(await page.evaluate(()=>save.cash),0);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].investment.entries.length),2);
            const valid=JSON.parse(pending);
            await page.reload();
            assert.equal(await page.evaluate(()=>save.factory.miners[0].tier),2);
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMiner('miner:1')),false);
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+3600000;testIntervals.find(t=>t.ms===100).callback();});
            const total=await page.evaluate(()=>save.totalOres);
            await page.evaluate(()=>{for(let i=0;i<10;i++)testIntervals.find(t=>t.ms===100).callback();});
            assert.equal(await page.evaluate(()=>save.totalOres),total);
            assert.deepEqual(app.errors,[]);await app.context.close();
            for(const mutate of [
                s=>s.factory.miners[0].investment.entries.pop(),
                s=>s.factory.miners[0].investment.entries[1].cashPaid=1,
                s=>s.factory.miners[0].cycle.effectContext.tier=2,
                s=>s.factory.miners[0].cycle.id='miner:999/cycle:1'
            ]){
                const bad=structuredClone(valid);mutate(bad);const raw=JSON.stringify(bad);
                const invalid=await session(raw);
                assert.equal(await invalid.page.locator('#saveRecovery').isVisible(),true);
                assert.equal(await invalid.page.evaluate(()=>localStorage.getItem('ef_incremental')),raw);
                assert.equal(await invalid.page.evaluate(()=>testIntervals.length),0);
                assert.deepEqual(invalid.errors,[]);await invalid.context.close();
            }
            console.log('PASS Chromium: Tier 2 exact failed-write retry, no duplicate/offline payout and forged investment/cycle recovery.');
        }


        // GAME03: controlled owning fixtures, but earn the Luck price by mining/smelting.
        for(const [width,height,tier] of [[1920,1080,1],[1366,768,2],[390,844,2]]){
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMinerOreLuck('miner:1')),false);
            await page.evaluate(tier=>{
                save.cash=tier===1?450:850;buyMiningPower();unlockDevelopmentMiner();buyDevelopmentMiner();
                if(tier===2)upgradeDevelopmentMiner('miner:1');updateDevelopmentMiner();
            },tier);
            assert.equal(await page.locator('#upgradeMinerOreLuck').isDisabled(),true);
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMinerOreLuck('miner:1')),false);
            await page.evaluate(()=>{
                for(let i=0;i<1000;i++)document.getElementById('mineButton').click();
                for(let i=0;i<100;i++){prepareSmelt('stone',save.stoneValue,1);confirmSmelt();}
            });
            assert.equal(await page.evaluate(()=>save.cash),1000);
            assert.equal(await page.evaluate(()=>save.inventory.stone),0);
            const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            if(width===390){
                await page.evaluate(()=>{window.realSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};});
                await page.locator('#upgradeMinerOreLuck').click();
                assert.equal(await page.locator('#developmentWriteRecovery').isVisible(),true);
                assert.deepEqual(await page.evaluate(()=>save),before);
                const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
                await page.evaluate(()=>{upgradeDevelopmentMinerOreLuck('miner:1');upgradeDevelopmentMiner('miner:1');testIntervals.find(t=>t.ms===100).callback();});
                assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),pending);
                await page.evaluate(()=>{Storage.prototype.setItem=realSetItem;});
                await page.locator('#retryDevelopmentWrite').click();
                assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),pending);
            }else await page.locator('#upgradeMinerOreLuck').click();
            const after=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            assert.equal(after.cash,0);assert.equal(after.factory.miners[0].oreLuckLevel,1);
            assert.deepEqual(after.identity,before.identity);
            assert.deepEqual(after.factory.miners[0].cycle,before.factory.miners[0].cycle);
            assert.equal(after.factory.miners[0].tier,tier);
            assert.deepEqual(after.factory.miners[0].investment.entries.at(-1),{kind:'oreLuck',targetLevel:1,cashPaid:1000,basis:'actual'});
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMinerOreLuck('miner:1')),false);
            assert.equal(await page.locator('#upgradeMinerOreLuck').isDisabled(),true);
            assert.match(await page.locator('#minerOreLuckStatus').textContent(),/1.*50.*1.02×.*Current cycle: Level 0/);
            await page.reload();
            assert.deepEqual(await page.evaluate(()=>save.factory.miners[0]),after.factory.miners[0]);
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+2000;renderDevelopmentMiner();scrollTo(0,0);});
            if(process.env.TEFI_UI_SCREENSHOTS){
                fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});
                await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'ore-luck-old-cycle-'+width+'.png'),fullPage:true});
            }
            const ids=await page.evaluate(()=>{
                const roll=(MinerOreLuckModel.getOreProbabilities(1,0,0)[0].probability+MinerOreLuckModel.getOreProbabilities(1,0,1)[0].probability)/2;
                return [MinerOreLuckModel.selectOreId(1,0,0,roll),MinerOreLuckModel.selectOreId(1,0,1,roll)];
            });assert.notEqual(ids[0],ids[1]);
            async function completeOreCycle(){
                await page.evaluate(()=>{
                    const c=save.factory.miners[0].cycle,p=MinerTierModel.getTierProbabilities(c.effectContext.tier,1);
                    const oreRoll=(MinerOreLuckModel.getOreProbabilities(1,0,0)[0].probability+MinerOreLuckModel.getOreProbabilities(1,0,1)[0].probability)/2;
                    let call=0;Math.random=()=>++call%2?p.stone+p.tier1/2:oreRoll;
                    testNow=c.startedAtMs+c.durationMs;testIntervals.find(t=>t.ms===100).callback();
                });
            }
            await completeOreCycle();
            assert.equal(await page.evaluate(id=>save.inventory[id],ids[0]),1);
            assert.equal(await page.evaluate(id=>save.inventory[id],ids[1]),0);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.effectContext.localOreLuckLevel),1);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.durationMs),before.factory.miners[0].cycle.durationMs);
            await page.reload();await completeOreCycle();
            assert.equal(await page.evaluate(id=>save.inventory[id],ids[1]),1);
            assert.equal(await page.evaluate(()=>save.totalOres),1002);
            assert.equal(await page.evaluate(()=>save.tier4Ores),0);
            assert.equal(await page.evaluate(()=>save.achievementStats.totalOresMined),1000);
            // Resolved saved output recovers verbatim even with Level 0 context and Level 1 owner.
            await page.evaluate(()=>{
                const c=save.factory.miners[0].cycle;c.effectContext.localOreLuckLevel=0;c.phase='resolved';c.result=minerResult('ruby');saveGame();
            });
            await page.reload();assert.equal(await page.evaluate(()=>save.inventory.ruby),1);
            await page.reload();assert.equal(await page.evaluate(()=>save.inventory.ruby),1);
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+3600000;testIntervals.find(t=>t.ms===100).callback();});
            const total=await page.evaluate(()=>save.totalOres);
            await page.evaluate(()=>{for(let i=0;i<10;i++)testIntervals.find(t=>t.ms===100).callback();});
            assert.equal(await page.evaluate(()=>save.totalOres),total);
            await page.evaluate(()=>{testNow+=2000;renderDevelopmentMiner();scrollTo(0,0);});
            assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'ore-luck-'+width+'.png'),fullPage:true});
            const valid=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            assert.deepEqual(app.errors,[]);await app.context.close();
            if(width===390)for(const mutate of [
                s=>s.factory.miners[0].investment.entries.pop(),
                s=>s.factory.miners[0].investment.entries.at(-1).cashPaid=999,
                s=>s.factory.miners[0].cycle.effectContext.localOreLuckLevel=2
            ]){
                const bad=structuredClone(valid);mutate(bad);const raw=JSON.stringify(bad),invalid=await session(raw);
                assert.equal(await invalid.page.locator('#saveRecovery').isVisible(),true);
                assert.equal(await invalid.page.evaluate(()=>localStorage.getItem('ef_incremental')),raw);
                assert.deepEqual(invalid.errors,[]);await invalid.context.close();
            }
            console.log('PASS Chromium: Local Ore Luck I on Tier '+tier+', earned Cash, active binding, deterministic ore change, reload/retry at '+width+'x'+height+'.');
        }


        // GAME05: use real purchase handlers for ownership; earn the full Luck II price by mining/smelting.
        for(const [width,height,tier] of [[1920,1080,1],[1366,768,2],[390,844,3]]){
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.evaluate(tier=>{
                save.cash=1450+(tier>=2?400:0)+(tier>=3?1600:0);
                buyMiningPower();unlockDevelopmentMiner();buyDevelopmentMiner();upgradeDevelopmentMinerOreLuck('miner:1');
                for(let t=1;t<tier;t++)upgradeDevelopmentMiner('miner:1');updateDevelopmentMiner();
            },tier);
            assert.equal(await page.locator('#upgradeMinerOreLuck').textContent(),'Upgrade Local Ore Luck II · $1,250');
            assert.equal(await page.locator('#upgradeMinerOreLuck').isDisabled(),true);
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMinerOreLuck('miner:1')),false);
            await page.evaluate(()=>{
                for(let i=0;i<1250;i++)document.getElementById('mineButton').click();
                for(let i=0;i<125;i++){prepareSmelt('stone',save.stoneValue,1);confirmSmelt();}
            });
            assert.equal(await page.evaluate(()=>save.cash),1250);
            const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMinerOreLuck('miner:999')),false);
            if(width===390){
                await page.evaluate(()=>{window.realSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};});
                await page.locator('#upgradeMinerOreLuck').click();assert.equal(await page.locator('#developmentWriteRecovery').isVisible(),true);
                const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
                await page.evaluate(()=>{mineOre();upgradeDevelopmentMinerOreLuck('miner:1');upgradeDevelopmentMiner('miner:1');testIntervals.find(t=>t.ms===100).callback();});
                assert.deepEqual(await page.evaluate(()=>save),before);assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),pending);
                await page.evaluate(()=>{Storage.prototype.setItem=realSetItem;});await page.locator('#retryDevelopmentWrite').click();
                assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),pending);
            }else await page.locator('#upgradeMinerOreLuck').click();
            const after=await page.evaluate(()=>JSON.parse(JSON.stringify(save))),expected=structuredClone(before);
            expected.cash-=1250;expected.factory.miners[0].oreLuckLevel=2;
            expected.factory.miners[0].investment.entries.push({kind:'oreLuck',targetLevel:2,cashPaid:1250,basis:'actual'});
            for(const scope of ['lifetime','thisRebirth']){const g=expected.statistics[scope].gameplay;g.cashPurchases++;g.cashSpent=String(Number(g.cashSpent)+1250);g.spending.minerLuck=String(Number(g.spending.minerLuck)+1250);}
            assert.deepEqual(after,expected);
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMinerOreLuck('miner:1')),false);
            assert.equal(await page.locator('#upgradeMinerOreLuck').isDisabled(),true);
            assert.match(await page.locator('#minerOreLuckStatus').textContent(),/2 \/ 50 \(1.04×\).*Current cycle: Level 1/);
            await page.reload();assert.deepEqual(await page.evaluate(()=>save.factory.miners[0]),after.factory.miners[0]);
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+2000;renderDevelopmentMiner();scrollTo(0,0);});
            if(process.env.TEFI_UI_SCREENSHOTS){fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'luck2-old-cycle-'+width+'.png'),fullPage:true});}
            const ids=await page.evaluate(()=>{
                const roll=(MinerOreLuckModel.getOreProbabilities(1,0,1)[0].probability+MinerOreLuckModel.getOreProbabilities(1,0,2)[0].probability)/2;
                return [MinerOreLuckModel.selectOreId(1,0,1,roll),MinerOreLuckModel.selectOreId(1,0,2,roll)];
            });assert.notEqual(ids[0],ids[1]);
            async function completeLuckCycle(){
                await page.evaluate(()=>{
                    const c=save.factory.miners[0].cycle,p=MinerTierModel.getTierProbabilities(c.effectContext.tier,1);
                    const roll=(MinerOreLuckModel.getOreProbabilities(1,0,1)[0].probability+MinerOreLuckModel.getOreProbabilities(1,0,2)[0].probability)/2;
                    window.rngCalls=0;Math.random=()=>++rngCalls%2?p.stone+p.tier1/2:roll;
                    testNow=c.startedAtMs+c.durationMs;testIntervals.find(t=>t.ms===100).callback();
                });assert.equal(await page.evaluate(()=>rngCalls),2);
            }
            await completeLuckCycle();assert.equal(await page.evaluate(id=>save.inventory[id],ids[0]),1);assert.equal(await page.evaluate(id=>save.inventory[id],ids[1]),0);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.effectContext.localOreLuckLevel),2);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.durationMs),before.factory.miners[0].cycle.durationMs);
            await page.reload();await completeLuckCycle();assert.equal(await page.evaluate(id=>save.inventory[id],ids[1]),1);
            assert.equal(await page.evaluate(()=>save.totalOres),1252);assert.equal(await page.evaluate(()=>save.achievementStats.totalOresMined),1250);
            assert.equal(await page.evaluate(()=>save.tier4Ores),0);
            await page.evaluate(()=>{const c=save.factory.miners[0].cycle;c.effectContext.localOreLuckLevel=0;c.phase='resolved';c.result=minerResult('ruby');saveGame();});
            await page.reload();assert.equal(await page.evaluate(()=>save.inventory.ruby),1);await page.reload();assert.equal(await page.evaluate(()=>save.inventory.ruby),1);
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+3600000;testIntervals.find(t=>t.ms===100).callback();});
            const total=await page.evaluate(()=>save.totalOres);
            await page.evaluate(()=>{for(let i=0;i<10;i++)testIntervals.find(t=>t.ms===100).callback();testNow+=2000;renderDevelopmentMiner();scrollTo(0,0);});
            assert.equal(await page.evaluate(()=>save.totalOres),total);
            assert.match(await page.locator('#minerOreLuckStatus').textContent(),/2 \/ 50 \(1.04×\)/);
            assert.match(await page.locator('#upgradeMinerOreLuck').textContent(),/Upgrade Local Ore Luck 3/);
            const layout=await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return {overflow:document.documentElement.scrollWidth>innerWidth,duplicate:ids.length!==new Set(ids).size};});
            assert.deepEqual(layout,{overflow:false,duplicate:false});assert.deepEqual(app.errors,[]);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'luck2-'+width+'.png'),fullPage:true});
            const valid=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));await app.context.close();
            if(width===390)for(const mutate of [
                s=>s.factory.miners[0].investment.entries.splice(1,1),
                s=>{const e=s.factory.miners[0].investment.entries;[e[1],e[4]]=[e[4],e[1]];},
                s=>s.factory.miners[0].investment.entries.at(-1).cashPaid=1249,
                s=>s.factory.miners[0].oreLuckLevel=3
            ]){const bad=structuredClone(valid);mutate(bad);const raw=JSON.stringify(bad),invalid=await session(raw);assert.equal(await invalid.page.locator('#saveRecovery').isVisible(),true);assert.equal(await invalid.page.evaluate(()=>localStorage.getItem('ef_incremental')),raw);assert.deepEqual(invalid.errors,[]);await invalid.context.close();}
            console.log('PASS Chromium: Luck II on Tier '+tier+', earned Cash, bound ore selection, reload/retry and UI at '+width+'x'+height+'.');
        }

        // GAME04: an owned Tier 2 fixture, then earn the entire Tier 3 price through gameplay.
        for(const [width,height,luck] of [[1920,1080,0],[1366,768,1],[390,844,1]]){
            const app=await session(null),{page}=app;await page.setViewportSize({width,height});
            await page.evaluate(luck=>{
                save.cash=850+1000*luck;buyMiningPower();unlockDevelopmentMiner();buyDevelopmentMiner();
                upgradeDevelopmentMiner('miner:1');if(luck)upgradeDevelopmentMinerOreLuck('miner:1');
                updateDevelopmentMiner();
            },luck);
            assert.match(await page.locator('#upgradeMiner').textContent(),/Upgrade to Tier 3/);
            assert.equal(await page.locator('#upgradeMiner').textContent(),await page.evaluate(()=>'Upgrade to Tier 3 · $'+formatCash(MinerTierModel.getTierUpgradePrice(3,0))));
            assert.equal(await page.locator('#upgradeMiner').isDisabled(),true);
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMiner('miner:1')),false);
            await page.evaluate(()=>{
                for(let i=0;i<1600;i++)document.getElementById('mineButton').click();
                for(let i=0;i<160;i++){prepareSmelt('stone',save.stoneValue,1);confirmSmelt();}
            });
            assert.equal(await page.evaluate(()=>save.cash),1600);
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMiner('miner:999')),false);
            const before=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            if(width===390){
                await page.evaluate(()=>{window.realSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Error('quota');};});
                await page.locator('#upgradeMiner').click();
                assert.deepEqual(await page.evaluate(()=>save),before);
                assert.equal(await page.locator('#developmentWriteRecovery').isVisible(),true);
                const pending=await page.evaluate(()=>pendingDevelopmentWrite.serialized);
                await page.evaluate(()=>{upgradeDevelopmentMiner('miner:1');upgradeDevelopmentMinerOreLuck('miner:1');testIntervals.find(t=>t.ms===100).callback();});
                assert.equal(await page.evaluate(()=>pendingDevelopmentWrite.serialized),pending);
                await page.evaluate(()=>{Storage.prototype.setItem=realSetItem;});
                await page.locator('#retryDevelopmentWrite').click();
                assert.equal(await page.evaluate(()=>localStorage.getItem('ef_incremental')),pending);
            }else await page.locator('#upgradeMiner').click();
            const after=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            assert.equal(after.cash,0);assert.equal(after.factory.miners[0].tier,3);
            assert.equal(after.factory.miners[0].oreLuckLevel,luck);
            assert.deepEqual(after.identity,before.identity);
            assert.equal(after.factory.miners[0].id,before.factory.miners[0].id);
            assert.equal(after.factory.miners[0].slot,1);
            assert.deepEqual(after.factory.miners[0].cycle,before.factory.miners[0].cycle);
            assert.equal(after.factory.miners[0].nextCycleSequence,before.factory.miners[0].nextCycleSequence);
            assert.deepEqual(after.factory.miners[0].investment.entries.at(-1),{kind:'tier',targetLevel:3,cashPaid:1600,basis:'actual'});
            assert.equal(await page.evaluate(()=>upgradeDevelopmentMiner('miner:1')),false);
            assert.match(await page.locator('#upgradeMiner').textContent(),/Upgrade to Tier 4/);
            assert.equal(await page.locator('#upgradeMiner').isDisabled(),true);
            await page.reload();
            assert.deepEqual(await page.evaluate(()=>save.factory.miners[0]),after.factory.miners[0]);
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+2400;renderDevelopmentMiner();scrollTo(0,0);});
            assert.match(await page.locator('#minerCycleStatus').textContent(),/Tier 2.*4.8s/);
            if(process.env.TEFI_UI_SCREENSHOTS){
                fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS,{recursive:true});
                await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'tier3-old-cycle-'+width+'.png'),fullPage:true});
            }
            await page.evaluate(()=>{
                Math.random=()=>0.94;const c=save.factory.miners[0].cycle;testNow=c.startedAtMs+c.durationMs;
                testIntervals.find(t=>t.ms===100).callback();
            });
            assert.equal(await page.evaluate(()=>save.inventory.stone),1);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.effectContext.tier),3);
            assert.equal(await page.evaluate(()=>save.factory.miners[0].cycle.durationMs),4608);
            await page.reload();
            await page.evaluate(()=>{Math.random=()=>0.94;testNow=save.factory.miners[0].cycle.startedAtMs+4607;testIntervals.find(t=>t.ms===100).callback();});
            assert.equal(await page.evaluate(()=>save.totalOres),1601);
            await page.evaluate(()=>{testNow++;testIntervals.find(t=>t.ms===100).callback();});
            assert.equal(await page.evaluate(()=>save.inventory[MinerOreLuckModel.selectOreId(1,0,save.factory.miners[0].oreLuckLevel,0.94)]),1);
            assert.equal(await page.evaluate(()=>save.totalOres),1602);
            assert.equal(await page.evaluate(()=>save.tier4Ores),0);
            assert.equal(await page.evaluate(()=>save.achievementStats.totalOresMined),1600);
            await page.evaluate(()=>{
                const c=save.factory.miners[0].cycle;c.phase='resolved';c.result=minerResult('ruby');saveGame();
            });
            await page.reload();assert.equal(await page.evaluate(()=>save.inventory.ruby),1);
            await page.reload();assert.equal(await page.evaluate(()=>save.inventory.ruby),1);
            await page.evaluate(()=>{testNow=save.factory.miners[0].cycle.startedAtMs+3600000;testIntervals.find(t=>t.ms===100).callback();});
            const total=await page.evaluate(()=>save.totalOres);
            await page.evaluate(()=>{for(let i=0;i<10;i++)testIntervals.find(t=>t.ms===100).callback();testNow+=2304;renderDevelopmentMiner();scrollTo(0,0);});
            assert.equal(await page.evaluate(()=>save.totalOres),total);
            const layout=await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return {overflow:document.documentElement.scrollWidth>innerWidth,duplicate:ids.length!==new Set(ids).size};});
            assert.deepEqual(layout,{overflow:false,duplicate:false});
            assert.match(await page.locator('#minerCycleStatus').textContent(),/Tier 3.*4.608s/);
            if(process.env.TEFI_UI_SCREENSHOTS)await page.screenshot({path:path.join(process.env.TEFI_UI_SCREENSHOTS,'tier3-'+width+'.png'),fullPage:true});
            const valid=await page.evaluate(()=>JSON.parse(JSON.stringify(save)));
            assert.deepEqual(app.errors,[]);await app.context.close();
            if(width===390)for(const mutate of [
                s=>s.factory.miners[0].investment.entries.splice(1,1),
                s=>s.factory.miners[0].investment.entries.at(-1).cashPaid=1599,
                s=>s.factory.miners[0].tier=4
            ]){
                const bad=structuredClone(valid);mutate(bad);const raw=JSON.stringify(bad),invalid=await session(raw);
                assert.equal(await invalid.page.locator('#saveRecovery').isVisible(),true);
                assert.equal(await invalid.page.evaluate(()=>localStorage.getItem('ef_incremental')),raw);
                assert.deepEqual(invalid.errors,[]);await invalid.context.close();
            }
            console.log('PASS Chromium: Tier 3 with Luck '+luck+', earned Cash, preserved Tier 2, model output, reload/retry at '+width+'x'+height+'.');
        }

        for (const [width, height] of [[1920, 1080], [1366, 768], [768, 1024], [390, 844]]) {
            const app = await session(JSON.stringify({ cash: 10000, factoryXP: 2500, droppers: 0, adders: 0, multipliers: 0 }));
            const { page } = app;
            await page.setViewportSize({ width, height });
            assert.equal(await page.locator('.game-layout > section').count(), 3);
            const geometry = await page.evaluate(() => {
                const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
                const panels = [...document.querySelectorAll('.game-layout > section')].map(el => {
                    const r = el.getBoundingClientRect(); return { x:r.x, y:r.y, right:r.right };
                });
                return { duplicate: ids.length !== new Set(ids).size, overflow: document.documentElement.scrollWidth > innerWidth, panels };
            });
            assert.equal(geometry.duplicate, false); assert.equal(geometry.overflow, false);
            if (width >= 1100) assert.equal(geometry.panels[0].y, geometry.panels[2].y);
            if (width < 700) assert.ok(geometry.panels[1].y > geometry.panels[0].y);
            await page.locator('#mineButton').click();
            assert.equal(await page.locator('#lastOre').textContent(), '🪨 Stone');
            assert.equal(await page.locator('#factoryXP').textContent(), await page.evaluate(() => formatXP(2501) + ' / ' + formatXP(3600)));
            for (const [button, modal] of [['Inventory','inventoryModal'], ['Collection Book','collectionModal'], ['Statistics','statsModal'], ['Milestones','milestonesModal'], ['Achievements','achievementsModal']]) {
                await page.getByRole('button', { name:new RegExp(button) }).first().click();
                assert.equal(await page.locator('#'+modal).isVisible(), true);
                const bounds = await page.locator('#'+modal+' .modal-content').boundingBox();
                assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width);
                await page.locator('#'+modal).getByRole('button', { name:'Close', exact:true }).click();
                assert.equal(await page.locator('#'+modal).isVisible(), false);
            }
            const purchaseTotal = await page.evaluate(() => getDropperCost() + getAdderCost() + getMultiplierCost());
            for (const name of ['Dropper','Adder','Multiplier']) await page.locator('#buy'+name).click();
            assert.deepEqual(await page.evaluate(() => [save.droppers,save.adders,save.multipliers]), [1,1,1]);
            assert.equal(await page.evaluate(() => save.cash), 10000 - purchaseTotal);
            assert.equal(await page.locator('#cash').textContent(), await page.evaluate(() => '$' + formatCash(save.cash)));
            assert.notEqual(await page.locator('#dropperCost').textContent(), '10');
            await page.evaluate(() => testIntervals.find(t => t.ms === 1000).callback());
            assert.equal(await page.evaluate(() => save.inventory.stone), 2);
            await page.getByRole('button', { name:'🔥 Open Furnace', exact:true }).click();
            await page.getByRole('button', { name:'Select', exact:true }).click();
            await page.getByRole('button', { name:'100%', exact:true }).click();
            await page.getByRole('button', { name:'Confirm', exact:true }).click();
            await page.locator('#furnaceModal').getByRole('button', { name:'Close', exact:true }).click();
            assert.equal(await page.evaluate(() => save.inventory.stone), 0);
            await page.evaluate(() => { save.furnaceTier = 2; updateUI(); updateAutoFurnaceUI(); });
            assert.equal(await page.locator('#autoFurnaceModeSelect').isVisible(), true);
            await page.locator('#autoFurnaceModeSelect').selectOption('stoneOnly');
            await page.locator('#autoFurnaceBatchModeSelect').selectOption('full');
            assert.equal(await page.evaluate(() => save.autoFurnaceMode), 'stoneOnly');
            await page.locator('#autoFurnaceToggle').click();
            assert.equal(await page.evaluate(() => autoFurnaceState.enabled), false);
            await page.locator('#autoFurnaceToggle').click();
            assert.equal(await page.evaluate(() => autoFurnaceState.enabled), true);
            await page.locator('#autoFurnaceBatchModeSelect').selectOption('available');
            await page.keyboard.press('Tab');
            await page.locator('#mineButton').focus();
            assert.equal(await page.locator('#mineButton').evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
            await page.evaluate(() => window.scrollTo(0,0));
            if (process.env.TEFI_UI_SCREENSHOTS) {
                fs.mkdirSync(process.env.TEFI_UI_SCREENSHOTS, { recursive:true });
                await page.screenshot({ path:path.join(process.env.TEFI_UI_SCREENSHOTS, 'tefi-'+width+'.png'), fullPage:true });
            }
            await page.locator('.dev-tools summary').click();
            page.once('dialog', dialog => dialog.dismiss());
            await page.getByRole('button', { name:'⚠ Reset Save', exact:true }).click();
            assert.equal(await page.evaluate(() => save.droppers), 1);
            page.once('dialog', dialog => dialog.accept());
            await page.getByRole('button', { name:'⚠ Reset Save', exact:true }).click();
            await page.waitForFunction(() => typeof save !== 'undefined' && save.cash === 0);
            assert.equal(await page.locator('#buyDropper').isDisabled(), true);
            assert.deepEqual(app.errors, []);
            await app.context.close();
            console.log('PASS Chromium: earthy layout, controls, purchases, reset and no overflow at '+width+'×'+height+'.');
        }
        const fresh = await session(null);
        async function assertProgress(page, cash, xp, level, width) {
            assert.deepEqual(await page.evaluate(() => [save.cash, save.factoryXP, save.factoryLevel]),
                [cash, xp, level]);
            assert.equal(await page.locator("#factoryLevel").textContent(), String(level));
            assert.equal(await page.locator("#cash").textContent(), "$" + cash);
            assert.equal(await page.locator("#xpBar").evaluate(el => el.style.width), width + "%");
        }
        await assertProgress(fresh.page, 0, 0, 0, 0);
        await fresh.page.evaluate(() => saveGame());
        await fresh.page.reload();
        await assertProgress(fresh.page, 0, 0, 0, 0);
        await fresh.page.evaluate(() => { save.factoryXP = 99; updateUI(); });
        await assertProgress(fresh.page, 0, 99, 0, 99);
        await fresh.page.locator("#mineButton").click();
        await assertProgress(fresh.page, 0, 100, 1, 0);
        await fresh.page.evaluate(() => saveGame());
        await fresh.page.reload();
        await assertProgress(fresh.page, 0, 100, 1, 0);
        assert.deepEqual(fresh.errors, []);
        await fresh.context.close();
        console.log("PASS Chromium: fresh $0/XP 0/Level 0, progress boundary, mining and reload.");

        const manual = await session(JSON.stringify({cash:0,factoryXP:0,droppers:0,adders:0,multipliers:0}));
        // This roll formerly selected T4; Default access must redirect it into T2.
        await manual.page.evaluate(() => { Math.random = () => 0; });
        await manual.page.locator("#mineButton").click();
        assert.equal(await manual.page.locator("#discoveryPopup").isVisible(), true);
        const mined = await manual.page.evaluate(() => {
            saveGame();
            return JSON.parse(localStorage.getItem("ef_incremental"));
        });
        assert.equal(mined.inventory.citrine, 1);
        assert.equal(mined.oreCollection.citrine, 1);
        assert.equal(mined.factoryXP, 25);
        assert.equal(mined.tier3Ores, 0);
        assert.equal(mined.tier4Ores, 0);
        assert.equal(mined.saveVersion, 1);
        assert.equal(Object.hasOwn(mined, "manualProgress"), false);
        await manual.page.reload();
        assert.deepEqual(await manual.page.evaluate(() => JSON.parse(JSON.stringify(save))), mined);
        assert.deepEqual(manual.errors, []);
        await manual.context.close();
        console.log("PASS Chromium: Default manual T2 discovery, T3/T4 lock and schema-1 reload.");

        const current = await normalLoop();
        assert.equal(current.saveVersion, 1);
        console.log("PASS Chromium: real mining/purchase/furnace clicks, autosave, reload and menus; no console errors.");

        const legacy = { ...current, cash: 456, extraMetadata: { keep: true } };
        delete legacy.saveVersion;
        const app = await session(JSON.stringify(legacy));
        const legacyDownload = app.page.waitForEvent("download");
        await app.page.locator("#exportLegacySave").click();
        await legacyDownload;
        const loaded = await app.page.evaluate(() => JSON.parse(JSON.stringify(save)));
        assert.deepEqual(loaded, { ...legacy, saveVersion: 1 });
        await app.page.evaluate(() => saveGame());
        await app.page.reload();
        assert.deepEqual(await app.page.evaluate(() => JSON.parse(JSON.stringify(save))), loaded);
        assert.deepEqual(app.errors, []);
        await app.context.close();
        console.log("PASS Chromium: populated unversioned save and reload; no console errors.");

        // Browser integration gap: restored furnace runtime, not only stored batch data.
        const furnaceSave = { ...current, furnaceTier: 2, cash: 1000,
            inventory: { ...current.inventory, stone: 3, amber: 2 } };
        const furnace = await session(JSON.stringify(furnaceSave));
        await furnace.page.evaluate(() => {
            setAutoFurnaceMode("oresStone");
            startAutoFurnace();
            stopAutoFurnace();
        });
        const active = await furnace.page.evaluate(() => JSON.parse(JSON.stringify(save)));
        assert.equal(active.inventory.stone, 0);
        assert.equal(active.inventory.amber, 0);
        assert.equal(active.autoFurnaceBatch.reduce((n, item) => n + item.amount, 0), 5);
        await furnace.page.reload();
        assert.deepEqual(await furnace.page.evaluate(() => JSON.parse(JSON.stringify(save))), active);
        await furnace.page.evaluate(() => {
            window.testNow = save.autoFurnaceStartTime + 9999;
            testIntervals.find(t => t.ms === 100).callback();
        });
        assert.equal(await furnace.page.evaluate(() => save.cash), 1000);
        await furnace.page.evaluate(() => {
            window.testNow++;
            testIntervals.find(t => t.ms === 100).callback();
        });
        const completed = await furnace.page.evaluate(() => JSON.parse(JSON.stringify(save)));
        assert.equal(completed.cash, 1023);
        assert.deepEqual(completed.autoFurnaceBatch, []);
        await furnace.page.reload();
        await furnace.page.evaluate(() => {
            window.testNow += 100000;
            testIntervals.find(t => t.ms === 100).callback();
        });
        assert.deepEqual(await furnace.page.evaluate(() => JSON.parse(JSON.stringify(save))), completed);
        assert.deepEqual(furnace.errors, []);
        await furnace.context.close();
        console.log("PASS Chromium: active furnace reload, timed completion, single payout and completed reload.");

        for (const raw of ["{broken", JSON.stringify({ ...current, saveVersion: 2 }),
            JSON.stringify({ ...current, cash: -1 }),
            JSON.stringify({ ...current, inventory: { stone: "2" } }),
            JSON.stringify({ ...current, autoFurnaceBatch: null })]) {
            const rejected = await session(raw);
            assert.equal(await rejected.page.evaluate(() => localStorage.getItem("ef_incremental")), raw);
            assert.equal(await rejected.page.evaluate(() => testIntervals.length), 0);
            assert.equal(await rejected.page.locator("#saveRecovery").isVisible(), true);
            assert.equal(await rejected.page.locator("#gameRoot").isVisible(), false);
            assert.equal(await rejected.page.locator("#gameRoot").evaluate(el => el.inert), true);
            await rejected.page.locator("#retrySaveLoad").click();
            assert.equal(await rejected.page.evaluate(() => localStorage.getItem("ef_incremental")), raw);
            assert.equal(await rejected.page.evaluate(() => testIntervals.length), 0);
            assert.deepEqual(rejected.errors, []);
            console.log("PASS Chromium: recovery shown, gameplay blocked, retry preserves save; no console errors.");
            await rejected.context.close();
        }

        const rawExport = '\r\n  {broken 🪨 <script>alert(1)</script>}\t\r\n';
        const recovering = await session(rawExport);
        const downloadEvent = recovering.page.waitForEvent("download");
        await recovering.page.locator("#exportRawSave").click();
        const download = await downloadEvent;
        const stream = await download.createReadStream();
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        assert.equal(Buffer.concat(chunks).toString("utf8"), rawExport);
        assert.equal(await recovering.page.evaluate(() => localStorage.getItem("ef_incremental")), rawExport);
        recovering.page.once("dialog", dialog => dialog.dismiss());
        await recovering.page.locator("#resetRecoverySave").click();
        assert.equal(await recovering.page.evaluate(() => localStorage.getItem("ef_incremental")), rawExport);
        assert.equal(await recovering.page.locator("#saveRecovery").isVisible(), true);
        if (process.env.TEFI_RECOVERY_SCREENSHOT) {
            await recovering.page.screenshot({ path: process.env.TEFI_RECOVERY_SCREENSHOT, fullPage: true });
        }
        recovering.page.once("dialog", async dialog => {
            assert.match(dialog.message(), /removes.*progress.*Download/s);
            await dialog.accept();
        });
        await recovering.page.locator("#resetRecoverySave").click();
        assert.equal(await recovering.page.locator("#saveRecovery").isVisible(), false);
        assert.equal(await recovering.page.locator("#mineButton").isVisible(), true);
        assert.equal(await recovering.page.evaluate(() => save.saveVersion), 1);
        await assertProgress(recovering.page, 0, 0, 0, 0);
        assert.equal(await recovering.page.evaluate(() => localStorage.getItem("ef_incremental")), null);
        await recovering.page.evaluate(() => testIntervals.find(t => t.ms === 5000).callback());
        await recovering.page.reload();
        assert.equal(await recovering.page.evaluate(() => save.saveVersion), 1);
        assert.deepEqual(recovering.errors, []);
        await recovering.context.close();
        console.log("PASS Chromium: exact raw download, reset cancellation/confirmation, fresh save and reload.");

        // Simulate temporary read access loss without changing the saved bytes.
        const storageContext = await browser.newContext();
        await storageContext.addInitScript(raw => {
            localStorage.setItem("ef_incremental", raw);
            window.testReadBlocked = true;
            const getItem = Storage.prototype.getItem;
            Storage.prototype.getItem = function(key) {
                if (window.testReadBlocked && key === "ef_incremental") throw new Error("test storage denial");
                return getItem.call(this, key);
            };
        }, JSON.stringify(legacy));
        const storagePage = await storageContext.newPage();
        const storageErrors = [];
        storagePage.on("pageerror", error => storageErrors.push(error.message));
        await storagePage.goto(url);
        assert.equal(await storagePage.locator("#saveRecovery").isVisible(), true);
        assert.equal(await storagePage.locator("#exportRawSave").isDisabled(), true);
        assert.equal(await storagePage.locator("#resetRecoverySave").isDisabled(), true);
        await storagePage.evaluate(() => { window.testReadBlocked = false; });
        await storagePage.locator("#retrySaveLoad").click();
        assert.equal(await storagePage.locator("#saveRecovery").isVisible(), false);
        assert.equal(await storagePage.evaluate(() => save.cash), legacy.cash);
        assert.deepEqual(storageErrors, []);
        await storageContext.close();
        console.log("PASS Chromium: storage read failure and successful retry.");

        // Optional before/after check against the audited source, with identical actions.
        if (process.env.TEFI_BASELINE_GAME) {
            files.set("/game.js", fs.readFileSync(process.env.TEFI_BASELINE_GAME));
            const baseline = await normalLoop(true);
            const { saveVersion, ...rest } = current;
            const { saveVersion: baselineVersion, ...baselineRest } = baseline;
            assert.deepEqual(rest, baselineRest);
            console.log("PASS Chromium: all saved gameplay fields match the pre-change source after identical actions.");
        }
    } finally {
        if (browser) await browser.close();
        await new Promise(resolve => server.close(resolve));
    }
})().catch(error => { console.error(error); process.exitCode = 1; });


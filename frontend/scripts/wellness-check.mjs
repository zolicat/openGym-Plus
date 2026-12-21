import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
mkdirSync('wellness-screens', { recursive: true })
const sample=fileURLToPath(new URL('../src/wellness/example.json',import.meta.url))
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--disable-background-networking']})
try {
const page=await browser.newPage({viewport:{width:1180,height:930},locale:'zh-CN',colorScheme:'dark',hasTouch:true,timezoneId:'Asia/Shanghai'})
page.setDefaultTimeout(8000)
const errors = []
page.on('pageerror', e=>{ errors.push(e.message); console.log('JS ERROR',e.message.slice(0,200)) })
page.on('console',e=>{if (e.type()==='error') console.log('console',e.text().slice(0,160))})
await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:4173/')?route.continue():route.abort())

const shot=async name=>{await page.waitForTimeout(400);await page.screenshot({path:'wellness-screens/'+name+'.png'})}
const tap=async label=>{await page.getByText(label,{exact:true}).first().click();await page.waitForTimeout(350)}
await page.goto('http://127.0.0.1:4173/',{waitUntil:'networkidle'})
await page.waitForTimeout(900)
await tap('在此设备上使用');await page.waitForTimeout(800);await tap('继续');await page.waitForTimeout(800);
await page.getByText('跳过',{exact:true}).last().click({timeout:2800}).catch(()=>{})
await page.waitForTimeout(600)
const tab=async name=>{await page.locator('.og-tabs').getByText(name,{exact:true}).click(); await page.waitForTimeout(450)}
const snap=async name=>{await shot(name); const dim=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);assert.ok(dim[0]<=dim[1],name+' overflow '+dim)}
await page.locator('.og-strip').getByText('饮食').click()
await page.locator('.nu').waitFor()

const day = async name => { await page.getByLabel(name,{exact:true}).click(); await page.waitForTimeout(180) }

const profile = async () => page.evaluate(()=>JSON.parse(localStorage.getItem('gym_state_v1')))
const addFood = async (meal,keyword,portion) => {
  await page.getByLabel('添加'+meal).click()
  await page.getByLabel("搜索食物").fill(keyword)
  await page.locator('.nu-food').first().click()
  await tap(portion+' 克')
  await tap('计入'+meal)
}
await day('前一天')
await addFood('早餐','水煮鸡蛋',100)
await tap('今天')
await page.getByLabel('沿用昨天的早餐').click()
await addFood('午餐','白米饭',150)
await addFood('午餐','鸡胸肉（烤，去皮）',150)
await addFood('晚餐','三文鱼（熟）',100)
await addFood('加餐','苹果',100)
for(let i=0;i<2;i++) await tap('＋500 ml')
await tap('每日目标')
const goals=page.locator('.nu-dialog input')
for(const [i,v] of [2100,100,260,70,2000].entries())await goals.nth(i).fill(String(v))
await page.locator('dialog button[type=submit]').click()
await snap('food-day')
const state = await profile()
console.log('Meals, water, kcal goal',Object.keys(state.fitMeals).length,Object.values(state.fitWater),state.fitGoals.kcal)
assert.equal(Object.values(state.fitWater)[0],1000)
assert.equal(state.fitGoals.kcal,2100);assert.equal(Object.keys(state.fitMeals).length,6)
await tab('资料库')
await page.locator('.og-well input[type=file]').setInputFiles(sample)
await tap('确认导入')
assert.ok((await profile()).fitPlans['plan-awareness'])
await page.locator('.og-well input[type=file]').setInputFiles(sample)
await page.getByText(/跳过 3 项/).waitFor(); await tap('取消')
const download=page.waitForEvent('download')
await tap('导出自定义资料')
const file=await download
const buf=await (await import('node:fs/promises')).readFile(await file.path(),'utf8')
assert.deepEqual(Object.keys(JSON.parse(buf)).sort(),['foods','format','moves','name','plans'])
console.log('Pack preview, dedup and export OK')
await tab('康复')
await day('开始操作示例')
await tap('暂停');await tap('继续');await tap('完成本次');await tap('保存训练记录')
assert.equal(Object.keys((await profile()).fitSessions).length,1)
await snap('rehab-day')
await tab('人体图')
await page.locator('.anatomy-choice select').selectOption('knee')
await page.getByText('膝部 · 康复与拉伸').waitFor()
await snap('body-day')
await tap('记录感受')
await tap('添加恢复记录')
assert.equal(await page.locator('.og-modal select').inputValue(),'knee')
const field=page.locator('.og-modal input')
for(const [i,v] of [3,0,95,7.5,62].entries())await field.nth(i).fill(String(v))
await tap('保存记录')
assert.equal(Object.values((await profile()).fitRecovery)[0].pain,0)
await snap('recover-day')
console.log('Joint, recovery and rehab timer OK')
await page.reload({waitUntil:'networkidle'})
await page.getByText('恢复日记',{exact:true}).waitFor()
assert.equal(Object.keys((await profile()).fitMeals).length,Object.keys(state.fitMeals).length)
console.log('Relaunch with storage OK')
await page.setViewportSize({width:820,height:1112})
await tab("饮食");await snap('portrait')
await page.setViewportSize({width:375,height:812})
await snap('phone')
for (const [k,t] of [['rehab','康复'],['recovery','恢复'],['anatomy','人体图'],['data','资料库']]) {await tab(t);await snap('phone-'+k)}
await page.setViewportSize({width:320,height:685})
await tab('饮食'); await snap('smallest')
await page.setViewportSize({width:1100,height:880})
await tab('人体图')
await page.locator('.og-exercise').first().click()
await page.waitForTimeout(1200)
await shot('exercise')
await page.waitForFunction(() => Array.from(document.querySelectorAll('video')).some(v => v.readyState >= 2 && v.videoWidth > 0 && v.currentTime > 0))
console.log('Local exercise video OK')
assert.deepEqual(errors,[])
console.log('OK')

} finally {await browser.close()}

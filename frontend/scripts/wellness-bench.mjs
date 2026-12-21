import { stateJson } from '../src/lib/state-json.js'
import assert from 'node:assert/strict'
const meals = {}
for (let i = 0; i < 3650; i++) meals['item-'+i] = {
  date:new Date(Date.UTC(2026,0,1) + Math.floor(i / 10)*86400000).toISOString().slice(0,10),
  meal:'breakfast', name:'熟米饭', grams:150, foodId:'usda-168878', kcal:130, protein:2.69, carbs:28.17, fat:0.28,
}
const state = {workouts:[], fitMeals:meals}
const raw = JSON.stringify(state)
assert.equal(stateJson(state),raw)
const timed = fn => {
  const times = []
  for (let j = 0; j < 9; j++) {
    const t = performance.now()
    let bytes = 0
    for(let i = 0; i < 100; i++) bytes += Buffer.byteLength(fn({...state, active:{sets:i}}))
    if (!bytes) throw new Error('empty')
    times.push((performance.now()-t)/100)
  }
  return +times.sort((a,b)=>a-b)[4].toFixed(4)
}
console.log(JSON.stringify({items:3650, bytes:Buffer.byteLength(raw), unchangedJournalOnly:true, JSON_ms:timed(JSON.stringify), stateJson_ms:timed(stateJson)}))


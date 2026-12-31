import test from 'node:test'
import assert from 'node:assert/strict'
import {getEffects,getReward,getUpgradeCost,buyUpgrade} from '../src/logic/economy.mjs'
const levels=Object.freeze({speed:1,force:1,power:1,income:1})
test('opening rewards and effects',()=>{
  assert.deepEqual(getEffects(levels),{dashSpeed:19,distanceMultiplier:1,powerLevel:1,incomeMultiplier:1})
  assert.deepEqual([0,1,140,290].map(s=>getReward(s,1)),[0,1,18,37])
  assert.equal(getEffects({...levels,speed:4}).dashSpeed,24.7)
  assert.equal(buyUpgrade({coins:55,levels},'force').wallet.coins,5)
})
for(const [key,prices] of Object.entries({speed:[60,96,154],force:[50,80,128],power:[120,240,480],income:[80,136,231]})){
  test(key+' purchase boundaries',()=>{
    for(const [i,cost] of prices.entries()){
      const wallet=Object.freeze({levels:Object.freeze({...levels,[key]:i+1}),coins:cost})
      assert.equal(getUpgradeCost(key,i+1),cost)
      const result=buyUpgrade(wallet,key)
      assert.deepEqual(result,{ok:true,reason:null,cost,wallet:{coins:0,levels:{...levels,[key]:i+2}}})
      const poor=buyUpgrade({...wallet,coins:cost-1},key)
      assert.equal(poor.reason,'INSUFFICIENT_COINS')
      assert.equal(poor.wallet.coins,cost-1)
      assert.notEqual(poor.wallet.levels,wallet.levels)
    }
    assert.equal(getUpgradeCost(key,4),null)
    assert.equal(buyUpgrade({coins:999,levels:{...levels,[key]:4}},key).reason,'MAX_LEVEL')
  })
}
test('invalid input',()=>{
  for(const k of ['constructor','__proto__',Symbol(),null]) assert.throws(()=>getUpgradeCost(k,1),RangeError)
  for(const v of [NaN,-1,Infinity,1.5]) assert.throws(()=>getReward(v,1),RangeError)
  assert.throws(()=>getEffects({...levels,power:5}),RangeError)
})

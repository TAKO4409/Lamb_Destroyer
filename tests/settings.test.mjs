import test from 'node:test'
import assert from 'node:assert/strict'
import {normalize,saveSettings,readSettings} from '../src/core/settings.mjs'
test('settings defaults and invalid persisted values',()=>{
  assert.deepEqual(normalize({quality:'bad',mode:'fly',volume:-1,sensitivity:Infinity}),
    {quality:'medium',mode:'back',volume:70,sensitivity:1})
  assert.equal(normalize(null).mode,'back')
})
test('mute and preferences survive reload independently of wallet',()=>{
  const data=new Map([['lamb.economy.v1','wallet']])
  const settings={quality:'low',volume:0,sensitivity:2,mode:'first'}
  const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}})
    assert(saveSettings(settings))
    assert.deepEqual(readSettings(),settings)
    assert.equal(data.get('lamb.economy.v1'),'wallet')
    data.set('lamb.settings.v1','{')
    assert.deepEqual(readSettings(),normalize())
  } finally {
    if(prior) Object.defineProperty(globalThis,'localStorage',prior)
    else delete globalThis.localStorage
  }
})

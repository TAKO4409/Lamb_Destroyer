import {MAX_LEVELS,getEffects,getUpgradeCost,settleReward,buyUpgrade} from '../logic/economy.mjs?v=cl014'

const KEY='lamb.preview.gm018.economy.v1'
const labels={speed:'衝刺速度',force:'衝撞力道',power:'破壞力',income:'破壞收益',stamina:'體力上限',dogHp:'狗狗生命上限'}
function format(key,e){
  switch(key){
    case 'dogHp': return e.maxDogHp+' HP'
    case 'speed': return e.dashSpeed.toFixed(1)+' m/s'
    case 'force': return '距離 ×'+e.distanceMultiplier.toFixed(2)
    case 'power': return '傷害 ×'+e.powerMultiplier.toFixed(2)
    case 'stamina': return e.maxStamina+' 點'
    case 'income': return '收益 ×'+e.incomeMultiplier.toFixed(2)
  }
}

export function createProgression(storage=()=>window.localStorage){
  let wallet={coins:0,levels:{speed:1,force:1,power:1,income:1,stamina:1,dogHp:1}}
  let carryMills=0
  let raw=null, warning='', notice='', reward=null, writable=false
  try{
    raw=storage().getItem(KEY)
    if(raw!==null){
      const data=JSON.parse(raw)
      if(data?.version!==1 || !Number.isSafeInteger(data.coins) || data.coins<0) throw new Error()
      if(data.levels && typeof data.levels==='object' && !Array.isArray(data.levels) && data.levels.stamina===undefined) data.levels.stamina=1
      if(data.levels && data.levels.dogHp===undefined) data.levels.dogHp=1
      getEffects(data.levels)
      const carry=data.carryMills===undefined ? 0 : data.carryMills
      if(!Number.isInteger(carry) || carry<0 || carry>999) throw new Error()
      carryMills=carry
      wallet={coins:data.coins,levels:data.levels}
    }
    writable=true
  }catch{
    warning='無法讀取存檔，本次進度僅暫存，原檔保留。'
  }
  function save(){
    if(!writable) return
    try{
      const db=storage()
      if(db.getItem(KEY)!==raw){
        writable=false
        warning='其他分頁已更新存檔，本頁進度僅暫存。'
        return
      }
      const next=JSON.stringify({version:1,...wallet,carryMills})
      db.setItem(KEY,next)
      raw=next
      warning=''
    }catch{
      warning='無法儲存，重新整理可能遺失進度。'
    }
  }
  return {
    get staminaLevel(){return wallet.levels.stamina},
    snapshot(){
      return {...getEffects(wallet.levels),incomeLevel:wallet.levels.income}
    },
    view(open){
      const {levels,coins}=wallet
      const effects=getEffects(levels)
      const items=Object.keys(labels).map(key=>{
        const level=levels[key], cost=getUpgradeCost(key,level)
        return {key,label:labels[key],level,maxLevel:MAX_LEVELS[key],cost,
          current:format(key,effects),affordable:cost!==null && coins>=cost,
          next:cost===null?null:format(key,getEffects({...levels,[key]:level+1}))}
      })
      return {open,coins,items,notice:[warning,open?notice:''].filter(Boolean).join(' '),reward:reward?.coins?reward:null}
    },
    beginMap(){reward=null;notice=""},
    clearNotice(){notice=''},
    buy(key){
      const result=buyUpgrade(wallet,key)
      if(!result.ok){
        notice=result.reason==='MAX_LEVEL'?'已滿級':'金幣不足'
        return
      }
      wallet=result.wallet
      notice=labels[key]+'升至 Lv.'+wallet.levels[key]+(key==='stamina'||key==='dogHp'?'，上限已提高。':'，下次衝刺生效。')
      save()
    },
    settle(result,incomeLevel){
      if(!result || result.rounds<=(reward?.round??0)) return 0
      const payout=settleReward(result,incomeLevel,carryMills)
      carryMills=payout.carryMills
      const earned=payout.coins
      const coins=Math.min(earned,Number.MAX_SAFE_INTEGER-wallet.coins)
      wallet={...wallet,coins:wallet.coins+coins}
      reward={round:result.rounds,coins}
      save()
      return coins
    }
  }
}


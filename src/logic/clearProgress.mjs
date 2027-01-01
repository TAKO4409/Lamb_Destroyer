// DS-019. The tracker already excludes optional targets from both counts.
export function getClearProgress(params) {
  const {cleared,total}=params??{}
  if(!Number.isSafeInteger(cleared)||cleared<0) throw new RangeError('Invalid cleared count')
  if(!Number.isSafeInteger(total)||total<cleared) throw new RangeError('Invalid total count')
  // The inputs are safe integers, but intermediate products may exceed 2^53.
  const n=BigInt(total)
  const threshold=Number((3n*n+4n)/5n)
  const percent=total===0?0:Number(BigInt(cleared)*100n/n)
  return {cleared,total,threshold,percent,canFinish:total>0&&cleared>=threshold,complete:total>0&&cleared===total}
}

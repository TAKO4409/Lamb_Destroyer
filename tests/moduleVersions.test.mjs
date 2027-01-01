import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('play entry and every reachable local module use one cache version',()=>{
  const entry=new URL('../play.html',import.meta.url)
  const visited=new Set()
  const version=readFileSync(entry,'utf8').match(/main\.mjs(\?v=[\w.-]+)/)?.[1]
  assert.ok(version)
  function visit(url){
    if(visited.has(url.href)) return
    visited.add(url.href)
    const source=readFileSync(url,'utf8')
    for(const [,path] of source.matchAll(/['"]((?:\.\.?\/)[^'"\s]+\.mjs[^'"\s]*)['"]/g)){
      const child=new URL(path,url)
      assert.equal(child.search,version,url.pathname+' imports '+path)
      visit(child)
    }
  }
  visit(entry)
  for(const name of ['main','ui/clearHud','ui/scoreHud','logic/clearProgress'])
    assert.ok(visited.has(new URL('./src/'+name+'.mjs'+version,entry).href))
})

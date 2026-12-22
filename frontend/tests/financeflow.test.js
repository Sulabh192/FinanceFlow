import test from 'node:test'
import assert from 'node:assert/strict'
import {monthBounds,shiftMonth,categorySegments,searchTransactions,money} from '../src/format.js'
import {query,request,transactionsPage} from '../src/api.js'

test('month ranges handle leap year, rollover and current partial month',()=>{
 assert.deepEqual(monthBounds('2024-02','2026-12-18'),{from:'2024-02-01',to:'2024-02-29'})
 assert.deepEqual(monthBounds('2026-12','2026-12-18'),{from:'2026-12-01',to:'2026-12-18'})
 assert.equal(shiftMonth('2026-01',-1),'2025-12')
})
test('money, category shares and description search',()=>{
 assert.equal(money(1234.5),'$1,234.50')
 const segments=categorySegments([{amount:75},{amount:25}])
 assert.deepEqual(segments.map(s=>[s.start,s.end]),[[0,75],[75,100]])
 assert.equal(searchTransactions([{description:'Groceries'},{description:'Restaurant',accountName:'Demo Checking'}],' demo checking ').length,1)
})
test('query keeps zero and omits empty values',()=>{
 assert.equal(query({page:0,size:15,from:'',direction:null}),'?page=0&size=15')
})
test('request handles 204 and structured validation errors',async()=>{
 const old=global.fetch
 try {
  global.fetch=async()=>new Response(null,{status:204})
  assert.equal(await request('/transactions/1',{method:'DELETE'}),null)
  global.fetch=async()=>new Response(JSON.stringify({fields:{amount:'must be positive'}}),{status:400})
  await assert.rejects(request('/transactions'),/amount: must be positive/)
 } finally {global.fetch=old}
})
test('search includes later server pages and then paginates the results',async()=>{
 const old=global.fetch
 try {
  global.fetch=async url=>{
   const p=new URL(url,'http://localhost').searchParams
   const page=Number(p.get('page'))
   const data={items:page===0?[{description:'not the result'}]:[{description:'Needle purchase'}],totalPages:2}
   return new Response(JSON.stringify(data))
  }
  const result=await transactionsPage({},0,15,'needle')
  assert.equal(result.totalElements,1)
  assert.equal(result.items[0].description,'Needle purchase')
 } finally {global.fetch=old}
})

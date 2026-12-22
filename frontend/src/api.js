import {searchTransactions} from './format.js'
export function query(params={}) {
  const search = new URLSearchParams()
  for (const [key,value] of Object.entries(params)) if(value!=='' && value!==null && value!==undefined) search.set(key,String(value))
  const str=search.toString();return str?'?'+str:''
}
export async function request(path,{method='GET',body,signal}={}) {
  const response=await fetch('/api'+path,{method,signal,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined})
  if(!response.ok) {
    const data=await response.json().catch(()=>null)
    const fields=data?.fields?Object.entries(data.fields).map(([k,v])=>k+': '+v).join('; '):''
    throw new Error(fields || data?.message || 'Request failed ('+response.status+'). Make sure the backend is running on port 8080.')
  }
  return response.status===204?null:response.json()
}
export const api={
  get:(p,params,signal)=>request(p+query(params),{signal}),
  save:(p,data,id)=>request(p+(id?'/'+id:''),{method:id?'PUT':'POST',body:data}),
  remove:(p,id)=>request(p+'/'+id,{method:'DELETE'})
}
export async function transactionsPage(filters,page,size,search,signal) {
  if(!search.trim()) return api.get('/transactions',{...filters,page,size},signal)
  // Backend does not expose text search. Retrieve all server-filtered pages in batches,
  // then search and paginate the matches locally, rather than searching only one page.
  const first=await api.get('/transactions',{...filters,page:0,size:200},signal)
  const all=[...first.items]
  for(let i=1;i<first.totalPages;i+=4) {
    const indices=Array.from({length:Math.min(4,first.totalPages-i)},(_,j)=>i+j)
    const pages=await Promise.all(indices.map(p=>api.get('/transactions',{...filters,page:p,size:200},signal)))
    pages.forEach(p=>all.push(...p.items))
  }
  const items=searchTransactions(all,search)
  return {items:items.slice(page*size,(page+1)*size),page,size,totalElements:items.length,totalPages:Math.ceil(items.length/size)}
}

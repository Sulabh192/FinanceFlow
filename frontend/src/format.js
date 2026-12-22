export const money = n => new Intl.NumberFormat('en-US', {style:'currency',currency:'USD'}).format(Number(n ?? 0))
export const wholeMoney = n => new Intl.NumberFormat('en-US', {style:'currency',currency:'USD',maximumFractionDigits:0}).format(Number(n ?? 0))
export const percent = v => new Intl.NumberFormat('en-US', {maximumFractionDigits:1}).format(Number(v ?? 0)) + '%'
const pad = x => String(x).padStart(2,'0')
export const localDate = (date = new Date()) => date.getFullYear() + '-' + pad(date.getMonth()+1) + '-' + pad(date.getDate())
export const currentMonth = () => localDate().slice(0,7)
export function shiftMonth(month, offset) {
  const [y,m] = month.split('-').map(Number)
  return localDate(new Date(y,m-1+offset,1)).slice(0,7)
}
export function monthBounds(month, today=localDate()) {
  const [y,m] = month.split('-').map(Number)
  const end = localDate(new Date(y,m,0))
  return {from:month+'-01', to:month===today.slice(0,7)?today:end}
}
export const monthLabel = (m, short=false) => new Date(m+'-01T12:00:00').toLocaleDateString('en-US',{month:short?'short':'long',...(short?{}:{year:'numeric'})})
export const dateLabel = d => new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
export const categoryColors = ['#138677','#5274cf','#f0b35e','#9673c6','#54aca1','#e67b78','#7594a5','#c2a46e','#a4b2ac']
export function categorySegments(items) {
  const total=items.reduce((s,x)=>s+Number(x.amount),0)
  let offset=0
  return items.map((x,i)=>{
    const start=offset
    offset+=total?Number(x.amount)/total*100:0
    return {...x,color:categoryColors[i%categoryColors.length],start,end:offset}
  })
}
export function searchTransactions(items, query) {
  const q=query.trim().toLocaleLowerCase()
  return items.filter(t=>[t.description,t.categoryName,t.accountName,t.date,t.direction].some(x=>String(x??'').toLocaleLowerCase().includes(q)))
}

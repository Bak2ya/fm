for(const key of ['localStorage','sessionStorage']){
 const map=new Map()
 Object.defineProperty(window,key,{value:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),clear:()=>map.clear(),key:i=>[...map.keys()][i],get length(){return map.size}}})
}
const db=window.indexedDB
const id='academy-tour-'+crypto.randomUUID()
const names=new Set()
Object.defineProperty(window,'indexedDB',{value:{open:(name,...args)=>{names.add(id+name);return db.open(id+name,...args)},deleteDatabase:name=>db.deleteDatabase(id+name)}})
addEventListener('pagehide',()=>names.forEach(n=>db.deleteDatabase(n)))

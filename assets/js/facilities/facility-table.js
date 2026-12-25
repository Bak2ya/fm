/* Read local ledgers without running formulas, macros or external relationships. */
(function(){
'use strict';
const assert=(ok,m)=>{if(!ok)throw Error(m)};
const labels={roomCode:'호실코드',name:'호실명',shortName:'호실약칭',usage:'호실용도',facilityClass:'시설구분',department:'관리부서',teachingDepartment:'수업사용부서',capacity:'수용인원',areaPyeong:'면적(평)',areaM2:'면적(㎡)',inUse:'사용유무'};
const norm=s=>String(s??'').normalize('NFKC').replace(/\s/g,'').toLowerCase();
const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
function csv(text){
 const rows=[];let row=[],quoted=false,value='';
 const separator=text.split(/\r?\n/)[0].includes('\t')?'\t':',';
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n';
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){value+='"';i++}
   else quoted=!quoted;
  }else if(!quoted&&(c===separator||c==='\n'||c==='\r')){
   row.push(value.trim());value='';assert(row.length<=256,'열이 너무 많습니다.');
   if(c!==separator){if(row.some(Boolean))rows.push(row);row=[];if(c==='\r'&&text[i+1]==='\n')i++}
  }else value+=c;
  assert(rows.length<=100001,'한 번에 100,001행까지 읽습니다.');
 }
 assert(!quoted,'CSV 따옴표가 닫히지 않았습니다.');return rows;
}
function archive(bytes){
 const v=new DataView(bytes.buffer),u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 let end=bytes.length-22;
 while(end>=0&&u32(end)!==0x06054b50)end--;
 assert(end>=0&&u16(end+10)<=2048,'Excel 파일 형식을 확인하세요.');
 const entries=new Map();let i=u32(end+16),total=0;
 for(let k=0;k<u16(end+10);k++){
  assert(u32(i)===0x02014b50&&!(u16(i+8)&1),'암호화되거나 손상된 Excel 파일입니다.');
  const name=decode(bytes.subarray(i+46,i+46+u16(i+28)));
  assert(!entries.has(name),'중복된 Excel 파일 항목입니다.');
  entries.set(name,{method:u16(i+10),length:u32(i+20),size:u32(i+24),at:u32(i+42),crc:u32(i+16)});
  i+=46+u16(i+28)+u16(i+30)+u16(i+32);
 }
 return async name=>{
  const item=entries.get(name);if(!item)return null;
  const {method,length,size,at,crc}=item;
  assert([0,8].includes(method)&&u32(at)===0x04034b50&&(total+=size)<=64*1024*1024,'Excel 압축 형식 또는 크기를 확인하세요.');
  const start=at+30+u16(at+26)+u16(at+28),raw=bytes.subarray(start,start+length);
  let stream=new Blob([raw]).stream();
  if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
  const reader=stream.getReader(),out=new Uint8Array(size);let n=0,hash=-1;
  for(;;){
   const {value,done}=await reader.read();if(done)break;
   if(n+value.length>size){await reader.cancel();throw Error('압축 크기 오류')}
   out.set(value,n);n+=value.length;
   for(const b of value){hash^=b;for(let j=0;j<8;j++)hash=hash&1?(hash>>>1)^0xedb88320:hash>>>1}
  }
  assert(n===size&&((~hash)>>>0)===crc,'손상된 Excel 파일입니다.');
  const src=decode(out);assert(!/<!DOCTYPE/i.test(src),'지원하지 않는 XML입니다.');
  const xml=new DOMParser().parseFromString(src,'application/xml');assert(!xml.querySelector('parsererror'),'Excel 내용 오류');return xml;
 };
}
const nodes=(x,k)=>Array.from(x?.getElementsByTagNameNS('*',k)||[]);
async function read(file){
 assert(file?.size>0&&file.size<=8*1024*1024,'8 MB 이하 파일을 선택하세요.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(/\.(csv|tsv)$/i.test(file.name))return [{name:'표',rows:csv(decode(bytes))}];
 assert(/\.xlsx$/i.test(file.name),'XLSX 또는 UTF-8 CSV를 선택하세요.');
 const xml=archive(bytes),work=await xml('xl/workbook.xml'),rels=nodes(await xml('xl/_rels/workbook.xml.rels'),'Relationship');
 const strings=nodes(await xml('xl/sharedStrings.xml'),'si').map(s=>nodes(s,'t').map(t=>t.textContent).join(''));
 const result=[];
 for(const sheet of nodes(work,'sheet')){
  if(['hidden','veryHidden'].includes(sheet.getAttribute('state')))continue;
  const id=sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
  const target=rels.find(r=>r.getAttribute('Id')===id)?.getAttribute('Target')||'';
  assert(/^(\/xl\/)?worksheets\/sheet\d+\.xml$/.test(target),'지원하지 않는 시트입니다.');
  const source=await xml(target.startsWith('/')?target.slice(1):'xl/'+target),rows=[];
  for(const r of nodes(source,'row')){
   const row=[];
   for(const c of nodes(r,'c')){
    const ref=c.getAttribute('r'),type=c.getAttribute('t'),v=nodes(c,'v')[0]?.textContent;
    if(v==null&&type!=='inlineStr'&&!nodes(c,'f').length)continue;
    assert(!nodes(c,'f').length&&type!=='e',ref+' 수식이나 오류를 확인한 후 값만 복사해 주세요.');
    const col=[...ref.match(/^[A-Z]+/)[0]].reduce((a,b)=>a*26+b.charCodeAt(0)-64,0)-1;
    assert(col<256&&rows.length<100001,'시트는 256열, 100,001행까지 지원합니다.');
    const value=type==='s'?strings[Number(v)]:type==='inlineStr'?nodes(c,'t').map(t=>t.textContent).join(''):v;
    assert(value!=null,'공유 문자열 오류');row[col]=value.trim();
   }
   if(row.some(Boolean))rows.push(row);
  }
  if(rows.length)result.push({name:sheet.getAttribute('name'),rows});
 }
 assert(result.length,'읽을 수 있는 시트가 없습니다.');return result;
}
function parse(rows,qr=false){
 const keys=qr?{eventId:'eventId',qr:'qr',date:'date',status:'status'}:{building:'건물명',...labels};
 const required=qr?Object.keys(keys):['roomCode','name'];
 const index=rows.findIndex(r=>required.every(k=>r.some(v=>norm(v)===norm(keys[k]))));
 assert(index>=0,qr?'eventId, qr, date, status 열을 확인하세요.':'호실코드와 호실명 열을 확인하세요.');
 const lookup=new Map(Object.entries(keys).map(([k,s])=>[norm(s),k]));
 const columns=rows[index].map(v=>lookup.get(norm(v))),used=columns.filter(Boolean);
 assert(new Set(used).size===used.length,'중복된 열 이름이 있습니다.');
 let building=rows.slice(0,index).map(r=>r.filter(Boolean).join(' ')).find(v=>/^건물명\s*[:：]/.test(v))?.replace(/^건물명\s*[:：]\s*/,'')||'';
 const result=[];
 for(const row of rows.slice(index+1)){
  if(!qr){
   const line=row.filter(Boolean).join(' ');
   if(norm(line)==='건물별호실대장')continue;
   if(/^건물명\s*[:：]/.test(line)&&row.filter(Boolean).length<=2){building=line.replace(/^건물명\s*[:：]\s*/,'');continue}
   if(norm(row[columns.indexOf('roomCode')])==='호실코드'){
    assert(columns.every((key,i)=>!key||lookup.get(norm(row[i]))===key),'페이지마다 열 위치가 다릅니다. 시트를 분리하세요.');continue;
   }
   if(!row[columns.indexOf('roomCode')]&&!row[columns.indexOf('name')]&&row.some(v=>/^logo\d+\.bmp$/i.test(v)))continue;
  }
  const patch={};
  columns.forEach((key,i)=>{
   if(!key||!row[i])return;
   let v=row[i];
   if(['areaM2','areaPyeong','capacity'].includes(key)){
    assert(/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(v),keys[key]+' 숫자를 확인하세요.');
    v=Number(v.replaceAll(',',''));assert(Number.isFinite(v)&&(key!=='capacity'||Number.isSafeInteger(v)),'면적과 인원을 확인하세요.');
   }
   if(key==='inUse'){assert(/^[YN]$/i.test(v),'사용유무는 Y 또는 N으로 입력하세요.');v=v.toUpperCase()==='Y'}
   patch[key]=v;
  });
  if(!Object.keys(patch).length)continue;
  if(qr){result.push(patch);continue}
  assert(patch.roomCode&&patch.name,'코드나 이름이 비어 있습니다. 합계 행은 제외하세요.');
  const where=patch.building||building;delete patch.building;
  result.push({building:where,patch});
 }
 assert(result.length,'반영할 행이 없습니다.');return result;
}
// Workbook with explicit inline strings. A management code is always text.
// ZIP32 headers use UTF-8 filenames, known sizes and no data descriptors.
async function workbook(rows,other=[]){
 const encode=s=>new TextEncoder().encode(s);
 const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/_x[\da-f]{4}_/gi,m=>'_x005F'+m).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const relationships=(type,target)=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>';
 const makeSheet=rows=>{
 const sheet=['<worksheet xmlns="'+main+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="12" width="21" customWidth="1"/></cols><sheetData>'];
 let batch='';
 rows.forEach((line,i)=>{
  batch+='<row r="'+(i+1)+'">'+line.map((v,j)=>{
   const addr=String.fromCharCode(65+j)+(i+1);
   return typeof v==='number'&&Number.isFinite(v)?'<c r="'+addr+'"><v>'+v+'</v></c>':'<c r="'+addr+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
  }).join('')+'</row>';
  if(i%500===499){sheet.push(batch);batch=''}
 });
 sheet.push(batch+'</sheetData><autoFilter ref="A1:'+String.fromCharCode(64+rows[0].length)+rows.length+'"/></worksheet>');
 return sheet;
 };
 const sheets=[['재물조사',rows],...other];
 const files=[
  ['[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
  ['_rels/.rels',relationships('officeDocument','xl/workbook.xml')],
  ['xl/workbook.xml','<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+sheets.map(([title],i)=>'<sheet name="'+xml(title)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
  ['xl/_rels/workbook.xml.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>'],
  ...sheets.map(([,contents],i)=>['xl/worksheets/sheet'+(i+1)+'.xml',makeSheet(contents)])
 ];
 const zip=[],directory=[],crcTable=Uint32Array.from({length:256},(_,c)=>{for(let i=0;i<8;i++)c=c&1?(c>>>1)^0xedb88320:c>>>1;return c});
 const short=n=>[n&255,(n>>>8)&255],long=n=>[...short(n),...short(n>>>16)];
 let pos=0;
 for(const [path,body] of files){
  const blob=new Blob(Array.isArray(body)?body:[body]),name=encode(path),raw=new Uint8Array(await blob.arrayBuffer());
  let crc=-1;for(const b of raw)crc=(crc>>>8)^crcTable[(crc^b)&255];
  let bytes=raw,method=0;
  if(typeof CompressionStream==='function')try{
   bytes=new Uint8Array(await new Response(blob.stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());method=8;
  }catch{/* Stored ZIP entries work in older engines. */}
  const fields=[...short(20),...short(2048),...short(method),...short(0),...short(33),...long(~crc),...long(bytes.length),...long(raw.length),...short(name.length),0,0];
  const header=Uint8Array.from([...long(0x04034b50),...fields,...name]);
  directory.push(Uint8Array.from([...long(0x02014b50),...short(20),...fields,0,0,0,0,0,0,0,0,0,0,...long(pos),...name]));
  zip.push(header,bytes);pos+=header.length+bytes.length;
 }
 const count=short(files.length),size=directory.reduce((n,x)=>n+x.length,0);
 return new Blob([...zip,...directory,Uint8Array.from([...long(0x06054b50),0,0,0,0,...count,...count,...long(size),...long(pos),0,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
window.FacilityTable={workbook,read,parse,csv,labels};
})();

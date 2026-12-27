/* Pieni Academy R4. The geometry and room IDs come from academy.js.
   Everything else is generated locally and discarded with this trial. */
window.makeAcademy = function makeAcademy() {
  'use strict';
  const E=teamEngine_(), R=registerEngine_();
  const dayMs=86400000, kst=9*3600000;
  const today=Math.floor((Date.now()+kst)/dayMs)*dayMs;
  const date=d=>new Date(today+d*dayMs).toISOString().slice(0,10);
  const at=(d,h=10,m=0)=>new Date(today+d*dayMs-kst+h*3600000+m*60000).toISOString();
  const pad=(n,len=2)=>String(n).padStart(len,'0');
  const plan=academy.buildings[0].drawings;
  const roleNames={lead:'관리 책임자',owner:'시스템 관리자',electric:'전기·통신 담당자',building:'건축 담당자',machine:'기계·소방 담당자',stock:'재산관리 담당자',booking:'예약 담당자',employee:'일반 교직원',field:'현장 담당자'};
  const extras={roles:Object.keys(roleNames),roleNames,rooms:[],assets:{},checks:[],works:[],access:{},stock:{},today:date(0)};
  let trial=E.create('pa-academy-r4','Pieni Academy','owner','이해솔');
  const send=(id,m,time)=>{trial=E.command(trial,id,{...m,seq:trial.seq,key:trial.key,epoch:1},time)};
  const people=[
    ['lead','윤가온',2,E.fields,'대리'],['electric','김도윤',1,['전기','통신','재산관리']],
    ['building','정해인',1,['건축']],['machine','한유림',1,['기계','소방']],
    ['stock','임다빈',1,['재산관리']],['booking','강초원',1,['시설 예약'],'주 담당'],
    ['employee','오다솔',0],['field','손지유',0]
  ];
  const depts=['행정지원팀','교무팀','융합학부','시설팀','학생지원팀','교육지원팀','정보전산팀','연구지원팀','평생교육원'];
  const byRole={owner:'정보전산팀',lead:'시설팀',stock:'행정지원팀',employee:'교무팀',booking:'교육지원팀'};
  Object.assign(trial.users[0],{fields:[...E.fields],dept:byRole.owner,report:true});
  for(const [id,name,rank,fields=[],booking=''] of people)trial.users.push({
    id,name,rank,enabled:true,epoch:1,report:true,employee:id==='employee',dept:byRole[id]||'시설팀',fields:[...fields],booking
  });
  trial.users.find(u=>u.id==='lead').home=[...E.sections];
  const names='차선우 송여름 신바다 문솔 박사랑 노가람 홍지후 민한결 백하람 이윤슬 나현준 고다은 김희찬 류소은 장승호 이지율 이재훈 남미영 강주은 송지민 배용훈 우승현 노진솔 임정빈 이준수 고채영 한태양 오주영 양영수 장다경 신하연 유건우 김수진 한민혁 윤경희 남강현 문규민 정가을 서봄'.split(' ');
  names.forEach((name,i)=>trial.users.push({id:'user'+pad(i+1),name,rank:0,employee:true,report:true,enabled:true,epoch:1,dept:depts[i%depts.length]}));
  trial.users.push({id:'applicant',name:'구하나',rank:-1,enabled:true,epoch:1,application:{dept:'교무팀',duty:'재물조사',at:at(-1,16)}});
  trial.scheduleOpen=true; trial.modules=[...E.modules]; trial.staffOnlyManagers=true;
  const config={
    '010':[0,5,'행정 업무','office'], '016':[1,24,'이론 강의','class'], '022':[2,28,'융합 수업','class'],
    '028':[3,0,'공용 계단','stair'], '037':[1,24,'기초 강의','class'], '043':[4,6,'진로 상담','consult'],
    '049':[4,0,'안내 및 대기','lobby'], '053':[0,12,'부서 회의','meeting'], '058':[3,0,'공용 위생','rest'], '063':[3,0,'공용 통로','hall'],
    '758':[1,24,'이론 강의','class'], '764':[2,24,'전공 강의','class'], '770':[6,24,'정보화 교육','computer'], '776':[3,0,'공용 계단','stair'],
    '784':[7,6,'교육 연구','research'], '790':[7,6,'산학 연구','research'], '796':[2,24,'실험 실습','lab'], '803':[3,0,'공용 위생','rest'], '808':[3,0,'공용 통로','hall'],
    '461':[5,56,'특강 및 공개 수업','large'], '470':[8,24,'세미나','meeting'], '476':[3,0,'공용 계단','stair'],
    '484':[8,48,'행사 및 워크숍','multi'], '493':[-1,12,'공용 휴게','lounge'], '498':[5,12,'위원회 회의','meeting'],
    '503':[3,0,'공용 위생','rest'], '508':[3,0,'공용 통로','hall']
  };
  const fields={기계:'냉난방기 환기팬 급수밸브 자동문',전기:'LED조명 분전반 콘센트 센서등 비상조명',통신:'무선공유기 네트워크단자 비상벨 강의녹화기 출입통제기',건축:'출입문 창호 난간 미끄럼방지패드 차음문 방화문 칸막이',소방:'소화기 화재감지기 비상구유도등 옥내소화전',재산관리:'프로젝터 디지털안내판 전자칠판'};
  const fieldOf=kind=>Object.keys(fields).find(k=>fields[k].split(' ').includes(kind));
  const who={'기계':'machine','소방':'machine','전기':'electric','통신':'electric','건축':'building','재산관리':'stock'};
  const classroom='냉난방기 LED조명 프로젝터 무선공유기 화재감지기 소화기 출입문 콘센트';
  const installed={
    class:classroom,large:classroom+' 냉난방기 강의녹화기 비상구유도등',multi:classroom+' 냉난방기 차음문 비상조명',lab:classroom+' 환기팬 급수밸브',
    meeting:'냉난방기 LED조명 프로젝터 네트워크단자 콘센트 화재감지기 출입문',
    office:'냉난방기 LED조명 LED조명 네트워크단자 무선공유기 콘센트 출입통제기 소화기 화재감지기 창호 출입문 분전반',
    research:'냉난방기 LED조명 네트워크단자 콘센트 화재감지기 소화기 출입통제기 창호',
    computer:classroom+' 네트워크단자 분전반 출입통제기',
    consult:'냉난방기 LED조명 무선공유기 차음문 화재감지기 비상벨',
    lobby:'자동문 LED조명 디지털안내판 비상구유도등 소화기 센서등',
    lounge:'냉난방기 LED조명 콘센트 화재감지기 무선공유기 창호',
    rest:'급수밸브 환기팬 센서등 칸막이 비상벨',
    hall:'LED조명 LED조명 비상조명 옥내소화전 소화기 무선공유기 비상구유도등 분전반',
    stair:'센서등 난간 미끄럼방지패드 비상구유도등 방화문 비상조명'
  };
  const makers={기계:'온결기전',전기:'햇솔전기',통신:'새길통신',건축:'도담건설',소방:'푸른소방',재산관리:'한울교육기기'};
  const checks={기계:'운전음 및 진동 확인',전기:'전원과 고정 상태 확인',소방:'외관과 점검 표기 확인',통신:'연결 상태 확인',건축:'손상과 고정 상태 확인',재산관리:'작동 상태 확인'};
  const rows=[], assets=[], rooms={},roomLabel=r=>r.floor+'층 '+r.name;
  plan.forEach((drawing,i)=>{
    rows.push({id:'pa-plan-0'+(i+1),kind:'drawing',label:'Pieni Academy · '+(i+1)+'층',plan:'PieniPlan 현재 · r1'});
    for(const o of drawing.objects.filter(x=>x.type==='space')){
      const id=o.spaceUuid,k=id.slice(-3),[deptIdx,people,usage,kind]=config[k];
      const r={id,floor:i+1,name:o.name,area:o.areaM2,dept:depts[deptIdx]||'',people,usage,kind};
      extras.rooms.push(r);rooms[k]=r;
      rows.push({kind:'room',id,label:roomLabel(r),used:true,usage,department:r.dept});
      const restricted=['office','computer','research','lab'].includes(kind), outside=['lobby','stair','hall','rest'].includes(kind);
      extras.access[id]={method:outside?'상시 개방':restricted?'교직원 출입카드':'관리 키',level:outside?'공용':restricted?'승인자 전용':'부서 관리',
        note:outside?'공용 구역':restricted?'부서 승인 후 카드 발급':'업무 종료 후 키 반납',
        code:outside?'':(restricted?'DEMO-C':'DEMO-K')+k};
      const types=installed[kind].split(' '),seen={};
      types.forEach((type,j)=>{
        const n=assets.length,field=fieldOf(type),seq=pad(j+1),key='pa-'+k+'-'+seq,qr='PA-'+k+'-'+seq;
        seen[type]=(seen[type]||0)+1;
        const title=type+(types.filter(t=>t===type).length>1?' '+pad(seen[type]):'');
        const item={id:key,kind:'asset',label:roomLabel(r)+' · '+title,category:type,status:'사용',location:id,qr};
        rows.push(item);assets.push(item);
        const latest=key==='pa-010-01'?-29:-((n*17+7)%91)-1;
        extras.assets[key]={installed:date(-1800+(n*39)%850),maker:makers[field],model:'PA-'+(10+Object.keys(fields).indexOf(field))+'-'+pad(fields[field].split(' ').indexOf(type)+1),next:date(latest+90),field};
        for(const back of [90,0])extras.checks.push({id:'check-'+key+'-'+(back?1:2),target:key,room:id,date:date(latest-back),status:'사용',note:checks[field],by:who[field]});
      });
      const labels=['실내 조명 교체','바닥 마감 보수','무선망 개선','출입문 정비','천장 마감 보수'];
      const title=kind==='stair'?'난간 및 계단 모서리 보수':kind==='rest'?'배관 및 환기 설비 정비':kind==='hall'?'복도 조명 교체':labels[Number(k)%5];
      const vendor=title.includes('조명')?makers.전기:title.includes('배관')?makers.기계:title.includes('무선')?makers.통신:makers.건축;
      extras.works.push({id:'work-'+k,room:id,title,date:date(-((Number(k)*47)%780)-52),vendor,cost:450000+(Number(k)%22)*105000,note:roomLabel(r)+' · '+title+' 완료. 시설팀 확인 후 인계.'});
      if(['class','large','multi','computer','meeting'].includes(kind))extras.works.push({id:'finish-'+k,room:id,title:'벽면 도장 및 칠판 주변 보수',date:date(-30-Number(k)%14),vendor:'다온실내건축',cost:Math.round(r.area*1.8)*10000,note:'수업 전 정리 및 마감 확인'});
    }
  });
  send('owner',{op:'add',packet:{doc:'pa-doc-r4',format:'FM-Operations-1',rows}},at(-1850));
  for(const item of trial.records)if(item.kind==='asset')item.field=extras.assets[item.id].field;
  trial.publicTargets=['037','010','770','461'].map(k=>({id:rooms[k].id,label:roomLabel(rooms[k]),token:'pa-place-'+k}));
  // A reservation handles set-up and clean-up in the same local wall-clock units as the app.
  const venues=['053','461','470','484','498'];
  for(const k of venues)send('owner',{op:'roomSetup',id:rooms[k].id,capacity:rooms[k].people,items:['조명 확인','화면 연결',rooms[k].people>30?'마이크 확인':'좌석 정돈']},at(-500));
  const objectives=[
    ['학사 일정 협의','운영위원회','학과장 간담회','재물조사 설명회','도면 검토 회의'],
    ['교직원 연수','신입생 학사 안내','전공 특강','취업 설명회','공개 발표회'],
    ['교수법 세미나','연구계획 공유회','현장실습 설명회','평생교육 특강','학과별 멘토링'],
    ['동아리 워크숍','캡스톤 작품 전시','산학 교류 행사','학생자치 총회','진로 체험 수업'],
    ['실습 평가 회의','상담 사례 연구','교육과정 검토','총무팀 업무 협의','시설 정기 회의']
  ];
  const slots=[['09:30','10:30'],['11:00','12:00'],['13:30','15:00'],['15:30','16:30'],['17:30','18:30']];
  function reserve(day,j,slot){
    const v=trial.venues[j], [start,end]=slots[slot],n=trial.bookings?.length||0;
    const m={id:'pa-book-'+pad(n+1,3),op:'booking',action:'save',rev:0,room:v.id,start:date(day)+'T'+start,end:date(day)+'T'+end,before:15,after:10,
      purpose:objectives[j][(day+15+(slot===j?0:1))%5],contact:depts[(n+j)%depts.length],
      memo:['이동식 마이크 준비','보조 의자 2개 추가','발표 자료 사전 점검','창가 쪽 블라인드 확인','행사 종료 후 좌석 원상 복구'][j],
      done:day<0&&n!==13?v.items:day===0?v.items.slice(0,(j+1)%4):[]};
    send(n%12===3?'lead':'booking',m,at(Math.min(day-4,-1),9+(n%7),n%60));
    if(n===13||n===76)send('booking',{op:'booking',id:m.id,action:'cancel',rev:1},at(Math.min(day-3,-1),17));
  }
  for(let d=-10;d<=11;d++){
    for(let j=0;j<venues.length;j++)reserve(d,j,(j+10+d*2+15)%5);
    if(d===0)reserve(d,0,3);
  }
  // Imported closed work history. Keep historical events as immutable fixtures and
  // exercise the app's actual commands to construct the recent, editable cases.
  const maintenance={
    '냉난방기':['실내기 바람이 약해요.','필터 청소 후 풍량 확인'],
    '급수밸브':['세면대 하단에 물이 고여요.','패킹 교환 후 누수 점검'],
    '환기팬':['환기할 때 소음이 커졌어요.','팬 고정 및 공회전 점검'],
    '자동문':['입구 문이 간헐적으로 멈춰요.','센서 청소 및 감도 조정'],
    'LED조명':['조명이 간헐적으로 깜박여요.','안정기 교체 후 점등 확인'],
    '센서등':['이동 시 늦게 켜져요.','센서 각도 조정 및 점등 확인'],
    '비상조명':['비상 조명 표시등이 꺼져 있어요.','표시등 교환 및 동작 확인'],
    '콘센트':['덮개가 흔들려요.','덮개 교체 후 고정 확인'],
    '분전반':['회로 명판 글씨가 희미해요.','명판 재부착 후 표기 확인'],
    '프로젝터':['화면이 흐려요.','렌즈 청소 후 초점 조정'],
    '디지털안내판':['안내 화면이 멈춰 있어요.','재생 장치 연결 및 화면 확인'],
    '네트워크단자':['단자 고정이 느슨해요.','단자 교체 및 통신 시험'],
    '무선공유기':['무선 연결이 자주 끊겨요.','채널 조정 및 통신 시험'],
    '출입통제기':['카드가 잘 읽히지 않아요.','리더기 접점 점검 후 작동 확인'],
    '비상벨':['벨 안내 문구가 벗겨졌어요.','표지 교체 및 작동 확인'],
    '창호':['창문이 잘 닫히지 않아요.','레일 청소 및 창틀 정렬'],
    '난간':['난간이 흔들려요.','고정 장치 교체 및 현장 확인'],
    '미끄럼방지패드':['가장자리가 들떠 있어요.','패드 교체 후 들뜸 점검'],
    '칸막이':['칸막이 경첩이 헐거워요.','경첩 교체 및 수평 확인'],
    '소화기':['소화기 위치 표지가 떨어졌어요.','위치 표지 재부착 및 확인'],
    '옥내소화전':['소화전 문이 잘 열리지 않아요.','함 경첩 교체 후 개폐 확인'],
    '화재감지기':['점검 식별표가 희미해요.','식별표 교체 및 담당자 확인'],
    '비상구유도등':['표시가 흐려 잘 안 보여요.','유도등 교체 및 점등 확인'],
    '강의녹화기':['녹음 음량이 작아요.','마이크 연결 및 녹화 확인']
  };
  const issue=a=>maintenance[a.category]||['문이 끝까지 닫히지 않아요.','문 경첩과 손잡이 점검 및 개폐 확인'];
  const record=id=>trial.records.find(r=>r.id===id);
  const tourTarget='pa-037-01';
  trial.jobs=[];
  for(let i=0;i<103;i++){
    const d=-422+i*4, a=i===76||i===101?record(tourTarget):assets[(i*17+11)%assets.length],field=extras.assets[a.id].field;
    const [note,result]=issue(a),by=who[field],id='pa-past-'+pad(i,3);
    const actor=i===101?'employee':'user'+pad(i%names.length+1);
    const action={at:at(d+1,15),by,date:date(d+1),status:'완료',note:result,cost:i%5?0:43000+(i%7)*12000,vendor:i%5?'':makers[field],due:'',image:''};
    trial.jobs.push({id,actor,at:at(d),target:a.id,category:field,field,place:a.label,note,status:'완료',contact:'',image:'',reply:result+' 완료',due:'',steps:[action]});
  }
  const request=(user,key,target,type,value,d,h=10,snapshot=record(target))=>send(user,{op:'request',items:[{id:key,target,type,value,revision:snapshot.rev,base:E.display(snapshot),offline:false}]},at(d,h));
  const review=(user,id,action,reason,d)=>send(user,{op:'review',ids:[{id,version:0}],action,reason},at(d,16));
  request('field','pa-maint-001','pa-010-01','일반 신고','고장',-9);
  send('machine',{op:'action',id:'pa-maint-001',version:0,status:'완료',note:'실내기 필터 청소 및 난방 운전 확인',reply:'정상 작동을 확인했습니다.',date:date(-8)},at(-8,11));
  request('field','pa-use-001',rooms['784'].id,'용도','산학 연구',-8);
  review('lead','pa-use-001','반려','연구실 B의 용도입니다.',-7);
  request('field','pa-use-002',rooms['493'].id,'배정',depts[4],-7);
  review('lead','pa-use-002','보류','새 관리 부서와 협의 중입니다.',-6);
  request('field','pa-use-003',rooms['043'].id,'용도','진로 상담',-6);
  review('lead','pa-use-003','승인','학생지원팀 확인',-5);
  const stale=record('pa-770-02');
  request('electric','pa-check-001',stale.id,'점검','사용',-5);
  request('field','pa-check-002',stale.id,'상태','점검 필요',-4,10,stale);
  // The guide can select the first classroom unit without inheriting an open job.
  const active=['010-01','016-03','764-02','770-04','461-06','493-03','758-07','058-01','049-01','498-02','476-02','790-01','470-03','503-02','808-05','037-07','043-02','796-08','063-07','484-04'];
  active.forEach((key,i)=>{
    const a=record('pa-'+key), day=-8+Math.floor(i/3), id='pa-open-'+pad(i+1),[note]=issue(a);
    if(i===0||i===2||i===14) {
      const status=i===0?'수리 중':'점검 필요';
      request(who[a.field],id,a.id,'점검',status,day);
      extras.checks.push({id:'check-'+id,target:a.id,room:a.location,date:date(day),status,note,by:who[a.field]});
      extras.assets[a.id].next=date(i===14?-1:i+1);
    }else if(i===16||i===17) request('field',id,a.id,'일반 신고','고장',day);
    else send(i===19?'employee':'user'+pad((i*3)%names.length+1),{op:'incident',id,target:a.id,category:a.field,note},at(day,10+i%4));
    if(i%3!==1&&i<16){
      const held=i%3===2;
      send(who[a.field],{op:'action',id,version:0,status:held?'보류':'진행 중',
        note:held?'교체 부품 입고 후 재방문 예정':'현장 확인 후 부서와 작업 시간 조율 중',date:date(day+1),due:date(i%7-1),
        reply:held?'부품 수급 일정을 확인 중입니다.':'담당자가 현장 상태를 확인했습니다.'},at(day+1,13));
    }
  });
  request('field','pa-replace-01','pa-016-03','교체','단초점 프로젝터',-2);
  request('field','pa-usage-04',rooms['498'].id,'용도','화상회의 전용',-2);
  request('field','pa-map-change','pa-plan-02','도면','2층 실습실 출입문 위치 확인',-1);
  request('field','pa-check-003','pa-790-02','점검','사용',-1);
  request('field','pa-remove-01','pa-484-03','폐기','폐기',-1);
  extras.checks.sort((a,b)=>b.date.localeCompare(a.date));extras.works.sort((a,b)=>b.date.localeCompare(a.date));
  // The inventory ledger and the operating asset registry are distinct.
  const ledger=[],stockTypes={
    office:'업무용책상:5 사무용의자:5 데스크톱:5 모니터:8 서랍장:5 복합기:1 문서세단기:1 회의의자:4 회의탁자:1 문서보관함:3',
    class:'수강용책상:* 수강용의자:* 교탁:1 강의용PC:1 모니터:1 이동칠판:1 무선마이크:2',
    large:'수강용책상:* 수강용의자:* 전자교탁:1 강의용PC:1 모니터:2 이동칠판:1 무선마이크:4 강연대:1',
    multi:'접이식테이블:24 접이식의자:* 보면대:8 포디엄:1 무선마이크:4 이동식스피커:2 운반카트:3',
    meeting:'회의의자:* 회의용테이블:4 이동칠판:1 미니PC:1 화상카메라:1 모니터:1 회의마이크:4',
    consult:'상담책상:3 사무용의자:3 방문의자:6 데스크톱:3 모니터:3 수납장:3 대기소파:1',
    computer:'컴퓨터책상:25 사무용의자:25 데스크톱:25 모니터:25 키보드:25 마우스:25 교탁:1 프린터:2',
    lab:'실습대:12 실습용의자:* 노트북:12 이동식선반:4 공구함:6 디지털멀티미터:6 측정기:4',
    research:'연구용책상:* 사무용의자:* 데스크톱:* 모니터:8 스캐너:1 프린터:1 서가:4 실험기록장:2',
    rest:'청소도구함:1 건조기:2 분리수거함:2',
    stair:'비상용품함:1 피난유도안내판:2',
    hall:'장우산보관대:1 게시판:3 안내거치대:2 분리수거함:2',
    lobby:'안내데스크:1 방문의자:3 무인안내기:1 안내거치대:2 우산포장기:1 대기소파:2',
    lounge:'원탁:3 휴게의자:* 대기소파:2 정수기:1 재활용수거함:1'
  };
  const price=name=>/모니터/.test(name)?224000:/키보드|마우스/.test(name)?23000:/PC|데스크톱|노트북|무인안내기|복합기/.test(name)?1180000:/의자/.test(name)?84000:/책상|탁자|테이블/.test(name)?145000:178000;
  for(const r of extras.rooms){
    for(const group of stockTypes[r.kind].split(' ')){
      const [name,qty]=group.split(':');
      for(let i=0;i<(qty==='*'?r.people:Number(qty));i++){
        const code='PA-'+pad(ledger.length+1,4);
        const count=/마우스|키보드/.test(name)&&i===0?5:1;
        if(count===5)i+=4;
        ledger.push({code,name,qty:count,building:'Pieni Academy',room:roomLabel(r),dept:r.dept||depts[4]});
        extras.stock[code]={room:r.id,year:Number(date(-490-ledger.length%6*240).slice(0,4)),price:price(name)*count};
      }
    }
  }
  const previous='pa-round-old',activeRound='pa-round-now';
  // Build 40 registers and validates rounds. Historical observations are preloaded
  // in the same shape as a completed synchronization to avoid replaying phones.
  function round(id,title,start,end){
    return R.change([],trial.users[0],{round:id,action:'create',title,start:date(start),end:date(end),rows:ledger},at(start-1))[0];
  }
  const old=round(previous,'정기 재물조사 · 이전 회차',-380,-340);
  const current=round(activeRound,'정기 재물조사 · 진행 회차',-15,21);
  function include(r,uid,dept,isLead,begin,state='승인'){
    const m={id:uid,name:trial.users.find(u=>u.id===uid).name,dept,state,at:at(begin,9)};
    if(state==='승인')Object.assign(m,{lead:isLead,by:'owner',updated:at(begin,11)});
    r.members.push(m);return m;
  }
  const otherRoom=x=>x.room==='1층 행정실'?'1층 회의실':'1층 행정실';
  const event=(r,x,id,d)=>({id:r.id+'-'+x.code,actor:id,at:at(d,13),observed:at(d,12),dept:x.dept,code:x.code,building:x.building,room:x.room,count:x.qty});
  depts.forEach((dept,i)=>{
    const past=include(old,'lead',dept,true,-379);
    const lead=include(current,'lead',dept,true,-14);
    const assistant=({1:'employee',3:'field'})[i];
    if(assistant)include(current,assistant,dept,false,-14).lastSync=at(-6,13);
    const closed=i>=7;
    const rows=ledger.filter(x=>x.dept===dept);
    rows.forEach((item,n)=>{
      old.scans.push(event(old,item,'lead',-359));
      const approved=assistant&&n%3===2?assistant:'lead';
      // One unscanned desk in classroom 103 is reserved for the two-role walkthrough.
      const skip=item.code==='PA-0158'||(item.code!=='PA-0160'&&n%10>=6);
      if(!closed&&skip&&item.qty===1)return;
      const scan=event(current,item,approved,-6);
      if(!closed&&item.qty>1)scan.count=item.qty-1;
      if(!closed&&n%41===1)scan.room=otherRoom(item);
      current.scans.push(scan);
      if(!closed&&n===2){
        current.scans.push({...scan,id:scan.id+'-b',at:at(-5,15),observed:at(-5,14),room:otherRoom(item)});
      }
    });
    Object.assign(past,{lastSync:at(-359,13),finished:at(-358,16)});
    old.submissions.push({dept,at:at(-357),by:'lead'});
    lead.lastSync=at(-5,15);
    if(closed){
      lead.finished=at(-4);current.submissions.push({dept,at:at(-3),by:'lead'});
    }
  });
  old.version=depts.length*5+2;old.closed=at(-342);
  include(current,'stock',depts[6],false,-2,'대기');
  for(const d of depts)if(![depts[6],depts[7],depts[8]].includes(d)){
    const reviewer=include(current,'stock',d,false,-12);
    reviewer.finished=at(-3,9);
  }
  for(const d of [depts[7],depts[8]])include(current,'stock',d,false,-12).finished=at(-5,18);
  
  current.assignments=[{token:'pa-returned-r4',dept:depts[2],name:'융합학부 2층',by:'owner',at:at(-7),returned:at(-3)}];
  current.scans.push({id:'pa-import-r4',actor:'파일 · 융합학부 2층',assignment:'pa-returned-r4',importedBy:'owner',at:at(-3),dept:depts[2],code:'PA-EX-091',building:'Pieni Academy',room:'2층 실습실',count:1});
  current.version=depts.length*4+38;
  trial.rounds=[current,old];
  trial.journal.push({seq:++trial.seq,at:at(-2,11),actor:'stock',action:'재물조사',detail:'apply'});
  trial.alerts.push({seq:trial.seq,to:'owner',topic:'재물조사',message:'정보전산팀 조사자 신청이 도착했어요.',target:activeRound,at:at(-2,11)});
  const byDate=(a,b)=>a.at.localeCompare(b.at)||a.seq-b.seq;
  trial.alerts.sort(byDate);
  trial.alerts.forEach(x=>{if(x.at<at(-4,0))x.read=at(-3,11)});
  return {trial,extras};
};

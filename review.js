// Review uses original question IDs. Never write attempts to the scored history.
const pinTags = [
  ["正規表現の先頭・末尾（t049）",/^t049$/],
  ["正規表現", /正規表現|preg_match|\\[Az]/i],
  ["iframe・CSP", /iframe|frame-ancestors|frame-src|\bCSP\b|Content-Security-Policy/i],
  ["CORS", /CORS|プリフライト|Access-Control-|XMLHttpRequest/i],
  ["Cookie", /cookie|クッキー|SameSite|HttpOnly/i],
  ["セッション", /セッション|session_id/i],
  ["HTTPヘッダー", /ヘッダ|HSTS|Content-Disposition|Content-Type|Cache-Control/i],
  ["XSS", /XSS|クロスサイトスクリプティング/i],
  ["認証", /認証|パスワード|ログイン/],
  ["SQL", /SQL|プレースホルダ/i]
];
let pinScope="exam", pinKind="open", pinTag=-1, pinText="", pinItems=[];
function pinExam(){
  pinScope=s.course+"-"+scoresOf(s.course).length;
  pinKind="miss"; pinTag=-1; pinText="";
  if(s.pin) delete s.pin.run;
  go(4);
}
function pinData(id){
  const [type,i,j]=id.split(":").map(Number);
  if(type){
    const [t,q,options,why]=M[i];
    return {t,q,options,why,answer:0};
  }
  const item=B[i][3][j];
  return {t:i,q:B[i][2]+"\n"+item.slice(1),options:["○","×"],
    answer:item[0]=="+"?0:1,why:detail[i].questions[j].why||B[i][4]};
}
function pinView(){
  s.pin??={results:{}};
  if(s.pin.run) return pinPlay(s.pin.run);
  const groups=new Map([["exam","四択模試すべて"],["drill","○×ドリル"],["all","すべての履歴"]]);
  const byId=new Map();
  for(const [time,d,type,i,j,a,flag,n] of [...s.coach.log].reverse()){
    const group=type?M[i][4]+"-"+n:"drill";
    if(type&&!groups.has(group)) groups.set(group,titleOf(M[i][4])+"（"+n+"周目） "+dateOf(d));
    if(pinScope!="all"&&pinScope!=group&&!(type&&pinScope=="exam")) continue;
    const id=type?"1:"+i:"0:"+i+":"+j;
    if(byId.has(id)) continue;
    const data=pinData(id);
    const miss=type?a!==0:B[i][3][j][0]!==a;
    const result=s.pin.results[id];
    const done=result?.time>=time && result.ok;
    const label=type?titleOf(M[i][4])+" Q"+(j+1):"○× "+dateOf(d);
    const topic=window.bank.topicIds[data.t];
    const body=[data.q,...data.options].join(" ");
    byId.set(id,{id,label,topic,miss,flag,done,data,body,
      search:[label,topic,B[data.t][1],body,data.why].join(" ").toLowerCase()});
  }
  pinItems=[...byId.values()].filter(x=>({
    open:(x.miss||x.flag)&&!x.done, miss:x.miss||x.flag, wrong:x.miss,
    flag:x.flag, done:x.done, all:true
  })[pinKind]);
  const select=(label,items,value,action)=>'<select aria-label="'+label+'" onchange="'+action+';render()">'+
    [...items].map(([v,l])=>'<option value="'+v+'" '+(value==v?'selected':'')+'>'+esc(l)+'</option>').join("")+'</select>';
  const tags=[["全分野",/./],...pinTags].map(([name,re],i)=>{
    const count=pinItems.filter(x=>re.test(i===1?x.topic:x.body)).length;
    return count||i-1===pinTag||!i?btn(name+" "+count,"pinTag="+(i-1)+";render()",pinTag===i-1?"primary":""):"";
  }).join("");
  const html='<div class="pin"><h1>苦手を復習</h1><p>解いた問題をそのまま再出題します。復習の成績は模試・ドリルと別に保存します。</p><div class="card"><div class="pinbar">'+
    select("出題元",groups,pinScope,"pinScope=this.value;pinTag=-1")+
    select("対象",Object.entries({open:"未解決の誤答・迷い",miss:"誤答・迷い（復習済み含む）",wrong:"誤答だけ",flag:"迷った問題",done:"復習で正解",all:"解いた全問"}),pinKind,"pinKind=this.value;pinTag=-1")+
    '</div><div class="pinbar">'+tags+'</div><input id="pinSearchBox" type="search" placeholder="問題・選択肢・解説を検索（例：frame-src、t049）" aria-label="問題を検索" oninput="pinText=this.value;pinList()">'+
    '<p>分野は問題文・選択肢から判定します。重複する問題は範囲内の最新回答で集計します。</p><div id="pinMatches"></div></div></div>';
  queueMicrotask(()=>{if($("pinSearchBox")){$("pinSearchBox").value=pinText;pinList()}});
  return html;
}
function pinList(){
  const terms=pinText.toLowerCase().trim().split(/\s+/);
  const list=pinItems.map((x,i)=>{
    if((pinTag>=0&&!pinTags[pinTag][1].test(pinTag===0?x.topic:x.body))||!terms.every(t=>x.search.includes(t))) return "";
    return '<label class="pinrow"><input type="checkbox" checked value="'+i+'" onchange="pinCount()"><span><small>'+
      esc(x.label+"　"+x.topic+"　"+(x.miss?"誤答":"正解")+(x.flag?"・迷い":"")+(x.done?"　復習済み":""))+
      '</small><br>'+esc(x.data.q)+'</span></label>';
  }).join("");
  $("pinMatches").innerHTML=list?'<div class="pinbar">'+btn("","pinStart()","primary pinStart")+
    btn("全選択","pinCheck(true)")+btn("全解除","pinCheck(false)")+'</div>'+list:
    '<p>該当する問題はありません。</p>'+btn("条件をリセットして全履歴を見る","pinScope='all';pinKind='all';pinText='';pinTag=-1;render()");
  if(list) pinCount();
}
function pinChecked(){return [...document.querySelectorAll(".pinrow input:checked")]}
function pinCount(){
  const b=document.querySelector(".pinStart"),n=pinChecked().length;
  b.textContent=n+"問を解く"; b.disabled=!n;
}
function pinCheck(on){
  document.querySelectorAll(".pinrow input").forEach(c=>c.checked=on);pinCount();
}
function pinStart(items){
  items??=pinChecked().map(c=>pinItems[c.value]);
  s.pin.run={p:0,items:items.map(({id,label})=>({id,label,
    order:id.startsWith("1:")?shuffle(pinData(id).options.map((_,i)=>i)):[0,1]}))};
  go(4);
}
function pinAnswer(i){
  const r=s.pin.run,x=r.items[r.p];
  if(x.a!=null)return;
  x.a=i; x.ok=i===pinData(x.id).answer;
  const old=s.pin.results[x.id];
  s.pin.results[x.id]={ok:x.ok,time:Date.now(),attempts:(old?.attempts||0)+1};
  render();
}
function pinPlay(r){
  const back=btn("一覧に戻る","delete s.pin.run;go(4)","link");
  const x=r.items[r.p],n=r.items.length;
  if(!x){
    const missed=r.items.filter(y=>!y.ok);
    return '<h1>復習結果</h1><div class="card"><h2>'+ (n-missed.length)+' / '+n+' 問正解</h2>'+
      (missed.length?btn("間違えた"+missed.length+"問をもう一度","pinStart(s.pin.run.items.filter(y=>!y.ok))","primary wide"):"全問正解です。")+
      btn("同じ問題をもう一度","pinStart(s.pin.run.items)","wide")+back+'</div>';
  }
  const {q,options,why,answer}=pinData(x.id),answered=x.a!=null;
  return row("<h1>復習 "+(r.p+1)+" / "+n+"</h1>",back)+track(r.p+Number(answered),n)+
    '<div class="card"><small>'+esc(x.label)+'</small><h2 class="pinQ">'+esc(q)+'</h2>'+
    x.order.map((i,k)=>btn((options.length>2?"ABCD"[k]+"　":"")+esc(options[i])+
      (answered?(i===answer?"　✓ 正解":i===x.a?"　× 選択":""):""),"pinAnswer("+i+")",
      "choice"+(answered?(i===answer?" pinOK":i===x.a?" bad":""):""),answered)).join("")+
    (answered?'<div class="feedback pinQ '+(x.ok?"":"bad")+'"><b>'+(x.ok?"正解":"不正解")+
      '</b><br>'+esc(why)+'</div>'+btn(r.p+1===n?"結果を見る":"次の問題","s.pin.run.p++;go(4)","primary wide"):"")+'</div>';
}

// Keep the regular exam engine and its scoring. Practice has its own calendar.
const finalNames=["朝　四択の解き直し","午前　四択模試","午後　苦手テーマの○×","夜　今日の解き直し"];
const finalHints=["復習日を迎えた問題と、過去の誤答・迷いを優先します。","40問を解いてからまとめて採点します。","模試で落としたテーマを中心に、異なる聞き方で確認します。","誤答、迷い、再確認の順で出題します。"];
const finalDay=()=>s.finals?.current;
const finalId=([,,type,i,j])=>type?"1:"+i:"0:"+i+":"+j;
const finalWrong=([,,type,i,j,a])=>type?a!==0:B[i][3][j][0]!==a;
const finalState=()=>s.finals??={memory:{},days:[],history:[]};
function finalTopics(){
  const weight=B.map((b,i)=>s.t[i].weak?3:0);
  for(const e of s.coach.log){
    const t=e[2]?M[e[3]][0]:e[3];
    if(finalWrong(e)||e[6])weight[t]+=(e[2]?4:1)*(day()-e[1]<=3?2:1);
  }
  for(const [id,v] of Object.entries(finalState().memory))
    if(v.wins<3)weight[pinData(id).t]+=2;
  return weight;
}
function finalRemember(id,ok,flag){
  const mem=finalState().memory,d=day();
  const v=mem[id]??={wins:0};
  if(!ok||flag){v.wins=0;v.next=d+1;v.failed=d}
  else if(v.lastWin!==d && (v.wins===0||v.next<=d)){
    v.wins=Math.min(3,v.wins+1);
    v.next=v.wins===3?null:d+(v.wins===1?1:2);
    v.lastWin=d;
  }
  v.last=d;
}
function finalOptions(){
  const courses=s.dailyScores.map((_,i)=>'daily'+(i+1));
  const fresh=courses.filter(c=>!scoresOf(c).length);
  const partial=courses.find(c=>s.sessions[c]&&!s.sessions[c].end);
  const next=fresh.find(c=>s.sessions[c])||fresh[0]||partial||
    courses.sort((a,b)=>scoresOf(a).length-scoresOf(b).length||scoresOf(a).at(-1)-scoresOf(b).at(-1))[0];
  const recent=[...s.coach.log].reverse().find(e=>e[1]===day()&&e[2]&&M[e[3]][4].startsWith("daily"));
  return {next,recent:recent?M[recent[3]][4]:null};
}
function finalLabel(c){
  return titleOf(c)+(s.sessions[c]&&!s.sessions[c].end?"（続き）":scoresOf(c).length?"（再挑戦）":"（初見）");
}
function finalInit(useRecent){
  const f=finalState(),prev=f.current;
  if(prev&&prev.date===day())return;
  if(prev)f.days.push({date:dateOf(prev.date),course:prev.course,progress:prev.parts.map(p=>p?.items.filter(x=>x.a!=null).length||0),score:prev.parts[1]?.score});
  const {next,recent}=finalOptions();
  f.current={date:day(),course:useRecent&&recent||next,parts:[],active:null};
  if(useRecent&&recent)finalCapture(recent);
  go(5);
}
function finalCapture(c){
  const p=finalDay(),num=scoresOf(c).length;
  const log=s.coach.log.filter(e=>e[2]&&M[e[3]][4]===c&&e[7]===num).slice(-40);
  if(log.length!==40)return;
  const items=log.map(e=>({id:finalId(e),a:e[5],ok:!finalWrong(e),flag:!!e[6],label:titleOf(c)+" Q"+(e[4]+1)}));
  p.course=c;
  p.parts[1]={items,score:scoresOf(c).at(-1),done:true,attempt:num};
  for(const x of items)if(!x.ok||x.flag||finalState().memory[x.id])finalRemember(x.id,x.ok,x.flag);
}
function finalGraded(){
  const p=finalDay();
  if(!p||p.parts[1]||s.course!==p.course)return;
  finalCapture(s.course);
}
function finalPool(step){
  const p=finalDay(),mem=finalState().memory,weights=finalTopics(),pool=new Map();
  const add=(id,label,rank)=>{
    const old=pool.get(id);
    if(!old||old.rank<rank)pool.set(id,{id,label,rank});
  };
  if(step===3){
    for(const e of s.coach.log){
      if(e[1]===day()&&(finalWrong(e)||e[6]))add(finalId(e),e[2]?titleOf(M[e[3]][4])+" Q"+(e[4]+1):"今日の○×",finalWrong(e)?5:3);
    }
    for(const part of p.parts.slice(0,3))
      for(const x of part.items)add(x.id,x.label,!x.ok?6:x.flag?4:1);
    const all=shuffle([...pool.values()]).sort((a,b)=>b.rank-a.rank);
    return finalBalanced(all,step);
  }
  for(const e of s.coach.log){
    if(e[2] !== (step===0?1:0))continue;
    const id=finalId(e),v=mem[id];
    if(v?.wins===3&&v.last>=e[1])continue;
    if(finalWrong(e)||e[6]){
      const reviewed=s.pin?.results?.[id];
      const rank=(finalWrong(e)?80:55)+Math.min(18,weights[e[2]?M[e[3]][0]:e[3]]/3);
      add(id,e[2]?titleOf(M[e[3]][4])+" Q"+(e[4]+1):"○×ドリル",
        rank+Math.max(0,8-(day()-e[1]))-(reviewed?.ok&&reviewed.time>=e[0]?15:0));
    }
  }
  for(const [id,v] of Object.entries(mem)){
    if(id.startsWith(step?"1:":"0:")||v.wins===3)continue;
    if(v.next<=day())add(id,pool.get(id)?.label||"間隔を空けた復習",200+day()-v.next+(v.wins===0?2:0));
    else pool.delete(id);
  }
  if(step===2){
    const hot=new Set(p.parts[1].items.filter(x=>!x.ok||x.flag).map(x=>pinData(x.id).t));
    for(const i of ids){
      for(let j=0;j<B[i][3].length;j++){
        const id="0:"+i+":"+j;
        if(mem[id])continue;
        const priority=finalGroup(i)<2;
        const score=Math.min(40,weights[i])+(hot.has(i)?70:0)+(B[i][0]===4?2:0)+(priority?8:0);
        if(pool.has(id)) pool.get(id).rank+= (hot.has(i)?35:0)+(priority?6:0);
        add(id,"○×ドリル",score);
      }
    }
  }
  const sorted=shuffle([...pool.values()]).sort((a,b)=>b.rank-a.rank);
  return finalBalanced(sorted,step);
}
// Quotas apply to practice only. Unused slots go to other groups except regex.
function finalGroup(t){
  const code=Number(window.bank.topicIds[t].slice(1));
  if([49,75,104].includes(code))return 5;
  const title=B[t][1];
  if(/XSS|CSRF|SQL|プレースホルダー|プリペアド|エスケープ|DOMへの/.test(title))return 0;
  if(/Cookie|セッション|認証|認可|ログイン|パスワード|ソルト|HttpOnly|クッキー|乱数/.test(title))return 1;
  if(/CORS|オリジン|HTTP|CSP|フレーム|postMessage|JSONP|Storage|Frame-Options|プリフライト/.test(title))return 2;
  if(/ファイル|ディレクトリ|インジェクション|XXE|XML|シリアライ|リダイレクト|キャッシュ|クリックジャッキング/.test(title))return 3;
  return 4;
}
function finalBalanced(items,step){
  const quota=[9,8,5,5,2,1],groups=quota.map(()=>[]);
  for(const x of items)groups[finalGroup(pinData(x.id).t)].push(x);
  if(step===3){
    // No easy questions displacing misses at night, even when a topic is weak.
    const eligible=items.filter(x=>finalGroup(pinData(x.id).t)!==5 ||
      (x===groups[5][0]&&x.rank>1));
    return eligible.slice(0,Math.min(20,Math.max(10,eligible.filter(x=>x.rank>1).length)));
  }
  const out=[],extra=[];
  groups.forEach((list,g)=>{
    const counts={},available=[],overflow=[];
    for(const x of list){
      const t=pinData(x.id).t;
      counts[t]=(counts[t]||0)+1;
      (counts[t]<=3?available:overflow).push(x);
    }
    const ordered=available.concat(overflow);
    out.push(...ordered.slice(0,quota[g]));
    if(g!==5)extra.push(...ordered.slice(quota[g]));
  });
  extra.sort((x,y)=>y.rank-x.rank);
  return shuffle(out.concat(extra.slice(0,30-out.length)));
}
function finalOpen(k){
  const p=finalDay();
  if(k===1){
    switchSet(p.course);
    if(!s.m||s.m.end)begin();
    return;
  }
  if(!p.parts[k]){
    const items=finalPool(k).map(({id,label})=>({id,label,order:id.startsWith("1:")?shuffle([0,1,2,3]):[0,1]}));
    p.parts[k]={items,pos:0,done:!items.length,score:0};
  }
  p.active=p.parts[k].done?null:k;go(5);
}
function finalAnswer(a){
  const f=finalState(),p=f.current,r=p.parts[p.active],x=r.items[r.pos];
  if(x.a!=null)return;
  x.a=a;x.ok=pinData(x.id).answer===a;
  if(x.ok)r.score++;
  finalRemember(x.id,x.ok,x.flag);
  f.history.push({date:dateOf(day()),stage:p.active,id:x.id,selected:a,correct:x.ok,unsure:!!x.flag});
  s.pin??={results:{}};
  const old=s.pin.results[x.id];
  s.pin.results[x.id]={ok:x.ok&&!x.flag,time:Date.now(),attempts:(old?.attempts||0)+1};
  render();
}
function finalAdvance(){
  const p=finalDay(),r=p.parts[p.active];
  if(r.items[r.pos].a==null)return;
  if(++r.pos===r.items.length){r.done=true;p.active=null}
  go(5);
}
function finalPlay(p){
  const k=p.active,r=p.parts[k],x=r.items[r.pos],n=r.items.length;
  const data=pinData(x.id),answered=x.a!=null;
  return row("<h1>"+finalNames[k]+"</h1>",btn("中断して一覧へ","finalDay().active=null;go(5)","link"))+
    track(r.pos+Number(answered),n)+'<div class="card"><small>'+(r.pos+1)+" / "+n+"　"+esc(x.label)+'</small><h2 class="pinQ">'+esc(data.q)+'</h2>'+
    x.order.map((i,j)=>btn((x.order.length>2?"ABCD"[j]+"　":"")+esc(data.options[i])+
       (answered?(i===data.answer?"　✓ 正解":i===x.a?"　× 選択":""):""),"finalAnswer("+i+")",
       "choice"+(answered?(i===data.answer?" pinOK":i===x.a?" bad":""):""),answered)).join("")+
    (answered?'<div class="feedback pinQ '+(x.ok?"":"bad")+'"><b>'+(x.ok?"正解":"不正解")+(x.flag?"　⚑ 迷い":"")+
    '</b><br>'+esc(data.why)+'</div>'+btn(r.pos+1===n?"このステップを完了":"次の問題","finalAdvance()","primary wide"):
    btn("⚑ "+(x.flag?"迷いを解除":"迷った"),"finalToggle()",x.flag?"primary":""))+'</div>';
}
function finalToggle(){
  const p=finalDay(),r=p.parts[p.active],x=r.items[r.pos];if(x.a==null)x.flag=!x.flag;render();
}
function finalStartCard(){
  const {next,recent}=finalOptions();
  return '<div class="card"><h2>今日のメニューを作る</h2><p>朝の復習 → 模試 → 苦手な○× → 夜の解き直し。時間帯に関係なく進められます。</p>'+
    (recent?btn("今日の"+titleOf(recent)+"を採用　"+scoresOf(recent).at(-1)+"/40","finalInit(true)","primary wide"):"")+
    btn(finalLabel(next)+"を使って開始","finalInit(false)",recent?"wide":"primary wide")+'</div>';
}
function finalView(){
  const f=finalState(),p=f.current;
  if(p?.active!=null)return (p.date<day()?'<p>前日の練習を再開しています。今日のメニューに切り替えると、前日のセットを終了します。</p>'+finalStartCard():"")+finalPlay(p);
  const left=Math.round(Date.UTC(2027,0,9)/86400000)-day();
  const head=row("<h1>本番直前</h1>","<b>"+(left>0?"1/9まであと"+left+"日":left===0?"試験当日":dateOf(day()))+"</b>");
  if(!p)return head+finalStartCard()+'<div class="card finalBox"><h2>1日の流れ</h2>'+finalNames.map((n,k)=>'<div class="item">'+row('<b>'+n+'</b>','<b>'+['最大30','40','最大30','10〜20'][k]+'問</b>')+'<p>'+finalHints[k]+'</p></div>').join('')+'</div>';
  const done=finalNames.filter((_,k)=>p.parts[k]?.done).length;
  const older=day()>p.date;
  return head+(older?'<div class="card"><b>'+dateOf(p.date)+' の記録</b><p>今日のメニューに切り替えると前回のセットを終了します。模試の途中回答と復習記録は残ります。</p></div>'+finalStartCard():"")+
    '<div class="card finalBox">'+row("<b>"+dateOf(p.date)+"　"+titleOf(p.course)+"</b>","<b>"+done+" / 4 完了</b>")+track(done,4)+
    finalNames.map((name,k)=>{
      const r=p.parts[k],finished=r?.done,ready=finalNames.slice(0,k).every((_,i)=>p.parts[i]?.done);
      const m=s.sessions[p.course],answered=k===1?(m&&!m.end?Object.keys(m.a).length:0):r?.items.filter(x=>x.a!=null).length||0;
      const total=r?.items.length??(k===1?40:k===3?"10〜20":"最大30");
      const state=finished?(total?r.score+" / "+total+" 正解":"対象なし"):answered?answered+" / "+total+" 回答":total+"問";
      return '<div class="item">'+row("<b>"+(finished?"✓ ":"")+(k+1)+"　"+name+"</b>","<small>"+state+"</small>")+
        (finished?"":"<p>"+finalHints[k]+"</p>")+
        (ready&&!finished?btn((answered?"続きから":k===1?finalLabel(p.course)+"へ":"始める"),"finalOpen("+k+")","primary wide"):"")+"</div>";
    }).join("")+(done===4?'<div class="feedback">今日のメニューは完了です。次の復習日は自動で記録しました。</div>':"")+'</div>'+
    '<div class="card"><h2>今日の誤答を確認</h2>'+finalMisses(p)+'</div>';
}
function finalMisses(p){
  const misses=new Map();
  for(const r of p.parts)if(r?.done)for(const x of r.items){
    if(!x.ok||x.flag)misses.set(x.id,x);else misses.delete(x.id);
  }
  if(!misses.size)return "完了したステップに未解決の誤答・迷いはありません。";
  return [...misses.values()].map(x=>{
    const q=pinData(x.id);
    return '<details class="item"><summary>'+esc(x.label+"　"+B[q.t][1])+'</summary><p class="pinQ">'+esc(q.q)+'</p><p>選択　'+esc(q.options[x.a])+'</p><b>正解　'+esc(q.options[q.answer])+'</b><p class="pinQ">'+esc(q.why)+'</p></details>';
  }).join("");
}
function finalExtras(){
  const p=finalDay();
  if(s.mode===1&&p?.course===s.course){
    $("play").innerHTML='<div class="finalReturn">'+btn(p.parts[1]?"本番直前に戻る　次のステップへ →":"本番直前に戻る（途中保存）","go(5)","wide primary")+'</div>'+$("play").innerHTML;
  }
  if(s.mode!==5)return;
  const mem=Object.values(finalState().memory);
  const first=s.coach.log.filter(e=>e[2]&&e[7]===1&&M[e[3]][4].startsWith("daily")&&e[4]===0).slice(-3).map(e=>scoresOf(M[e[3]][4])[0]);
  const reviews=finalState().history.filter(x=>x.date===dateOf(day())&&x.stage!==2);
  const regex=finalState().history.filter(x=>x.date===dateOf(day())&&/正規表現|preg_match/.test(pinData(x.id).q+" "+B[pinData(x.id).t][1]));
  const good=reviews.filter(x=>x.correct).length;
  $("side").innerHTML='<div class="card"><h2>反復の記録</h2>'+
    row("復習日を迎えた問題","<b>"+mem.filter(v=>v.next!=null&&v.next<=day()).length+"問</b>")+
    row("別々の3日で正解","<b>"+mem.filter(v=>v.wins===3).length+"問</b>")+
    row("今日の朝・夜の正解率","<b>"+(reviews.length?Math.round(100*good/reviews.length)+"%":"—")+"</b>")+
    row("正規表現（練習・計3問まで）","<b>"+(regex.length?regex.filter(x=>x.correct).length+" / "+regex.length:"—")+"</b>")+
    '<p>正解したら翌日、その次は2日後に復習候補に入ります。迷い・誤答は翌日から数え直します。上限を超えた分は順次出題します。</p></div>'+
    '<div class="card"><h2>初見模試の目標</h2><p>36 / 40 以上を3回連続</p><b>'+(first.length?first.join(" → "):"未受験")+'</b><p>朝・夜の復習は模試と別に集計します。正規表現の追加練習は必要なときに「復習」から選べます。</p></div>'+
    '<div class="card"><h2>出題の配分</h2><small>朝・午後の各30問の目安</small>'+
    ["XSS・CSRF・SQL","認証・認可・Cookieなど","HTTP・CORSなど","ファイル・注入対策など","その他","正規表現"].map((name,i)=>row(name,"<b>"+[9,8,5,5,2,1][i]+"問</b>")).join("")+
    '<p>候補が不足した分は他分野で補います。正規表現は朝・午後・夜それぞれ最大1問です。</p><small>第9〜16回の新規開始分は第1・3・4・5・8・9章から順に1・3・27・6・2・1問です。</small></div>';
}
function finalReport(){
  const f=s.finals;
  if(!f)return null;
  const questions={};
  for(const x of f.history){
    if(questions[x.id])continue;
    const {t,q,options,why,answer}=pinData(x.id);
    questions[x.id]={topic:window.bank.topicIds[t],question:q,choices:options,explanation:why,answer};
  }
  return {...f,questions};
}

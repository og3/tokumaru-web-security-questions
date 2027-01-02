// 問題データは loader.js で検証済み
const { topics: B, exams: M, version, layout, chapters: labels } = window.bank;
const total = B.reduce((v, b) => v + b[3].length, 0),
  bookTotal = B.reduce((v, b) => v + (b[6] == "book" ? b[3].length : 0), 0);
const examSize = (book) =>
  M.filter((m) => m[4] == (book ? "book" : "main")).length;
const detail = window.bank.detail;
const focusTopic = (i) => !!detail[i].tip;
const goal = (i) => Math.min(focusTopic(i) ? 4 : 3, B[i][3].length);
const angle = (i, j) => detail[i].questions[j]?.angle || j;
const passed = (i, t) => new Set(t.win.map((j) => angle(i, j))).size;
const countToday = (t) => (t.date === day() ? t.today : 0);
const available = (i) => countToday(s.t[i]) < 5;
const $ = (id) => document.getElementById(id),
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;"),
  icons = [
    '<path d="M3 10 12 3l9 7M5 9v11h14V9M10 20v-6h4v6"/>',
    '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M8 2h8v5H8zM8 12h8M8 16h5"/>',
    '<path d="M4 20V10m8 10V4m8 16v-7"/>',
    '<circle cx="12" cy="12" r="8"/>',
    '<path d="m5 5 14 14M19 5 5 19"/>',
    '<path d="M5 21V4c6-5 8 5 15 0v11c-7 5-9-5-15 0"/>',
    '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7"/>',
  ];
function icon(i) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
    (i == 3 || i == 4 ? 2.7 : 2) +
    '">' +
    icons[i] +
    "</svg>"
  );
}
const btn = (label, fn, cl = "", off = false) =>
    '<button class="' +
    cl +
    '" onclick="' +
    fn +
    '" ' +
    (off ? "disabled" : "") +
    ">" +
    label +
    "</button>",
  row = (a, b) => '<div class="row">' + a + b + "</div>",
  track = (x, y) =>
    '<div class="track"><i style="width:' + (100 * x) / y + '%"></i></div>',
  day = () => {
    let d = new Date();
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  },
  pick = (a) => a[Math.floor(Math.random() * a.length)],
  shuffle = (a) => {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      let j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  },
  ids = B.map((_, i) => i),
  key = "dojo:" + new URL(".", location.href).pathname + ":4";
let s;
try {
  s = JSON.parse(localStorage.getItem(key));
  // Import only records whose original question indices remain valid.
  // The previous key stays intact for the v3 application.
  if (!s) {
    const previous = JSON.parse(localStorage.getItem(key.slice(0, -1) + "3"));
    if (previous?.layout === layout) {
      s = previous;
      s.v3Scores = s.dailyScores || [];
      delete s.dailyScores;
      for (const id in s.sessions || {})
        if (id.startsWith("daily")) delete s.sessions[id];
      if (s.course?.startsWith("daily")) s.course = "daily1";
      if (s.coach?.log)
        s.coach.log = s.coach.log.filter((e) => e[2] === 0 || e[3] < 64);
    }
  }
  if (!s) s = JSON.parse(localStorage.getItem(key.slice(0, -1) + "2"));
  // Only migrate the original v1 bank. All original indices are preserved.
  if (!s && version === "4" && B.length === 121) {
    const old = JSON.parse(localStorage.getItem(key.slice(0, -1) + "1"));
    const original = JSON.stringify([
      window.bank.topicIds.slice(0, 120).map((id, i) => [id, 5, B[i][6]]),
      JSON.parse(layout)[1],
    ]);
    if (old?.layout === original) {
      s = old;
      s.layout = layout;
      s.t.forEach((t, i) => {
        if (t.counts) while (t.counts.length < B[i][3].length) t.counts.push(0);
        if (t.weak || t.win.length)
          t.tom = Math.min(t.tom ?? day() + 1, day() + 1);
        if (t.win.length) t.started = day();
        if (!t.weak) delete t.due;
      });
      for (const [, date, type, i] of s.coach?.log || []) {
        if (type === 0 && date === day()) {
          const t = s.t[i];
          t.today = countToday(t) + 1;
          t.date = date;
        }
      }
      if (s.q && !s.q.a && !available(s.q.i)) s.q = null;
    }
  }
} catch {}
if (s?.layout !== layout) s = null;
s ??= {
  layout,
  mode: 0,
  filter: 0,
  n: 0,
  combo: 0,
  t: ids.map(() => ({ seen: [], win: [], weak: false, last: -1 })),
  days: {},
  recent: [],
  round: [],
  scores: [],
};
while (s.t.length < B.length)
  s.t.push({ seen: [], win: [], weak: false, last: -1 });
s.bookScores ??= [];
s.bookMode ??= !examSize(false) && !!examSize(true);
// 履歴は数値と短い記号だけを保存し、問題文は書き出す時に結合する。
s.dailyScores ??= [];
while (s.dailyScores.length < window.bank.dailyCount) s.dailyScores.push([]);
s.sessions ??= {};
if (!s.course) {
  s.sessions[s.bookMode ? "book" : "main"] = s.m;
  s.sessions[s.bookMode ? "main" : "book"] = s.other;
  delete s.other;
  s.course = s.m && !s.m.end ? (s.bookMode ? "book" : "main") : "daily1";
}
s.m = s.sessions[s.course];
const courseNames = { main: "通常模試", book: "書籍編" };
const numberOf = (c) => Number(c.slice(5));
const titleOf = (c) => courseNames[c] || "第" + numberOf(c) + "回";
const scoresOf = (c) =>
  c === "main"
    ? s.scores
    : c === "book"
      ? s.bookScores
      : s.dailyScores[numberOf(c) - 1];
if (
  !s.lab &&
  !s.n &&
  !s.m &&
  !s.scores.length &&
  !s.bookScores.length &&
  !s.dailyScores.some((a) => a.length) &&
  !s.q
)
  s.mode = s.finals?.current && s.mode===5 ? 5 : 1;
const maxHistory = 20000;
s.coach ??= {
  since: new Date().toISOString(),
  priorDrills: s.n,
  priorExams: { main: s.scores.length, book: s.bookScores.length },
  dropped: 0,
  log: [],
};
// v5.1: exam 205 changed from raw choice 1 to 4. The engine moves
// the key to slot zero. Translate saved slots once, preserving displayed text.
if (!s.fixed205) {
  const remap = k => [1, 2, 3, 0][k] ?? k;
  const scores = scoresOf("daily4");
  for (const e of s.coach.log) {
    if (e[2] !== 1 || e[3] !== 204) continue;
    const prev = e[5];
    e[5] = remap(prev);
    e[8] = e[8].map(remap);
    e[9] = remap(e[9]);
    if (Number.isInteger(scores[e[7]-1]))
      scores[e[7]-1] += Number(e[5] === 0) - Number(prev === 0);
  }
  const m = s.sessions.daily4;
  const p = m?.order.indexOf(204) ?? -1;
  if (p >= 0) {
    m.choices[p] = m.choices[p].map(remap);
    if (m.a[p] != null) m.a[p] = remap(m.a[p]);
    if (m.first?.[p] != null) m.first[p] = remap(m.first[p]);
    if (m.end) {
      m.score = m.order.filter((_,i) => m.a[i] === 0).length;
      if (scores.length) scores[scores.length-1] = m.score;
    }
  }
  s.fixed205 = true;
}
function record(entry) {
  const c = s.coach;
  c.log.push(entry);
  if (c.log.length > maxHistory) {
    c.log.shift();
    c.dropped++;
  }
}
function choose(p, j) {
  const m = s.m;
  if (!m || m.end || m.p !== p) return;
  (m.first ??= {})[p] ??= m.a[p] ?? j;
  (m.at ??= {})[p] = Date.now();
  m.a[p] = j;
  render();
}
function dateOf(n) {
  return new Date(n * 86400000).toISOString().slice(0, 10);
}
function report() {
  const { log, ...coverage } = s.coach;
  const questions = Object.create(null);
  const topics = B.map(
    ([chapter, title, prompt, items, explanation, source, course], i) => {
      const t = s.t[i];
      const id = window.bank.topicIds[i];
      items.forEach((item, j) => {
        if (t.seen.includes(j))
          questions[id + "/" + (j + 1)] = {
            topic: id,
            prompt,
            text: item.slice(1),
            answer: item[0] == "+" ? "○" : "×",
            angle: detail[i].questions[j].angle,
            tip: detail[i].tip,
            explanation: detail[i].questions[j].why || explanation,
            attempts: t.counts?.[j] ?? null,
          };
      });
      return {
        id,
        chapter,
        title,
        course,
        source,
        total: items.length,
        seen: t.seen.length,
        weak: t.weak,
        mastered: learn(i),
        nextReview: s.t[i].tom ? dateOf(s.t[i].tom) : null,
      };
    },
  );
  const history = log.map(
    ([time, d, type, i, j, a, flag, n, order, first, at], index) => {
      const base = {
        sequence: coverage.dropped + index + 1,
        date: dateOf(d),
        unsure: !!flag,
      };
      if (type === 0) {
        const id = topics[i].id + "/" + (j + 1);
        const selected = a === "+" ? "○" : "×";
        return {
          ...base,
          mode: "drill",
          answeredAt: new Date(time).toISOString(),
          id,
          attempt: n,
          selected,
          correct: selected === questions[id].answer,
        };
      }
      const [topic, question, choices, explanation, course] = M[i];
      const id = (i >= 64 ? "v4-exam-" : "exam-") + (i + 1);
      questions[id] = {
        topic: topics[topic].id,
        course,
        question,
        choices,
        answer: choices[0],
        explanation,
      };
      return {
        ...base,
        mode: "exam",
        exam: course + "-" + n,
        gradedAt: new Date(time).toISOString(),
        lastSelectedAt: at ? new Date(at).toISOString() : null,
        position: j + 1,
        id,
        displayOrder: order.map((k) => choices[k]),
        firstSelected: choices[first] ?? null,
        selected: choices[a],
        correct: a === 0,
      };
    },
  );
  return {
    schema: "security-dojo.study.v1",
    exportedAt: new Date().toISOString(),
    bankVersion: "4",
    appVersion: 5.5,
    finals: finalReport(),
    pinpoint: s.pin?.results || {},
    training: labReport(),
    coverage,
    archivedV3Scores: s.v3Scores || [],
    notes: [
      "累計には履歴の記録開始前も含みます。履歴と合算しないでください。",
      "ドリルのattemptは同一設問の累計回答回数です。別の教材での既習経験は判定できません。",
      "模試は採点時に確定した回答のみです。dateは端末での回答日または採点日、時刻はUTCです。",
      "unsureは迷った印の有無です。未記入でも自信があったとは限りません。",
    ],
    cumulative: {
      drills: s.n,
      dailyDrills: Object.entries(s.days).map(([d, x]) => ({
        date: dateOf(+d),
        answers: x.n,
        correct: x.k,
      })),
      exams: {
        main: { total: examSize(false), scores: s.scores },
        book: { total: examSize(true), scores: s.bookScores },
        ...Object.fromEntries(
          s.dailyScores.map((scores, i) => [
            "daily" + (i + 1),
            { total: 40, scores },
          ]),
        ),
      },
    },
    topics,
    questions,
    history,
  };
}
function exportStudy() {
  const status = $("exportStatus");
  try {
    const blob = new Blob([JSON.stringify(report(), null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const link = document.createElement("a");
    link.download = "security-dojo-study-" + dateOf(day()) + ".json";
    const url = URL.createObjectURL(blob);
    link.href = url;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status.textContent =
      "保存先を確認してください。共有する場合は、このJSONだけを添付してください。";
  } catch (e) {
    status.textContent = "出力できませんでした。" + e.message;
  }
}
function exportCard() {
  const c = s.coach;
  return (
    '<div class="card"><h2>学習データの書き出し</h2><p>累計成績と、更新後の回答履歴 ' +
    c.log.length.toLocaleString("ja-JP") +
    " 件を保存します。問題文・選んだ答え・正解・迷った印を含みます。</p>" +
    btn("学習データをエクスポート（JSON）", "exportStudy()", "primary") +
    '<p><small id="exportStatus" role="status">外部への自動送信はありません。模試は採点後に記録します。' +
    (c.dropped
      ? "古い履歴 " + c.dropped + " 件は集計のみです。"
      : "履歴は直近2万件までです。") +
    "</small></p></div>"
  );
}

function save() {
  s.sessions[s.course] = s.m;
  try {
    localStorage.setItem(key, JSON.stringify({ ...s, m: undefined }));
    $("saved").textContent = "・ このブラウザに自動保存";
  } catch {
    $("saved").textContent = "・ 保存できません。開いている間のみ有効です";
  }
}
const weak = () => ids.filter((i) => s.t[i].weak),
  learn = (i) => !!s.t[i].mastered && !s.t[i].weak,
  range = () =>
    ids.filter(
      (i) =>
        available(i) &&
        (!s.filter ||
          (s.filter == 99
            ? B[i][6] == "book"
            : s.filter == -2
              ? focusTopic(i)
              : s.filter < 0
                ? s.t[i].weak
                : B[i][0] == s.filter)),
    );
// Prioritize scheduled recall, then unseen items. A narrow filter may shorten spacing.
function bestOf(items, score) {
  const scores = items.map(score),
    best = Math.max(...scores);
  return pick(items.filter((_, k) => scores[k] === best));
}
function draw() {
  const pool = range();
  if (!pool.length) return;
  const spaced = pool.filter(
    (i) => !s.recent.includes(i) && !(s.t[i].due > s.n),
  );
  const others = pool.filter((i) => i !== s.recent.at(-1));
  const i = bestOf(
    spaced.length ? spaced : others.length ? others : pool,
    (i) => {
      const t = s.t[i];
      if (t.tom <= day() && (t.weak || learn(i) || passed(i, t) >= goal(i)))
        return 50000 - t.last / (s.n + 1);
      if (t.due <= s.n) return 40000 - t.last / (s.n + 1);
      if (t.tom > day() && (learn(i) || passed(i, t) >= goal(i)))
        return -1000 - countToday(t);
      return (
        (t.seen.length < B[i][3].length ? 100 : 0) +
        (focusTopic(i) ? 5 : 0) +
        (t.tom <= day() ? 2 : 0) -
        10 * countToday(t) -
        (t.times || 0) / 100
      );
    },
  );
  const t = s.t[i],
    known = new Set(t.win.map((j) => angle(i, j)));
  const j = bestOf(
    B[i][3].map((_, k) => k),
    (k) =>
      (k !== t.prev ? 10000 : 0) +
      (angle(i, k) !== angle(i, t.prev) ? 1000 : 0) +
      (!known.has(angle(i, k)) ? 100 : 0) +
      (!t.seen.includes(k) ? 10 : 0) -
      Math.min(9, t.counts?.[k] || 0),
  );
  s.q = { i, j, retry: t.weak || t.tom <= day(), flag: false };
}
function mark(t) {
  t.weak = true;
  t.mastered = false;
  delete t.started;
  t.interval = 0;
  t.win = [];
  t.due = s.n + 3;
  t.tom = day() + 1;
}
function answer(a) {
  let q = s.q;
  if (!q || q.a || s.done) return;
  let t = s.t[q.i];
  t.today = countToday(t) + 1;
  t.date = day();
  s.n++;
  q.a = a;
  q.ok = B[q.i][3][q.j][0] == a;
  let d = (s.days[day()] ??= { n: 0, k: 0 });
  if (!d.n) s.combo = 0;
  d.n++;
  d.k += +q.ok;
  s.combo = q.ok ? s.combo + 1 : 0;
  t.times = (t.times ?? t.seen.length) + 1;
  t.counts ??= B[q.i][3].map((_, j) => +t.seen.includes(j));
  t.counts[q.j]++;
  t.last = s.n;
  t.prev = q.j;
  if (!t.seen.includes(q.j)) t.seen.push(q.j);
  s.recent = [...s.recent, q.i].slice(-3);
  if (!q.ok || q.flag) mark(t);
  else {
    t.started ??= day();
    if (!t.win.includes(q.j)) t.win.push(q.j);
    delete t.due;
    if (passed(q.i, t) >= goal(q.i) && day() > t.started) {
      if (!t.mastered || t.tom <= day()) {
        t.interval = t.mastered ? 7 : 3;
        t.tom = day() + t.interval;
      }
      t.mastered = true;
      t.weak = false;
    } else {
      t.tom = day() + 1;
      if (t.weak && passed(q.i, t) < goal(q.i)) t.due = s.n + 3;
    }
  }
  record([Date.now(), day(), 0, q.i, q.j, a, +!!q.flag, t.counts[q.j]]);
  s.round.push(q);
  render();
}
function next() {
  if (!s.q?.a) return;
  s.q = null;
  if (s.round.length == 10 || !range().length) s.done = true;
  render();
}
function filter(f) {
  s.filter = +f;
  s.q = null;
  s.done = false;
  s.round = [];
  go(0);
}
function go(m) {
  s.mode = m;
  render();
  scrollTo(0, 0);
}
function flag() {
  if (s.mode == 0 && !s.q?.a && s.q) s.q.flag = !s.q.flag;
  else if (s.mode == 1 && s.m && !s.m.end) {
    let m = s.m;
    m.flags[m.p] = !m.flags[m.p];
  }
  render();
}
function flagBtn(f) {
  return btn(
    icon(5) + (f ? "迷った・復習に追加予定" : "迷ったらチェック"),
    "flag()",
    "guess " + (f ? "on" : ""),
  );
}
const chapters = [...new Set(B.map((b) => b[0]))].sort((a, b) => a - b),
  names = chapters.map((c) => esc(labels[c] || ""));
function drill() {
  if (!s.q && !s.done) draw();
  let q = s.q,
    n = s.round.length - (q?.a ? 1 : 0),
    head = row(
      "<h1>" +
        (s.filter == 99
          ? "書籍編 ○×"
          : s.filter == -2
            ? "応用ドリル"
            : s.filter < 0
              ? "苦手テーマの○×"
              : "○×ドリル") +
        "</h1>",
      '<select aria-label="出題範囲" onchange="this.value==-3?go(4):filter(this.value)">' +
        [0, ...chapters, ...(bookTotal ? [99] : []), -2, -1, -3]
          .map(
            (c, i) =>
              '<option value="' +
              c +
              '" ' +
              (s.filter == c ? "selected" : "") +
              ">" +
              (!c
                ? "全章ランダム"
                : c == 99
                  ? "書籍編 " + bookTotal + "問"
                  : c == -2
                    ? "応用ドリル"
                    : c == -3 ? "苦手を復習（元の問題）" : c < 0
                      ? "苦手テーマの○×"
                      : "第" + c + "章　" + names[i - 1]) +
              "</option>",
          )
          .join("") +
        "</select>",
    );
  if (!q)
    return (
      head +
      '<div class="card"><h1>' +
      (s.round.length
        ? s.round.filter((q) => q.ok).length +
          " / " +
          s.round.length +
          " 問正解"
        : "この範囲の出題は終了です") +
      "</h1><p>現在の苦手テーマは " +
      weak().length +
      " 件です。</p>" +
      (!range().length
        ? "<p>対象なし、または本日の上限（各テーマ5問）です。</p>"
        : "") +
      btn(
        range().length ? "次の10問へ" : "全章に戻る",
        "filter(" + (range().length ? s.filter : 0) + ")",
        "primary wide",
        !s.filter && !range().length,
      ) +
      s.round
        .map(
          (z) =>
            '<div class="item">' +
            (z.ok ? "○ 正解" : "× 不正解") +
            (z.flag ? " ・迷った" : "") +
            "　" +
            esc(B[z.i][1]) +
            "</div>",
        )
        .join("") +
      "</div>"
    );
  let [ch, title, ctx, opts, ex] = B[q.i],
    st = opts[q.j],
    label = st[0] == "+" ? "○ 正しい" : "× 誤り";
  return (
    head +
    '<div class="card question">' +
    row(
      '<span class="counter">Q ' +
        String(n + 1).padStart(2, "0") +
        " <small>/ 10</small></span>",
      '<span class="pill">第' +
        ch +
        "章　" +
        names[chapters.indexOf(ch)] +
        (q.retry ? " ・ 復習" : "") +
        "</span>",
    ) +
    '<div class="steps">' +
    Array.from(
      { length: 10 },
      (_, i) =>
        '<i style="background:' +
        (s.round[i]
          ? s.round[i].ok
            ? "#22bd95"
            : "#f57892"
          : i == n
            ? "#7461ef"
            : "") +
        '"></i>',
    ).join("") +
    '</div><p class="scene">' +
    esc(ctx) +
    '</p><p class="claim">' +
    esc(st.slice(1)) +
    "</p>" +
    (q.a
      ? '<div role="status" class="feedback ' +
        (q.ok ? "" : "bad") +
        '"><strong>' +
        (q.ok ? "正解！" : "不正解") +
        "　答えは " +
        label +
        "</strong><p>" +
        (detail[q.i].tip
          ? "<b>覚えどころ</b>　" +
            esc(detail[q.i].tip) +
            "</p><p><b>" +
            esc(detail[q.i].questions[q.j].angle) +
            "</b>　"
          : "") +
        esc(detail[q.i].questions[q.j].why || ex) +
        "</p><small>" +
        esc(
          q.j >= 5 || window.bank.topicIds[q.i] === "t121"
            ? "追加演習"
            : B[q.i][5],
        ) +
        " ・ 本日 " +
        countToday(s.t[q.i]) +
        "/5問" +
        "</small><br>" +
        (!q.ok || q.flag ? "<b>別の問題で復習します</b>" : "") +
        "</div>" +
        btn(n == 9 ? "結果を見る →" : "次の問題へ →", "next()", "wide primary")
      : '<div class="answers">' +
        btn(icon(3) + "正しい", "answer(\' +\')".replace(" +", "+"), "yes") +
        btn(icon(4) + "誤り", "answer(\'-\')", "no") +
        "</div>" +
        flagBtn(q.flag)) +
    '</div><div class="keys"><span><b class="key">←</b> 正しい</span><span><b class="key">→</b> 誤り</span><span><b class="key">F</b> 迷った</span><span><b class="key">Enter</b> 次へ</span></div>'
  );
}
function switchSet(course) {
  s.sessions[s.course] = s.m;
  s.course = course;
  s.m = s.sessions[course];
  go(1);
}
function begin() {
  const order = shuffle(M.map((_, i) => i).filter((i) => M[i][4] === s.course && !window.bank.retired.has(i)));
  s.m = s.sessions[s.course] = {
    p: 0,
    order,
    choices: order.map(() => shuffle([0, 1, 2, 3])),
    flags: {},
    a: {},
  };
  render();
}
function menu() {
  const ids = s.dailyScores.map((_, i) => "daily" + (i + 1));
  const done = s.dailyScores.filter((a) => a.length).length;
  const next = ids.find((c) => !scoresOf(c).length);
  const options = ids
    .concat(["main", "book"])
    .map((c) => {
      const m = s.sessions[c],
        log = scoresOf(c);
      const state =
        m && !m.end
          ? "回答中 " + Object.keys(m.a).length + "問"
          : log.length
            ? "初回 " + log[0] + "/" + (c === "book" ? 24 : 40)
            : "未受験";
      return (
        '<option value="' +
        c +
        '" ' +
        (s.course === c ? "selected" : "") +
        ">" +
        titleOf(c) +
        "　" +
        state +
        "</option>"
      );
    })
    .join("");
  return (
    '<div class="examMenu">' +
    row(
      "<b>毎日模試 v5.5　" + done + " / " + ids.length + " 回完了</b>",
      next && next !== s.course
        ? btn(
            "未完了の" + titleOf(next) + "へ",
            "switchSet('" + next + "')",
            "tiny",
          )
        : "",
    ) +
    track(done, ids.length) +
    '<select aria-label="模試を選ぶ" onchange="switchSet(this.value)">' +
    options +
    "</select></div>"
  );
}
function jump(p) {
  s.m.p = p;
  render();
  scrollTo(0, 0);
}
function grade() {
  let m = s.m;
  if (m.end || Object.keys(m.a).length < m.order.length) return;
  m.end = true;
  const graded = Date.now(),
    date = day(),
    num = scoresOf(s.course).length + 1;
  m.score = 0;
  m.order.forEach((v, i) => {
    record([
      graded,
      date,
      1,
      v,
      i,
      m.a[i],
      +!!m.flags[i],
      num,
      m.choices[i],
      m.first?.[i] ?? null,
      m.at?.[i] ?? null,
    ]);
    if (m.a[i] == 0) m.score++;
    if (m.a[i] != 0 || m.flags[i]) {
      mark(s.t[M[v][0]]);
      s.t[M[v][0]].due = s.n;
    }
  });
  scoresOf(s.course).push(m.score);
  finalGraded();
  render();
  scrollTo(0, 0);
}
function exam() {
  let m = s.m,
    N = s.course === "book" ? 24 : 40,
    K = Math.ceil(N * 0.7),
    head =
      menu() +
      '<div class="card"><small>' +
      titleOf(s.course) +
      "　四択模試</small>";
  if (!N) return head + "このコースに四択問題はありません。</div>";
  if (!m)
    return (
      head +
      "<h2>全" +
      N +
      "問　・　目標 " +
      K +
      '問正解</h2><p class="space">中断しても続きから解けます。最後にまとめて採点し、誤答と迷った問題を復習に追加します。</p>' +
      btn("始める", "begin()", "primary wide") +
      "</div>"
    );
  let p = m.p,
    k = m.order[p],
    a = M[k],
    count = Object.keys(m.a).length;
  if (m.end)
    return (
      head +
      "<h1>" +
      m.score +
      " / " +
      N +
      " 問正解　" +
      (m.score >= K ? "目標達成" : "あと" + (K - m.score) + "問") +
      "</h1><p>誤答と迷った問題を先に表示しています。</p>" +
      btn("この模試の誤答・迷いを復習", "pinExam()", "wide primary") +
      btn("同じ" + N + "問に再挑戦", "begin()", "wide") +
      m.order
        .map((v, i) => [M[v], i])
        .sort(
          (x, y) =>
            +(m.a[x[1]] == 0 && !m.flags[x[1]]) -
            +(m.a[y[1]] == 0 && !m.flags[y[1]]),
        )
        .map(
          ([z, i]) =>
            '<details class="item"><summary><span class="' +
            (m.a[i] ? "red" : "green") +
            '">Q' +
            (i + 1) +
            (m.a[i] ? " ×" : " ○") +
            (m.flags[i] ? " ⚑" : "") +
            "</span> " +
            esc(z[1]) +
            "</summary>" +
            m.choices[i]
              .map(
                (k, n) =>
                  '<div class="reviewOption ' +
                  (k === 0 ? "good" : k === m.a[i] ? "miss" : "") +
                  '">' +
                  "ABCD"[n] +
                  "　" +
                  esc(z[2][k]) +
                  (k === 0 ? "　✓ 正解" : "") +
                  (k === m.a[i] ? "　選択" : "") +
                  "</div>",
              )
              .join("") +
            "<p>" +
            esc(z[3]).replaceAll("\n", "<br>") +
            "</p><small>" +
            (courseNames[z[4]]
              ? esc(B[z[0]][5])
              : "第" + B[z[0]][0] + "章　" + esc(B[z[0]][1])) +
            "</small></details>",
        )
        .join("") +
      "</div>"
    );
  return (
    head +
    row(
      "<strong>Q " + (p + 1) + " / " + N + "</strong>",
      count + " 問回答済み",
    ) +
    track(count, N) +
    '<h2 class="space">' +
    esc(a[1]).replaceAll("\n", "<br>") +
    "</h2>" +
    m.choices[p]
      .map((j, i) =>
        btn(
          "ABCD"[i] + "　" + esc(a[2][j]),
          "choose(" + p + "," + j + ")",
          "choice " + (m.a[p] == j ? "on" : ""),
        ),
      )
      .join("") +
    flagBtn(m.flags[p]) +
    row(
      btn("前へ", "jump(" + (p - 1) + ")", "", !p),
      btn(
        p == N - 1 ? "未回答へ" : "次へ",
        "jump(" +
          (p == N - 1 ? m.order.findIndex((_, i) => m.a[i] == null) : p + 1) +
          ")",
        "primary",
        p == N - 1 && count == N,
      ),
    ) +
    '<details class="item" ' +
    (p == N - 1 ? "open" : "") +
    '><summary>解答一覧　⚑ 迷った問題</summary><div class="bar wrap space">' +
    m.order
      .map((_, i) =>
        btn(
          (m.flags[i] ? "⚑" : "") + (i + 1),
          "jump(" + i + ")",
          i == p ? "primary" : m.a[i] != null ? "pill" : "",
        ),
      )
      .join("") +
    "</div></details>" +
    btn(
      "採点する（" + count + "/" + N + "）",
      "grade()",
      "wide primary",
      count < N,
    ) +
    "</div>"
  );
}
function stats() {
  let done = s.t
    .filter((_, i) => B[i][6] == "book")
    .reduce((n, t) => n + t.seen.length, 0);
  return (
    "<h1>学習記録</h1>" +
    exportCard() +
    labStats() +
    (bookTotal
      ? '<div class="card">' +
        row(
          "<h2>書籍編　" + done + " / " + bookTotal + " 問</h2>",
          btn("練習する", "filter(99)", "link"),
        ) +
        track(done, bookTotal || 1) +
        "</div>"
      : "") +
    '<div class="card"><h2>章ごとの進み具合</h2><small>回答した設問数と、習得したテーマ数</small>' +
    chapters
      .map((c, j) => {
        let a = ids.filter((i) => B[i][0] == c),
          n = a.reduce((v, i) => v + s.t[i].seen.length, 0);
        return (
          '<div class="item">' +
          row(
            "<b>第" + c + "章　" + names[j] + "</b>",
            btn("練習する", "filter(" + c + ")", "link"),
          ) +
          row(
            n + " / " + a.reduce((sum, i) => sum + B[i][3].length, 0) + " 問",
            "習得 " + a.filter(learn).length + " / " + a.length,
          ) +
          track(
            n,
            a.reduce((sum, i) => sum + B[i][3].length, 0),
          ) +
          "</div>"
        );
      })
      .join("") +
    '</div><div class="card"><h2>苦手テーマ　' +
    weak().length +
    "</h2>" +
    weak()
      .map(
        (i) =>
          '<div class="item">第' +
          B[i][0] +
          "章　" +
          esc(B[i][1]) +
          "　" +
          passed(i, s.t[i]) +
          "/" +
          goal(i) +
          " " +
          (s.t[i].tom > day() ? "・翌日も復習" : "") +
          "</div>",
      )
      .join("") +
    '<div class="item"><b>毎日模試　初回 → 再挑戦</b>' +
    s.dailyScores
      .map((a, i) =>
        a.length
          ? "<div>第" +
            (i + 1) +
            "回　" +
            a.map((n) => n + "/40").join(" → ") +
            "</div>"
          : "",
      )
      .join("") +
    "</div>" +
    (s.v3Scores?.some((a) => a.length)
      ? '<details class="item"><summary>旧版の毎日模試（v3）</summary>' +
        s.v3Scores
          .map((a, i) =>
            a.length
              ? "<div>第" +
                (i + 1) +
                "回　" +
                a.map((n) => n + "/40").join(" → ") +
                "</div>"
              : "",
          )
          .join("") +
        "</details>"
      : "") +
    '<div class="item">通常模試　' +
    (s.scores.map((x) => x + "/" + examSize(false)).join(" → ") || "未受験") +
    '</div><div class="item">書籍編 四択　' +
    (s.bookScores.map((x) => x + "/" + examSize(true)).join(" → ") ||
      "未受験") +
    '</div><div class="item">累計回答　' +
    s.n +
    " 問</div></div>"
  );
}
// サイドバーのピクセルアート
function art() {
  let c = $("art").getContext("2d"),
    box = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    },
    navy = "#242048",
    cream = "#fff4d4",
    pink = "#ff7486";
  let sky = c.createLinearGradient(0, 0, 0, 84);
  sky.addColorStop(0, "#6559d9");
  sky.addColorStop(0.65, "#b0a4ff");
  sky.addColorStop(1, "#ffd1d8");
  box(0, 0, 160, 84, sky);
  for (let y = -13; y <= 13; y++) {
    let w = Math.round(Math.sqrt(175 - y * y));
    box(122 - w, 26 + y, w * 2, 1, cream);
  }
  for (let [x, y] of [
    [13, 19],
    [32, 10],
    [56, 22],
    [96, 12],
    [145, 34],
    [103, 39],
    [18, 38],
    [140, 9],
    [110, 53],
  ]) {
    box(x - 2, y, 5, 1, cream);
    box(x, y - 2, 1, 5, cream);
  }
  for (let [x, y] of [
    [0, 45],
    [22, 32],
    [126, 38],
    [91, 50],
  ]) {
    box(x, y, 29, 2, "#dcceff");
    box(x + 9, y - 2, 10, 2, "#dcceff");
  }
  for (let x = 0; x < 160; x++) {
    let h = 53 + Math.floor(8 * Math.sin(x / 10) + 4 * Math.cos(x / 5));
    box(x, h, 1, 35, "#8674d0");
  }
  for (let x = 0; x < 160; x += 9) {
    let y = 60 + Math.floor(6 * Math.sin(x));
    box(x, y, 8, 24, "#514992");
    box(x + 1, y - 2, 6, 2, "#514992");
    box(x + 2, y + 3, 2, 2, cream);
  }
  for (let n = 0; n < 3; n++) {
    let y = 42 + 8 * n;
    box(24, y - 7, 2, 10, navy);
    box(20 - n, y, 10 + 2 * n, 8, navy);
    box(17 - n * 2, y + 3, 16 + n * 4, 2, navy);
    box(15 - n * 2, y + 2, 20 + n * 4, 1, navy);
    box(23, y + 6, 4, 2, cream);
  }
  for (let x = 0; x < 160; x++) {
    let y = 68 + Math.floor(Math.abs(80 - x) * 0.12);
    box(x, y, 1, 17, navy);
    box(x, y, 1, 2, "#464083");
    if (x % 7 == 0) box(x, y + 3, 1, 15, "#393367");
  }
  const sprite = [
    "  ##           ##  ",
    "  #b##       ##b#  ",
    "  #bp#######ppbb#  ",
    "  #bbbbbbbbbbbbb#  ",
    " ##bbbbbbbbbbbbb## ",
    " #rrrrrrrwwrrrrrr# ",
    " #rrrrrrwrrwrrrrr# ",
    " #bbbbbbbbbbbbbbb# ",
    " #bwwwwwwwwwwwwwb# ",
    " #bwww#wwwww#wwwb# ",
    " #bwww#wwpww#wwwb# ",
    " ##bwwwwwwwwwwwb## ",
    "  ##bbbbbbbbbbb##  ",
    "    #rrrrrrrrr#    ",
    "   ##bbbrwbbbb##   ",
    "  #bb#bbbrbbb#bb#  ",
    "  #ww#bbbbbbb#ww#  ",
    "  ###bb#####bb###  ",
    "    ####   ####    ",
  ];
  for (let x = 0; x < 25; x++) {
    let y = Math.round(43 + Math.sin(x / 5) * 3);
    box(43 + x, y, 1, 4, pink);
    box(43 + x, y + 4, 1, 1, "#bc3d6d");
  }
  for (let i = 0; i < 16; i++) box(98 + Math.min(i, 11), 62 - i, 5, 5, navy);
  sprite.forEach((r, y) =>
    [...r].forEach((v, x) => {
      if (v != " ")
        box(
          51 + x * 3,
          14 + y * 3,
          3,
          3,
          {
            "#": "#1e1a44",
            b: "#393467",
            w: "#fff4dd",
            p: "#f09096",
            r: "#ff5568",
          }[v],
        );
    }),
  );
}
function render() {
  $("nav").innerHTML =
    '<div class="logo"><svg viewBox="0 0 40 42"><path fill="#6952e8" d="M2 6 20 0l18 6v14q-2 14-18 21Q4 34 2 20Z"/><path d="m10 19 7 7 13-14" fill="none" stroke="white" stroke-width="4"/></svg>セキュリティ道場</div>' +
    ["ドリル", "四択模試", "学習記録", "理解練習", "復習", "本番直前"]
      .map((l, i) => btn((i===5?"":icon(i===4?6:i)) + l, "go(" + i + ")", s.mode == i ? "on" : ""))
      .join("");
  $("play").innerHTML = [drill, exam, stats, labView, pinView, finalView][s.mode]();
  let d = s.days[day()] || { n: 0, k: 0 },
    n = s.t.reduce((v, t) => v + t.seen.length, 0);
  $("side").innerHTML =
    '<div class="card hero"><canvas width="160" height="84" id="art" aria-label="月夜の屋根に立つ忍者猫"></canvas><div class="pad"><h2>今日のドリル</h2><div class="metrics">' +
    [
      ["回答数", d.n, "問"],
      ["正解率", d.n ? Math.round((100 * d.k) / d.n) : "–", "%"],
      ["連続正解", d.n ? s.combo : 0, "問"],
    ]
      .map(
        ([l, x, u]) =>
          "<div><small>" +
          l +
          '</small><br><b class="num">' +
          x +
          "</b> " +
          u +
          "</div>",
      )
      .join("") +
    '</div></div></div><div class="card pad">' +
    row("<h2>ドリルの進捗</h2>", btn("詳細 →", "go(2)", "link")) +
    '<div class="space">' +
    row(
      '<span><b class="num">' +
        n +
        "</b> <small>/ " +
        total +
        " 問</small></span>",
      "<b>" + Math.floor((n * 100) / total) + "%</b>",
    ) +
    track(n, total) +
    "</div>" +
    row(
      "習得テーマ",
      "<b>" + ids.filter(learn).length + " / " + B.length + "</b>",
    ) +
    '<div class="item">' +
    row("苦手テーマ", "<b>" + weak().length + " 件</b>") +
    btn(icon(6) + "苦手を復習", "go(4)", "wide primary") +
    btn("苦手テーマの○×", "filter(-1)", "wide", !weak().length) +
    btn("応用ドリル　5つの角度", "filter(-2)", "wide focus") +
    "</div></div>";
  if (s.mode === 3) {
    $("side").lastElementChild.remove();
    $("side").insertAdjacentHTML("afterbegin", labStats());
  }
  finalExtras();
  if(s.mode!==5) art();
  save();
}
document.addEventListener("keydown", (e) => {
  if (
    e.repeat ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target.tagName == "SELECT" ||
    s.mode != 0 ||
    !s.q
  )
    return;
  if (e.key == "ArrowLeft") answer("+");
  else if (e.key == "ArrowRight") answer("-");
  else if (e.key.toLowerCase() == "f") flag();
  else if (e.key == "Enter" && s.q.a) next();
  else return;
  e.preventDefault();
});
if (!s.lab) {
  s.lab = { runs: {}, log: [], dropped: 0 };
  s.mode = 3;
}
render();

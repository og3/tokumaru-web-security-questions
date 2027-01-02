const modes = ["用語の翻訳", "仕組みの比較", "正規表現の実験", "問題文の読解"],
  sizes = [15, 10, 6, 10];
const help = [
  "用語と具体例を交互に選ぶ",
  "表を覚えて、隠した欄を埋める",
  "一致を予想して条件を変える",
  "問いの意味を選んでから本問へ",
];
const digits = ["[0-9]", "[A-Z]", "[a-z]"],
  counts = ["{2,3}", "{3}", "{1,5}", "{0,2}"];
const showText = (x) => JSON.stringify(x).replace(/\\n/g, "↵");
function pattern(x) {
  return (
    (x.left ? "\\A" : "") +
    digits[x.kind] +
    counts[x.count] +
    (x.right ? "\\z" : "")
  );
}
// Only the four supported pieces are compiled. Negative lookahead asserts absolute end.
function matchLab(x) {
  return new RegExp(
    (x.left ? "^" : "") +
      digits[x.kind] +
      counts[x.count] +
      (x.right ? "(?![\\s\\S])" : ""),
  ).exec(x.text);
}
function labItem(k, id) {
  if (k === 2) {
    const kind = Math.floor(id / 24),
      count = Math.floor(id / 6) % 4,
      i = id % 6;
    const a = ["9", "A", "a"][kind],
      b = kind ? "3" : "B",
      n = [3, 3, 5, 2][count];
    const x = {
      kind,
      count,
      left: i !== 4,
      right: i !== 3,
      text: [
        a.repeat(n + 1),
        a.repeat(n) + "\n",
        a.repeat(n),
        a.repeat(n + 1),
        b + a.repeat(n),
        a,
      ][i],
    };
    return {
      q: pattern(x) + "　入力 " + showText(x.text),
      x,
      answers: ["一致する", "一致しない"],
      key: matchLab(x) ? 0 : 1,
    };
  }
  const g = Math.floor((id % 52) / 4),
    j = id % 4,
    [topic, title, ...rows] = lessons[g],
    [term, meaning, example] = rows[j];
  const reverse = id >= 52,
    [prompt, intent] = reads[g][j];
  return {
    g,
    title,
    topic,
    key: j,
    rows,
    why: term + " … " + meaning + "。\n例　" + example,
    q: k === 3 ? prompt : k === 1 ? example : reverse ? example : term,
    answers: rows.map((r) => r[k === 0 && !reverse ? 1 : 0]),
    intents: reads[g].map((r) => r[1]),
  };
}
function labQueue(k) {
  const last = new Map(),
    weak = new Set();
  for (const e of s.lab.log) if (e.k === k) last.set(e.id, e);
  for (const [, , type, i, j, a, flag] of s.coach.log.slice(-400)) {
    if (flag || (type === 0 ? a !== B[i][3][j][0] : a !== 0))
      weak.add((type === 0 ? i : M[i][0]) + 1);
  }
  const score = (id) => {
    const e = last.get(id),
      topic = lessons[Math.floor((id % 52) / 4)]?.[0];
    const priority = k !== 2 && (weak.has(topic) || s.t[topic - 1].weak);
    return (
      (e ? (!e.ok && e.d < day() ? 6 : e.ok ? -3 : -1) : 3) +
      (priority ? 1 : 0) +
      Math.random()
    );
  };
  if (k === 2 && !last.size) return [0, 1, 2, 3, 4, 5];
  const list = Array.from(
    { length: k === 2 ? 72 : k === 0 ? 104 : 52 },
    (_, id) => ({ id, v: score(id) }),
  ).sort((a, b) => b.v - a.v);
  const queue = k === 3 && !last.size ? [0, 4, 8] : [],
    seen = new Set(queue.map((id) => id / 4));
  while (queue.length < sizes[k]) {
    const valid = ({ id }) =>
      !queue.includes(id) &&
      (k !== 0 ||
        (id >= 52 === !!(queue.length % 2) &&
          !queue.includes((id + 52) % 104)));
    const group = (id) => (k === 2 ? id % 6 : Math.floor((id % 52) / 4));
    const next =
      list.find((o) => valid(o) && !seen.has(group(o.id))) || list.find(valid);
    queue.push(next.id);
    seen.add(group(next.id));
  }
  return queue;
}
function labOpen(k) {
  const l = s.lab;
  l.active = k;
  if (k != null && !l.runs[k]) l.runs[k] = { queue: labQueue(k), results: [] };
  go(3);
}
function labStats() {
  const log = s.lab.log,
    recent = log.filter((e) => e.d === day()),
    readsDone = log.filter((e) => e.k === 3);
  const line = (a, b) => row("<small>" + a + "</small>", "<b>" + b + "</b>");
  return (
    '<div class="card labpanel"><h2>理解練習の記録</h2><div class="space">' +
    modes
      .map((m, i) => {
        const r = recent.filter((e) => e.k === i);
        return line(
          m,
          r.length ? r.filter((e) => e.ok).length + " / " + r.length : "—",
        );
      })
      .join("") +
    '</div><small>今日の正解 / 回答　読解は両方正解で1問</small><div class="item"><h2>読解の内訳</h2><small>累計 ' +
    readsDone.length +
    " 問</small>" +
    ["両方正解", "問いの意味で誤答", "本問で誤答", "両方で誤答"]
      .map((m, i) =>
        line(m, readsDone.filter((e) => e.result === i).length + " 問"),
      )
      .join("") +
    "</div><small>本問の誤答は知識不足と選択肢の混同の両方が考えられます。</small></div>"
  );
}
function labReport() {
  return {
    version: 1,
    dropped: s.lab.dropped,
    history: s.lab.log.map((e) => {
      const t = labItem(e.k, e.id);
      return {
        date: dateOf(e.d),
        mode: modes[e.k],
        id: e.id,
        question: t.q,
        correct: e.ok,
        selected: t.answers[e.a],
        answer: t.answers[t.key],
        selectedIntent: t.intents?.[e.intent],
        correctIntent: e.k === 3 ? t.intents[t.key] : undefined,
        cause: e.cause,
      };
    }),
  };
}
function labView() {
  const l = s.lab,
    k = l.active,
    r = l.runs[k];
  if (!r)
    return (
      '<h1>理解練習 <small>v5.4</small></h1><div class="card"><h2>今日はどこから始めますか？</h2>途中で別の練習に移っても、続きから再開できます。' +
      btn(
        l.runs[3]
          ? "読解の続きへ →"
          : l.log.some((e) => e.k === 3)
            ? "問題文の読解へ →"
            : "読解を始める　ログ・棚卸し・SQLから →",
        "labOpen(3)",
        "wide primary",
      ) +
      '</div><div class="labs">' +
      modes
        .map((m, i) => {
          const run = l.runs[i],
            n = run?.results.length || 0;
          return btn(
            "<b>0" +
              (i + 1) +
              "　/　" +
              (run?.queue.length || sizes[i]) +
              "問" +
              (i === 2 ? " ・ 約5分" : "") +
              "</b><br>" +
              m +
              "<small>" +
              help[i] +
              "</small>" +
              track(n, run?.queue.length || sizes[i]) +
              "<b>" +
              (run
                ? n === run.queue.length
                  ? "結果を見る"
                  : "続きから　" + n + " / " + run.queue.length
                : "始める") +
              "　→</b>",
            "labOpen(" + i + ")",
          );
        })
        .join("") +
      "</div><small>模試の誤答・迷い、苦手テーマを優先します。理解練習で間違えた問題は翌日以降に優先します。</small>"
    );
  const n = r.results.length,
    top = row(
      "<h1>" + modes[k] + "</h1>",
      btn("練習一覧", "labOpen(null)", "link"),
    );
  if (n === r.queue.length && !r.feedback) {
    const bad = r.results.filter((e) => !e.ok);
    return (
      top +
      '<div class="card"><h2>正解　' +
      (n - bad.length) +
      " / " +
      n +
      " 問</h2>" +
      track(n - bad.length, n) +
      (bad.length
        ? "<p>間違えた問題をタップして確認できます。</p>" +
          bad
            .map((e) => {
              let t = labItem(k, e.id);
              return (
                '<details class="item"><summary>' +
                esc(t.q) +
                "</summary>" +
                labFeedback(t, e) +
                "</details>"
              );
            })
            .join("") +
          btn("誤答を解き直す", "labAgain(true)", "wide primary")
        : "<p>全問正解です。次は別の練習で確かめましょう。</p>") +
      btn("新しいセット", "labAgain(false)", "wide") +
      btn(
        "一覧に戻る",
        "delete s.lab.runs[s.lab.active];labOpen(null)",
        "wide",
      ) +
      "</div>"
    );
  }
  const p = n - (r.feedback ? 1 : 0),
    t = labItem(k, r.queue[p]),
    first = k === 3 && r.intent == null;
  const head =
    top +
    '<div class="card labpanel"><b class="labtag">第 ' +
    (p + 1) +
    " 問 / " +
    r.queue.length +
    "　　" +
    (k === 3 ? (first ? "01　問いの意味" : "02　本問") : help[k]) +
    "</b>" +
    track(n, r.queue.length);
  if (r.feedback) {
    const e = r.results.at(-1);
    return (
      head +
      '<div class="labq">' +
      esc(t.q) +
      "</div>" +
      labFeedback(t, e) +
      (k === 2 ? labControls(t.x) : "") +
      (!e.ok
        ? '<p>どこで迷いましたか？（任意）</p><div class="bar wrap">' +
          ["言葉の意味", "知識不足", "選択肢の混同", "読み落とし"]
            .map((c) =>
              btn(c, "labCause('" + c + "')", e.cause === c ? "pill" : ""),
            )
            .join("") +
          "</div>"
        : "") +
      btn(
        n === r.queue.length ? "結果を見る" : "次の問題へ →",
        "labNext()",
        "primary wide",
      ) +
      "</div>"
    );
  }
  if (k === 1 && !r.hidden)
    return (
      head +
      '<h2 class="space">' +
      t.title +
      '</h2><table class="labtable">' +
      t.rows
        .map(
          ([a, b]) => "<tr><th>" + esc(a) + "</th><td>" + esc(b) + "</td></tr>",
        )
        .join("") +
      "</table>" +
      btn("表を隠して解く", "s.lab.runs[1].hidden=true;go(3)", "wide primary") +
      "</div>"
    );
  const opts = first ? t.intents : t.answers;
  r.order ??= k === 2 ? [0, 1] : shuffle([0, 1, 2, 3]);
  return (
    head +
    '<div class="labq">' +
    (k === 2
      ? '<div class="labcode">' +
        pattern(t.x) +
        "</div>入力　<code>" +
        esc(showText(t.x.text)) +
        "</code><br><small>↵ は改行1文字です。引用符は入力に含みません。</small>"
      : esc(t.q)) +
    "</div>" +
    (k === 3
      ? first
        ? "この設問は何を聞いていますか？"
        : "元の設問に答えてください。"
      : k === 2
        ? "この入力に一致する部分はありますか？"
        : k === 1
          ? '表の空欄を埋めてください。<div class="labbox">［　？　］ … ' +
            esc(t.rows[t.key][1]) +
            "</div>"
          : t.id >= 52
            ? "この例に対応する用語はどれですか？"
            : "この用語の意味はどれですか？") +
    r.order
      .map((i, j) =>
        btn(
          "<b>" + "ABCD"[j] + "</b><span>" + esc(opts[i]) + "</span>",
          "labPick(" + i + ")",
          "opt",
        ),
      )
      .join("") +
    (k === 3 && !first
      ? btn(
          "問いの意味を選び直す",
          "delete s.lab.runs[3].intent;delete s.lab.runs[3].order;go(3)",
          "wide",
        )
      : "") +
    "</div>"
  );
}
function labPick(a) {
  const l = s.lab,
    k = l.active,
    r = l.runs[k];
  if (r.feedback) return;
  delete r.order;
  if (k === 3 && r.intent == null) {
    r.intent = a;
    go(3);
    return;
  }
  const id = r.queue[r.results.length],
    t = labItem(k, id);
  const result =
    Number(k === 3 && r.intent !== t.key) + 2 * Number(a !== t.key);
  const e = { k, id, d: day(), a, intent: r.intent, ok: !result, result };
  r.results.push(e);
  l.log.push(e);
  if (l.log.length > 5000) {
    l.log.shift();
    l.dropped++;
  }
  r.feedback = true;
  go(3);
}
function labCause(c) {
  const l = s.lab,
    e = l.runs[l.active].results.at(-1);
  e.cause = c;
  const orig = l.log.findLast((o) => o.k === e.k && o.id === e.id);
  if (orig) orig.cause = c;
  save();
  render();
}
function labAgain(retry) {
  const l = s.lab,
    k = l.active;
  if (retry)
    l.runs[k] = {
      queue: l.runs[k].results.filter((e) => !e.ok).map((e) => e.id),
      results: [],
    };
  else delete l.runs[k];
  labOpen(k);
}
function labNext() {
  const l = s.lab,
    r = l.runs[l.active];
  for (const f of ["hidden", "feedback", "intent", "order"]) delete r[f];
  go(3);
}
function labFeedback(t, e) {
  function status(label, i, opts) {
    return (
      '<div class="reviewOption ' +
      (i === t.key ? "good" : "miss") +
      '">' +
      label +
      (i === t.key ? " ○ " : " × ") +
      esc(opts[i]) +
      (i === t.key ? "" : "<br>正解　" + esc(opts[t.key])) +
      "</div>"
    );
  }
  return (
    (e.k === 3 ? status("問いの意味", e.intent, t.intents) : "") +
    status("回答", e.a, t.answers) +
    (t.x
      ? "<p>" + reason(t.x) + "</p>"
      : '<div class="labbox">' +
        esc(t.why) +
        (e.a !== t.key
          ? "\n\n選んだ項目　" + esc(t.rows[e.a][0] + " … " + t.rows[e.a][1])
          : "") +
        "</div>")
  );
}
function reason(x) {
  const [min, max] = [
    [2, 3],
    [3, 3],
    [1, 5],
    [0, 2],
  ][x.count];
  return (
    (x.left ? "入力の先頭から" : "途中からでも") +
    "、" +
    ["半角数字", "半角英大文字", "半角英小文字"][x.kind] +
    "を" +
    (min === max ? min + "文字" : min + "〜" + max + "文字") +
    "照合します。" +
    (x.right
      ? "直後が入力の末尾である必要があります。余分な文字や改行があると一致しません。"
      : "後ろに文字が残っても構いません。") +
    (min === 0 ? "0文字でも一致します。" : "")
  );
}
function labControls(x) {
  const sel = (id, arr, n) =>
    '<select id="' +
    id +
    '">' +
    arr
      .map(
        (v, i) =>
          "<option " + (i === n ? "selected" : "") + ">" + v + "</option>",
      )
      .join("") +
    "</select>";
  return (
    '<div class="item" oninput="labTry()"><h2>条件を変えて実験</h2><p><label><input id="startL" type="checkbox" ' +
    (x.left ? "checked" : "") +
    '>先頭 \\A</label><label><input id="endL" type="checkbox" ' +
    (x.right ? "checked" : "") +
    ">末尾 \\z</label></p><label>文字 " +
    sel("kindL", digits, x.kind) +
    "</label><label>回数 " +
    sel("countL", counts, x.count) +
    '</label><p><label for="inputL">入力（Enterで改行）</label><textarea class="labtext" maxlength="300" id="inputL">' +
    esc(x.text) +
    '</textarea></p><div id="outL" aria-live="polite">' +
    labOutput(x) +
    "</div><small>対応する記号に限った簡易実験です。最初の一致を表示します。</small></div>"
  );
}
function labOutput(x) {
  const m = matchLab(x),
    show = (v) => esc(v.replaceAll("\n", "↵"));
  return (
    '<div class="labcode">' +
    pattern(x) +
    '</div><div class="reviewOption ' +
    (m ? "good" : "miss") +
    '">' +
    (m
      ? '一致　<code class="labcode">' +
        show(x.text.slice(0, m.index)) +
        "<mark>" +
        (show(m[0]) || "〔0文字〕") +
        "</mark>" +
        show(x.text.slice(m.index + m[0].length)) +
        "</code>"
      : "不一致　" + show(x.text)) +
    "</div><small>" +
    reason(x) +
    "</small>"
  );
}
function labTry() {
  $("outL").innerHTML = labOutput({
    kind: $("kindL").selectedIndex,
    count: $("countL").selectedIndex,
    left: $("startL").checked,
    right: $("endL").checked,
    text: $("inputL").value,
  });
}

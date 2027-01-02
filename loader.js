// Static hosting only. No build step or external dependencies.
function parseBank(data) {
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }
  const str = (value) => typeof value === "string" && !!value.trim();
  check(str(data.version), "version を文字列で指定してください。");
  check(
    Array.isArray(data.topics) && data.topics.length,
    "topics には1テーマ以上必要です。",
  );
  check(Array.isArray(data.exams), "exams を配列で指定してください。");
  check(data.revision === "5.5", "教材をv5.5に更新してください。");
  const lookup = new Map();
  const topics = data.topics.map((t, i) => {
    const at = "topics の" + (i + 1) + "件目";
    check(
      str(t.id) && !lookup.has(t.id),
      at + " のIDが空欄または重複しています。",
    );
    lookup.set(t.id, i);
    check(
      Number.isInteger(t.chapter) && t.chapter > 0 && t.chapter < 99,
      at + " の章番号は1〜98の整数です。",
    );
    check(
      str(t.title) && str(t.prompt) && str(t.explanation),
      at + " のタイトル・設問・解説を確認してください。",
    );
    check(
      ["main", "book"].includes(t.course),
      at + " のcourseはmainかbookです。",
    );
    check(
      Array.isArray(t.questions) && t.questions.length,
      at + " に○×問題がありません。",
    );
    const items = t.questions.map((q, j) => {
      check(
        str(q.text) && typeof q.answer === "boolean",
        at + "の第" + (j + 1) + "問のtextまたはanswerが不正です。",
      );
      return (q.answer ? "+" : "-") + q.text;
    });
    return [
      t.chapter,
      t.title,
      t.prompt,
      items,
      t.explanation,
      String(t.source || ""),
      t.course,
    ];
  });
  // Keep the original 64 exam indices stable for localStorage and reports.
  const count = (data.exams.length - 64) / 40;
  check(data.version === "4" && Number.isInteger(count) && count > 0,
    "毎日模試は40問ずつ末尾に追加してください。");
  const retired=new Set();
  const exams = data.exams.concat(data.supplement).map((q, i) => {
    const at = "exams の" + (i + 1) + "件目";
    if(i>=data.exams.length){
      check(Number.isInteger(q.replaces)&&q.replaces>=384&&data.exams[q.replaces]?.day===q.day&&!retired.has(q.replaces), at+" の差し替え先を確認してください。");
      retired.add(q.replaces);
    } else check(i < 64 ? q.day == null : q.day === 1 + Math.floor((i-64)/40),
      at + " のdayと問題の並びが一致しません。");
    check(
      lookup.has(q.topicId),
      at + " のtopicIdに対応するテーマがありません。",
    );
    check(
      str(q.question) &&
        str(q.explanation) &&
        ["main", "book"].includes(q.course),
      at + " の設問・解説・courseを確認してください。",
    );
    check(
      Array.isArray(q.choices) &&
        q.choices.length === 4 &&
        q.choices.every(str) &&
        new Set(q.choices).size === 4,
      at + " には異なる選択肢が4つ必要です。",
    );
    check(
      Number.isInteger(q.answer) && q.answer >= 1 && q.answer <= 4,
      at + " のanswerは1〜4の整数です。",
    );
    // The quiz engine shuffles the display order and scores index zero.
    check(q.choices[q.answer - 1] === q.answerText, at + " の正解番号と正解文が一致しません。");
    const choices = q.choices.slice();
    choices.unshift(choices.splice(q.answer - 1, 1)[0]);
    return [
      lookup.get(q.topicId),
      q.question,
      choices,
      q.explanation,
      q.day ? "daily" + q.day : q.course,
    ];
  });
  return {
    retired,
    dailyCount: count,
    detail: data.topics.map(t => ({tip:t.tip, questions:t.questions})),
    topicIds: data.topics.map((t) => t.id),
    topics,
    exams,
    chapters: data.chapters || {},
    version: data.version,
    layout: JSON.stringify([
      data.topics.map((t) => [t.id, t.questions.length, t.course]),
      data.exams.slice(0,64).map((q) => [q.topicId, q.course]),
    ]),
  };
}
async function loadQuestions() {
  try {
    const response = await fetch("./questions.json?rev=55a", { cache: "no-cache" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const bank = parseBank(await response.json());
    window.bank = bank;
    const script = document.createElement("script");
    script.src = "./app.js?rev=55a";
    script.onerror = () =>
      (document.getElementById("play").textContent =
        "app.js を読み込めませんでした。");
    document.body.appendChild(script);
  } catch (error) {
    document.getElementById("play").textContent =
      "questions.json を読み込めませんでした。" +
      (location.protocol === "file:"
        ? "READMEの手順でローカルサーバーを起動してください。"
        : error.message);
  }
}
if (typeof module !== "undefined" && module.exports) module.exports = parseBank;
else loadQuestions();

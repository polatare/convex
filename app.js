const app = document.getElementById("app"), clock = document.getElementById("clock");
const MINUTES = 45, PASS = 80;
const results = [];
let timer;

function el(tag, text, parent = app) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  parent.append(e);
  return e;
}
function button(text, onClick, parent = app) {
  const b = el("button", text, parent);
  b.onclick = onClick;
  return b;
}
function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function clear() { app.replaceChildren(); window.scrollTo(0, 0); }

function home() {
  clear();
  clock.textContent = "";
  el("p", `Each module has 30 MCQs and 3 essays, with 45 minutes on the clock (75 for the final exam). It submits itself when time ends. Under ${PASS}% on a topic marks it as weak.`);
  MODULES.forEach((m, i) => {
    const s = el("section");
    el("h2", m.name, s);
    if (results[i]) el("p", `Last MCQ score: ${results[i]}/30`, s);
    button(results[i] === undefined ? "Start module" : "Retake module", () => start(i), s);
  });
}

function start(index) {
  clear();
  const mod = MODULES[index];
  const mcqs = shuffle(mod.mcq).map((q, n) => {
    const [topic, text, correct, ...wrong] = q;
    const box = el("section");
    el("p", `${n + 1}. ${text}`, box);
    const options = shuffle([correct, ...wrong]).map(o => {
      const label = el("label", "", box);
      const input = el("input", "", label);
      input.type = "radio";
      input.name = "q" + n;
      label.append(" " + o);
      return { input, label, right: o === correct };
    });
    return { topic, box, options };
  });
  const essays = mod.essay.map(([topic, text, points], n) => {
    const box = el("section");
    el("p", `Essay ${n + 1}. ${text}`, box);
    const answer = el("textarea", "", box);
    return { topic, points, box, answer };
  });
  let done = false;
  const submit = () => {
    if (done) return;
    done = true;
    clearInterval(timer);
    send.remove();
    grade(index, mcqs, essays);
  };
  const send = button("Submit module", () => {
    const left = mcqs.filter(q => !q.options.some(o => o.input.checked)).length;
    if (!left || send.dataset.sure) return submit();
    send.dataset.sure = "1";
    send.textContent = `${left} unanswered. Press again to submit`;
  });
  const end = Date.now() + (mod.minutes || MINUTES) * 60000;
  const tick = () => {
    const s = Math.max(0, Math.round((end - Date.now()) / 1000));
    clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    if (!s) submit();
  };
  clearInterval(timer);
  tick();
  timer = setInterval(tick, 1000);
}

// Show correct answers, then ask the student to self-mark the essays
function grade(index, mcqs, essays) {
  clock.textContent = "Review";
  const stats = {};
  const add = (topic, got, max) => {
    stats[topic] ??= { got: 0, max: 0 };
    stats[topic].got += got;
    stats[topic].max += max;
  };
  let score = 0;
  mcqs.forEach(q => {
    let ok = 0;
    q.options.forEach(o => {
      o.input.disabled = true;
      if (o.right) o.label.classList.add("good");
      if (o.input.checked && o.right) ok = 1;
      if (o.input.checked && !o.right) o.label.classList.add("bad");
    });
    score += ok;
    add(q.topic, ok, 1);
  });
  results[index] = score;
  essays.forEach(e => {
    e.answer.readOnly = true;
    el("p", "Mark yourself strictly. Tick only the points you actually wrote:", e.box);
    e.checks = e.points.map(p => {
      const label = el("label", "", e.box);
      const c = el("input", "", label);
      c.type = "checkbox";
      label.append(" " + p);
      return c;
    });
  });
  const show = button("Show my weak points", () => {
    show.disabled = true;
    let essayScore = 0;
    essays.forEach(e => {
      const got = e.checks.filter(c => c.checked).length;
      e.checks.forEach(c => c.disabled = true);
      essayScore += got;
      add(e.topic, got, e.points.length);
    });
    report(score, essayScore, stats, essays.reduce((n, e) => n + e.points.length, 0));
  });
  show.scrollIntoView({ block: "center" });
  el("p", `MCQ score: ${score}/30. Mark your essays above, then press the button.`);
}

function report(score, essayScore, stats, essayMax) {
  const box = el("section");
  el("h2", `MCQ ${score}/30, essays ${essayScore}/${essayMax}`, box);
  const rows = Object.entries(stats)
    .map(([topic, s]) => ({ topic, ...s, pct: Math.round(100 * s.got / s.max) }))
    .sort((a, b) => a.pct - b.pct);
  const weak = rows.filter(r => r.pct < PASS).map(r => r.topic);
  el("p", weak.length ? "Focus on these first: " + weak.join(", ") + "." : "No weak topics in this attempt. Retake it to check it sticks.", box);
  const table = el("table", "", box);
  rows.forEach(r => {
    const tr = el("tr", "", table);
    el("td", r.topic, tr);
    el("td", `${r.got}/${r.max} (${r.pct}%)`, tr).className = r.pct < PASS ? "weak" : "";
  });
  button("Back to modules", home, box);
  box.scrollIntoView();
}

home();

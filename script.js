const USERS = [
  {
    username: "mamu1",
    password: "tryout123",
    name: "Mamu 1",
  },
  {
    username: "mamu2",
    password: "tryout123",
    name: "Mamu 2",
  },
];

const TEST_PACKAGE = {
  id: "s2-bk-bank-260",
  title: "Tryout Mamu",
  description: "",
  totalQuestions: 0,
  durationMinutes: 0,
  explanationInterval: 10,
};

const QUESTIONS = window.TRYOUT_QUESTIONS || [];

TEST_PACKAGE.totalQuestions = QUESTIONS.length;
TEST_PACKAGE.durationMinutes = Math.max(30, QUESTIONS.length);
TEST_PACKAGE.description = `Latihan ${QUESTIONS.length} soal TPA Pascasarjana dari bank soal pilihan. Dilengkapi timer, navigasi soal, pembahasan berkala, dan ringkasan skor.`;
document.title = TEST_PACKAGE.title;

const STORAGE_KEYS = {
  session: "tryoutmamu.bank260.session",
  attempt: (username) => `tryoutmamu.bank260.attempt.${username}`,
  history: (username) => `tryoutmamu.bank260.history.${username}`,
};

const app = document.getElementById("app");

let timerInterval = null;
let state = {
  user: loadSession(),
  view: loadSession() ? "dashboard" : "login",
  attempt: null,
  currentIndex: 0,
  reviewStart: 0,
  result: null,
  error: "",
};

render();

function loadSession() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.session);
    if (!raw) return null;
    const session = JSON.parse(raw);
    return USERS.find((user) => user.username === session.username) || null;
  } catch {
    return null;
  }
}

function saveSession(user) {
  localStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ username: user.username }));
}

function loadAttempt(username) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.attempt(username));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveAttempt() {
  if (!state.user || !state.attempt) return;
  localStorage.setItem(STORAGE_KEYS.attempt(state.user.username), JSON.stringify(state.attempt));
}

function clearAttempt(username) {
  localStorage.removeItem(STORAGE_KEYS.attempt(username));
}

function loadHistory(username) {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history(username));
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveHistory(username, history) {
  localStorage.setItem(STORAGE_KEYS.history(username), JSON.stringify(history));
}

function render() {
  clearInterval(timerInterval);
  timerInterval = null;

  if (!state.user) {
    renderLogin();
    return;
  }

  expireAttemptIfNeeded();

  if (state.view === "test") {
    renderTest();
    startTimer();
    return;
  }

  if (state.view === "review") {
    renderReview();
    startTimer();
    return;
  }

  if (state.view === "result") {
    renderResult();
    return;
  }

  renderDashboard();
}

function renderLogin() {
  app.innerHTML = `
    <main class="login-screen">
      <section class="login-panel">
        <div class="brand-lockup">
          <div class="brand-mark">TM</div>
          <div>
            <p class="eyebrow">Paket latihan TPA</p>
            <h1>${TEST_PACKAGE.title}</h1>
          </div>
        </div>
        <form id="login-form" class="auth-form">
          <label>
            Username
            <input id="username" name="username" type="text" autocomplete="username" required>
          </label>
          <label>
            Password
            <input id="password" name="password" type="password" autocomplete="current-password" required>
          </label>
          ${state.error ? `<p class="form-error">${state.error}</p>` : ""}
          <button class="primary-button" type="submit">Masuk</button>
        </form>
        <div class="account-note">
          <span>Akses peserta</span>
          <strong>mamu1 / tryout123</strong>
          <strong>mamu2 / tryout123</strong>
        </div>
      </section>
    </main>
  `;

  document.getElementById("login-form").addEventListener("submit", handleLogin);
}

function renderDashboard() {
  const history = loadHistory(state.user.username);
  const activeAttempt = loadAttempt(state.user.username);
  const completedCount = history.length;
  const bestScore = history.reduce((best, item) => Math.max(best, item.score), 0);
  const averageScore = completedCount
    ? Math.round(history.reduce((sum, item) => sum + item.score, 0) / completedCount)
    : 0;

  app.innerHTML = `
    <div class="app-shell">
      ${renderTopBar("dashboard")}
      <main class="dashboard">
        <section class="summary-strip">
          ${renderMetric("Tryout selesai", completedCount)}
          ${renderMetric("Skor terbaik", `${bestScore}%`)}
          ${renderMetric("Rata-rata skor", `${averageScore}%`)}
        </section>

        <section class="dashboard-grid">
          <div class="package-panel">
            <div class="section-heading">
              <p class="eyebrow">Paket soal hari ini</p>
              <h2>${TEST_PACKAGE.title}</h2>
            </div>
            <p>${TEST_PACKAGE.description}</p>
            <div class="package-facts">
              <span>${TEST_PACKAGE.totalQuestions} soal</span>
              <span>${TEST_PACKAGE.durationMinutes} menit</span>
              <span>Pembahasan tiap ${TEST_PACKAGE.explanationInterval} soal</span>
            </div>
            <div class="button-row">
              <button id="start-test" class="primary-button">${activeAttempt ? "Mulai ulang" : "Mulai tryout"}</button>
              ${
                activeAttempt
                  ? '<button id="continue-test" class="secondary-button">Lanjutkan</button>'
                  : ""
              }
            </div>
          </div>

          <div class="history-panel">
            <div class="section-heading">
              <p class="eyebrow">Riwayat latihan</p>
              <h2>Hasil terakhir</h2>
            </div>
            ${renderHistory(history)}
          </div>
        </section>
      </main>
    </div>
  `;

  document.getElementById("logout-button").addEventListener("click", logout);
  document.getElementById("start-test").addEventListener("click", () => startNewAttempt(Boolean(activeAttempt)));
  const continueButton = document.getElementById("continue-test");
  if (continueButton) continueButton.addEventListener("click", continueAttempt);
}

function renderTopBar(activeView) {
  return `
    <header class="topbar">
      <button class="brand-button" type="button" data-view="dashboard">
        <span class="brand-mark small">TM</span>
        <span>${TEST_PACKAGE.title}</span>
      </button>
      <div class="topbar-actions">
        ${
          activeView === "test" || activeView === "review"
            ? `<span id="timer" class="timer">${formatRemainingTime()}</span>`
            : ""
        }
        <span class="user-chip">${state.user.name}</span>
        <button id="logout-button" class="ghost-button" type="button">Keluar</button>
      </div>
    </header>
  `;
}

function renderMetric(label, value) {
  return `
    <article class="metric">
      <span>${label}</span>
      <strong>${value}</strong>
    </article>
  `;
}

function renderHistory(history) {
  if (!history.length) {
    return '<p class="empty-state">Belum ada hasil. Mulai tryout untuk menyimpan riwayat skor.</p>';
  }

  return `
    <div class="history-list">
      ${history
        .slice(0, 5)
        .map(
          (item) => `
            <article class="history-item">
              <div>
                <strong>${item.title}</strong>
                <span>${formatDate(item.completedAt)} - ${formatDuration(item.timeUsedSeconds)}</span>
              </div>
              <b>${item.score}%</b>
            </article>
          `
        )
        .join("")}
    </div>
  `;
}

function renderTest() {
  if (!state.attempt) {
    state.view = "dashboard";
    render();
    return;
  }

  const question = QUESTIONS[state.currentIndex];
  const selectedAnswer = state.attempt.answers[state.currentIndex] || "";
  const isLocked = isQuestionLocked(state.currentIndex);
  const answeredCount = Object.keys(state.attempt.answers).length;
  const progress = Math.round((answeredCount / QUESTIONS.length) * 100);

  app.innerHTML = `
    <div class="app-shell">
      ${renderTopBar("test")}
      <main class="exam-layout">
        <section class="question-panel">
          <div class="question-meta">
            <span>Soal ${state.currentIndex + 1} dari ${QUESTIONS.length}</span>
            <span>${question.category}</span>
            <span>${question.difficulty}</span>
          </div>
          <div class="progress-track">
            <span style="width: ${progress}%"></span>
          </div>
          ${question.passage ? `<div class="passage-box">${question.passage}</div>` : ""}
          <h1 class="question-text">${question.text}</h1>
          ${isLocked ? '<p class="locked-note">Soal ini sudah masuk sesi pembahasan, jadi jawabannya dikunci.</p>' : ""}
          <div class="answer-list">
            ${Object.entries(question.options)
              .map(([key, value]) => renderAnswerOption(key, value, selectedAnswer, isLocked))
              .join("")}
          </div>
          <div class="exam-controls">
            <button id="prev-question" class="secondary-button" ${state.currentIndex === 0 ? "disabled" : ""}>Sebelumnya</button>
            <button id="mark-question" class="secondary-button" ${isLocked ? "disabled" : ""}>
              ${state.attempt.marked[state.currentIndex] ? "Hapus tanda ragu" : "Tandai ragu"}
            </button>
            <button id="next-question" class="primary-button">${nextButtonLabel()}</button>
          </div>
        </section>

        <aside class="navigator-panel">
          <div class="section-heading">
            <p class="eyebrow">Navigasi</p>
            <h2>Peta soal</h2>
          </div>
          <div class="navigator-grid">
            ${QUESTIONS.map((_, index) => renderNavigatorButton(index)).join("")}
          </div>
          <div class="legend">
            <span><i class="dot answered"></i> Terjawab</span>
            <span><i class="dot marked"></i> Ragu</span>
            <span><i class="dot locked"></i> Dikunci</span>
          </div>
          <button id="submit-test" class="danger-button">Akhiri tryout</button>
        </aside>
      </main>
    </div>
  `;

  document.getElementById("logout-button").addEventListener("click", logout);
  document.querySelector(".brand-button").addEventListener("click", goDashboard);
  document.querySelectorAll(".answer-option").forEach((button) => {
    button.addEventListener("click", () => selectAnswer(button.dataset.answer));
  });
  document.querySelectorAll(".nav-number").forEach((button) => {
    button.addEventListener("click", () => goToQuestion(Number(button.dataset.index)));
  });
  document.getElementById("prev-question").addEventListener("click", previousQuestion);
  document.getElementById("next-question").addEventListener("click", nextQuestion);
  document.getElementById("mark-question").addEventListener("click", toggleMark);
  document.getElementById("submit-test").addEventListener("click", () => {
    if (confirm("Akhiri tryout sekarang? Skor akan dihitung.")) finishAttempt("manual");
  });
}

function renderAnswerOption(key, value, selectedAnswer, isLocked) {
  const selectedClass = selectedAnswer === key ? "selected" : "";
  return `
    <button class="answer-option ${selectedClass}" type="button" data-answer="${key}" ${isLocked ? "disabled" : ""}>
      <span>${key}</span>
      <p>${value}</p>
    </button>
  `;
}

function renderNavigatorButton(index) {
  const classes = ["nav-number"];
  if (index === state.currentIndex) classes.push("current");
  if (state.attempt.answers[index]) classes.push("answered");
  if (state.attempt.marked[index]) classes.push("marked");
  if (isQuestionLocked(index)) classes.push("locked");

  return `
    <button class="${classes.join(" ")}" type="button" data-index="${index}">
      ${index + 1}
    </button>
  `;
}

function renderReview() {
  if (!state.attempt) {
    state.view = "dashboard";
    render();
    return;
  }

  const start = state.reviewStart;
  const end = Math.min(start + TEST_PACKAGE.explanationInterval, QUESTIONS.length);
  markGroupReviewed(start);

  app.innerHTML = `
    <div class="app-shell">
      ${renderTopBar("review")}
      <main class="review-page">
        <section class="section-heading wide">
          <p class="eyebrow">Pembahasan soal</p>
          <h1>Soal ${start + 1}-${end}</h1>
        </section>
        <section class="review-list">
          ${QUESTIONS.slice(start, end)
            .map((question, offset) => renderReviewItem(question, start + offset))
            .join("")}
        </section>
        <div class="review-actions">
          <button id="back-to-test" class="secondary-button">Kembali ke soal</button>
          <button id="continue-after-review" class="primary-button">
            ${end >= QUESTIONS.length ? "Lihat skor" : "Lanjut soal berikutnya"}
          </button>
        </div>
      </main>
    </div>
  `;

  document.getElementById("logout-button").addEventListener("click", logout);
  document.querySelector(".brand-button").addEventListener("click", goDashboard);
  document.getElementById("back-to-test").addEventListener("click", () => {
    state.view = "test";
    state.currentIndex = start;
    render();
  });
  document.getElementById("continue-after-review").addEventListener("click", () => {
    if (end >= QUESTIONS.length) {
      finishAttempt("completed");
      return;
    }
    state.view = "test";
    state.currentIndex = end;
    state.attempt.currentIndex = end;
    saveAttempt();
    render();
  });
}

function renderReviewItem(question, index) {
  const selected = state.attempt.answers[index] || "-";
  const isCorrect = selected === question.correct;
  const status = selected === "-" ? "Belum dijawab" : isCorrect ? "Benar" : "Salah";

  return `
    <article class="review-item ${isCorrect ? "correct" : "wrong"}">
      <div class="review-head">
        <strong>Soal ${index + 1}</strong>
        <span>${status}</span>
      </div>
      <p>${question.text}</p>
      <div class="answer-summary">
        <span>Jawaban peserta: <b>${selected}</b></span>
        <span>Kunci: <b>${question.correct}</b></span>
      </div>
      <p class="explanation">${question.explanation}</p>
    </article>
  `;
}

function renderResult() {
  const result = state.result;
  if (!result) {
    state.view = "dashboard";
    render();
    return;
  }

  app.innerHTML = `
    <div class="app-shell">
      ${renderTopBar("result")}
      <main class="result-page">
        <section class="result-hero">
          <p class="eyebrow">Skor akhir</p>
          <h1>${result.score}%</h1>
          <strong>${resultMoodText(result.score)}</strong>
          <p>${result.totalCorrect} benar, ${result.totalWrong} salah, ${result.totalUnanswered} belum dijawab</p>
        </section>
        <section class="summary-strip">
          ${renderMetric("Akurasi", `${result.accuracy}%`)}
          ${renderMetric("Waktu", formatDuration(result.timeUsedSeconds))}
          ${renderMetric("Total Soal", result.totalQuestions)}
        </section>
        <section class="review-list">
          ${QUESTIONS.map((question, index) => renderFinalReviewItem(question, index, result.answers)).join("")}
        </section>
        <div class="review-actions">
          <button id="result-dashboard" class="secondary-button">Kembali ke dashboard</button>
          <button id="result-retake" class="primary-button">Ulangi tryout</button>
        </div>
      </main>
    </div>
  `;

  document.getElementById("logout-button").addEventListener("click", logout);
  document.querySelector(".brand-button").addEventListener("click", goDashboard);
  document.getElementById("result-dashboard").addEventListener("click", goDashboard);
  document.getElementById("result-retake").addEventListener("click", () => startNewAttempt(false));
}

function renderFinalReviewItem(question, index, answers) {
  const selected = answers[index] || "-";
  const isCorrect = selected === question.correct;
  const status = selected === "-" ? "Belum dijawab" : isCorrect ? "Benar" : "Salah";

  return `
    <article class="review-item ${isCorrect ? "correct" : "wrong"}">
      <div class="review-head">
        <strong>Soal ${index + 1}</strong>
        <span>${status}</span>
      </div>
      <p>${question.text}</p>
      <div class="answer-summary">
        <span>Jawaban peserta: <b>${selected}</b></span>
        <span>Kunci: <b>${question.correct}</b></span>
      </div>
      <p class="explanation">${question.explanation}</p>
    </article>
  `;
}

function handleLogin(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  const username = String(form.get("username")).trim();
  const password = String(form.get("password")).trim();
  const user = USERS.find((item) => item.username === username && item.password === password);

  if (!user) {
    state.error = "Username atau password belum sesuai.";
    renderLogin();
    return;
  }

  state.user = user;
  state.view = "dashboard";
  state.error = "";
  saveSession(user);
  render();
}

function logout() {
  localStorage.removeItem(STORAGE_KEYS.session);
  state = {
    user: null,
    view: "login",
    attempt: null,
    currentIndex: 0,
    reviewStart: 0,
    result: null,
    error: "",
  };
  render();
}

function goDashboard() {
  state.view = "dashboard";
  state.attempt = null;
  state.result = null;
  render();
}

function startNewAttempt(hasActiveAttempt) {
  if (hasActiveAttempt && !confirm("Mulai ulang akan mengganti progres tryout saat ini. Lanjutkan?")) {
    return;
  }

  const now = Date.now();
  state.attempt = {
    id: `attempt-${now}`,
    username: state.user.username,
    testId: TEST_PACKAGE.id,
    title: TEST_PACKAGE.title,
    startedAt: now,
    endsAt: now + TEST_PACKAGE.durationMinutes * 60 * 1000,
    answers: {},
    marked: {},
    reviewedGroups: [],
    currentIndex: 0,
    status: "in_progress",
  };
  state.currentIndex = 0;
  state.view = "test";
  saveAttempt();
  render();
}

function continueAttempt() {
  const attempt = loadAttempt(state.user.username);
  if (!attempt) {
    state.view = "dashboard";
    render();
    return;
  }

  state.attempt = attempt;
  state.currentIndex = attempt.currentIndex || 0;
  state.view = "test";
  render();
}

function selectAnswer(answer) {
  if (isQuestionLocked(state.currentIndex)) return;
  state.attempt.answers[state.currentIndex] = answer;
  saveAttempt();
  renderTest();
  startTimer();
}

function goToQuestion(index) {
  state.currentIndex = index;
  state.attempt.currentIndex = index;
  saveAttempt();
  render();
}

function previousQuestion() {
  if (state.currentIndex === 0) return;
  state.currentIndex -= 1;
  state.attempt.currentIndex = state.currentIndex;
  saveAttempt();
  render();
}

function nextQuestion() {
  const nextIndex = state.currentIndex + 1;
  const groupStart = Math.floor(state.currentIndex / TEST_PACKAGE.explanationInterval) * TEST_PACKAGE.explanationInterval;
  const groupEnd = groupStart + TEST_PACKAGE.explanationInterval - 1;
  const shouldReview = state.currentIndex === groupEnd && !state.attempt.reviewedGroups.includes(groupStart);

  if (shouldReview) {
    state.reviewStart = groupStart;
    state.view = "review";
    saveAttempt();
    render();
    return;
  }

  if (nextIndex >= QUESTIONS.length) {
    finishAttempt("completed");
    return;
  }

  state.currentIndex = nextIndex;
  state.attempt.currentIndex = nextIndex;
  saveAttempt();
  render();
}

function toggleMark() {
  if (isQuestionLocked(state.currentIndex)) return;
  if (state.attempt.marked[state.currentIndex]) {
    delete state.attempt.marked[state.currentIndex];
  } else {
    state.attempt.marked[state.currentIndex] = true;
  }
  saveAttempt();
  render();
}

function nextButtonLabel() {
  const groupStart = Math.floor(state.currentIndex / TEST_PACKAGE.explanationInterval) * TEST_PACKAGE.explanationInterval;
  const groupEnd = groupStart + TEST_PACKAGE.explanationInterval - 1;
  if (state.currentIndex === groupEnd && !state.attempt.reviewedGroups.includes(groupStart)) {
    return "Bahas dulu";
  }
  if (state.currentIndex === QUESTIONS.length - 1) return "Lihat skor";
  return "Lanjut";
}

function markGroupReviewed(start) {
  if (!state.attempt.reviewedGroups.includes(start)) {
    state.attempt.reviewedGroups.push(start);
    saveAttempt();
  }
}

function isQuestionLocked(index) {
  if (!state.attempt) return false;
  const groupStart = Math.floor(index / TEST_PACKAGE.explanationInterval) * TEST_PACKAGE.explanationInterval;
  return state.attempt.reviewedGroups.includes(groupStart);
}

function startTimer() {
  updateTimerText();
  timerInterval = setInterval(() => {
    updateTimerText();
    if (state.attempt && Date.now() >= state.attempt.endsAt) {
      finishAttempt("expired");
    }
  }, 1000);
}

function updateTimerText() {
  const timer = document.getElementById("timer");
  if (!timer || !state.attempt) return;
  const remaining = getRemainingSeconds();
  timer.textContent = formatSeconds(remaining);
  timer.classList.toggle("warning", remaining <= 300);
}

function formatRemainingTime() {
  if (!state.attempt) return "00:00";
  return formatSeconds(getRemainingSeconds());
}

function getRemainingSeconds() {
  if (!state.attempt) return 0;
  return Math.max(0, Math.ceil((state.attempt.endsAt - Date.now()) / 1000));
}

function expireAttemptIfNeeded() {
  if (!state.user) return;
  const activeAttempt = loadAttempt(state.user.username);
  if (!activeAttempt) return;
  if (Date.now() < activeAttempt.endsAt) return;

  state.attempt = activeAttempt;
  finishAttempt("expired", true);
}

function finishAttempt(status, silent = false) {
  if (!state.attempt || !state.user) return;

  const result = calculateResult(state.attempt, status);
  const history = loadHistory(state.user.username);
  saveHistory(state.user.username, [result, ...history].slice(0, 20));
  clearAttempt(state.user.username);

  state.result = result;
  state.attempt = null;
  state.view = silent ? "dashboard" : "result";
  render();
}

function calculateResult(attempt, status) {
  const totalQuestions = QUESTIONS.length;
  let totalCorrect = 0;
  let totalUnanswered = 0;

  QUESTIONS.forEach((question, index) => {
    const answer = attempt.answers[index];
    if (!answer) {
      totalUnanswered += 1;
      return;
    }
    if (answer === question.correct) totalCorrect += 1;
  });

  const totalWrong = totalQuestions - totalCorrect - totalUnanswered;
  const score = Math.round((totalCorrect / totalQuestions) * 100);
  const completedAt = Date.now();
  const timeUsedSeconds = Math.min(
    TEST_PACKAGE.durationMinutes * 60,
    Math.max(0, Math.round((completedAt - attempt.startedAt) / 1000))
  );

  return {
    id: attempt.id,
    title: attempt.title,
    status,
    score,
    accuracy: score,
    totalQuestions,
    totalCorrect,
    totalWrong,
    totalUnanswered,
    timeUsedSeconds,
    completedAt,
    answers: attempt.answers,
  };
}

function formatSeconds(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function formatDuration(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (minutes === 0) return `${seconds} detik`;
  return `${minutes} menit ${seconds} detik`;
}

function resultMoodText(score) {
  if (score >= 85) return "Sangat baik. Pertahankan ritme belajarnya.";
  if (score >= 70) return "Bagus. Tinggal rapikan beberapa bagian.";
  if (score >= 50) return "Cukup baik. Lanjutkan latihan secara konsisten.";
  return "Gunakan hasil ini sebagai bahan evaluasi latihan berikutnya.";
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

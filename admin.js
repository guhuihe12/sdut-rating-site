const STORAGE_KEY = "rate-anything-campus-v1";
const SUBMISSION_STORAGE_KEY = "rate-anything-campus-submissions-v1";

let items = loadItems();
let submissions = loadSubmissions();

const refs = {
  adminCount: document.querySelector("#adminCount"),
  submissionList: document.querySelector("#submissionList")
};

refs.submissionList.addEventListener("click", handleSubmissionAction);
renderAdminPanel();

function loadItems() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function loadSubmissions() {
  try {
    const saved = JSON.parse(localStorage.getItem(SUBMISSION_STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveSubmissions() {
  localStorage.setItem(SUBMISSION_STORAGE_KEY, JSON.stringify(submissions));
}

function renderAdminPanel() {
  const pendingSubmissions = submissions.filter((submission) => submission.status === "pending");
  refs.adminCount.textContent = `${pendingSubmissions.length} 条`;

  if (!pendingSubmissions.length) {
    refs.submissionList.innerHTML = `<div class="empty-state"><strong>暂无收录建议</strong><p>首页提交的新内容会出现在这里。</p></div>`;
    return;
  }

  refs.submissionList.innerHTML = pendingSubmissions
    .map(
      (submission) => `
        <article class="submission-card" data-id="${submission.id}">
          <div class="card-media">${renderImageOrInitial(submission)}</div>
          <div>
            <h3>${escapeHtml(submission.name)}</h3>
            <p class="meta">${escapeHtml(submission.place || "未填写位置")} · ${escapeHtml(submission.category)}</p>
            <p class="description">${escapeHtml(submission.description || "暂无简介")}</p>
            <div class="tags">${renderTags(submission.tags)}</div>
          </div>
          <div class="submission-actions">
            <button class="primary-btn" type="button" data-action="approve">收录</button>
            <button class="ghost-btn" type="button" data-action="reject">忽略</button>
          </div>
        </article>
      `
    )
    .join("");
}

function handleSubmissionAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const card = button.closest(".submission-card");
  const submission = submissions.find((entry) => entry.id === card?.dataset.id);
  if (!submission) return;

  if (button.dataset.action === "approve") {
    items = [
      {
        id: crypto.randomUUID(),
        name: submission.name,
        category: submission.category,
        place: submission.place,
        tags: submission.tags,
        description: submission.description,
        image: submission.image,
        createdAt: new Date().toISOString(),
        reviews: []
      },
      ...items
    ];
    submission.status = "approved";
    saveItems();
  } else {
    submission.status = "rejected";
  }

  saveSubmissions();
  renderAdminPanel();
}

function renderImageOrInitial(item) {
  if (item.image) return `<img src="${item.image}" alt="${escapeHtml(item.name)}" />`;
  return `<span>${escapeHtml(item.name.slice(0, 1) || "?")}</span>`;
}

function renderTags(tags = []) {
  if (!tags.length) return `<span>无标签</span>`;
  return tags.slice(0, 4).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

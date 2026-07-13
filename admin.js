const api = createSupabaseRestClient(window.SDUT_SUPABASE);
const ADMIN_SESSION_KEY = "sdut-rating-admin-session";

let session = loadSession();
let submissions = [];
let publishedItems = [];

const refs = {
  loginPanel: document.querySelector("#loginPanel"),
  adminPanel: document.querySelector("#adminPanel"),
  publishedPanel: document.querySelector("#publishedPanel"),
  loginForm: document.querySelector("#loginForm"),
  logoutButton: document.querySelector("#logoutButton"),
  adminEmail: document.querySelector("#adminEmail"),
  adminCount: document.querySelector("#adminCount"),
  submissionList: document.querySelector("#submissionList"),
  publishedCount: document.querySelector("#publishedCount"),
  publishedList: document.querySelector("#publishedList"),
  toast: document.querySelector("#toast")
};

refs.loginForm.addEventListener("submit", handleLogin);
refs.logoutButton.addEventListener("click", handleLogout);
refs.submissionList.addEventListener("click", handleSubmissionAction);
refs.publishedList.addEventListener("click", handlePublishedAction);
refs.publishedList.addEventListener("change", handlePublishedAction);

boot();

function createSupabaseRestClient(config) {
  async function request(path, options = {}, accessToken = "") {
    const response = await fetch(`${config.url}${path}`, {
      ...options,
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${accessToken || config.key}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers ?? {})
      }
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || `Request failed: ${response.status}`);
    }

    if (response.status === 204) return null;
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  return {
    signIn: (email, password) =>
      request("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: JSON.stringify({ email, password })
      }),
    get: (path, accessToken) => request(path, {}, accessToken),
    post: (path, body, accessToken) =>
      request(path, { method: "POST", body: JSON.stringify(body), headers: { Prefer: "return=representation" } }, accessToken),
    patch: (path, body, accessToken) =>
      request(path, { method: "PATCH", body: JSON.stringify(body), headers: { Prefer: "return=representation" } }, accessToken),
    delete: (path, accessToken) => request(path, { method: "DELETE", headers: { Prefer: "return=minimal" } }, accessToken)
  };
}

function boot() {
  if (!session?.access_token) {
    showLogin();
    return;
  }

  showAdmin();
  loadAdminData();
}

function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(ADMIN_SESSION_KEY));
  } catch {
    return null;
  }
}

function saveSession(nextSession) {
  session = nextSession;
  localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(nextSession));
}

function clearSession() {
  session = null;
  localStorage.removeItem(ADMIN_SESSION_KEY);
}

function showLogin() {
  refs.loginPanel.hidden = false;
  refs.adminPanel.hidden = true;
  refs.publishedPanel.hidden = true;
  refs.logoutButton.hidden = true;
}

function showAdmin() {
  refs.loginPanel.hidden = true;
  refs.adminPanel.hidden = false;
  refs.publishedPanel.hidden = false;
  refs.logoutButton.hidden = false;
  refs.adminEmail.textContent = session?.user?.email || "";
}

async function handleLogin(event) {
  event.preventDefault();
  const formData = new FormData(refs.loginForm);
  const submitButton = refs.loginForm.querySelector("button[type='submit']");
  submitButton.disabled = true;

  try {
    const result = await api.signIn(String(formData.get("email")).trim(), String(formData.get("password")));
    saveSession(result);
    refs.loginForm.reset();
    showAdmin();
    await loadAdminData();
    showToast("已登录");
  } catch (error) {
    console.error(error);
    showToast("登录失败，请检查邮箱和密码");
  } finally {
    submitButton.disabled = false;
  }
}

function handleLogout() {
  clearSession();
  submissions = [];
  publishedItems = [];
  renderAdminPanel();
  renderPublishedPanel();
  showLogin();
}

async function loadAdminData() {
  await Promise.all([loadSubmissions(), loadPublishedItems()]);
}

async function loadSubmissions() {
  try {
    submissions = await api.get(
      "/rest/v1/teacher_submissions?select=id,name,category,place,tags,description,image_url,status,created_at&status=eq.pending&order=created_at.desc",
      session.access_token
    );
    renderAdminPanel();
  } catch (error) {
    console.error(error);
    clearSession();
    showLogin();
    showToast("后台登录已过期，请重新登录");
  }
}

async function loadPublishedItems() {
  try {
    publishedItems = await api.get(
      "/rest/v1/teachers?select=id,name,category,place,tags,description,image_url,created_at,reviews(id,score,content,status,created_at)&order=created_at.desc",
      session.access_token
    );
    renderPublishedPanel();
  } catch (error) {
    console.error(error);
    showToast("已收录内容加载失败");
  }
}

function renderAdminPanel() {
  refs.adminCount.textContent = `${submissions.length} 条`;

  if (!submissions.length) {
    refs.submissionList.innerHTML = `<div class="empty-state"><strong>暂无收录建议</strong><p>首页提交的新内容会出现在这里。</p></div>`;
    return;
  }

  refs.submissionList.innerHTML = submissions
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

function renderPublishedPanel() {
  refs.publishedCount.textContent = `${publishedItems.length} 条`;

  if (!publishedItems.length) {
    refs.publishedList.innerHTML = `<div class="empty-state"><strong>暂无已收录内容</strong><p>收录建议通过后会出现在这里。</p></div>`;
    return;
  }

  refs.publishedList.innerHTML = publishedItems
    .map(
      (item) => `
        <article class="submission-card" data-id="${item.id}">
          <div class="card-media">${renderImageOrInitial(item)}</div>
          <div>
            <h3>${escapeHtml(item.name)}</h3>
            <p class="meta">${escapeHtml(item.place || "未填写位置")}</p>
            <p class="description">${escapeHtml(item.description || "暂无简介")}</p>
            <div class="tags">${renderTags(item.tags)}</div>
            <label class="category-edit">
              <span>分类</span>
              <select data-action="category" data-id="${item.id}">
                ${renderCategoryOptions(item.category)}
              </select>
            </label>
            <div class="admin-review-list">
              ${renderAdminReviews(item)}
            </div>
          </div>
          <div class="submission-actions">
            <button class="danger-btn" type="button" data-action="delete">删除</button>
          </div>
        </article>
      `
    )
    .join("");
}

async function handleSubmissionAction(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const card = button.closest(".submission-card");
  const submission = submissions.find((entry) => entry.id === card?.dataset.id);
  if (!submission) return;

  button.disabled = true;

  try {
    if (button.dataset.action === "approve") {
      await api.post(
        "/rest/v1/teachers",
        {
          name: submission.name,
          category: submission.category,
          place: submission.place,
          tags: submission.tags || [],
          description: submission.description,
          image_url: submission.image_url
        },
        session.access_token
      );
      await markSubmission(submission.id, "approved");
      await loadPublishedItems();
      showToast("已收录到首页");
    } else {
      await markSubmission(submission.id, "rejected");
      showToast("已忽略");
    }

    submissions = submissions.filter((entry) => entry.id !== submission.id);
    renderAdminPanel();
  } catch (error) {
    console.error(error);
    button.disabled = false;
    showToast("操作失败，请重新登录后再试");
  }
}

async function handlePublishedAction(event) {
  const categorySelect = event.target.closest("select[data-action='category']");
  if (categorySelect) {
    await handleCategoryChange(categorySelect);
    return;
  }

  const reviewButton = event.target.closest("button[data-action='delete-review']");
  if (reviewButton) {
    await handleReviewDelete(reviewButton);
    return;
  }

  const button = event.target.closest("button[data-action='delete']");
  if (!button) return;

  const card = button.closest(".submission-card");
  const item = publishedItems.find((entry) => entry.id === card?.dataset.id);
  if (!item) return;

  const ok = window.confirm(`确定删除“${item.name}”吗？删除后首页会看不到，对应评价也会一起删除。`);
  if (!ok) return;

  button.disabled = true;

  try {
    await api.delete(`/rest/v1/teachers?id=eq.${encodeURIComponent(item.id)}`, session.access_token);
    publishedItems = publishedItems.filter((entry) => entry.id !== item.id);
    renderPublishedPanel();
    showToast("已删除");
  } catch (error) {
    console.error(error);
    button.disabled = false;
    showToast("删除失败，请重新登录后再试");
  }
}

async function handleCategoryChange(select) {
  const item = publishedItems.find((entry) => entry.id === select.dataset.id);
  if (!item) return;

  const oldCategory = item.category;
  const nextCategory = select.value;
  select.disabled = true;

  try {
    await api.patch(
      `/rest/v1/teachers?id=eq.${encodeURIComponent(item.id)}`,
      { category: nextCategory },
      session.access_token
    );
    item.category = nextCategory;
    showToast("分类已更新");
  } catch (error) {
    console.error(error);
    select.value = oldCategory;
    showToast("分类修改失败，请重新登录后再试");
  } finally {
    select.disabled = false;
  }
}

async function handleReviewDelete(button) {
  const itemCard = button.closest(".submission-card");
  const item = publishedItems.find((entry) => entry.id === itemCard?.dataset.id);
  if (!item) return;

  const reviewId = button.dataset.reviewId;
  const review = (item.reviews || []).find((entry) => entry.id === reviewId);
  if (!review) return;

  const ok = window.confirm("确定删除这条评价吗？");
  if (!ok) return;

  button.disabled = true;

  try {
    await api.delete(`/rest/v1/reviews?id=eq.${encodeURIComponent(reviewId)}`, session.access_token);
    item.reviews = item.reviews.filter((entry) => entry.id !== reviewId);
    renderPublishedPanel();
    showToast("评价已删除");
  } catch (error) {
    console.error(error);
    button.disabled = false;
    showToast("评价删除失败，请重新登录后再试");
  }
}

async function markSubmission(id, status) {
  const query = `/rest/v1/teacher_submissions?id=eq.${encodeURIComponent(id)}`;
  return api.patch(query, { status, reviewed_at: new Date().toISOString() }, session.access_token);
}

function renderCategoryOptions(current) {
  return ["老师", "课程", "食堂", "宿舍", "社团", "服务", "其它"]
    .map((category) => `<option value="${category}" ${category === current ? "selected" : ""}>${category}</option>`)
    .join("");
}

function renderAdminReviews(item) {
  const reviews = (item.reviews || []).filter((review) => review.status !== "hidden");
  if (!reviews.length) return `<div class="admin-review-empty">暂无评价</div>`;

  return reviews
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .map(
      (review) => `
        <article class="admin-review-card">
          <div>
            <strong>${review.score} 分</strong>
            <time>${new Date(review.created_at).toLocaleDateString("zh-CN")}</time>
            <p>${escapeHtml(review.content || "")}</p>
          </div>
          <button class="danger-btn compact-btn" type="button" data-action="delete-review" data-review-id="${review.id}">删除评价</button>
        </article>
      `
    )
    .join("");
}

function renderImageOrInitial(item) {
  if (item.image_url) return `<img src="${item.image_url}" alt="${escapeHtml(item.name)}" />`;
  return `<span>${escapeHtml(item.name.slice(0, 1) || "?")}</span>`;
}

function renderTags(tags = []) {
  if (!tags.length) return `<span>无标签</span>`;
  return tags.slice(0, 4).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
}

function showToast(message) {
  refs.toast.textContent = message;
  refs.toast.hidden = false;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    refs.toast.hidden = true;
  }, 2600);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

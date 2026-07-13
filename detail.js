const api = createSupabaseRestClient(window.SDUT_SUPABASE);

const refs = {
  page: document.querySelector("#detailPage"),
  toast: document.querySelector("#toast")
};

let item = null;

loadDetail();

function createSupabaseRestClient(config) {
  const baseHeaders = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`
  };

  async function request(path, options = {}) {
    const response = await fetch(`${config.url}${path}`, {
      ...options,
      headers: {
        ...baseHeaders,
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
    get: (path) => request(path),
    post: (path, body) => request(path, { method: "POST", body: JSON.stringify(body), headers: { Prefer: "return=representation" } })
  };
}

async function loadDetail() {
  const id = new URLSearchParams(window.location.search).get("id");
  if (!id) {
    renderMissing("没有找到这个页面", "请从首页点击具体对象进入。");
    return;
  }

  try {
    const rows = await api.get(
      `/rest/v1/teachers?select=id,name,category,place,tags,description,image_url,created_at,reviews(id,score,content,status,created_at)&id=eq.${encodeURIComponent(id)}`
    );
    item = rows[0] ? fromTeacherRow(rows[0]) : null;
    if (!item) {
      renderMissing("这个对象不存在", "它可能还没有被收录，或者已经被管理员删除。");
      return;
    }
    document.title = `${item.name} - 评价详情`;
    renderDetailPage();
  } catch (error) {
    console.error(error);
    renderMissing("加载失败", "请稍后刷新再试。");
  }
}

function fromTeacherRow(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    place: row.place || "",
    tags: row.tags || [],
    description: row.description || "",
    image: row.image_url || "",
    createdAt: row.created_at,
    reviews: (row.reviews || [])
      .filter((review) => review.status !== "hidden")
      .map((review) => ({
        id: review.id,
        score: review.score,
        text: review.content,
        createdAt: review.created_at
      }))
  };
}

function renderDetailPage() {
  refs.page.innerHTML = `
    <section class="detail-hero-page">
      <div class="detail-media detail-page-media">
        ${renderImageOrInitial(item)}
        <span class="category-pill">${escapeHtml(item.category)}</span>
      </div>
      <div class="detail-page-copy">
        <p class="eyebrow">${escapeHtml(item.category)}</p>
        <h2>${escapeHtml(item.name)}</h2>
        <p class="meta">${escapeHtml(item.place || "未填写位置")}</p>
        <p class="description">${escapeHtml(item.description || "暂无简介")}</p>
        <div class="tags">${renderTags(item.tags)}</div>
        <div class="detail-page-score">
          <strong>${formatScore(item)}</strong>
          <span>${item.reviews.length} 条评价</span>
          <span class="stars">${renderStars(getAverage(item))}</span>
        </div>
      </div>
    </section>

    <section class="detail-review-section">
      <div class="section-head">
        <h2>全部评价</h2>
        <span>${item.reviews.length} 条</span>
      </div>
      ${renderReviewForm()}
      <div class="review-list all-reviews">
        ${renderReviews()}
      </div>
    </section>
  `;

  refs.page.querySelector(".review-form").addEventListener("submit", handleAddReview);
}

function renderReviewForm() {
  return `
    <form class="review-form" data-id="${item.id}">
      <label>
        <span>打分</span>
        <div class="rating-picker">
          ${[1, 2, 3, 4, 5]
            .map(
              (score) => `
                <label aria-label="${score} 分">
                  <input type="radio" name="score" value="${score}" ${score === 5 ? "checked" : ""} />
                  <span>${score}</span>
                </label>
              `
            )
            .join("")}
        </div>
      </label>
      <label>
        <span>评价</span>
        <textarea name="text" rows="3" maxlength="180" required placeholder="写下真实体验"></textarea>
      </label>
      <button class="primary-btn" type="submit">提交评价</button>
    </form>
  `;
}

function renderReviews() {
  if (!item.reviews.length) {
    return `<div class="review-card"><p class="review-text">暂无评价。</p></div>`;
  }

  return [...item.reviews]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(
      (review) => `
        <article class="review-card">
          <div class="review-head">
            <strong>${review.score} 分</strong>
            <time>${new Date(review.createdAt).toLocaleDateString("zh-CN")}</time>
          </div>
          <p class="review-text">${escapeHtml(review.text)}</p>
        </article>
      `
    )
    .join("");
}

async function handleAddReview(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submitButton = form.querySelector("button[type='submit']");
  submitButton.disabled = true;

  try {
    const formData = new FormData(form);
    const reviewText = String(formData.get("text")).trim();
    const moderation = window.SDUT_MODERATION.validateReview(reviewText);
    if (!moderation.ok) {
      showToast("评价包含不合适词语，请修改后再提交");
      return;
    }

    const [savedReview] = await api.post("/rest/v1/reviews", {
      teacher_id: item.id,
      score: Number(formData.get("score")),
      content: reviewText,
      status: "published"
    });

    item.reviews.push({
      id: savedReview.id,
      score: savedReview.score,
      text: savedReview.content,
      createdAt: savedReview.created_at
    });

    form.reset();
    showToast("评价已提交");
    renderDetailPage();
  } catch (error) {
    console.error(error);
    showToast(getReviewErrorMessage(error));
  } finally {
    submitButton.disabled = false;
  }
}

function getReviewErrorMessage(error) {
  const message = String(error?.message || "");
  if (message.includes("sensitive")) return "评价包含不合适词语，请修改后再提交";
  return "评价提交失败，请稍后再试";
}

function renderMissing(title, message) {
  refs.page.innerHTML = `<div class="empty-state"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(message)}</p></div>`;
}

function getAverage(entry) {
  if (!entry.reviews.length) return 0;
  const total = entry.reviews.reduce((sum, review) => sum + Number(review.score), 0);
  return total / entry.reviews.length;
}

function formatScore(entry) {
  const average = getAverage(entry);
  return average ? average.toFixed(1) : "-";
}

function renderImageOrInitial(entry) {
  if (entry.image) return `<img src="${entry.image}" alt="${escapeHtml(entry.name)}" />`;
  return `<span>${escapeHtml(entry.name.slice(0, 1) || "?")}</span>`;
}

function renderTags(tags = []) {
  if (!tags.length) return `<span>无标签</span>`;
  return tags.slice(0, 6).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
}

function renderStars(score) {
  const rounded = Math.round(score);
  return "★★★★★"
    .split("")
    .map((star, index) => (index < rounded ? star : "☆"))
    .join("");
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

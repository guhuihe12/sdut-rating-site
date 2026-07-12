const STORAGE_KEY = "rate-anything-campus-v1";
const SUBMISSION_STORAGE_KEY = "rate-anything-campus-submissions-v1";

const fallbackItems = [
  {
    id: crypto.randomUUID(),
    name: "高数张老师",
    category: "老师",
    place: "理学院",
    tags: ["讲得清楚", "作业适中", "答疑快"],
    description: "板书很有条理，考试重点会提前提醒，适合认真跟课。",
    image: "",
    createdAt: "2026-07-01T09:00:00.000Z",
    reviews: [
      { score: 5, text: "课堂节奏稳，复习资料很实用。", createdAt: "2026-07-03T10:20:00.000Z" },
      { score: 4, text: "作业不算少，但批改反馈及时。", createdAt: "2026-07-05T15:10:00.000Z" }
    ]
  },
  {
    id: crypto.randomUUID(),
    name: "二食堂麻辣烫",
    category: "食堂",
    place: "东区二食堂",
    tags: ["分量足", "排队久", "可选多"],
    description: "晚饭高峰人很多，口味稳定，青菜和豆制品选择多。",
    image: "",
    createdAt: "2026-07-02T12:30:00.000Z",
    reviews: [
      { score: 4, text: "汤底比想象中清爽，价格还行。", createdAt: "2026-07-04T18:00:00.000Z" }
    ]
  },
  {
    id: crypto.randomUUID(),
    name: "校园网报修",
    category: "服务",
    place: "信息中心",
    tags: ["响应快", "流程简单"],
    description: "线上提交后通常半天内有人联系，宿舍断网时很有用。",
    image: "",
    createdAt: "2026-07-04T08:45:00.000Z",
    reviews: [
      { score: 5, text: "晚上提交，第二天上午就解决了。", createdAt: "2026-07-06T11:30:00.000Z" }
    ]
  }
];

let items = loadItems();
let submissions = loadSubmissions();
let selectedId = items[0]?.id ?? null;

const refs = {
  grid: document.querySelector("#itemGrid"),
  empty: document.querySelector("#emptyState"),
  detail: document.querySelector("#detailContent"),
  search: document.querySelector("#searchInput"),
  category: document.querySelector("#categoryFilter"),
  sort: document.querySelector("#sortSelect"),
  resultCount: document.querySelector("#resultCount"),
  totalItems: document.querySelector("#totalItems"),
  totalReviews: document.querySelector("#totalReviews"),
  topScore: document.querySelector("#topScore"),
  toast: document.querySelector("#toast"),
  dialog: document.querySelector("#itemDialog"),
  openDialog: document.querySelector("#openAddDialog"),
  closeDialog: document.querySelector("#closeItemDialog"),
  form: document.querySelector("#itemForm"),
  resetForm: document.querySelector("#resetItemForm")
};

refs.search.addEventListener("input", render);
refs.category.addEventListener("change", render);
refs.sort.addEventListener("change", render);
refs.openDialog.addEventListener("click", () => refs.dialog.showModal());
refs.closeDialog.addEventListener("click", () => refs.dialog.close());
refs.resetForm.addEventListener("click", () => refs.form.reset());
refs.form.addEventListener("submit", handleAddItem);

render();

function loadItems() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) && saved.length ? saved : fallbackItems;
  } catch {
    return fallbackItems;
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

function getAverage(item) {
  if (!item.reviews.length) return 0;
  const total = item.reviews.reduce((sum, review) => sum + Number(review.score), 0);
  return total / item.reviews.length;
}

function formatScore(item) {
  const average = getAverage(item);
  return average ? average.toFixed(1) : "-";
}

function getFilteredItems() {
  const keyword = refs.search.value.trim().toLowerCase();
  const category = refs.category.value;

  return items
    .filter((item) => {
      const haystack = [item.name, item.category, item.place, item.description, ...(item.tags ?? [])].join(" ").toLowerCase();
      const matchesKeyword = !keyword || haystack.includes(keyword);
      const matchesCategory = category === "all" || item.category === category;
      return matchesKeyword && matchesCategory;
    })
    .sort((a, b) => {
      if (refs.sort.value === "score") return getAverage(b) - getAverage(a);
      if (refs.sort.value === "newest") return new Date(b.createdAt) - new Date(a.createdAt);
      return b.reviews.length - a.reviews.length || getAverage(b) - getAverage(a);
    });
}

function render() {
  const filtered = getFilteredItems();
  if (!filtered.some((item) => item.id === selectedId)) {
    selectedId = filtered[0]?.id ?? items[0]?.id ?? null;
  }

  refs.grid.innerHTML = filtered.map((item, index) => renderItemCard(item, index)).join("");
  refs.empty.hidden = filtered.length > 0;
  refs.resultCount.textContent = `${filtered.length} 条`;

  refs.grid.querySelectorAll(".item-card").forEach((card) => {
    card.addEventListener("click", () => {
      selectedId = card.dataset.id;
      render();
    });
  });

  renderStats();
  renderDetail();
}

function renderStats() {
  const totalReviews = items.reduce((sum, item) => sum + item.reviews.length, 0);
  const topAverage = items.reduce((top, item) => Math.max(top, getAverage(item)), 0);
  refs.totalItems.textContent = items.length;
  refs.totalReviews.textContent = totalReviews;
  refs.topScore.textContent = topAverage ? topAverage.toFixed(1) : "0.0";
}

function renderItemCard(item, index) {
  const active = item.id === selectedId ? " active" : "";
  const average = getAverage(item);
  const scoreWidth = Math.max(8, (average / 5) * 100);
  const latestReview = getLatestReview(item);
  return `
    <button class="item-card${active}" type="button" data-id="${item.id}" aria-label="查看 ${escapeHtml(item.name)}">
      <div class="rank-mark">${index + 1}</div>
      <div class="card-media">
        ${renderImageOrInitial(item)}
      </div>
      <div class="card-main">
        <div class="card-title-row">
          <div>
            <h3>${escapeHtml(item.name)}</h3>
            <p class="meta">${escapeHtml(item.place || "未填写位置")} · ${escapeHtml(item.category)}</p>
          </div>
          <div class="score-badge">
            <strong>${formatScore(item)}</strong>
            <span>综合分</span>
          </div>
        </div>
        <p class="description">${escapeHtml(latestReview || item.description || "暂无简介")}</p>
        <div class="score-meter" aria-hidden="true"><i style="width:${scoreWidth}%"></i></div>
        <div class="tags">${renderTags(item.tags)}</div>
        <div class="card-foot">
          <span>${item.reviews.length} 条评价</span>
          <span class="stars">${renderStars(getAverage(item))}</span>
        </div>
      </div>
    </button>
  `;
}

function renderDetail() {
  const item = items.find((entry) => entry.id === selectedId);
  if (!item) {
    refs.detail.innerHTML = `<div class="empty-state"><strong>还没有对象</strong><p>点击右上角新增。</p></div>`;
    return;
  }

  refs.detail.innerHTML = `
    <div class="detail-media">
      ${renderImageOrInitial(item)}
      <span class="category-pill">${escapeHtml(item.category)}</span>
    </div>
    <div class="detail-head">
      <div>
        <h2>${escapeHtml(item.name)}</h2>
        <p class="meta">${escapeHtml(item.place || "未填写位置")}</p>
      </div>
      <div class="detail-score">
        <strong>${formatScore(item)}</strong>
        <span>${item.reviews.length} 条</span>
      </div>
    </div>
    <p class="description">${escapeHtml(item.description || "暂无简介")}</p>
    <div class="tags">${renderTags(item.tags)}</div>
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
    <div class="review-list">
      ${renderReviews(item)}
    </div>
  `;

  refs.detail.querySelector(".review-form").addEventListener("submit", handleAddReview);
}

function renderReviews(item) {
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

function getLatestReview(item) {
  if (!item.reviews.length) return "";
  return [...item.reviews].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0].text;
}

function renderImageOrInitial(item) {
  if (item.image) return `<img src="${item.image}" alt="${escapeHtml(item.name)}" />`;
  return `<span>${escapeHtml(item.name.slice(0, 1) || "?")}</span>`;
}

function renderTags(tags = []) {
  if (!tags.length) return `<span>无标签</span>`;
  return tags.slice(0, 4).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
}

function renderStars(score) {
  const rounded = Math.round(score);
  return "★★★★★"
    .split("")
    .map((star, index) => (index < rounded ? star : "☆"))
    .join("");
}

async function handleAddItem(event) {
  event.preventDefault();
  const formData = new FormData(refs.form);
  const imageFile = formData.get("image");
  const image = imageFile && imageFile.size ? await fileToDataUrl(imageFile) : "";
  const tags = String(formData.get("tags") || "")
    .split(/[,，]/)
    .map((tag) => tag.trim())
    .filter(Boolean);

  const submission = {
    id: crypto.randomUUID(),
    name: String(formData.get("name")).trim(),
    category: String(formData.get("category")),
    place: String(formData.get("place") || "").trim(),
    tags,
    description: String(formData.get("description") || "").trim(),
    image,
    status: "pending",
    createdAt: new Date().toISOString(),
    submitter: "匿名同学",
    reviews: []
  };

  submissions = [submission, ...submissions];
  saveSubmissions();
  refs.form.reset();
  refs.dialog.close();
  showToast("已收到你的收录建议");
  render();
}

function handleAddReview(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const item = items.find((entry) => entry.id === form.dataset.id);
  if (!item) return;

  const formData = new FormData(form);
  item.reviews.push({
    score: Number(formData.get("score")),
    text: String(formData.get("text")).trim(),
    createdAt: new Date().toISOString()
  });

  saveItems();
  render();
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", reject);
    reader.readAsDataURL(file);
  });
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

const api = createSupabaseRestClient(window.SDUT_SUPABASE);

const fallbackItems = [
  {
    id: "demo-math",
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
    ],
    demo: true
  },
  {
    id: "demo-food",
    name: "二食堂麻辣烫",
    category: "食堂",
    place: "东区二食堂",
    tags: ["分量足", "排队久", "可选多"],
    description: "晚饭高峰人很多，口味稳定，青菜和豆制品选择多。",
    image: "",
    createdAt: "2026-07-02T12:30:00.000Z",
    reviews: [{ score: 4, text: "汤底比想象中清爽，价格还行。", createdAt: "2026-07-04T18:00:00.000Z" }],
    demo: true
  },
  {
    id: "demo-network",
    name: "校园网报修",
    category: "服务",
    place: "信息中心",
    tags: ["响应快", "流程简单"],
    description: "线上提交后通常半天内有人联系，宿舍断网时很有用。",
    image: "",
    createdAt: "2026-07-04T08:45:00.000Z",
    reviews: [{ score: 5, text: "晚上提交，第二天上午就解决了。", createdAt: "2026-07-06T11:30:00.000Z" }],
    demo: true
  }
];

let items = [];
let selectedId = null;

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
  resetForm: document.querySelector("#resetItemForm"),
  itemName: document.querySelector("#itemName"),
  itemCategory: document.querySelector("#itemCategory"),
  itemPlace: document.querySelector("#itemPlace"),
  itemDescription: document.querySelector("#itemDescription"),
  categoryHint: document.querySelector("#categoryHint")
};

let categoryManuallyChanged = false;
let isAutoSettingCategory = false;

refs.search.addEventListener("input", render);
refs.category.addEventListener("change", render);
refs.sort.addEventListener("change", render);
refs.openDialog.addEventListener("click", () => refs.dialog.showModal());
refs.closeDialog.addEventListener("click", () => refs.dialog.close());
refs.resetForm.addEventListener("click", () => {
  refs.form.reset();
  categoryManuallyChanged = false;
  updateAutoCategory();
});
refs.form.addEventListener("submit", handleAddItem);
refs.itemCategory.addEventListener("change", () => {
  if (!isAutoSettingCategory) categoryManuallyChanged = true;
});
[refs.itemName, refs.itemPlace, refs.itemDescription].forEach((input) => {
  input.addEventListener("input", updateAutoCategory);
});

loadItems();

async function loadItems() {
  try {
    const rows = await api.get(
      "/rest/v1/teachers?select=id,name,category,place,tags,description,image_url,created_at,reviews(id,score,content,status,created_at)&order=created_at.desc"
    );
    items = rows.map(fromTeacherRow);
    if (!items.length) items = fallbackItems;
  } catch (error) {
    console.error(error);
    items = fallbackItems;
    showToast("数据库连接暂时不可用，正在显示示例内容");
  }

  selectedId = items[0]?.id ?? null;
  render();
}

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
    post: (path, body, options = {}) =>
      request(path, {
        method: "POST",
        body: JSON.stringify(body),
        headers: { Prefer: options.minimal ? "return=minimal" : "return=representation" }
      })
  };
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

function updateAutoCategory() {
  if (categoryManuallyChanged) {
    refs.categoryHint.textContent = "已按手动选择保存";
    return;
  }

  const detected = detectCategory({
    name: refs.itemName.value,
    place: refs.itemPlace.value,
    description: refs.itemDescription.value
  });

  isAutoSettingCategory = true;
  refs.itemCategory.value = detected;
  isAutoSettingCategory = false;
  refs.categoryHint.textContent = `已自动识别为：${detected}`;
}

function detectCategory({ name = "", place = "", description = "" }) {
  const text = `${name} ${place} ${description}`.toLowerCase();
  const rules = [
    ["食堂", ["食堂", "餐厅", "麻辣烫", "米线", "盖饭", "炒饭", "面馆", "窗口", "饭菜", "早餐", "午饭", "晚饭"]],
    ["宿舍", ["宿舍", "寝室", "公寓", "洗衣房", "热水", "门禁", "宿管"]],
    ["社团", ["社团", "协会", "学生会", "部门", "招新", "活动", "组织"]],
    ["服务", ["校园网", "报修", "教务", "图书馆", "快递", "校医院", "后勤", "浴室", "打印", "办事", "服务"]],
    ["课程", ["课程", "上课", "实验", "高数", "线代", "英语", "物理", "思政", "体育", "程序设计", "计算机", "选修", "必修"]],
    ["老师", ["老师", "教授", "讲师", "导师", "辅导员", "院长", "教师"]]
  ];

  const matched = rules.find(([, words]) => words.some((word) => text.includes(word)));
  if (matched) return matched[0];
  if (/^[\u4e00-\u9fa5]{2,4}(老师|教授|讲师)$/.test(name.trim())) return "老师";
  return "其它";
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
    <a class="item-card${active}" href="detail.html?id=${encodeURIComponent(item.id)}" data-id="${item.id}" aria-label="查看 ${escapeHtml(item.name)} 的全部评价">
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
          <span class="stars">查看详情</span>
        </div>
      </div>
    </a>
  `;
}

function renderDetail() {
  const item = items.find((entry) => entry.id === selectedId);
  if (!item) {
    refs.detail.innerHTML = `<div class="empty-state"><strong>还没有对象</strong><p>点击右上角提交一个收录建议。</p></div>`;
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
    ${item.demo ? "" : `<a class="ghost-link detail-open-link" href="detail.html?id=${encodeURIComponent(item.id)}">查看完整评价页</a>`}
    ${
      item.demo
        ? `<div class="review-card"><p class="review-text">这是示例内容。你收录真实对象后，同学就可以在这里提交评价。</p></div>`
        : renderReviewForm(item)
    }
    <div class="review-list">
      ${renderReviews(item)}
    </div>
  `;

  const form = refs.detail.querySelector(".review-form");
  if (form) form.addEventListener("submit", handleAddReview);
}

function renderReviewForm(item) {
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
  const submitButton = refs.form.querySelector("button[type='submit']");
  submitButton.disabled = true;

  try {
    const formData = new FormData(refs.form);
    const imageFile = formData.get("image");
    const image = imageFile && imageFile.size ? await fileToDataUrl(imageFile) : "";
    const tags = String(formData.get("tags") || "")
      .split(/[,，]/)
      .map((tag) => tag.trim())
      .filter(Boolean);

    await api.post(
      "/rest/v1/teacher_submissions",
      {
        name: String(formData.get("name")).trim(),
        category: String(formData.get("category") || detectCategory({
          name: formData.get("name"),
          place: formData.get("place"),
          description: formData.get("description")
        })),
        place: String(formData.get("place") || "").trim(),
        tags,
        description: String(formData.get("description") || "").trim(),
        image_url: image,
        status: "pending"
      },
      { minimal: true }
    );

    refs.form.reset();
    refs.dialog.close();
    showToast("已收到你的收录建议");
  } catch (error) {
    console.error(error);
    showToast("提交失败，请稍后再试");
  } finally {
    submitButton.disabled = false;
  }
}

async function handleAddReview(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const item = items.find((entry) => entry.id === form.dataset.id);
  if (!item) return;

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

    const review = {
      teacher_id: item.id,
      score: Number(formData.get("score")),
      content: reviewText,
      status: "published"
    };

    const [savedReview] = await api.post("/rest/v1/reviews", review);
    item.reviews.push({
      id: savedReview.id,
      score: savedReview.score,
      text: savedReview.content,
      createdAt: savedReview.created_at
    });

    form.reset();
    showToast("评价已提交");
    render();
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

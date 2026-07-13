# 山理工评分广场部署说明

这个项目现在是静态网页 + Supabase 数据库。网页可以放在 GitHub Pages 或 Vercel，数据统一存在 Supabase。

## 现在这版能做什么

- 任何人都能打开网站
- 学生可以提交想新增的老师或校园对象作为收录建议
- 学生可以给已经收录的对象打分和评价
- 公开首页不展示后台流程，观感更像正常社区产品
- 你可以在单独的 `admin.html` 页面登录并处理收录建议

## 推荐上线方案

### 1. 把代码放到 GitHub

把 `rating-anything-site` 目录作为仓库内容提交。

### 2. 用 Vercel 发布

在 Vercel 导入 GitHub 仓库，直接部署。

部署后别人就可以通过 `*.vercel.app` 地址访问。

### 3. 用 Supabase 存数据

创建一个 Supabase 项目，执行 `supabase-schema.sql`。

本项目已经在 `supabase-config.js` 里填好了当前 Supabase 地址和 Publishable key。

### 4. 后台权限只保留你自己

把你的邮箱设为 `admin`，普通学生只允许提交建议，不允许改已发布数据。

## 数据流

- `teacher_submissions`：学生提交的收录建议
- `teachers`：审核通过后发布
- `reviews`：公开评价

## 你要填的配置

- Supabase 项目 URL
- Supabase Publishable key
- 你的管理员邮箱

## 每次改完以后要重新上传的文件

- `index.html`
- `admin.html`
- `app.js`
- `admin.js`
- `styles.css`
- `supabase-config.js`
- `assets` 文件夹

## 重要提醒

如果只是本地 `localStorage`，别人打开的是各自浏览器里的独立数据，不是同一份网站数据。
真正让所有人看到同一份内容，必须接数据库和线上部署。

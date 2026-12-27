# 蔚蓝之家 · Blue Archive 风格云端博客

一个可以直接在 GitHub Pages 上运行的个人博客：前台是 Blue Archive 风格的阅读与写作界面，账号和文章存放在自己的 Supabase 网盘项目里。

> 站点：<https://hanaerobe.github.io/ark-home/>  
> 仓库：<https://github.com/hanaerobe/ark-home/>  
> 网盘：<https://github.com/hanaerobe/netdisk>

![桌面端首页](preview/desktop-home.png)

<p align="center">
  <img src="preview/mobile-home.png" width="340" alt="移动端首页">
</p>

更多截图：[完整桌面长图](preview/desktop-full.png) · [文章阅读](preview/desktop-article.png) · [全局搜索](preview/desktop-search.png) · [写文章编辑器](preview/desktop-editor.png) · [深色模式](preview/desktop-dark.png) · [移动端编辑器](preview/mobile-editor.png)

## 和上一版的区别

- **去掉了所有转载文章、原文摘要和“阅读原文”外链**，不再包含外站文章内容。
- **文章库改为云端**：文章保存在 `hanaerobe/netdisk` 使用的 Supabase 项目，公开文章桶为 `ark-blog`，路径为 `posts/<id>.json`。
- **新增发帖**：使用网盘用户名和密码登录后，可写新文章、编辑已有文章、删除文章。访客不需要登录即可阅读。
- **保留并扩展了阅读体验**：全局搜索、分类筛选、标签筛选、随机抽一篇、浅色 / 深色主题、点击光效、背景呼吸和点击音效。

首次打开时，文章库里有一篇通过新编辑器发布的欢迎文章《欢迎来到蔚蓝之家》，其余内容可以自行发布。

## 使用方式

### 阅读

直接访问 <https://hanaerobe.github.io/ark-home/>。无需登录、无需注册。

- 按 `Ctrl K` 或 `⌘ K` 打开全局搜索；按 `/` 聚焦首页搜索框。
- 搜索范围包括标题、摘要、正文、分类和标签，结果按匹配权重排序。
- 搜索框内 `↑` / `↓` 切换结果，`Enter` 打开文章，`Esc` 关闭弹窗。
- 右侧分类、热门话题、筛选芯片和底部导航都可以按分类或标签浏览。

### 发帖

1. 点击底部中央的「写文章」，或右上角的账号入口。
2. 输入网盘的用户名和密码。
3. 在编辑器里填写标题、分类、标签、摘要和正文。正文支持 Markdown，可切换到「预览」。
4. 点击「发布文章」。文章会写入 `ark-blog/posts/<uuid>.json`，并立即出现在首页。

登录状态下打开自己发布的文章，底部会有「编辑」和「删除」按钮。修改会原位覆盖同一篇 JSON，不会生成重复文章；删除会同时移除首页记录和对象存储里的文件。

站点已创建专用的发帖管理员账号，与 `netdisk` 共用 Supabase Auth 登录体系。账号和密码由部署者单独保存在本地凭据文件中，**没有提交到仓库**。

### 谁能发帖

不是所有网盘账号都能写博客。`supabase/blog-setup.sql` 创建了两层保护：

1. `public.ark_blog_admins` 管理员白名单（RLS 开启，anon 和普通 authenticated 用户没有直接访问权限）。
2. `storage.objects` 的 insert / update / delete 策略要求 `ark_blog_is_admin()` 返回 true，并且文件必须在 `posts/` 目录下。

匿名用户只能读取 `ark-blog`，上传会被 RLS 拒绝（已实测返回 `403 new row violates row-level security policy`）。公开页面只包含 Supabase 的 publishable key，不包含 service role key。

## 技术结构

- **前端**：原生 HTML、CSS、JavaScript 模块，无构建步骤。
- **账号**：Supabase Auth，用户名映射为内部邮箱 `u_<utf8-hex>@netdisk.local`，与网盘完全相同的用户名 / 密码。
- **文章存储**：Supabase Storage 公开桶 `ark-blog`，JSON 文件 `posts/<id>.json`，单篇大小限制 2 MB。
- **写权限**：Postgres RLS + `ark_blog_admins` 白名单 + `ark_blog_is_admin()`。
- **Markdown**：本地引入 `marked 18.4.4` 解析，`DOMPurify 3.5.2` 消毒后渲染。
- **Supabase 客户端**：本地引入 `@supabase/supabase-js 2.121.0`，不依赖运行时 CDN。
- **视觉**：`ba-frontend-style v3.4.0` 的 Blue Archive 风格规则和公开净版素材。
- **部署**：GitHub Pages（`main` 分支根目录）。

### 一篇文章的数据格式

```json
{
  "version": 1,
  "id": "uuid",
  "title": "文章标题",
  "summary": "首页卡片和文章顶部显示的摘要",
  "category": "随笔",
  "tags": ["公告", "开始", "写作"],
  "content": "Markdown 正文",
  "author": "网盘用户名",
  "authorId": "Supabase Auth uid",
  "createdAt": "2026-12-27T08:22:38.321Z",
  "updatedAt": "2026-12-27T08:22:38.321Z"
}
```

首页读取文章列表后，按 `createdAt` 倒序排列：最新 3 篇进入斜面卡，所有文章进入归档列表。

## 后端配置（已完成）

后端使用网盘所在的 Supabase 项目 `hkljstgxxefxqxgclxmm`，项目地址为 `https://hkljstgxxefxqxgclxmm.supabase.co`。配置文件在 `assets/js/app.js` 顶部，只使用公开的 publishable key。

`supabase/blog-setup.sql` 是本次使用的幂等初始化脚本：

- 创建 `public.ark_blog_admins`；
- 创建 `public.ark_blog_is_admin()`；
- 创建公开桶 `ark-blog`；
- 创建 1 条公开读取策略和 3 条管理员写入策略。

脚本中的 `your-netdisk-username` 是占位符；线上项目已经按实际管理员用户名初始化。如果要重建或增加管理员，把它替换成对应的网盘用户名后执行相应片段。不要把管理员密码写进 SQL、仓库或前端。

## 本地运行

仓库不需要安装依赖或构建。因为页面使用 ES 模块，请通过本地 HTTP 服务打开：

```powershell
py -3 serve.py 8766
```

然后访问 <http://127.0.0.1:8766/>。`serve.py` 只使用 Python 标准库，并为本地预览加大了连接队列，避免页面一次加载多个光效分块时出现连接被拒的噪音；也可以用任意静态服务器代替。

## 文件结构

```text
ark-home/
├─ index.html                    首页、阅读、登录、编辑器、账号和删除确认弹窗
├─ assets/
│  ├─ styles.css                 布局、云端文章、Markdown 阅读、表单和响应式
│  ├─ js/app.js                  云端文章读取、登录、发布、编辑、删除、搜索、筛选、偏好
│  ├─ vendor/                    本地化的 Supabase JS、marked、DOMPurify 与许可证
│  ├─ brand/title.png            bluearchive-logo 生成器制作的站点字标
│  ├─ icons/                     底部导航、搜索、设置图标
│  ├─ images/books.svg           书本插画
│  └─ ba/                        ba-frontend-style 主题、点击光效与许可
├─ supabase/blog-setup.sql       文章桶、管理员白名单与 RLS 策略
├─ serve.py                      本地预览服务器（Python 标准库）
├─ preview/                      实际运行截图
├─ NOTICE.md                     第三方素材与许可说明
└─ README.md
```

## 已完成的验证

在 Microsoft Edge 159 无头环境中，用真实 Supabase 项目执行过以下检查：

- **真实发布闭环 9 项通过**：空文章库 → 登录 → 必填校验 → Markdown 预览 → 发布 → 公开读取 → 刷新保持 → 编辑覆盖 → 删除 → 退出登录；全程无控制台错误。
- **真实云端列表 10 项通过**：8 篇临时测试文章下的分页、分类筛选、标签筛选、多关键词搜索、无结果状态、分类 / 标签弹窗、随机文章、深色模式、点击光效。
- **移动端**：390 × 844 下无横向溢出；五项底栏、文章阅读、搜索、分类、登录、编辑器弹窗都在视口内，编辑器正文区独立滚动。
- **安全**：Markdown 中的 `<script>` 与 `onerror` 属性在预览 / 阅读前被移除；匿名用户向文章桶上传被 RLS 拒绝。
- **最终状态**：临时测试文章已清理；文章库只保留 1 篇欢迎文章。

测试脚本和浏览器缓存不包含在最终仓库中。

## 使用范围与限制

- 这是一个单管理员博客：访客公开阅读，管理员账号才能写。发帖权限不依赖前端隐藏按钮，而由 Supabase RLS 强制校验。
- 用户名 / 密码方案沿用网盘：不需要邮箱，忘记密码只能在 Supabase Dashboard 里由管理员重置。
- 文章正文保存在网盘文章桶里，图片请使用 Markdown 图片外链；文章桶只接受 JSON 文章，大小为每篇 2 MB 以内。
- 首页不缓存文章列表，每次加载都重新读取云端；公开文章 URL 可被任何知道地址的人读取，符合公开博客的预期。
- 关闭编辑器或刷新页面不会自动保存未发布的草稿，重要内容请先另存。

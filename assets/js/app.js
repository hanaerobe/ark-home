import { install as installClickEffects } from "../ba/ba-effects-upstream.js";

/* --------------------------------------------------------------------------
   蔚蓝之家 · Blue Archive inspired reading & writing homepage
   - Public posts live in the netdisk project's Supabase project:
       bucket: ark-blog, path: posts/<id>.json (public read)
   - Posting uses the existing netdisk username/password accounts.
   - Write permissions are enforced by Supabase RLS + the ark_blog_admins table.
   - The browser never receives a service-role or secret key.
   -------------------------------------------------------------------------- */

const SUPABASE_URL = "https://hkljstgxxefxqxgclxmm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Vc-UqVqCMTAqfxCOTCcE7g_A4KVE9bU";
const POST_BUCKET = "ark-blog";
const POST_PREFIX = "posts";
const DEFAULT_CATEGORY = "随笔";
const PREFS_KEY = "ark-ba-home:prefs:v1";
const PAGE_SIZE = 6;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

const DEFAULT_PREFS = Object.freeze({
  theme: "system",
  effects: true,
  breathing: true,
  sound: false,
});

const state = {
  posts: [],
  categories: [],
  tags: [],
  searchIndex: [],
  loadState: "loading", // loading | ready | error
  loadError: "",
  filter: null,
  visibleCount: PAGE_SIZE,
  prefs: readPreferences(),
  searchQuery: "",
  searchMatches: [],
  searchActive: 0,
  lastRandomId: null,
  user: null,
  isAdmin: false,
  adminCheckFailed: false,
  pendingIntent: null,
  loginBusy: false,
  activeArticleId: null,
  editingPostId: null,
  editorPreviewOpen: false,
  editorSaving: false,
  confirmDeleteId: null,
  deleteBusy: false,
};

let clickEffects = null;
let toastTimer = 0;
let audioPlayer = null;

/* --------------------------------------------------------------------- DOM */

const heroForm = $("#hero-search-form");
const heroInput = $("#hero-search-input");
const quickTopics = $("#quick-topics");
const quickRow = $(".quick-row");
const featuredSection = $("#featured-section");
const featuredList = $("#featured-list");
const archive = $("#archive");
const archiveList = $("#archive-list");
const archiveCount = $("#archive-count");
const archiveMore = $("#archive-more");
const archiveProgress = $("#archive-progress");
const loadMoreButton = $("#load-more");
const filterBar = $(".filter-bar");
const filterChips = $("#filter-chips");
const emptyState = $("#empty-state");
const emptyMark = $("#empty-mark");
const emptyTitle = $("#empty-title");
const emptyDescription = $("#empty-description");
const emptyAction = $("#empty-action");
const activeFilter = $("#active-filter");
const activeFilterName = $("#active-filter-name");
const clearFilterButton = $("#clear-filter");
const sideCategories = $("#side-categories");
const sideCategoryCount = $("#side-category-count");
const allCategories = $("#all-categories");
const categoriesDialogSummary = $("#categories-dialog-summary");
const popularTags = $("#popular-tags");
const allTags = $("#all-tags");
const tagFilterInput = $("#tag-filter-input");
const tagEmpty = $("#tag-empty");
const tagDialogCount = $("#tag-dialog-count");
const openTagsLabel = $("#open-tags-label");
const topStatus = $("#top-status");
const topStatusText = $("#top-status-text");
const heroPostCount = $("#hero-post-count");
const heroCategoryCount = $("#hero-category-count");
const statPosts = $("#stat-posts");
const statCategories = $("#stat-categories");
const statTags = $("#stat-tags");
const statDays = $("#stat-days");
const statDaysLabel = $("#stat-days-label");

const searchDialog = $("#search-dialog");
const searchOpenButton = $("#open-search");
const searchInput = $("#search-dialog-input");
const searchResults = $("#search-results");
const searchStatus = $("#search-status");
const searchTip = $(".search-tip");

const categoriesDialog = $("#categories-dialog");
const tagsDialog = $("#tags-dialog");
const settingsDialog = $("#settings-dialog");
const articleDialog = $("#article-dialog");
const articleDialogBody = $("#article-dialog-body");
const articleEditButton = $("#article-edit");
const articleDeleteButton = $("#article-delete");
const articleDialogHint = $("#article-dialog-hint");
const aboutDialog = $("#about-dialog");
const loginDialog = $("#login-dialog");
const accountDialog = $("#account-dialog");
const editorDialog = $("#editor-dialog");
const confirmDialog = $("#confirm-dialog");

const accountButton = $("#open-account");
const accountButtonAvatar = $("#account-button-avatar");
const accountButtonLabel = $("#account-button-label");
const accountAvatar = $("#account-avatar");
const accountName = $("#account-name");
const accountRole = $("#account-role");
const accountNote = $("#account-note");
const accountWrite = $("#account-write");
const accountLogout = $("#account-logout");

const loginForm = $("#login-form");
const loginUsername = $("#login-username");
const loginPassword = $("#login-password");
const loginSubmit = $("#login-submit");
const loginMessage = $("#login-message");
const loginIntro = $("#login-intro");
const togglePasswordButton = $("#toggle-password");

const editorForm = $("#editor-form");
const editorTitle = $("#editor-dialog-title");
const editorEyebrow = $("#editor-eyebrow");
const editorIntro = $("#editor-intro-text");
const postTitle = $("#post-title");
const postCategory = $("#post-category");
const postTags = $("#post-tags");
const postSummary = $("#post-summary");
const postContent = $("#post-content");
const editorPreview = $("#editor-preview");
const editorTabEdit = $("#editor-tab-edit");
const editorTabPreview = $("#editor-tab-preview");
const editorCount = $("#editor-count");
const editorMessage = $("#editor-message");
const editorPublish = $("#editor-publish");
const editorStatus = $("#editor-status");
const categorySuggestions = $("#category-suggestions");

const confirmDeleteButton = $("#confirm-delete");
const confirmCancelButton = $("#confirm-cancel");
const confirmMessage = $("#confirm-message");
const confirmDialogText = $("#confirm-dialog-text");

const toastElement = $("#toast");
const navTime = $("#nav-time");
const bottomNav = $(".bottom-nav");
const navButtons = $$(".bottom-nav__item");
const navDock = $(".bottom-nav__meta");

/* ---------------------------------------------------------------- library */

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

/* ----------------------------------------------------------------- helpers */

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalize(value) {
  return String(value ?? "").normalize("NFKC").toLowerCase();
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function scrollBehavior() {
  return reduceMotion.matches ? "auto" : "smooth";
}

function makeId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function parseDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function displayDate(value) {
  const date = parseDate(value);
  if (!date) return "";
  return date.toISOString().slice(0, 10);
}

function displayDateTime(value) {
  const date = parseDate(value);
  if (!date) return "";
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

function plainTextFromMarkdown(markdown) {
  return String(markdown ?? "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/[*_~>#|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function makeExcerpt(markdown, limit = 128) {
  const text = plainTextFromMarkdown(markdown);
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).trim()}…`;
}

function summaryFor(post) {
  return post.summary?.trim() || makeExcerpt(post.content) || "这篇文章还没有填写摘要。";
}

function readingMinutes(post) {
  const text = plainTextFromMarkdown(post.content);
  const cjk = (text.match(/[\u3400-\u9fff]/g) || []).length;
  const rest = text.replace(/[\u3400-\u9fff]/g, " ").trim();
  const words = rest ? rest.split(/\s+/).length : 0;
  const minutes = cjk / 350 + words / 200;
  return Math.max(1, Math.ceil(minutes));
}

function authorName(user = state.user) {
  if (!user) return "访客";
  return String(user.user_metadata?.username || user.email?.split("@")[0] || "管理员").trim() || "管理员";
}

function highlight(text, tokens) {
  if (!tokens.length) return escapeHTML(text);
  const expression = new RegExp(tokens.map(escapeRegExp).join("|"), "gi");
  let output = "";
  let cursor = 0;
  for (const match of String(text).matchAll(expression)) {
    output += escapeHTML(text.slice(cursor, match.index));
    output += `<mark>${escapeHTML(match[0])}</mark>`;
    cursor = match.index + match[0].length;
  }
  return output + escapeHTML(text.slice(cursor));
}

function renderMarkdown(markdown) {
  const source = String(markdown ?? "");
  if (!source.trim()) return "";
  const rawHTML = window.marked.parse(source, { gfm: true, breaks: true });
  const cleanHTML = window.DOMPurify.sanitize(rawHTML, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "button", "textarea", "select", "iframe", "object", "embed"],
    FORBID_ATTR: ["style"],
  });
  const template = document.createElement("template");
  template.innerHTML = cleanHTML;
  template.content.querySelectorAll("a[href]").forEach((anchor) => {
    const href = anchor.getAttribute("href") || "";
    if (/^https?:\/\//i.test(href)) {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer");
    }
  });
  template.content.querySelectorAll("img").forEach((image) => {
    image.setAttribute("loading", "lazy");
    image.setAttribute("decoding", "async");
    image.setAttribute("referrerpolicy", "no-referrer");
  });
  template.content.querySelectorAll("input").forEach((input) => {
    if (input.getAttribute("type") !== "checkbox") input.remove();
    else input.setAttribute("disabled", "");
  });
  return template.innerHTML;
}

function tagSpans(tags, limit = tags.length) {
  return tags
    .slice(0, limit)
    .map((tag) => `<span>#${escapeHTML(tag)}</span>`)
    .join("");
}

function categoryListLabel(name) {
  return name || DEFAULT_CATEGORY;
}

/* ------------------------------------------------------------------- toast */

function toast(message) {
  toastElement.textContent = message;
  toastElement.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastElement.hidden = true;
  }, 2500);
}

/* ------------------------------------------------------------- preferences */

function readPreferences() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(PREFS_KEY) || "null");
    if (!raw || typeof raw !== "object") return { ...DEFAULT_PREFS };
    return {
      theme: ["system", "light", "dark"].includes(raw.theme) ? raw.theme : DEFAULT_PREFS.theme,
      effects: raw.effects !== false,
      breathing: raw.breathing !== false,
      sound: raw.sound === true,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function writePreferences() {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs));
  } catch {
    /* Private modes can refuse localStorage; preferences still work this visit. */
  }
}

function resolvedTheme() {
  if (state.prefs.theme === "system") return systemDark.matches ? "dark" : "light";
  return state.prefs.theme;
}

function applyPreferences(options = {}) {
  const { announce = false, toastMessage = "" } = options;
  const theme = resolvedTheme();
  root.dataset.theme = theme;
  root.dataset.themePreference = state.prefs.theme;
  root.dataset.breathing = state.prefs.breathing ? "on" : "off";

  const themeColor = $('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", theme === "dark" ? "#071a2d" : "#e8f6ff");

  $$('input[name="theme-mode"]').forEach((input) => {
    input.checked = input.value === state.prefs.theme;
  });

  $$("[data-pref]").forEach((button) => {
    const key = button.dataset.pref;
    const enabled = Boolean(state.prefs[key]);
    button.setAttribute("aria-checked", String(enabled));
    button.textContent = enabled ? "开启" : "关闭";
    const output = $(`[data-state-label="${key}"]`);
    if (output) output.textContent = enabled ? "ON" : "OFF";
  });

  if (clickEffects) clickEffects.setEnabled(state.prefs.effects);

  const status = $("#preference-status");
  if (status && announce) status.textContent = "已保存到这台设备的浏览器。";
  if (toastMessage) toast(toastMessage);
}

function commitPreferences(message) {
  writePreferences();
  applyPreferences({ announce: true, toastMessage: message });
}

function togglePreference(key) {
  state.prefs[key] = !state.prefs[key];
  const labels = {
    effects: ["点击光效已开启", "点击光效已关闭"],
    breathing: ["背景呼吸已开启", "背景呼吸已关闭"],
    sound: ["点击音效已开启", "点击音效已关闭"],
  };
  commitPreferences(labels[key][state.prefs[key] ? 0 : 1]);
}

function resetPreferences() {
  state.prefs = { ...DEFAULT_PREFS };
  writePreferences();
  applyPreferences({ announce: true, toastMessage: "已恢复默认设置" });
}

/* ---------------------------------------------------------------- dialogs */

function closeOtherDialogs(except = null) {
  $$("dialog[open]").forEach((dialog) => {
    if (dialog !== except) dialog.close();
  });
}

function showDialog(dialog) {
  closeOtherDialogs(dialog);
  if (!dialog.open) dialog.showModal();
}

function closeDialog(dialog) {
  if (dialog?.open) dialog.close();
}

function setActiveNav(name) {
  navButtons.forEach((button) => {
    const active = button.dataset.nav === name;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  if (navDock) navDock.dataset.active = name;
}

function bindDialogBasics() {
  $$("dialog").forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    $$("[data-close]", dialog).forEach((button) => {
      button.addEventListener("click", () => dialog.close());
    });
    dialog.addEventListener("close", () => {
      if (dialog === searchDialog) searchOpenButton.setAttribute("aria-expanded", "false");
      if (dialog === editorDialog) {
        state.editingPostId = null;
        state.editorPreviewOpen = false;
      }
      if (dialog === articleDialog) state.activeArticleId = null;
      if (dialog === accountDialog || dialog === loginDialog) accountButton.setAttribute("aria-expanded", "false");
      if (!document.querySelector("dialog[open]")) setActiveNav("home");
      if (dialog === categoriesDialog) syncFilterControls();
    });
  });
}

/* ------------------------------------------------------------ cloud posts */

function normalizePost(raw, fileName) {
  if (!raw || typeof raw !== "object") return null;
  const fallbackId = fileName.replace(/\.json$/i, "");
  const id = String(raw.id || fallbackId).trim();
  const title = String(raw.title || "").trim();
  const content = String(raw.content || "");
  if (!id || !title || !content.trim()) return null;
  const now = new Date().toISOString();
  const createdAt = parseDate(raw.createdAt) ? new Date(raw.createdAt).toISOString() : now;
  const updatedAt = parseDate(raw.updatedAt) ? new Date(raw.updatedAt).toISOString() : createdAt;
  const tags = Array.isArray(raw.tags)
    ? raw.tags
        .map((tag) => String(tag).trim().replace(/^#+/, ""))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  return {
    version: 1,
    id,
    fileName,
    path: `${POST_PREFIX}/${fileName}`,
    title,
    summary: String(raw.summary || "").trim(),
    category: categoryListLabel(String(raw.category || "").trim()),
    tags: [...new Set(tags.map((tag) => tag.toLocaleLowerCase("zh-CN")))]
      .map((lower) => tags.find((tag) => tag.toLocaleLowerCase("zh-CN") === lower))
      .filter(Boolean),
    content,
    author: String(raw.author || "管理员").trim() || "管理员",
    authorId: String(raw.authorId || ""),
    createdAt,
    updatedAt,
  };
}

function sortPosts(posts) {
  return [...posts].sort((a, b) => {
    const byDate = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (byDate !== 0) return byDate;
    return a.title.localeCompare(b.title, "zh-CN");
  });
}

async function fetchCloudPosts() {
  const { data, error } = await supabaseClient.storage
    .from(POST_BUCKET)
    .list(POST_PREFIX, { limit: 1000, sortBy: { column: "name", order: "asc" } });
  if (error) throw error;

  const files = (data || []).filter((item) => item.name && /\.json$/i.test(item.name));
  if (!files.length) return { posts: [], failed: 0 };

  const fetched = await Promise.allSettled(
    files.map(async (item) => {
      const path = `${POST_PREFIX}/${item.name}`;
      const publicURL = supabaseClient.storage.from(POST_BUCKET).getPublicUrl(path).data.publicUrl;
      const cacheKey = encodeURIComponent(item.updated_at || item.created_at || item.name);
      const response = await fetch(`${publicURL}?v=${cacheKey}`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`读取 ${item.name} 失败（HTTP ${response.status}）`);
      const raw = await response.json();
      const post = normalizePost(raw, item.name);
      if (!post) throw new Error(`${item.name} 不是有效的文章 JSON`);
      return post;
    }),
  );

  const posts = [];
  let failed = 0;
  fetched.forEach((result) => {
    if (result.status === "fulfilled") posts.push(result.value);
    else {
      failed += 1;
      console.warn("Ark blog: unable to load a post", result.reason);
    }
  });
  return { posts: sortPosts(posts), failed };
}

function computeFacets() {
  const categories = new Map();
  const tags = new Map();
  state.posts.forEach((post) => {
    const category = categoryListLabel(post.category);
    categories.set(category, (categories.get(category) || 0) + 1);
    post.tags.forEach((tag) => tags.set(tag, (tags.get(tag) || 0) + 1));
  });
  state.categories = [...categories.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
  state.tags = [...tags.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh-CN"));
  state.searchIndex = state.posts.map((post) => ({
    post,
    title: normalize(post.title),
    summary: normalize(post.summary),
    tags: normalize(post.tags.join(" ")),
    category: normalize(post.category),
    content: normalize(plainTextFromMarkdown(post.content)),
  }));

  if (state.filter?.type === "category" && !state.categories.some((item) => item.name === state.filter.value)) {
    state.filter = null;
  }
  if (state.filter?.type === "tag" && !state.tags.some((item) => item.name === state.filter.value)) {
    state.filter = null;
  }
}

function friendlyStorageError(error) {
  const message = String(error?.message || error || "");
  if (/Bucket not found|NoSuchBucket/i.test(message)) {
    return "文章库还没有初始化：在 Supabase 里找不到 ark-blog 文章桶。";
  }
  if (/row-level security|permission denied|not authorized|403|401/i.test(message)) {
    return "当前浏览器没有读取文章库的权限，请检查 Supabase 的公开读取策略。";
  }
  if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(message)) {
    return "网络连接失败，文章还留在云端，请稍后再试。";
  }
  return message || "文章库暂时没有响应。";
}

function friendlySaveError(error) {
  const message = String(error?.message || error || "");
  if (/Bucket not found|NoSuchBucket/i.test(message)) {
    return "找不到 ark-blog 文章桶，请先在 Supabase 运行 blog-setup.sql。";
  }
  if (/row-level security|permission denied|not authorized|403|401/i.test(message)) {
    return "当前账号没有发帖权限，请确认它已经在管理员白名单里。";
  }
  if (/Payload too large|exceeded the maximum allowed size|413/i.test(message)) {
    return "文章内容超过了 2 MB 的文章桶上限，请缩短后再发布。";
  }
  if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(message)) {
    return "网络连接失败，内容没有发布成功，请检查网络后再试。";
  }
  return `发布失败：${message || "请稍后再试"}`;
}

async function loadPosts(options = {}) {
  const { announce = false } = options;
  if (state.loadState !== "ready") {
    state.loadState = "loading";
    state.loadError = "";
    renderAll();
  }
  try {
    const { posts, failed } = await fetchCloudPosts();
    state.posts = posts;
    state.loadState = "ready";
    state.loadError = "";
    computeFacets();
    renderAll();
    if (failed) toast(`有 ${failed} 篇文章读取失败，其余文章已正常显示`);
    else if (announce) toast(posts.length ? "文章列表已刷新" : "文章库是空的，去写第一篇吧");
  } catch (error) {
    console.warn("Ark blog: unable to load posts", error);
    state.posts = [];
    state.categories = [];
    state.tags = [];
    state.searchIndex = [];
    state.loadState = "error";
    state.loadError = friendlyStorageError(error);
    state.filter = null;
    renderAll();
    if (announce) toast("刷新失败，请稍后再试");
  }
}

/* ------------------------------------------------------------ lists & UI */

function filteredPosts() {
  if (!state.filter) return state.posts;
  if (state.filter.type === "category") {
    return state.posts.filter((post) => post.category === state.filter.value);
  }
  return state.posts.filter((post) => post.tags.includes(state.filter.value));
}

function renderStats() {
  const loading = state.loadState === "loading";
  const error = state.loadState === "error";
  const count = state.posts.length;
  const categoryCount = state.categories.length;
  const tagCount = state.tags.length;
  const firstPost = state.posts[state.posts.length - 1];
  const days = firstPost
    ? Math.max(1, Math.ceil((Date.now() - new Date(firstPost.createdAt).getTime()) / 86_400_000))
    : 0;

  heroPostCount.textContent = loading ? "…" : error ? "!" : String(count);
  heroCategoryCount.textContent = loading ? "…" : error ? "—" : String(categoryCount);
  statPosts.textContent = loading ? "…" : error ? "—" : String(count);
  statCategories.textContent = loading ? "…" : error ? "—" : String(categoryCount);
  statTags.textContent = loading ? "…" : error ? "—" : String(tagCount);
  statDays.textContent = loading ? "…" : error ? "—" : String(days);
  statDaysLabel.textContent = count
    ? "距第一篇发布 · 认真记录每一天"
    : "从写下第一篇开始，持续记录";

  topStatus.title = loading
    ? "正在读取文章库"
    : error
      ? "文章库连接失败"
      : count
        ? `目前共 ${count} 篇文章`
        : "文章库为空";
  topStatusText.textContent = loading
    ? "正在读取文章库…"
    : error
      ? "文章库连接失败"
      : count
        ? `${count} 篇 · 持续更新`
        : "0 篇 · 等你来写";
}

function renderQuickTopics() {
  if (!state.posts.length) {
    quickTopics.innerHTML = "";
    quickRow.hidden = true;
    return;
  }
  quickRow.hidden = false;
  const picks = [];
  state.tags.slice(0, 5).forEach((tag) => {
    picks.push({ query: tag.name, label: tag.name, count: tag.count });
  });
  if (picks.length < 5) {
    state.categories.forEach((category) => {
      if (picks.length >= 5) return;
      if (!picks.some((pick) => normalize(pick.query) === normalize(category.name))) {
        picks.push({ query: category.name, label: category.name, count: category.count });
      }
    });
  }
  quickTopics.innerHTML =
    picks
      .map(
        (pick) =>
          `<button class="quick-chip" type="button" data-quick-search="${escapeHTML(pick.query)}">${escapeHTML(pick.label)} <small>${pick.count}</small></button>`,
      )
      .join("") +
    `<button class="quick-chip quick-chip--random" type="button" data-random-article>随机抽一篇 <span aria-hidden="true">↻</span></button>`;
}

function renderCategoryControls() {
  const categories = state.categories;
  const total = state.posts.length;
  sideCategoryCount.textContent = String(categories.length);
  categoriesDialogSummary.textContent = `共 ${categories.length} 个分类 · ${total} 篇文章`;

  if (!categories.length) {
    const message =
      state.loadState === "loading"
        ? "正在读取分类…"
        : "还没有分类。发布第一篇文章后，这里会自动出现。";
    sideCategories.innerHTML = `<p class="side-empty side-empty--wide category-empty">${message}</p>`;
    allCategories.innerHTML = `<p class="side-empty side-empty--wide">${message}</p>`;
    filterChips.innerHTML = "";
  } else {
    sideCategories.innerHTML =
      `<button class="category-button category-button--all" type="button" data-category-filter="" aria-pressed="true"><span>全部文章</span><small>${pad2(total)}</small></button>` +
      categories
        .map(
          (category) =>
            `<button class="category-button" type="button" data-category-filter="${escapeHTML(category.name)}" aria-pressed="false" title="${escapeHTML(category.name)} · ${category.count} 篇"><span>${escapeHTML(category.name)}</span><small>${pad2(category.count)}</small></button>`,
        )
        .join("");

    allCategories.innerHTML =
      `<button class="category-card category-card--all" type="button" data-category-filter="" aria-pressed="true"><span class="category-card__count">${pad2(total)}</span><span class="category-card__body"><span class="category-card__name">全部文章</span><span class="category-card__slug">all · 从最新的记录慢慢读起</span></span></button>` +
      categories
        .map(
          (category) =>
            `<button class="category-card" type="button" data-category-filter="${escapeHTML(category.name)}" aria-pressed="false"><span class="category-card__count">${pad2(category.count)}</span><span class="category-card__body"><span class="category-card__name">${escapeHTML(category.name)}</span><span class="category-card__slug">${category.count} 篇文章 · 点击筛选</span></span></button>`,
        )
        .join("");

    filterChips.innerHTML =
      `<button class="filter-chip" type="button" data-category-filter="" aria-pressed="true">全部 <small>${total}</small></button>` +
      categories
        .map(
          (category) =>
            `<button class="filter-chip" type="button" data-category-filter="${escapeHTML(category.name)}" aria-pressed="false">${escapeHTML(category.name)} <small>${category.count}</small></button>`,
        )
        .join("");
  }

  const suggestions = [
    DEFAULT_CATEGORY,
    ...categories.map((item) => item.name),
    "学习笔记",
    "技术复盘",
    "项目记录",
    "生活随笔",
  ];
  categorySuggestions.innerHTML = [...new Set(suggestions)]
    .map((item) => `<option value="${escapeHTML(item)}"></option>`)
    .join("");
}

function tagButtonMarkup(tag, extraClass = "") {
  return `<button class="tag-button ${extraClass}" type="button" data-tag-filter="${escapeHTML(tag.name)}" aria-pressed="false" title="${escapeHTML(tag.name)} · ${tag.count} 篇">#${escapeHTML(tag.name)} <small>${tag.count}</small></button>`;
}

function renderTagControls() {
  openTagsLabel.textContent = `全部 ${state.tags.length}`;
  tagDialogCount.textContent = `共 ${state.tags.length} 个话题标签`;
  if (!state.tags.length) {
    popularTags.innerHTML = `<p class="side-empty">还没有话题标签，写文章时加上几个吧。</p>`;
    allTags.innerHTML = `<p class="side-empty side-empty--wide">还没有话题标签。发布第一篇文章时，在「标签」里加上几个关键词吧。</p>`;
    tagFilterInput.disabled = true;
    tagFilterInput.value = "";
    tagEmpty.hidden = true;
    return;
  }
  tagFilterInput.disabled = false;
  popularTags.innerHTML = state.tags.slice(0, 16).map((tag) => tagButtonMarkup(tag)).join("");
  allTags.innerHTML = state.tags.map((tag) => tagButtonMarkup(tag, "tag-button--dialog")).join("");
  tagEmpty.hidden = true;
}

function syncFilterControls() {
  const category = state.filter?.type === "category" ? state.filter.value : "";
  $$("[data-category-filter]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.categoryFilter === category));
  });
  const tag = state.filter?.type === "tag" ? state.filter.value : "";
  $$("[data-tag-filter]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.tagFilter === tag));
  });
}

function featuredMarkup(post, position) {
  return `<li>
    <article class="article-card">
      <span class="article-card__number" aria-hidden="true">${pad2(position + 1)}</span>
      <div class="article-card__content">
        <div class="article-card__meta">
          <time datetime="${escapeHTML(post.createdAt)}">${escapeHTML(displayDate(post.createdAt))}</time>
          <span class="article-card__category">${escapeHTML(post.category)}</span>
        </div>
        <h3><button class="article-link" type="button" data-article-id="${escapeHTML(post.id)}">${escapeHTML(post.title)}</button></h3>
        <p class="article-card__summary">${escapeHTML(summaryFor(post))}</p>
        <div class="article-card__tags">${tagSpans(post.tags, 4)}</div>
      </div>
      <span class="ba-button ba-button--card article-card__cta" aria-hidden="true">阅读</span>
    </article>
  </li>`;
}

function archiveMarkup(post) {
  return `<li class="archive-row">
    <time class="archive-date" datetime="${escapeHTML(post.createdAt)}">${escapeHTML(displayDate(post.createdAt))}</time>
    <div class="archive-row__body">
      <button class="archive-title" type="button" data-article-id="${escapeHTML(post.id)}">${escapeHTML(post.title)}</button>
      <p class="archive-row__summary">${escapeHTML(summaryFor(post))}</p>
      <div class="archive-row__tags"><span class="archive-row__category">#${escapeHTML(post.category)}</span>${tagSpans(post.tags, 4)}</div>
    </div>
    <span class="archive-arrow" aria-hidden="true">→</span>
  </li>`;
}

function showEmptyState(mode, options) {
  emptyState.hidden = false;
  archiveList.hidden = true;
  archiveMore.hidden = true;
  emptyState.classList.toggle("is-loading", mode === "loading");
  emptyMark.innerHTML = options.mark || "";
  emptyTitle.textContent = options.title || "";
  emptyDescription.textContent = options.description || "";
  emptyAction.hidden = !options.actionLabel;
  if (options.actionLabel) emptyAction.textContent = options.actionLabel;
  emptyState.dataset.action = options.action || "";
}

function emptyActionForNoPosts() {
  if (!state.user) {
    return { label: "登录并发帖", action: "login" };
  }
  if (state.isAdmin) {
    return { label: "写第一篇文章", action: "write" };
  }
  return { label: "查看账号权限", action: "account" };
}

function renderFeed() {
  const loading = state.loadState === "loading";
  const errored = state.loadState === "error";
  const hasPosts = state.posts.length > 0;
  const hasFilter = Boolean(state.filter);
  const filtered = filteredPosts();

  filterBar.hidden = !hasFilter && (!hasPosts || loading || errored);
  activeFilter.hidden = !hasFilter;
  if (hasFilter) {
    activeFilterName.textContent = `${state.filter.type === "category" ? "分类" : "话题"} · ${state.filter.label}`;
  }

  if (loading) {
    archiveCount.textContent = "正在读取…";
    archiveProgress.textContent = "";
    activeFilter.hidden = true;
    featuredSection.hidden = true;
    filterBar.hidden = true;
    showEmptyState("loading", {
      mark: `<span class="ba-spinner" aria-hidden="true"></span>`,
      title: "正在整理书架…",
      description: "稍等片刻，文章正从云端网盘赶来。",
    });
    syncFilterControls();
    return;
  }

  if (errored) {
    archiveCount.textContent = "读取失败";
    archiveProgress.textContent = "";
    featuredSection.hidden = true;
    filterBar.hidden = true;
    showEmptyState("error", {
      mark: "!",
      title: "暂时连不上文章库",
      description: `${state.loadError} 请检查网络和 Supabase 配置，然后再试一次。`,
      actionLabel: "重新加载",
      action: "reload",
    });
    syncFilterControls();
    return;
  }

  if (!hasPosts) {
    archiveCount.textContent = "共 0 篇";
    archiveProgress.textContent = "";
    featuredSection.hidden = true;
    filterBar.hidden = true;
    activeFilter.hidden = true;
    const action = emptyActionForNoPosts();
    showEmptyState("empty", {
      mark: "＋",
      title: "这里还很安静。",
      description: state.isAdmin
        ? "写第一篇文章，让这里亮起来吧。"
        : state.user
          ? "这个账号暂时没有发帖权限。登录管理员账号后，就可以写下第一篇。"
          : "登录后，写下第一篇属于你的文章。",
      actionLabel: action.label,
      action: action.action,
    });
    syncFilterControls();
    return;
  }

  featuredSection.hidden = hasFilter;
  if (!hasFilter) {
    featuredList.innerHTML = state.posts.slice(0, 3).map(featuredMarkup).join("");
  }

  if (!filtered.length && hasFilter) {
    archiveCount.textContent = "筛选结果 0 篇";
    archiveProgress.textContent = "";
    showEmptyState("filtered-empty", {
      mark: "?",
      title: "这一条小路上，暂时没有文章。",
      description: "换一个分类或话题看看，也许会遇到刚好的那篇。",
      actionLabel: "查看全部文章",
      action: "clear-filter",
    });
    syncFilterControls();
    return;
  }

  const shown = filtered.slice(0, state.visibleCount);
  archiveList.innerHTML = shown.map(archiveMarkup).join("");
  archiveList.hidden = false;
  emptyState.hidden = true;
  activeFilter.hidden = !hasFilter;
  archiveCount.textContent = hasFilter ? `筛选结果 ${filtered.length} 篇` : `共 ${filtered.length} 篇`;
  const hasMore = shown.length < filtered.length;
  archiveMore.hidden = !hasMore;
  loadMoreButton.hidden = !hasMore;
  archiveProgress.textContent = `已显示 ${shown.length} / ${filtered.length} 篇`;
  syncFilterControls();
}

function renderAll() {
  renderStats();
  renderQuickTopics();
  renderCategoryControls();
  renderTagControls();
  renderFeed();
}

function scrollToArchive() {
  archive.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
}

function setFilter(filter, options = {}) {
  const { scroll = false } = options;
  state.filter = filter;
  state.visibleCount = PAGE_SIZE;
  renderFeed();
  if (scroll) {
    window.setTimeout(() => {
      if (!document.querySelector("dialog[open]")) scrollToArchive();
    }, 40);
  }
}

function applyCategoryFilter(name, options = {}) {
  if (!name) {
    setFilter(null, options);
    return;
  }
  if (!state.categories.some((item) => item.name === name)) return;
  setFilter({ type: "category", value: name, label: name }, options);
}

function applyTagFilter(name, options = {}) {
  if (!name || !state.tags.some((item) => item.name === name)) return;
  setFilter({ type: "tag", value: name, label: `#${name}` }, options);
}

/* --------------------------------------------------------------- article */

function updateArticleManageUI() {
  const canManage = Boolean(state.user && state.isAdmin);
  articleEditButton.hidden = !canManage;
  articleDeleteButton.hidden = !canManage;
  articleDialogHint.textContent = canManage
    ? "你是发帖管理员，可以编辑或删除这篇文章。"
    : "文章保存在网盘文章库，访客无需登录即可阅读。";
}

function openArticle(id) {
  const post = state.posts.find((item) => item.id === String(id));
  if (!post) {
    toast("这篇文章已经不在文章库里了");
    return;
  }
  state.activeArticleId = post.id;
  const tagCount = new Map(state.tags.map((tag) => [tag.name, tag.count]));
  const tags = post.tags
    .map(
      (tag) =>
        `<button class="tag-button" type="button" data-preview-tag="${escapeHTML(tag)}">#${escapeHTML(tag)} <small>${tagCount.get(tag) ?? ""}</small></button>`,
    )
    .join("");
  const updated =
    post.updatedAt && post.updatedAt !== post.createdAt
      ? `<p class="article-reader__updated">最后更新于 ${escapeHTML(displayDateTime(post.updatedAt))}</p>`
      : "";
  const rendered = renderMarkdown(post.content);
  articleDialogBody.innerHTML = `<article class="article-reader">
    <div class="article-preview__meta">
      <span class="article-preview__badge">${escapeHTML(post.category)}</span>
      <time datetime="${escapeHTML(post.createdAt)}">${escapeHTML(displayDate(post.createdAt))}</time>
      <span>${escapeHTML(post.author)}</span>
      <span>约 ${readingMinutes(post)} 分钟</span>
    </div>
    <h3 class="article-reader__title">${escapeHTML(post.title)}</h3>
    <p class="article-reader__summary">${escapeHTML(summaryFor(post))}</p>
    <div class="markdown-body">${rendered || "<p>这篇文章暂时没有正文。</p>"}</div>
    ${post.tags.length ? `<div class="article-preview__tags">${tags}</div>` : ""}
    ${updated}
  </article>`;
  articleDialogBody.scrollTop = 0;
  updateArticleManageUI();
  showDialog(articleDialog);
}

function openRandomArticle() {
  if (!state.posts.length) {
    toast("还没有文章可以抽，先登录写一篇吧");
    return;
  }
  let candidate = state.posts[Math.floor(Math.random() * state.posts.length)];
  for (let tries = 0; tries < 6 && state.posts.length > 1 && candidate.id === state.lastRandomId; tries += 1) {
    candidate = state.posts[Math.floor(Math.random() * state.posts.length)];
  }
  state.lastRandomId = candidate.id;
  openArticle(candidate.id);
}

/* ----------------------------------------------------------------- search */

function searchDiscoverMarkup() {
  const loading = state.loadState === "loading";
  const errored = state.loadState === "error";
  const suggestions = state.tags.slice(0, 6).map((tag) => tag.name);
  const title = loading ? "正在读取文章库…" : errored ? "文章库暂时不可用" : state.posts.length ? "从哪一篇开始？" : "还没有文章可以搜索";
  const description = loading
    ? "稍等片刻，文章正从云端网盘赶来。"
    : errored
      ? "先确保网络正常，并确认 Supabase 文章桶已经初始化。"
      : state.posts.length
        ? "输入关键词搜索标题、摘要、正文、分类与标签，或者从下面的话题开始探索。"
        : "登录管理员账号，写下第一篇文章之后，就可以在这里搜索了。";
  return `<div class="search-empty">
    <span class="search-empty__glyph" aria-hidden="true">${state.posts.length ? "⌕" : "＋"}</span>
    <strong>${title}</strong>
    <p>${description}</p>
    ${
      suggestions.length
        ? `<div class="search-suggestions">${suggestions
            .map((suggestion) => `<button class="search-suggestion" type="button" data-search-query="${escapeHTML(suggestion)}">${escapeHTML(suggestion)}</button>`)
            .join("")}</div>`
        : ""
    }
  </div>`;
}

function searchEmptyMarkup() {
  const suggestions = state.tags.slice(0, 5).map((tag) => tag.name);
  return `<div class="search-empty">
    <span class="search-empty__glyph" aria-hidden="true">…</span>
    <strong>没有找到匹配的文章</strong>
    <p>试试更短的关键词，或换用标题、摘要、正文、分类里的核心词汇。</p>
    ${
      suggestions.length
        ? `<div class="search-suggestions">${suggestions
            .map((suggestion) => `<button class="search-suggestion" type="button" data-search-query="${escapeHTML(suggestion)}">${escapeHTML(suggestion)}</button>`)
            .join("")}</div>`
        : ""
    }
  </div>`;
}

function runSearch(rawQuery) {
  const query = rawQuery.trim();
  state.searchQuery = query;
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) {
    state.searchMatches = [];
    state.searchActive = 0;
    searchResults.innerHTML = searchDiscoverMarkup();
    searchStatus.textContent = state.loadState === "loading" ? "正在读取文章库…" : "输入关键词开始搜索";
    if (searchTip) searchTip.textContent = "↑ ↓ 选择 · Enter 打开";
    searchInput.removeAttribute("aria-activedescendant");
    return;
  }

  const matches = state.searchIndex
    .map((entry) => {
      let score = 0;
      for (const token of tokens) {
        let hit = 0;
        if (entry.title.includes(token)) hit += 10;
        if (entry.tags.includes(token)) hit += 5;
        if (entry.category.includes(token)) hit += 3;
        if (entry.summary.includes(token)) hit += 2;
        if (entry.content.includes(token)) hit += 1;
        if (!hit) return null;
        score += hit;
      }
      return { entry, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || state.searchIndex.indexOf(a.entry) - state.searchIndex.indexOf(b.entry))
    .map((match) => match.entry.post);

  state.searchMatches = matches;
  state.searchActive = 0;
  if (!matches.length) {
    searchResults.innerHTML = searchEmptyMarkup();
    searchStatus.textContent = "没有找到匹配的文章";
    searchInput.removeAttribute("aria-activedescendant");
    return;
  }

  searchResults.innerHTML = matches
    .map(
      (post, index) => `<button class="search-result${index === 0 ? " is-active" : ""}" id="search-result-${index}" type="button" data-article-id="${escapeHTML(post.id)}" tabindex="-1">
        <span class="search-result__index" aria-hidden="true">${pad2(index + 1)}</span>
        <span class="search-result__content">
          <span class="search-result__kind"><span>${escapeHTML(post.category)}</span><span>${escapeHTML(displayDate(post.createdAt))}</span></span>
          <strong>${highlight(post.title, tokens)}</strong>
          <span class="search-result__summary">${highlight(summaryFor(post), tokens)}</span>
        </span>
        <span class="search-result__arrow" aria-hidden="true">↗</span>
      </button>`,
    )
    .join("");
  searchStatus.textContent = `找到 ${matches.length} 篇相关文章`;
  if (searchTip) searchTip.textContent = "↑ ↓ 选择 · Enter 打开";
  searchInput.setAttribute("aria-activedescendant", "search-result-0");
}

function updateSearchActive(nextIndex) {
  const total = state.searchMatches.length;
  if (!total) return;
  state.searchActive = (nextIndex + total) % total;
  $$(".search-result", searchResults).forEach((result, index) => {
    const active = index === state.searchActive;
    result.classList.toggle("is-active", active);
    if (active) {
      searchInput.setAttribute("aria-activedescendant", result.id);
      result.scrollIntoView({ block: "nearest" });
    }
  });
}

function openSearch(query = "") {
  showDialog(searchDialog);
  searchOpenButton.setAttribute("aria-expanded", "true");
  searchInput.value = query;
  runSearch(query);
  window.setTimeout(() => {
    searchInput.focus({ preventScroll: true });
    searchInput.select();
  }, 0);
}

function handleSearchInputKeydown(event) {
  const key = typeof event.key === "string" ? event.key : "";
  if (key === "Escape") {
    event.preventDefault();
    closeDialog(searchDialog);
  } else if (key === "ArrowDown") {
    event.preventDefault();
    updateSearchActive(state.searchActive + 1);
  } else if (key === "ArrowUp") {
    event.preventDefault();
    updateSearchActive(state.searchActive - 1);
  } else if (key === "Enter") {
    event.preventDefault();
    const post = state.searchMatches[state.searchActive] || state.searchMatches[0];
    if (post) openArticle(post.id);
  }
}

function filterTags() {
  const query = normalize(tagFilterInput.value.trim());
  const buttons = $$(".tag-button--dialog", allTags);
  if (!buttons.length) {
    tagEmpty.hidden = false;
    tagEmpty.textContent = "还没有话题标签，发布第一篇文章时加上几个吧。";
    tagDialogCount.textContent = "共 0 个话题标签";
    return;
  }
  let visible = 0;
  buttons.forEach((button) => {
    const hit = !query || normalize(button.dataset.tagFilter).includes(query);
    button.hidden = !hit;
    if (hit) visible += 1;
  });
  tagEmpty.hidden = visible !== 0;
  tagEmpty.textContent = "没有找到匹配的标签，试试更短的关键词。";
  tagDialogCount.textContent = query ? `找到 ${visible} 个话题标签` : `共 ${state.tags.length} 个话题标签`;
}

function openCategoriesDialog() {
  syncFilterControls();
  showDialog(categoriesDialog);
}

function openTagsDialog() {
  tagFilterInput.value = "";
  filterTags();
  allTags.scrollTop = 0;
  syncFilterControls();
  showDialog(tagsDialog);
}

function openSettingsDialog() {
  const status = $("#preference-status");
  if (status) status.textContent = "设置会立即生效并自动保存。";
  showDialog(settingsDialog);
}

/* ------------------------------------------------------------------ auth */

function nameToEmail(name) {
  const bytes = new TextEncoder().encode(String(name).trim().toLowerCase());
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `u_${hex}@netdisk.local`;
}

function setAccountButtonState() {
  const loggedIn = Boolean(state.user);
  accountButton.classList.toggle("is-authed", loggedIn);
  accountButton.setAttribute("aria-controls", loggedIn ? "account-dialog" : "login-dialog");
  accountButton.setAttribute("aria-expanded", String(loggedIn ? accountDialog.open : loginDialog.open));
  if (loggedIn) {
    const name = authorName();
    accountButtonLabel.textContent = name;
    accountButtonAvatar.textContent = [...name.trim()][0]?.toUpperCase() || "蔚";
    accountAvatar.textContent = [...name.trim()][0]?.toUpperCase() || "蔚";
    accountName.textContent = name;
    accountButton.setAttribute("aria-label", `当前账号：${name}，打开账号菜单`);
  } else {
    accountButtonLabel.textContent = "登录";
    accountButtonAvatar.innerHTML =
      '<svg viewBox="0 0 24 24" width="19" height="19"><circle cx="12" cy="8" r="3.6" fill="none" stroke="currentColor" stroke-width="2"></circle><path d="M4.8 20c.8-4 3.3-6 7.2-6s6.4 2 7.2 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>';
    accountAvatar.textContent = "蔚";
    accountName.textContent = "未登录";
    accountButton.setAttribute("aria-label", "登录发帖账号");
  }

  accountRole.classList.toggle("is-guest", loggedIn && !state.isAdmin);
  accountWrite.hidden = !(loggedIn && state.isAdmin);
  if (!loggedIn) {
    accountRole.textContent = "尚未登录";
    accountNote.textContent = "登录后可以写文章。文章保存在网盘项目的公开文章桶中。";
  } else if (state.adminCheckFailed) {
    accountRole.textContent = "已登录 · 无法确认发帖权限";
    accountNote.textContent = "管理员白名单检查失败。请确认 Supabase 里已经运行 blog-setup.sql，然后重新登录再试。";
  } else if (state.isAdmin) {
    accountRole.textContent = "发帖管理员 · 可以发布、编辑和删除文章";
    accountNote.textContent = "文章保存在网盘项目的公开文章桶 ark-blog 中。退出登录后，访客依然可以阅读文章。";
  } else {
    accountRole.textContent = "已登录 · 当前账号没有发帖权限";
    accountNote.textContent = "这个网盘账号不在发帖管理员白名单中。请联系站点管理员，或在 Supabase 的 ark_blog_admins 表里加入你的账号。";
  }
  updateArticleManageUI();
}

function showLoginMessage(message = "", ok = false) {
  loginMessage.textContent = message;
  loginMessage.hidden = !message;
  loginMessage.classList.toggle("is-ok", ok);
}

function friendlyAuthError(error) {
  const message = String(error?.message || error || "");
  if (/Invalid login credentials/i.test(message)) return "用户名或密码不正确。";
  if (/Email not confirmed/i.test(message)) return "账号尚未激活，请联系管理员。";
  if (/rate limit|Too many/i.test(message)) return "请求太频繁，请稍后再试。";
  if (/Failed to fetch|NetworkError|Load failed|fetch/i.test(message)) return "网络连接失败，请检查网络后再登录。";
  return `登录失败：${message || "请稍后再试"}`;
}

function openLoginDialog(intent = "account") {
  state.pendingIntent = intent;
  showLoginMessage("");
  loginPassword.value = "";
  loginPassword.type = "password";
  togglePasswordButton.textContent = "显示";
  togglePasswordButton.setAttribute("aria-pressed", "false");
  togglePasswordButton.setAttribute("aria-label", "显示密码");
  loginIntro.textContent =
    intent === "write"
      ? "登录后即可开始写文章。使用你的网盘用户名和密码，不需要邮箱。"
      : "使用你的网盘用户名和密码登录。登录后即可发布、编辑和删除文章。";
  loginMessage.classList.remove("is-ok");
  const nextLabel = state.loginBusy ? "登录中…" : "登录并继续";
  loginSubmit.textContent = nextLabel;
  showDialog(loginDialog);
  accountButton.setAttribute("aria-expanded", "true");
  window.setTimeout(() => {
    (loginUsername.value.trim() ? loginPassword : loginUsername).focus();
  }, 30);
}

function openAccountDialog() {
  if (!state.user) {
    openLoginDialog("account");
    return;
  }
  setAccountButtonState();
  showDialog(accountDialog);
  accountButton.setAttribute("aria-expanded", "true");
}

function setLoginBusy(busy) {
  state.loginBusy = busy;
  loginSubmit.disabled = busy;
  loginSubmit.innerHTML = busy ? '<span class="ba-spinner" aria-hidden="true"></span> 登录中…' : "登录并继续";
  loginUsername.disabled = busy;
  loginPassword.disabled = busy;
}

async function handleAuthUser(user, options = {}) {
  const { fromLogin = false } = options;
  state.user = user || null;
  state.isAdmin = false;
  state.adminCheckFailed = false;
  if (state.user) {
    try {
      const { data, error } = await supabaseClient.rpc("ark_blog_is_admin");
      if (error) throw error;
      state.isAdmin = data === true;
    } catch (error) {
      console.warn("Ark blog: unable to check admin status", error);
      state.adminCheckFailed = true;
    }
  }
  setAccountButtonState();
  renderFeed();

  if (!fromLogin) return;
  const intent = state.pendingIntent;
  state.pendingIntent = null;
  if (state.isAdmin) {
    closeDialog(loginDialog);
    showLoginMessage("");
    toast(`欢迎回来，${authorName()}`);
    if (intent === "write") {
      window.setTimeout(() => openEditor(null), 60);
    }
  } else {
    closeDialog(loginDialog);
    toast(
      state.adminCheckFailed
        ? "登录成功，但暂时无法确认发帖权限"
        : "登录成功，但这个账号没有发帖权限",
    );
    window.setTimeout(() => openAccountDialog(), 80);
  }
}

async function restoreSession() {
  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    if (data.session?.user) {
      await handleAuthUser(data.session.user, { fromLogin: false });
    } else {
      setAccountButtonState();
    }
  } catch (error) {
    console.warn("Ark blog: unable to restore login session", error);
    setAccountButtonState();
  }
}

async function submitLogin(event) {
  event.preventDefault();
  if (state.loginBusy) return;
  showLoginMessage("");
  const username = loginUsername.value.trim();
  const password = loginPassword.value;
  if (!username) {
    showLoginMessage("请输入网盘用户名。");
    loginUsername.focus();
    return;
  }
  if (password.length < 6) {
    showLoginMessage("密码至少 6 位。");
    loginPassword.focus();
    return;
  }
  setLoginBusy(true);
  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({
      email: nameToEmail(username),
      password,
    });
    if (error) throw error;
    loginPassword.value = "";
    await handleAuthUser(data.user, { fromLogin: true });
  } catch (error) {
    showLoginMessage(friendlyAuthError(error));
  } finally {
    setLoginBusy(false);
  }
}

async function logout() {
  try {
    await supabaseClient.auth.signOut();
  } catch (error) {
    console.warn("Ark blog: sign-out request failed", error);
  }
  state.user = null;
  state.isAdmin = false;
  state.adminCheckFailed = false;
  state.pendingIntent = null;
  closeDialog(accountDialog);
  closeDialog(editorDialog);
  setAccountButtonState();
  renderFeed();
  toast("已退出登录");
}

function requestWriteAccess() {
  if (!state.user) {
    setActiveNav("home");
    openLoginDialog("write");
    return;
  }
  if (!state.isAdmin) {
    toast(
      state.adminCheckFailed
        ? "暂时无法确认发帖权限，请检查文章库配置"
        : "当前账号没有发帖权限",
    );
    setActiveNav("home");
    openAccountDialog();
    return;
  }
  openEditor(null);
}

/* ---------------------------------------------------------------- editor */

function updateEditorCount() {
  const count = postContent.value.replace(/\s/g, "").length;
  editorCount.textContent = `${count} 字`;
}

function setEditorPreview(open) {
  state.editorPreviewOpen = Boolean(open);
  editorTabPreview.setAttribute("aria-selected", String(state.editorPreviewOpen));
  editorTabEdit.setAttribute("aria-selected", String(!state.editorPreviewOpen));
  if (state.editorPreviewOpen) {
    const markdown = postContent.value.trim();
    editorPreview.innerHTML = markdown
      ? renderMarkdown(markdown)
      : '<p class="editor-preview__empty">还没有正文。先在「编辑」里写下一些内容，再来预览。</p>';
    editorPreview.hidden = false;
    postContent.hidden = true;
  } else {
    editorPreview.hidden = true;
    postContent.hidden = false;
  }
}

function showEditorMessage(message = "", ok = false) {
  editorMessage.textContent = message;
  editorMessage.hidden = !message;
  editorMessage.classList.toggle("is-ok", ok);
}

function openEditor(postId = null) {
  if (!state.user) {
    state.pendingIntent = "write";
    openLoginDialog("write");
    return;
  }
  if (!state.isAdmin) {
    toast("当前账号没有发帖权限");
    openAccountDialog();
    return;
  }
  const post = postId ? state.posts.find((item) => item.id === String(postId)) : null;
  if (postId && !post) {
    toast("找不到要编辑的文章");
    return;
  }
  state.editingPostId = post?.id || null;
  editorTitle.textContent = post ? "编辑文章" : "写文章";
  editorEyebrow.textContent = post ? "EDIT THIS STORY" : "COMPOSE A NEW STORY";
  editorIntro.textContent = post
    ? "修改后会直接覆盖文章库里的这篇内容，并更新首页上的显示。"
    : "把此刻的想法写下来。发布后会立即出现在首页，并保存到你的网盘文章库。";
  editorPublish.textContent = post ? "保存修改" : "发布文章";
  editorStatus.textContent = post
    ? "修改会直接覆盖这篇文章，发布后立即生效。"
    : "发布后会立即出现在首页和文章库。按 Ctrl + Enter 也可以发布。";
  postTitle.value = post?.title || "";
  postCategory.value = post?.category || (state.filter?.type === "category" ? state.filter.value : "");
  postTags.value = post?.tags?.join(", ") || "";
  postSummary.value = post?.summary || "";
  postContent.value = post?.content || "";
  showEditorMessage("");
  editorPublish.disabled = false;
  setEditorPreview(false);
  updateEditorCount();
  setActiveNav("write");
  showDialog(editorDialog);
  window.setTimeout(() => {
    postTitle.focus({ preventScroll: true });
  }, 40);
}

function parseTags(value) {
  const names = String(value || "")
    .split(/[,，\n]+/)
    .map((tag) => tag.trim().replace(/^#+/, "").replace(/\s+/g, " "))
    .filter(Boolean)
    .slice(0, 8);
  const seen = new Set();
  return names.filter((tag) => {
    const key = tag.toLocaleLowerCase("zh-CN");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function setEditorBusy(busy) {
  state.editorSaving = busy;
  editorPublish.disabled = busy;
  editorPublish.innerHTML = busy
    ? '<span class="ba-spinner" aria-hidden="true"></span> 保存中…'
    : state.editingPostId
      ? "保存修改"
      : "发布文章";
  postTitle.disabled = busy;
  postCategory.disabled = busy;
  postTags.disabled = busy;
  postSummary.disabled = busy;
  postContent.disabled = busy;
}

async function submitEditor(event) {
  event.preventDefault();
  if (state.editorSaving) return;
  if (!state.user || !state.isAdmin) {
    closeDialog(editorDialog);
    requestWriteAccess();
    return;
  }
  showEditorMessage("");
  const title = postTitle.value.trim();
  const content = postContent.value.trim();
  let category = postCategory.value.trim() || DEFAULT_CATEGORY;
  let summary = postSummary.value.trim();
  const tags = parseTags(postTags.value);

  if (!title) {
    showEditorMessage("请先填写文章标题。");
    postTitle.focus();
    return;
  }
  if (title.length > 120) {
    showEditorMessage("标题最多 120 个字符。");
    postTitle.focus();
    return;
  }
  if (!content) {
    showEditorMessage("正文不能为空，写下一句话再发布吧。");
    if (state.editorPreviewOpen) setEditorPreview(false);
    postContent.focus();
    return;
  }
  if (category.length > 24) {
    showEditorMessage("分类最多 24 个字符。");
    postCategory.focus();
    return;
  }
  if (!summary) summary = makeExcerpt(content);

  const original = state.editingPostId
    ? state.posts.find((item) => item.id === state.editingPostId)
    : null;
  if (state.editingPostId && !original) {
    showEditorMessage("找不到正在编辑的文章，可能它已经被删除。");
    return;
  }

  const now = new Date().toISOString();
  const id = original?.id || makeId();
  const fileName = original?.fileName || `${id}.json`;
  const post = {
    version: 1,
    id,
    title,
    summary,
    category,
    tags,
    content,
    author: original?.author || authorName(),
    authorId: original?.authorId || state.user.id,
    createdAt: original?.createdAt || now,
    updatedAt: now,
  };
  const path = `${POST_PREFIX}/${fileName}`;
  const blob = new Blob([JSON.stringify(post, null, 2)], { type: "application/json" });

  setEditorBusy(true);
  try {
    const { error } = await supabaseClient.storage.from(POST_BUCKET).upload(path, blob, {
      upsert: Boolean(original),
      contentType: "application/json",
      cacheControl: "3600",
    });
    if (error) throw error;
    const saved = normalizePost(post, fileName);
    if (!saved) throw new Error("文章数据无效");
    if (original) state.posts = state.posts.map((item) => (item.id === original.id ? saved : item));
    else state.posts = sortPosts([saved, ...state.posts]);
    state.filter = null;
    state.visibleCount = PAGE_SIZE;
    computeFacets();
    renderAll();
    state.editingPostId = null;
    setEditorBusy(false);
    closeDialog(editorDialog);
    toast(original ? `已更新《${title}》` : `已发布《${title}》`);
    window.setTimeout(() => openArticle(saved.id), 80);
  } catch (error) {
    setEditorBusy(false);
    showEditorMessage(friendlySaveError(error));
  }
}

/* --------------------------------------------------------------- deletion */

function openDeleteConfirm(postId) {
  if (!state.user || !state.isAdmin) {
    toast("当前账号没有删除文章的权限");
    return;
  }
  const post = state.posts.find((item) => item.id === String(postId));
  if (!post) {
    toast("找不到要删除的文章");
    return;
  }
  state.confirmDeleteId = post.id;
  confirmDialogText.textContent = `《${post.title}》将从首页和文章库中删除，删除后无法恢复。`;
  confirmMessage.hidden = true;
  confirmMessage.textContent = "";
  confirmDeleteButton.disabled = false;
  confirmDeleteButton.textContent = "确认删除";
  state.deleteBusy = false;
  showDialog(confirmDialog);
}

async function confirmDelete() {
  if (state.deleteBusy || !state.confirmDeleteId) return;
  const post = state.posts.find((item) => item.id === state.confirmDeleteId);
  if (!post) {
    closeDialog(confirmDialog);
    return;
  }
  state.deleteBusy = true;
  confirmDeleteButton.disabled = true;
  confirmDeleteButton.innerHTML = '<span class="ba-spinner" aria-hidden="true"></span> 删除中…';
  confirmMessage.hidden = true;
  try {
    const { error } = await supabaseClient.storage.from(POST_BUCKET).remove([post.path]);
    if (error) throw error;
    state.posts = state.posts.filter((item) => item.id !== post.id);
    state.confirmDeleteId = null;
    state.deleteBusy = false;
    computeFacets();
    renderAll();
    if (state.activeArticleId === post.id) state.activeArticleId = null;
    closeDialog(confirmDialog);
    toast(`已删除《${post.title}》`);
  } catch (error) {
    state.deleteBusy = false;
    confirmDeleteButton.disabled = false;
    confirmDeleteButton.textContent = "确认删除";
    confirmMessage.textContent = friendlySaveError(error).replace(/^发布失败：/, "删除失败：");
    confirmMessage.hidden = false;
  }
}

/* ---------------------------------------------------------------- events */

function bindSearch() {
  searchOpenButton.addEventListener("click", () => openSearch(""));
  heroForm.addEventListener("submit", (event) => {
    event.preventDefault();
    openSearch(heroInput.value.trim());
  });
  heroInput.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      heroInput.value = "";
      heroInput.blur();
    }
  });
  searchInput.addEventListener("input", () => runSearch(searchInput.value));
  searchInput.addEventListener("keydown", handleSearchInputKeydown);

  searchResults.addEventListener("click", (event) => {
    const suggestion = event.target.closest("[data-search-query]");
    if (suggestion) {
      searchInput.value = suggestion.dataset.searchQuery;
      runSearch(searchInput.value);
      searchInput.focus({ preventScroll: true });
      searchInput.select();
    }
  });

  quickTopics.addEventListener("click", (event) => {
    const random = event.target.closest("[data-random-article]");
    if (random) {
      openRandomArticle();
      return;
    }
    const chip = event.target.closest("[data-quick-search]");
    if (chip) openSearch(chip.dataset.quickSearch);
  });

  document.addEventListener("keydown", (event) => {
    const isEditableTarget =
      event.target instanceof Element && Boolean(event.target.closest("input, textarea, select, [contenteditable='true']"));
    const key = typeof event.key === "string" ? event.key : "";
    const lowerKey = key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && lowerKey === "k") {
      event.preventDefault();
      if (searchDialog.open) {
        searchInput.focus({ preventScroll: true });
        searchInput.select();
      } else {
        openSearch("");
      }
      return;
    }
    if (key === "/" && !isEditableTarget && !document.querySelector("dialog[open]")) {
      event.preventDefault();
      heroInput.focus({ preventScroll: false });
      heroInput.select();
    }
  });
}

function bindFilters() {
  document.addEventListener("click", (event) => {
    const category = event.target.closest("[data-category-filter]");
    if (category) {
      const inDialog = Boolean(category.closest("dialog"));
      applyCategoryFilter(category.dataset.categoryFilter, { scroll: inDialog });
      closeOtherDialogs();
      return;
    }
    const tag = event.target.closest("[data-tag-filter]");
    if (tag) {
      const inDialog = Boolean(tag.closest("dialog"));
      applyTagFilter(tag.dataset.tagFilter, { scroll: inDialog });
      closeOtherDialogs();
      return;
    }
    const previewTag = event.target.closest("[data-preview-tag]");
    if (previewTag) {
      const dialog = previewTag.closest("dialog");
      if (dialog?.open) dialog.close();
      applyTagFilter(previewTag.dataset.previewTag, { scroll: true });
      return;
    }
    const articleTrigger = event.target.closest("[data-article-id]");
    if (articleTrigger) openArticle(articleTrigger.dataset.articleId);
  });

  clearFilterButton.addEventListener("click", () => setFilter(null, { scroll: true }));
  loadMoreButton.addEventListener("click", () => {
    const previousCount = state.visibleCount;
    state.visibleCount += PAGE_SIZE;
    renderFeed();
    if (loadMoreButton.hidden) {
      const titles = $$(".archive-title", archiveList);
      titles[Math.min(previousCount, Math.max(0, titles.length - 1))]?.focus({ preventScroll: true });
    }
  });

  emptyAction.addEventListener("click", () => {
    const action = emptyState.dataset.action;
    if (action === "reload") loadPosts({ announce: true });
    else if (action === "write") openEditor(null);
    else if (action === "login") openLoginDialog("write");
    else if (action === "account") openAccountDialog();
    else if (action === "clear-filter") setFilter(null);
    else if (action === "refresh") loadPosts({ announce: true });
  });

  tagFilterInput.addEventListener("input", filterTags);
}

function bindNavigation() {
  bottomNav.addEventListener("click", (event) => {
    const button = event.target.closest(".bottom-nav__item");
    if (!button) return;
    const action = button.dataset.nav;
    closeOtherDialogs();
    if (action === "home") {
      setActiveNav("home");
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    } else if (action === "categories") {
      setActiveNav("categories");
      openCategoriesDialog();
    } else if (action === "write") {
      requestWriteAccess();
    } else if (action === "tags") {
      setActiveNav("tags");
      openTagsDialog();
    } else if (action === "about") {
      setActiveNav("about");
      showDialog(aboutDialog);
    }
  });
  $("#open-categories").addEventListener("click", openCategoriesDialog);
  $("#open-tags").addEventListener("click", openTagsDialog);
}

function bindSettings() {
  $("#open-settings").addEventListener("click", openSettingsDialog);
  $$('input[name="theme-mode"]').forEach((input) => {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state.prefs.theme = input.value;
      const labels = { system: "跟随系统", light: "浅色", dark: "深色" };
      commitPreferences(`主题已切换为${labels[input.value] || input.value}`);
    });
  });
  $$("[data-pref]").forEach((button) => {
    button.addEventListener("click", () => togglePreference(button.dataset.pref));
  });
  $("#reset-preferences").addEventListener("click", resetPreferences);
  systemDark.addEventListener("change", () => {
    if (state.prefs.theme === "system") applyPreferences();
  });
}

function bindAuth() {
  accountButton.addEventListener("click", () => {
    if (state.user) openAccountDialog();
    else openLoginDialog("account");
  });
  loginForm.addEventListener("submit", submitLogin);
  togglePasswordButton.addEventListener("click", () => {
    const show = loginPassword.type === "password";
    loginPassword.type = show ? "text" : "password";
    togglePasswordButton.textContent = show ? "隐藏" : "显示";
    togglePasswordButton.setAttribute("aria-pressed", String(show));
    togglePasswordButton.setAttribute("aria-label", show ? "隐藏密码" : "显示密码");
    loginPassword.focus({ preventScroll: true });
  });
  accountWrite.addEventListener("click", () => {
    closeDialog(accountDialog);
    window.setTimeout(() => openEditor(null), 30);
  });
  accountLogout.addEventListener("click", logout);
}

function bindArticleActions() {
  articleEditButton.addEventListener("click", () => {
    const postId = state.activeArticleId;
    if (!postId) return;
    closeDialog(articleDialog);
    window.setTimeout(() => openEditor(postId), 30);
  });
  articleDeleteButton.addEventListener("click", () => {
    if (state.activeArticleId) openDeleteConfirm(state.activeArticleId);
  });
  confirmCancelButton.addEventListener("click", () => closeDialog(confirmDialog));
  confirmDeleteButton.addEventListener("click", confirmDelete);
}

function bindEditor() {
  postContent.addEventListener("input", () => {
    updateEditorCount();
    if (state.editorPreviewOpen) setEditorPreview(true);
  });
  editorTabEdit.addEventListener("click", () => {
    setEditorPreview(false);
    postContent.focus({ preventScroll: true });
  });
  editorTabPreview.addEventListener("click", () => {
    setEditorPreview(true);
  });
  editorForm.addEventListener("submit", submitEditor);
  editorForm.addEventListener("keydown", (event) => {
    const key = typeof event.key === "string" ? event.key : "";
    if ((event.ctrlKey || event.metaKey) && key === "Enter") {
      event.preventDefault();
      editorForm.requestSubmit();
    }
  });
  [postTitle, postCategory, postTags, postSummary, postContent].forEach((field) => {
    field.addEventListener("input", () => {
      if (!editorMessage.hidden) showEditorMessage("");
    });
  });
}

function bindClock() {
  const update = () => {
    if (!navTime) return;
    navTime.textContent = new Date().toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };
  update();
  window.setInterval(update, 30_000);
}

function bindSound() {
  try {
    audioPlayer = new Audio("assets/ba/audio/UI_Button_Touch.wav");
    audioPlayer.preload = "auto";
    audioPlayer.volume = 0.28;
  } catch {
    audioPlayer = null;
  }
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (!state.prefs.sound || !audioPlayer || !(event.target instanceof Element)) return;
      const interactive = event.target.closest("button, a[href], summary, [role='switch'], input[type='radio']");
      if (!interactive || interactive.disabled) return;
      try {
        audioPlayer.currentTime = 0;
        const promise = audioPlayer.play();
        if (promise?.catch) promise.catch(() => {});
      } catch {
        /* Optional enhancement only. */
      }
    },
    { capture: true, passive: true },
  );
}

/* ------------------------------------------------------------------- init */

async function init() {
  bindDialogBasics();
  bindNavigation();
  bindFilters();
  bindSearch();
  bindSettings();
  bindAuth();
  bindArticleActions();
  bindEditor();
  bindClock();
  bindSound();

  clickEffects = installClickEffects();
  applyPreferences();
  setAccountButtonState();
  renderAll();

  await Promise.allSettled([restoreSession(), loadPosts()]);
  setAccountButtonState();
  renderFeed();
}

init();

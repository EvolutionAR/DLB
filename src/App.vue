<script setup>
import { computed, onMounted, ref } from 'vue';
import {
  Award,
  ArrowLeft,
  Bell,
  Bookmark,
  Check,
  ChevronRight,
  Compass,
  Flame,
  Heart,
  Home,
  ImagePlus,
  Mail,
  MessageCircle,
  PackageCheck,
  Plus,
  RefreshCcw,
  Search,
  LogIn,
  ShieldCheck,
  Sparkles,
  Store,
  User,
} from 'lucide-vue-next';
import { api } from './api';
import NoteCard from './components/NoteCard.vue';
import NoteDetail from './components/NoteDetail.vue';
import PublishSheet from './components/PublishSheet.vue';

const categories = ref(['推荐']);
const activeCategory = ref('推荐');
const notes = ref([]);
const followingNotes = ref([]);
// 商城功能暂时隐藏，保留后端商品接口与数据结构，后续可恢复。
const products = ref([]);
const topics = ref([]);
const rankings = ref({ hotNotes: [], creators: [] });
const messages = ref([]);
const me = ref(null);
const selectedNote = ref(null);
const detailOpen = ref(false);
const publishOpen = ref(false);
const loginOpen = ref(false);
const authMode = ref('login');
const activeTab = ref('home');
const search = ref('');
const loading = ref(true);
const loadError = ref('');
const actionPending = ref(false);
const toast = ref('');
const phone = ref('13800138000');
const verificationCode = ref('');
const nickname = ref('');
const agreementAccepted = ref(false);
const codeCountdown = ref(0);

const unreadCount = computed(() => messages.value.filter((item) => item.unread).length);
const savedNotes = computed(() => notes.value.filter((note) => note.saved));
// const productCategories = computed(() => [...new Set(products.value.map((item) => item.category))]);

function showToast(message) {
  toast.value = message;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    toast.value = '';
  }, 2200);
}

async function loadHome() {
  loading.value = true;
  loadError.value = '';
  try {
    notes.value = await api.notes({ category: activeCategory.value, search: search.value });
  } catch (error) {
    loadError.value = error.message;
  } finally {
    loading.value = false;
  }
}

async function loadAll() {
  try {
    const [categoryData, topicData, rankData, messageData] = await Promise.all([
      api.categories(),
      api.topics(),
      api.rankings(),
      // api.products(),
      api.messages()
    ]);
    categories.value = categoryData;
    topics.value = topicData;
    rankings.value = rankData;
    products.value = [];
    messages.value = messageData;
    await Promise.all([loadHome(), loadMe(), loadFollowing()]);
  } catch (error) {
    loadError.value = error.message;
    loading.value = false;
  }
}

async function runAction(action) {
  if (actionPending.value) return null;
  actionPending.value = true;
  try {
    return await action();
  } catch (error) {
    showToast(error.message || '操作失败，请稍后重试');
    return null;
  } finally {
    actionPending.value = false;
  }
}

async function loadMe() {
  me.value = await api.me();
}

async function loadFollowing() {
  followingNotes.value = await api.following();
}

async function openDetail(note) {
  await runAction(async () => {
    selectedNote.value = await api.note(note.id);
    detailOpen.value = true;
    await loadMe();
  });
}

function syncNote(updated) {
  const apply = (list) => {
    const index = list.findIndex((note) => note.id === updated.id);
    if (index >= 0) list[index] = updated;
  };
  apply(notes.value);
  apply(followingNotes.value);
  if (me.value?.notes) apply(me.value.notes);
  if (selectedNote.value?.id === updated.id) {
    selectedNote.value = { ...selectedNote.value, ...updated, comments: selectedNote.value.comments, related: selectedNote.value.related };
  }
}

async function react(note, type) {
  await runAction(async () => {
    const updated = await api.react(note.id, type);
    syncNote(updated);
    if (type === 'share') showToast('已生成分享记录');
  });
}

async function followAuthor(author) {
  await runAction(async () => {
    const result = await api.follow(author.id);
    showToast(result.followed ? '已关注作者' : '已取消关注');
    await Promise.all([loadHome(), loadFollowing()]);
    if (selectedNote.value?.author?.id === author.id) selectedNote.value.author.followed = result.followed;
  });
}

async function handleComment(body) {
  if (!selectedNote.value) return;
  await runAction(async () => {
    const comment = await api.comment(selectedNote.value.id, body);
    selectedNote.value.comments = [comment, ...(selectedNote.value.comments || [])];
    selectedNote.value.commentsCount += 1;
    syncNote({ ...selectedNote.value });
  });
}

async function publish(payload) {
  await runAction(async () => {
    const note = await api.createNote(payload);
    notes.value = [note, ...notes.value];
    await Promise.all([loadMe(), loadMessages()]);
    publishOpen.value = false;
    activeTab.value = 'home';
    activeCategory.value = '推荐';
    showToast(note.auditStatus === '已通过' ? '发布成功，已进入推荐池' : '已保存，等待人工复审');
  });
}

async function saveDraft(payload) {
  await runAction(async () => {
    await api.saveDraft(payload);
    await loadMe();
    showToast('草稿已保存');
  });
}

// async function addCart(product) {
//   await api.addCart(product.id);
//   await loadMessages();
//   showToast('已加入购物车');
// }

async function loadMessages() {
  messages.value = await api.messages();
}

async function markRead() {
  await runAction(async () => {
    await api.readMessages();
    await loadMessages();
    showToast('消息已全部标记已读');
  });
}

async function clearMessages() {
  await runAction(async () => {
    await api.clearMessages();
    await loadMessages();
    showToast('已清空普通消息');
  });
}

function openAuth(mode = 'login') {
  authMode.value = mode;
  loginOpen.value = true;
}

function switchAuthMode(mode) {
  authMode.value = mode;
  verificationCode.value = '';
}

function sendCode() {
  if (!/^1\d{10}$/.test(phone.value)) {
    showToast('请先输入正确的手机号');
    return;
  }
  codeCountdown.value = 60;
  const timer = window.setInterval(() => {
    codeCountdown.value -= 1;
    if (codeCountdown.value <= 0) window.clearInterval(timer);
  }, 1000);
  showToast('验证码已发送，开发环境验证码为 123456');
}

async function submitAuth() {
  if (!agreementAccepted.value) {
    showToast('请先阅读并同意服务协议与隐私政策');
    return;
  }
  await runAction(async () => {
    const result = authMode.value === 'register'
      ? await api.register(phone.value, verificationCode.value, nickname.value)
      : await api.login(phone.value, verificationCode.value);
    loginOpen.value = false;
    if (result?.user && me.value) me.value.name = result.user.name;
    showToast(authMode.value === 'register' ? '注册成功，欢迎加入大绿本' : '登录成功');
  });
}

function switchTab(tab) {
  activeTab.value = tab;
  if (tab === 'home') loadHome();
  if (tab === 'follow') loadFollowing();
  if (tab === 'messages') loadMessages();
  if (tab === 'profile') loadMe();
}

function chooseCategory(category) {
  activeTab.value = 'home';
  activeCategory.value = category;
  loadHome();
}

onMounted(loadAll);
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <button class="brand-lockup" @click="switchTab('home')">
        <span class="brand-mark">绿</span>
        <div>
          <strong>大绿本</strong>
          <small>记录美好生活，解锁生活灵感</small>
        </div>
      </button>
      <div class="top-actions">
        <button class="icon-button badge-wrap" aria-label="消息" @click="switchTab('messages')">
          <Bell :size="20" />
          <em v-if="unreadCount">{{ unreadCount }}</em>
        </button>
        <button class="icon-button" aria-label="登录或注册" @click="openAuth()">
          <LogIn :size="20" />
        </button>
      </div>
    </header>

    <main class="main-panel">
      <section v-if="activeTab === 'home'" class="discover-view">
        <div class="search-row">
          <Search :size="18" />
          <input v-model="search" type="search" placeholder="搜索笔记、用户、话题、商品" @keyup.enter="loadHome" />
          <button class="text-button" @click="loadHome">搜索</button>
        </div>

        <div class="hot-searches">
          <span>热搜</span>
          <button v-for="word in ['通勤穿搭', '小户型改造', '夏日轻食']" :key="word" @click="search = word; loadHome()">
            {{ word }}
          </button>
        </div>

        <nav class="category-strip" aria-label="分类导航">
          <button
            v-for="category in categories"
            :key="category"
            :class="{ active: activeCategory === category }"
            @click="chooseCategory(category)"
          >
            {{ category }}
          </button>
        </nav>

        <div class="spotlight-band">
          <div>
            <span><Sparkles :size="15" /> 官方活动</span>
            <h1>真实种草计划：分享你亲测有用的生活好物</h1>
          </div>
          <button @click="publishOpen = true">
            <ImagePlus :size="18" />
            参与
          </button>
        </div>

        <section class="topic-board" aria-label="话题广场">
          <div class="section-heading compact">
            <h2>话题广场</h2>
            <span>运营置顶</span>
          </div>
          <div class="topic-scroll">
            <button v-for="topic in topics" :key="topic.name" @click="search = topic.name; loadHome()">
              <strong>#{{ topic.name }}</strong>
              <span>{{ topic.notes }} 篇 · 热度 {{ topic.heat }}</span>
            </button>
          </div>
        </section>

        <section class="ranking-strip">
          <div class="ranking-card">
            <div><Flame :size="18" /> 热门笔记</div>
            <p v-for="item in rankings.hotNotes.slice(0, 3)" :key="item.id" @click="openDetail(item)">
              {{ item.title }}
            </p>
          </div>
          <div class="ranking-card">
            <div><Award :size="18" /> 新晋达人</div>
            <p v-for="creator in rankings.creators.slice(0, 3)" :key="creator.id">
              {{ creator.name }} · {{ creator.followers }} 粉丝
            </p>
          </div>
        </section>

        <div class="feed-toolbar">
          <span>兴趣推荐</span>
          <button @click="loadHome"><RefreshCcw :size="16" /> 换一批</button>
        </div>

        <div v-if="loading" class="loading-grid">
          <span v-for="item in 6" :key="item"></span>
        </div>
        <div v-else-if="loadError" class="empty-state" role="alert">
          <strong>内容加载失败</strong>
          <span>{{ loadError }}</span>
          <button class="text-button" @click="loadHome">重新加载</button>
        </div>
        <div v-else-if="!notes.length" class="empty-state">
          <Search :size="28" />
          <strong>没有找到相关笔记</strong>
          <span>换个关键词或频道试试</span>
          <button class="text-button" @click="search = ''; activeCategory = '推荐'; loadHome()">查看推荐</button>
        </div>
        <section v-else class="note-grid" aria-label="笔记信息流">
          <NoteCard v-for="note in notes" :key="note.id" :note="note" @open="openDetail" @react="react" />
        </section>
      </section>

      <section v-else-if="activeTab === 'follow'" class="follow-view">
        <div class="section-heading">
          <div>
            <h2>关注动态</h2>
            <p>已关注创作者最新笔记，无算法干扰。</p>
          </div>
          <button class="text-button" @click="loadFollowing"><RefreshCcw :size="16" />刷新</button>
        </div>
        <div class="pinned-update">
          <ShieldCheck :size="20" />
          <div>
            <strong>置顶动态</strong>
            <span>本周真实体验征集：拒绝虚假种草，分享亲测结论。</span>
          </div>
        </div>
        <section class="note-grid">
          <NoteCard v-for="note in followingNotes" :key="note.id" :note="note" @open="openDetail" @react="react" />
        </section>
      </section>

      <!-- 商城模块暂时隐藏，保留代码以便后续恢复。
      <section v-else-if="activeTab === 'shop'" class="shop-view">
        <div class="section-heading">
          <div>
            <h2>种草商城</h2>
            <p>看笔记，被种草，直接下单。</p>
          </div>
          <WalletCards :size="28" />
        </div>
        <div class="coupon-band">
          <strong>新人礼 + 限时秒杀</strong>
          <span>好物推荐、优惠券、满减活动和达人专属价</span>
        </div>
        <nav class="category-strip product-categories">
          <button v-for="category in productCategories" :key="category">{{ category }}</button>
        </nav>
        <section class="product-grid">
          <article v-for="product in products" :key="product.id" class="product-card">
            <img :src="product.image" :alt="product.name" />
            <div>
              <span>{{ product.category }}</span>
              <h3>{{ product.name }}</h3>
              <p>{{ product.description }}</p>
              <div class="price-row">
                <strong>¥{{ product.price }}</strong>
                <del>¥{{ product.originalPrice }}</del>
              </div>
              <div class="product-meta">
                <span>{{ product.rating }} 分 · 已售 {{ product.sales }}</span>
                <em>{{ product.coupon }}</em>
              </div>
              <button @click="addCart(product)">
                <ShoppingBag :size="17" />
                加购
              </button>
            </div>
          </article>
        </section>
      </section>
      -->

      <section v-else-if="activeTab === 'messages'" class="message-view">
        <div class="section-heading">
          <div>
            <h2>消息中心</h2>
            <p>互动、私信、系统和商业通知。</p>
          </div>
          <div class="heading-actions">
            <button class="text-button" @click="markRead">已读</button>
            <button class="text-button muted" @click="clearMessages">清空</button>
          </div>
        </div>
        <div class="message-tabs">
          <span><Heart :size="16" />互动</span>
          <span><Mail :size="16" />私信</span>
          <span><ShieldCheck :size="16" />系统</span>
          <span><Store :size="16" />商业</span>
        </div>
        <article v-for="item in messages" :key="item.id" class="message-row" :class="{ unread: item.unread, pinned: item.pinned }">
          <div class="message-icon">
            <MessageCircle v-if="item.type === '互动通知'" :size="20" />
            <Mail v-else-if="item.type === '私信消息'" :size="20" />
            <Store v-else-if="item.type === '商业通知'" :size="20" />
            <Bell v-else :size="20" />
          </div>
          <div>
            <strong>{{ item.title }}</strong>
            <p>{{ item.body }}</p>
            <span>{{ item.type }}</span>
          </div>
          <i v-if="item.unread"></i>
        </article>
      </section>

      <section v-else class="profile-view">
        <div v-if="me" class="profile-hero">
          <img :src="me.avatar" :alt="me.name" />
          <div>
            <h2>{{ me.name }}</h2>
            <p>@{{ me.handle }} · {{ me.gender || '未设置' }}</p>
            <span>{{ me.bio }}</span>
          </div>
          <button class="text-button" @click="openAuth()">登录 / 注册</button>
        </div>
        <div v-if="me" class="stats-row">
          <div><strong>{{ me.stats.notes }}</strong><span>笔记</span></div>
          <div><strong>{{ me.stats.likes }}</strong><span>获赞</span></div>
          <div><strong>{{ me.followers }}</strong><span>粉丝</span></div>
          <div><strong>{{ me.stats.saves }}</strong><span>收藏</span></div>
        </div>
        <section v-if="me" class="creator-center">
          <div class="section-heading compact">
            <h2>创作者中心</h2>
            <span>流量扶持</span>
          </div>
          <div class="creator-metrics">
            <div><strong>{{ me.creatorCenter.views }}</strong><span>浏览</span></div>
            <div><strong>{{ me.creatorCenter.growth }}</strong><span>涨粉</span></div>
            <div><strong>¥{{ me.creatorCenter.income }}</strong><span>收益</span></div>
          </div>
          <div class="task-list">
            <button v-for="task in me.creatorCenter.tasks" :key="task">
              <PackageCheck :size="16" />{{ task }}<ChevronRight :size="16" />
            </button>
          </div>
        </section>
        <section v-if="me" class="profile-block">
          <div class="section-heading compact">
            <h2>作品管理</h2>
            <button class="text-button" @click="publishOpen = true"><Plus :size="16" />新笔记</button>
          </div>
          <div class="management-grid">
            <div><strong>{{ me.notes.length }}</strong><span>已发布</span></div>
            <div><strong>{{ me.drafts.length }}</strong><span>草稿</span></div>
            <div><strong>{{ savedNotes.length }}</strong><span>收藏</span></div>
            <div><strong>{{ me.history.length }}</strong><span>浏览足迹</span></div>
          </div>
        </section>
        <section v-if="me" class="history-strip">
          <div class="section-heading compact">
            <h2>浏览足迹</h2>
            <span>最近看过</span>
          </div>
          <div class="mini-note-scroll">
            <button v-for="note in me.history" :key="note.id" @click="openDetail(note)">
              <img :src="note.cover" :alt="note.title" />
              <span>{{ note.title }}</span>
            </button>
          </div>
        </section>
      </section>
    </main>

    <nav class="bottom-nav" aria-label="底部导航">
      <button :class="{ active: activeTab === 'home' }" @click="switchTab('home')">
        <Home :size="21" />
        <span>首页</span>
      </button>
      <button :class="{ active: activeTab === 'follow' }" @click="switchTab('follow')">
        <Compass :size="21" />
        <span>关注</span>
      </button>
      <button class="nav-publish" aria-label="发布笔记" @click="publishOpen = true">
        <Plus :size="26" />
        <span>发布</span>
      </button>
      <button
        :class="{ active: activeTab === 'messages' }"
        :aria-label="unreadCount ? `消息，${unreadCount} 条未读` : '消息'"
        @click="switchTab('messages')"
      >
        <span class="nav-icon-badge">
          <MessageCircle :size="21" />
          <em v-if="unreadCount" aria-hidden="true">{{ unreadCount }}</em>
        </span>
        <span>消息</span>
      </button>
      <button :class="{ active: activeTab === 'profile' }" @click="switchTab('profile')">
        <User :size="21" />
        <span>我的</span>
      </button>
    </nav>

    <NoteDetail
      :open="detailOpen"
      :note="selectedNote"
      @close="detailOpen = false"
      @react="react"
      @comment="handleComment"
      @follow="followAuthor"
      @safety="showToast"
    />
    <PublishSheet
      :open="publishOpen"
      :categories="categories.filter((item) => item !== '推荐')"
      :products="[]"
      @close="publishOpen = false"
      @publish="publish"
      @draft="saveDraft"
    />

    <teleport to="body">
      <transition name="auth">
        <main v-if="loginOpen" class="auth-page">
          <header class="auth-topbar">
            <button class="icon-button" aria-label="返回浏览" @click="loginOpen = false">
              <ArrowLeft :size="21" />
            </button>
            <span>账号中心</span>
            <i></i>
          </header>

          <section class="auth-panel">
            <div class="auth-brand">
              <span class="brand-mark">绿</span>
              <div>
                <strong>大绿本</strong>
                <small>记录美好生活，解锁生活灵感</small>
              </div>
            </div>

            <div class="auth-heading">
              <h1>{{ authMode === 'login' ? '欢迎回来' : '创建你的账号' }}</h1>
              <p>{{ authMode === 'login' ? '登录后同步收藏、关注和创作记录' : '注册后即可发布笔记并参与社区互动' }}</p>
            </div>

            <div class="auth-tabs" role="tablist" aria-label="账号操作">
              <button role="tab" :aria-selected="authMode === 'login'" :class="{ active: authMode === 'login' }" @click="switchAuthMode('login')">登录</button>
              <button role="tab" :aria-selected="authMode === 'register'" :class="{ active: authMode === 'register' }" @click="switchAuthMode('register')">注册</button>
            </div>

            <form class="auth-form" @submit.prevent="submitAuth">
              <label v-if="authMode === 'register'">
                <span>昵称</span>
                <input v-model.trim="nickname" required minlength="2" maxlength="20" autocomplete="nickname" placeholder="2-20 个字符" />
              </label>
              <label>
                <span>手机号</span>
                <input v-model.trim="phone" required maxlength="11" inputmode="numeric" autocomplete="tel" placeholder="请输入手机号" />
              </label>
              <label>
                <span>验证码</span>
                <div class="code-field">
                  <input v-model.trim="verificationCode" required maxlength="6" inputmode="numeric" autocomplete="one-time-code" placeholder="6 位验证码" />
                  <button type="button" :disabled="codeCountdown > 0" @click="sendCode">
                    {{ codeCountdown > 0 ? `${codeCountdown}s` : '获取验证码' }}
                  </button>
                </div>
              </label>

              <label class="agreement-row">
                <input v-model="agreementAccepted" type="checkbox" />
                <span>我已阅读并同意《服务协议》和《隐私政策》</span>
              </label>

              <button class="primary-wide auth-submit" type="submit" :disabled="actionPending">
                {{ actionPending ? '处理中...' : authMode === 'login' ? '登录' : '注册并登录' }}
              </button>
            </form>

            <button class="guest-entry" @click="loginOpen = false">暂不登录，继续浏览</button>
          </section>
        </main>
      </transition>
    </teleport>

    <transition name="toast">
      <div v-if="toast" class="toast">
        <Check :size="17" />
        {{ toast }}
      </div>
    </transition>
  </div>
</template>

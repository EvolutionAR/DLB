<script setup>
import { reactive, watch } from 'vue';
import { ImagePlus, Save, Send, Video, X } from 'lucide-vue-next';

const props = defineProps({
  open: Boolean,
  categories: {
    type: Array,
    default: () => []
  },
  products: {
    type: Array,
    default: () => []
  }
});

const emit = defineEmits(['close', 'publish', 'draft']);
const form = reactive({
  title: '',
  content: '',
  category: '生活',
  location: '',
  tags: '',
  cover: '',
  contentType: '图文',
  productId: ''
});

watch(
  () => form.category,
  (category) => {
    if (!category) form.category = '生活';
  }
);

watch(
  () => props.open,
  (open, wasOpen) => {
    if (!open && wasOpen) reset();
  }
);

function submit() {
  emit('publish', { ...form });
}

function saveDraft() {
  emit('draft', { ...form });
}

function reset() {
  form.title = '';
  form.content = '';
  form.category = '生活';
  form.location = '';
  form.tags = '';
  form.cover = '';
  form.contentType = '图文';
  form.productId = '';
}
</script>

<template>
  <teleport to="body">
    <transition name="sheet">
      <div v-if="open" class="detail-overlay">
        <button class="overlay-backdrop" aria-label="关闭发布" @click="$emit('close')"></button>
        <form class="publish-sheet" @submit.prevent="submit">
          <header>
            <div>
              <strong>发布新笔记</strong>
              <span>记录当下真实体验</span>
            </div>
            <button type="button" class="icon-button" aria-label="关闭" @click="$emit('close')">
              <X :size="20" />
            </button>
          </header>

          <label>
            <span>标题</span>
            <input v-model="form.title" required maxlength="48" placeholder="给笔记起个吸引人的标题" />
          </label>
          <div class="segmented-control">
            <button type="button" :class="{ active: form.contentType === '图文' }" @click="form.contentType = '图文'">
              <ImagePlus :size="16" />图文
            </button>
            <button type="button" :class="{ active: form.contentType === '短视频' }" @click="form.contentType = '短视频'">
              <Video :size="16" />短视频
            </button>
          </div>
          <label>
            <span>正文</span>
            <textarea v-model="form.content" required rows="5" placeholder="分享过程、心得、避坑或清单"></textarea>
          </label>
          <div class="form-grid">
            <label>
              <span>频道</span>
              <select v-model="form.category">
                <option v-for="category in categories" :key="category" :value="category">{{ category }}</option>
              </select>
            </label>
            <label>
              <span>地点</span>
              <input v-model="form.location" placeholder="城市 / 商圈" />
            </label>
          </div>
          <label>
            <span>封面图 URL</span>
            <input v-model="form.cover" placeholder="可粘贴图片地址，留空使用默认图" />
          </label>
          <label>
            <span>标签</span>
            <input v-model="form.tags" placeholder="用空格或逗号分隔，如 咖啡 周末" />
          </label>
          <!-- 商城功能暂时隐藏：发布时不挂载商品。
          <label>
            <span>挂载商品</span>
            <select v-model="form.productId">
              <option value="">不挂载商品</option>
              <option v-for="product in products" :key="product.id" :value="product.id">{{ product.name }}</option>
            </select>
          </label>
          -->

          <footer>
            <div class="upload-hint">
              <ImagePlus :size="18" />
              <span>支持 1-9 张图或 15s-10min 短视频素材</span>
            </div>
            <button type="button" class="draft-button" @click="saveDraft">
              <Save :size="18" />
              草稿
            </button>
            <button type="submit">
              <Send :size="18" />
              发布
            </button>
          </footer>
        </form>
      </div>
    </transition>
  </teleport>
</template>

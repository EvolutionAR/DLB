<script setup>
import { Bookmark, Heart, MapPin, MessageCircle, Play } from 'lucide-vue-next';

defineProps({
  note: {
    type: Object,
    required: true
  }
});

defineEmits(['open', 'react']);
</script>

<template>
  <article class="note-card">
    <button class="cover-button" @click="$emit('open', note)">
      <img :src="note.cover" :alt="note.title" loading="lazy" />
      <span class="category-chip">{{ note.category }}</span>
      <span v-if="note.contentType === '短视频'" class="video-chip"><Play :size="12" />{{ note.videoDuration }}s</span>
    </button>
    <div class="note-body">
      <button class="note-title" @click="$emit('open', note)">{{ note.title }}</button>
      <!-- 商城功能暂时隐藏：商品挂载入口先不展示。
      <button v-if="note.product" class="product-link" @click="$emit('open', note)">
        <ShoppingBag :size="13" />
        {{ note.product.name }}
      </button>
      -->
      <div class="tag-row">
        <span v-for="tag in note.tags.slice(0, 3)" :key="tag">#{{ tag }}</span>
      </div>
      <div class="author-row">
        <button class="author" @click="$emit('open', note)">
          <img :src="note.author.avatar" :alt="note.author.name" />
          <span>{{ note.author.name }}</span>
        </button>
        <div class="metric-actions">
          <button :class="{ active: note.liked }" aria-label="点赞" @click="$emit('react', note, 'like')">
            <Heart :size="17" :fill="note.liked ? 'currentColor' : 'none'" />
            <span>{{ note.likes }}</span>
          </button>
          <button :class="{ active: note.saved }" aria-label="收藏" @click="$emit('react', note, 'save')">
            <Bookmark :size="17" :fill="note.saved ? 'currentColor' : 'none'" />
          </button>
        </div>
      </div>
      <div class="meta-line">
        <span><MapPin :size="13" />{{ note.location || '附近' }}</span>
        <span><MessageCircle :size="13" />{{ note.commentsCount }}</span>
      </div>
      <div v-if="note.officialTopic" class="topic-line">#{{ note.officialTopic }}</div>
    </div>
  </article>
</template>

<script setup>
import { ref, watch } from 'vue';
import { Bookmark, Flag, Heart, MapPin, MessageCircle, Send, Share2, UserPlus, X } from 'lucide-vue-next';

const props = defineProps({
  open: Boolean,
  note: Object
});

const emit = defineEmits(['close', 'react', 'comment', 'follow', 'cart', 'safety']);
const comment = ref('');

async function copyNote() {
  try {
    await navigator.clipboard.writeText(`${props.note.title}\n\n${props.note.content}`);
    emit('safety', '文案已复制');
  } catch {
    emit('safety', '复制失败，请手动选择文案');
  }
}

watch(
  () => props.open,
  () => {
    comment.value = '';
  }
);

function submitComment() {
  const body = comment.value.trim();
  if (!body) return;
  emit('comment', body);
  comment.value = '';
}
</script>

<template>
  <teleport to="body">
    <transition name="sheet">
      <div v-if="open && note" class="detail-overlay">
        <button class="overlay-backdrop" aria-label="关闭详情" @click="$emit('close')"></button>
        <article class="detail-sheet">
          <header>
            <div class="detail-author">
              <img :src="note.author.avatar" :alt="note.author.name" />
              <div>
                <strong>{{ note.author.name }}</strong>
                <span>@{{ note.author.handle }}</span>
              </div>
            </div>
            <div class="detail-header-actions">
              <button v-if="note.author.id !== 1" class="follow-button" @click="$emit('follow', note.author)">
                <UserPlus :size="16" />
                {{ note.author.followed ? '已关注' : '关注' }}
              </button>
              <button class="icon-button" aria-label="关闭" @click="$emit('close')">
                <X :size="20" />
              </button>
            </div>
          </header>

          <img class="detail-cover" :src="note.cover" :alt="note.title" />
          <div class="detail-content">
            <div class="detail-meta">
              <span>{{ note.contentType }} · {{ note.category }}</span>
              <span><MapPin :size="14" />{{ note.location || '附近' }}</span>
            </div>
            <h2>{{ note.title }}</h2>
            <p>{{ note.content }}</p>
            <div class="tag-row large">
              <span v-for="tag in note.tags" :key="tag">#{{ tag }}</span>
            </div>
            <div v-if="note.officialTopic" class="mounted-card">
              <strong>#{{ note.officialTopic }}</strong>
              <span>参与官方话题，获得更多初始流量池曝光</span>
            </div>
            <!-- 商城功能暂时隐藏：商品挂载卡片先不展示。
            <div v-if="note.product" class="mounted-product">
              <img :src="note.product.image" :alt="note.product.name" />
              <div>
                <strong>{{ note.product.name }}</strong>
                <span>{{ note.product.description }}</span>
                <em>¥{{ note.product.price }} · {{ note.product.coupon }}</em>
              </div>
              <button @click="$emit('cart', note.product)">加购</button>
            </div>
            -->
            <div class="safety-actions">
              <button @click="$emit('safety', '举报入口已记录')"><Flag :size="15" />举报</button>
              <button @click="$emit('safety', '已减少此类内容推荐')">不感兴趣</button>
              <button @click="$emit('safety', '已屏蔽该作者')">屏蔽作者</button>
              <button @click="copyNote">复制文案</button>
            </div>
          </div>

          <section class="comment-list">
            <h3><MessageCircle :size="18" /> 评论 {{ note.commentsCount }}</h3>
            <div v-for="item in note.comments" :key="item.id" class="comment-item">
              <img :src="item.author.avatar" :alt="item.author.name" />
              <div>
                <strong>{{ item.author.name }}</strong>
                <p>{{ item.body }}</p>
              </div>
            </div>
          </section>

          <section v-if="note.related?.length" class="related-list">
            <h3>相关推荐</h3>
            <div>
              <article v-for="item in note.related" :key="item.id">
                <img :src="item.cover" :alt="item.title" />
                <span>{{ item.title }}</span>
              </article>
            </div>
          </section>

          <footer>
            <div class="comment-input">
              <input v-model="comment" type="text" placeholder="说点真实感受..." @keyup.enter="submitComment" />
              <button aria-label="发送评论" @click="submitComment">
                <Send :size="18" />
              </button>
            </div>
            <button :class="{ active: note.liked }" aria-label="点赞" @click="$emit('react', note, 'like')">
              <Heart :size="20" :fill="note.liked ? 'currentColor' : 'none'" />
              <span>{{ note.likes }}</span>
            </button>
            <button :class="{ active: note.saved }" aria-label="收藏" @click="$emit('react', note, 'save')">
              <Bookmark :size="20" :fill="note.saved ? 'currentColor' : 'none'" />
            </button>
            <button aria-label="分享" @click="$emit('react', note, 'share')">
              <Share2 :size="20" />
            </button>
          </footer>
        </article>
      </div>
    </transition>
  </teleport>
</template>

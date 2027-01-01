<script setup lang="ts">
import { RouterView, useRoute } from 'vue-router'
import { ref, reactive, watch, provide } from 'vue'
import TabBar from '@/components/common/TabBar.vue'
import GlobalLoading from '@/components/common/GlobalLoading.vue'
import { cancelVideoPlayback } from '@/plugins/content'

const route = useRoute()
const active = ref('hot')

watch(
  () => route.path,
  (newVal) => {
    if (route.meta?.showTabBar) {
      const name = newVal.slice(1) || 'hot'
      active.value = name
    }
  },
  { immediate: true }
)

const overlay = reactive({
  show: false,
  img: '',
  video: false,
  videoNotice: '',
  dplayer: null as any | null,
})

provide('overlay', (data: { overlayShow: boolean; overlayImg?: string; overlayVideo?: boolean; dplayer?: any; videoNotice?: string }) => {
  if (!data.overlayShow) cancelVideoPlayback()
  overlay.show = data.overlayShow
  if (data.overlayImg) overlay.img = data.overlayImg
  if (data.overlayVideo) overlay.video = data.overlayVideo
  if (data.dplayer) overlay.dplayer = data.dplayer
  if ('videoNotice' in data) overlay.videoNotice = data.videoNotice || ''
})

const closeOverlay = () => {
  cancelVideoPlayback()
  overlay.show = false
}

watch(() => overlay.show, (val) => {
  if (!val) {
    if (overlay.dplayer) {
      overlay.dplayer.destroy()
      overlay.dplayer = null
    }
    overlay.video = false
    overlay.videoNotice = ''
    overlay.img = ''
  }
})
</script>

<template>
  <div class="app-container" :class="{ 'has-tabbar': route.meta?.showTabBar }">
    <RouterView v-slot="{ Component }">
      <keep-alive :include="['HotTopicsView', 'SearchView', 'UserHomeView', 'FollowView', 'NodeView', 'NodeTopicsView', 'FavoritesView']">
        <component :is="Component" />
      </keep-alive>
    </RouterView>
    <TabBar v-if="route.meta?.showTabBar" />
    <GlobalLoading />
    <van-back-top />
    <van-overlay :show="overlay.show" @click="closeOverlay">
      <div class="overlay-wrapper">
        <img
          v-if="overlay.img"
          class="hv-img-view"
          :src="overlay.img"
          @click.stop
        />
        <div
          v-if="overlay.video"
          class="hv-video-container"
          @click.stop
        />
        <div
          v-if="overlay.video && overlay.videoNotice"
          class="hv-video-notice"
        >
          {{ overlay.videoNotice }}
        </div>
      </div>
    </van-overlay>
  </div>
</template>

<style>
.app-container {
  max-width: 768px;
  min-width: 320px;
  margin: 0 auto;
  min-height: 100vh;
  background-color: #f7f8fa;
  padding-bottom: 16px;
}
.app-container.has-tabbar {
  padding-bottom: 66px;
}

.van-nav-bar--fixed {
  max-width: 768px;
  left: 50% !important;
  transform: translateX(-50%);
}

.van-tabbar {
  max-width: 768px;
  left: 50% !important;
  transform: translateX(-50%);
}
</style>

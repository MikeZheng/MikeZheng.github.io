import DefaultTheme from 'vitepress/theme'
import { onMounted, watch, nextTick } from 'vue'
import { useRoute } from 'vitepress'
import mediumZoom from 'medium-zoom'
import './global.css'

export default {
  extends: DefaultTheme,

  setup() {
    const route = useRoute()
    let zoom: ReturnType<typeof mediumZoom> | undefined

    const initZoom = () => {
      if (!zoom) {
        // 为所有图片增加缩放功能
        zoom = mediumZoom('.main img', { background: 'var(--vp-c-bg)' })
        return
      }
      // 路由切换后复用同一个实例，只更新当前页面的图片
      zoom.detach()
      zoom.attach('.main img')
    }
    onMounted(() => {
      initZoom()
    })
    watch(
      () => route.path,
      () => {
        zoom?.close()
        nextTick(() => initZoom())
      }
    )
  }
}

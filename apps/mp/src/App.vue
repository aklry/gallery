<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'
import { initDarkMode, onThemeChange } from '@/services/dark-mode'

onLaunch(() => {
    initDarkMode()
    onThemeChange(() => {})
})
</script>
<style></style>

<script setup lang="ts">
const currentYear = new Date().getFullYear()
</script>

<template>
    <footer class="w-full border-t border-gray-100 bg-gray-50/50 pb-6">
        <div class="flex flex-col items-center gap-2 text-sm text-gray-400">
            <a
                href="https://www.aklry.com"
                target="_blank"
                class="font-medium text-gray-500 transition-colors duration-200 hover:text-blue-500"
            >
                &copy; aklry {{ currentYear }}
            </a>
            <a
                href="https://beian.miit.gov.cn"
                target="_blank"
                class="transition-colors duration-200 hover:text-blue-500"
            >
                粤ICP备2024244039号
            </a>
        </div>
    </footer>
</template>

<style scoped></style>

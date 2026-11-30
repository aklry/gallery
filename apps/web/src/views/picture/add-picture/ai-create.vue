<script setup lang="ts">
import { useRoute } from 'vue-router'
import AddPicture from './index.vue'

const route = useRoute()
</script>

<template>
    <AddPicture :key="String(route.query.spaceId || '')" ai-creation />
</template>

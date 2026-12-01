<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { pictureControllerListPictureTagCategoryV1 } from '@/api/picture'

const props = defineProps<{ spaceId?: string; editable?: boolean; placeholder?: string; exclude?: string[] }>()
const selected = defineModel<string[]>('value')
const options = ref<{ value: string }[]>([])
const availableOptions = computed(() =>
    props.exclude?.length ? options.value.filter(option => !props.exclude!.includes(option.value)) : options.value
)
const selectRef = ref<{ focus: () => void }>()
defineExpose({ focus: () => selectRef.value?.focus() })

const loading = ref(false)
let revision = 0
let timer: ReturnType<typeof setTimeout>

const load = (search = '', delay = 0) => {
    const current = ++revision
    clearTimeout(timer)
    loading.value = true
    timer = setTimeout(async () => {
        try {
            const result = await pictureControllerListPictureTagCategoryV1({
                params: { spaceId: props.spaceId, search }
            })
            if (current === revision) options.value = (result.data?.tagList ?? []).map(value => ({ value }))
        } catch {
            if (current === revision) options.value = []
        } finally {
            if (current === revision) loading.value = false
        }
    }, delay)
}
watch(
    () => props.spaceId,
    () => {
        options.value = []
        load()
    },
    { immediate: true }
)
onBeforeUnmount(() => {
    ++revision
    clearTimeout(timer)
})
</script>

<template>
    <a-select
        ref="selectRef"
        v-model:value="selected"
        :options="availableOptions"
        :mode="editable ? 'tags' : 'multiple'"
        :placeholder="placeholder"
        :loading="loading"
        :filter-option="false"
        allow-clear
        @search="(text: string) => load(text, 180)"
        @dropdownVisibleChange="(open: boolean) => open && load()"
    />
</template>

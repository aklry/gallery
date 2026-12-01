<template>
    <div class="home-tags flex items-start pl-2 mb-6">
        <div class="home-tags__label flex items-center pr-6 pt-0.5 flex-shrink-0 select-none">
            <div
                class="flex items-center px-3 py-1.5 rounded-lg bg-blue-50/80 text-blue-600 shadow-sm border border-blue-100/50"
            >
                <i class="ri-price-tag-3-line text-[16px] mr-1.5"></i>
                <span class="font-bold text-[14px] tracking-wider">标签</span>
            </div>
        </div>

        <div
            :class="{ 'home-tags__choices--expanded': isExpanded }"
            class="home-tags__choices flex flex-wrap gap-3 flex-1 items-center overflow-hidden transition-all duration-300 ease-in-out relative"
        >
            <button
                @click="emit('changeTags', [])"
                class="group px-4 py-1.5 rounded-full text-[13px] transition-all duration-300 ease-out select-none cursor-pointer outline-none flex items-center"
                :class="[
                    !selectedTags.length
                        ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20 font-medium'
                        : 'bg-gray-50 text-gray-600 hover:bg-blue-50 hover:text-blue-600 border border-gray-100'
                ]"
            >
                <span>全部标签</span>
            </button>
            <button
                v-for="tag in displayTags"
                :key="tag.value"
                @click="toggle(tag.value)"
                :aria-pressed="selectedTags.includes(tag.value)"
                class="group px-4 py-1.5 rounded-full text-[13px] transition-all duration-300 ease-out select-none cursor-pointer outline-none flex items-center"
                :class="[
                    selectedTags.includes(tag.value)
                        ? 'bg-blue-500 text-white shadow-md shadow-blue-500/20 font-medium'
                        : 'bg-gray-50 text-gray-600 hover:bg-blue-50 hover:text-blue-600 border border-gray-100'
                ]"
            >
                <span>{{ tag.value }}</span>
            </button>

            <div v-if="isExpanded || !showExpandBtn" class="tag-search" @keydown.esc.capture="onEscape">
                <button
                    v-if="!searchOpen"
                    ref="triggerRef"
                    type="button"
                    class="tag-search__trigger"
                    aria-haspopup="listbox"
                    @click="openSearch"
                >
                    <SearchOutlined aria-hidden="true" />
                    找标签
                </button>
                <div v-else class="tag-search__field">
                    <SearchOutlined class="tag-search__icon" aria-hidden="true" />
                    <PictureTagSelect
                        ref="pickerRef"
                        class="tag-search__picker"
                        aria-label="输入标签名"
                        placeholder="输入标签名"
                        :value="[]"
                        :exclude="selectedTags"
                        :allow-clear="false"
                        :show-arrow="false"
                        default-open
                        @update:value="addTags"
                        @blur="closeSearch(false)"
                    />
                </div>
            </div>
        </div>
        <button
            v-if="tag_category.tagList.length || selectedTags.length"
            :class="{ 'md:hidden': !showExpandBtn }"
            :aria-expanded="isExpanded"
            @click="toggleExpanded"
            class="group ml-2 shrink-0 px-3 py-1.5 rounded-full text-[13px] transition-all duration-300 ease-out select-none cursor-pointer outline-none flex items-center bg-gray-50 text-gray-500 hover:bg-gray-200 hover:text-gray-700 border border-gray-100"
        >
            <span class="mr-1"
                >{{ isExpanded ? '收起' : '更多' }}{{ selectedTags.length ? ' · ' + selectedTags.length : '' }}</span
            >
            <i :class="isExpanded ? 'ri-arrow-up-s-line' : 'ri-arrow-down-s-line'" class="text-[14px]"></i>
        </button>
    </div>
</template>

<script setup lang="ts">
import PictureTagSelect from '@/components/picture-tag-select/index.vue'
import { TagCategory } from '@/store/modules/picture/type'
import { ref, computed, nextTick } from 'vue'
import { SearchOutlined } from '@ant-design/icons-vue'

const props = defineProps<{
    tag_category: TagCategory
    selectedTags: string[]
}>()
const emit = defineEmits<{ changeTags: [tags: string[]] }>()

const maxVisibleTags = 12
const isExpanded = ref(false)
const searchOpen = ref(false)
const triggerRef = ref<HTMLButtonElement>()
const pickerRef = ref<InstanceType<typeof PictureTagSelect>>()

async function openSearch() {
    searchOpen.value = true
    await nextTick()
    pickerRef.value?.focus()
}

async function closeSearch(restoreFocus: boolean) {
    if (!searchOpen.value) return
    searchOpen.value = false
    if (restoreFocus) {
        await nextTick()
        triggerRef.value?.focus()
    }
}

function onEscape(event: KeyboardEvent) {
    if (!searchOpen.value || event.isComposing) return
    event.preventDefault()
    event.stopPropagation()
    void closeSearch(true)
}

function addTags(tags: string[] | undefined) {
    if (!tags?.length) return
    emit('changeTags', [...new Set([...props.selectedTags, ...tags])])
    void closeSearch(true)
}

function toggleExpanded() {
    searchOpen.value = false
    isExpanded.value = !isExpanded.value
}

const displayTags = computed(() => {
    const popular = props.tag_category.tagList.map(tag => tag.value)
    const visible = isExpanded.value ? popular : popular.slice(0, maxVisibleTags)
    return [...new Set([...visible, ...props.selectedTags])].map(value => ({ value }))
})
const showExpandBtn = computed(() => props.tag_category.tagList.length > maxVisibleTags)
const toggle = (tag: string) => {
    const current = props.selectedTags
    emit('changeTags', current.includes(tag) ? current.filter(word => word !== tag) : [...current, tag])
}
</script>

<style scoped>
.tag-search {
    flex: 0 0 auto;
    max-width: 100%;
    font-size: 13px;
}

.tag-search__trigger,
.tag-search__field {
    display: flex;
    align-items: center;
    gap: 6px;
    height: calc(1lh + 0.75rem + 2px);
    border: 1px solid #e5e7eb;
    border-radius: 999px;
    background: #f9fafb;
    color: #4b5563;
}

.tag-search__trigger {
    padding: 0 14px;
    white-space: nowrap;
    cursor: pointer;
}

.tag-search__trigger:hover {
    background: #f3f4f6;
}

.tag-search__trigger:focus-visible,
.tag-search__field:focus-within {
    border-color: #93b8ec;
    box-shadow: inset 0 0 0 1px #bfdbfe;
    outline: none;
}

.tag-search__field {
    position: relative;
    width: 180px;
    max-width: 100%;
    background: white;
}

.tag-search__icon {
    position: absolute;
    left: 12px;
    z-index: 1;
    pointer-events: none;
}

.tag-search__picker {
    width: 100%;
    min-width: 0;
    font-size: inherit;
}

.tag-search__picker:deep(.ant-select-selector) {
    height: 100%;
    padding: 0 10px 0 30px;
    border: 0 !important;
    border-radius: 999px;
    background: transparent;
    box-shadow: none !important;
}

.tag-search__picker:deep(.ant-select-selection-placeholder) {
    inset-inline-start: 30px;
}

@media (width < 768px) {
    .home-tags {
        align-items: flex-start;
        padding-left: 0;
        margin-bottom: 1rem;
    }

    .home-tags__label {
        display: none;
    }

    .home-tags__choices:not(.home-tags__choices--expanded) {
        min-width: 0;
        flex-wrap: nowrap;
        overflow-x: auto;
        scrollbar-width: none;
    }

    .home-tags__choices > button {
        flex-shrink: 0;
    }

    .home-tags__choices--expanded {
        min-width: 0;
        gap: 0.5rem;
    }
}
</style>

<template>
    <a-modal
        :open="visible"
        @update:open="$emit('update:visible', $event)"
        :footer="null"
        destroyOnClose
        :width="480"
        class="sign-in-calendar-modal"
    >
        <template #title>
            <div class="text-center text-lg font-bold text-slate-800">每日签到</div>
        </template>
        <div class="pt-2">
            <div class="flex items-center justify-between mb-4 px-2">
                <button class="p-2 hover:bg-slate-100 rounded-full transition" @click="$emit('month-change', -1)">
                    <svg class="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M15 19l-7-7 7-7"
                        ></path>
                    </svg>
                </button>
                <div class="text-base font-semibold text-slate-700">{{ currentYear }}年 {{ currentMonth }}月</div>
                <button class="p-2 hover:bg-slate-100 rounded-full transition" @click="$emit('month-change', 1)">
                    <svg class="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
                    </svg>
                </button>
            </div>

            <div class="grid grid-cols-7 gap-2 text-center text-xs font-medium text-slate-400 mb-2">
                <div>日</div>
                <div>一</div>
                <div>二</div>
                <div>三</div>
                <div>四</div>
                <div>五</div>
                <div>六</div>
            </div>

            <div class="grid grid-cols-7 gap-2">
                <template v-for="(day, index) in calendarDays" :key="index">
                    <div v-if="day.empty" class="aspect-square"></div>
                    <div
                        v-else
                        class="relative aspect-square flex flex-col items-center justify-center rounded-xl border transition duration-200"
                        :class="[
                            day.isFuture ? 'bg-slate-50 border-transparent text-slate-300' : '',
                            day.signed ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : '',
                            !day.isFuture && !day.signed && !day.isToday
                                ? 'bg-white border-slate-200 text-slate-600 hover:border-amber-300 hover:bg-amber-50 cursor-pointer'
                                : '',
                            day.isToday && !day.signed
                                ? 'bg-amber-50 border-amber-400 text-amber-600 shadow-sm cursor-pointer hover:bg-amber-100'
                                : ''
                        ]"
                        @click="!day.isFuture && !day.signed ? $emit('sign-in', day.dateStr) : null"
                    >
                        <span class="text-sm font-semibold">{{ day.date }}</span>
                        <span
                            v-if="day.signed"
                            class="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm ring-2 ring-white"
                        >
                            <svg class="h-2.5 w-2.5" viewBox="0 0 20 20" fill="currentColor">
                                <path
                                    fill-rule="evenodd"
                                    d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                    clip-rule="evenodd"
                                />
                            </svg>
                        </span>
                        <span v-else-if="!day.isFuture && !day.isToday" class="text-[10px] scale-90 mt-0.5 opacity-60"
                            >补签</span
                        >
                        <span
                            v-else-if="day.isToday && !day.signed"
                            class="text-[10px] scale-90 mt-0.5 text-amber-600 font-medium"
                            >待签</span
                        >
                    </div>
                </template>
            </div>

            <div class="mt-6 rounded-2xl bg-slate-50 p-4 border border-slate-100">
                <div class="flex justify-between items-center text-sm text-slate-500 mb-2">
                    <span>当前积分余额</span>
                    <span class="font-bold text-amber-500 text-lg">{{ pointsBalance }}</span>
                </div>
                <div class="text-xs text-slate-400 space-y-1">
                    <p>• 每日签到可获得 5 积分</p>
                    <p>• 漏签可消耗 5 积分进行补签，补签不额外奖励基础积分</p>
                    <p>• 连续签到 7 天额外奖励 10 积分，连续 30 天奖励 20 积分</p>
                </div>
            </div>
        </div>
    </a-modal>
</template>

<script setup lang="ts">
defineProps<{
    visible: boolean
    currentYear: number
    currentMonth: number
    calendarDays: any[]
    pointsBalance: number
}>()

defineEmits<{
    (e: 'update:visible', value: boolean): void
    (e: 'month-change', delta: number): void
    (e: 'sign-in', dateStr: string): void
}>()
</script>

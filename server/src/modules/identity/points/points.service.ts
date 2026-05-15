import { Injectable } from '@nestjs/common'
import { PrismaService } from '@core/prisma/prisma.service'
import { RedisService } from '@core/redis/redis.service'
import { BusinessException } from '@shared/custom-exception'
import { BusinessStatus } from '@core/config'
import { PointsRecordType } from '@prisma/client'
import {
    POINTS_REGISTER_BONUS_KEY,
    POINTS_DAILY_SIGN_IN_KEY,
    POINTS_REGISTER_BONUS_AMOUNT,
    POINTS_DAILY_SIGN_IN_AMOUNT,
    POINTS_STREAK_7_AMOUNT,
    POINTS_STREAK_30_AMOUNT
} from './constant'
import { QueryPointsRecordDto } from './dto'

@Injectable()
export class PointsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redisService: RedisService
    ) {}

    private formatDate(d: Date): string {
        const year = d.getFullYear()
        const month = String(d.getMonth() + 1).padStart(2, '0')
        const day = String(d.getDate()).padStart(2, '0')
        return `${year}-${month}-${day}`
    }

    private getTodayStr(): string {
        const shanghaiNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }))
        return this.formatDate(shanghaiNow)
    }

    private getSecondsUntilMidnight(): number {
        const now = new Date()
        const shanghaiNow = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }))
        const tomorrow = new Date(shanghaiNow)
        tomorrow.setHours(24, 0, 0, 0)
        return Math.ceil((tomorrow.getTime() - shanghaiNow.getTime()) / 1000)
    }

    private async tryAcquireDailyLock(key: string): Promise<boolean> {
        try {
            const client = this.redisService.getClient()
            const ttl = this.getSecondsUntilMidnight()
            const result = await client.set(key, '1', { EX: ttl, NX: true })
            return result === 'OK'
        } catch {
            return true
        }
    }

    async grantRegisterBonus(userId: string): Promise<number> {
        const key = POINTS_REGISTER_BONUS_KEY(userId)
        try {
            const client = this.redisService.getClient()
            const result = await client.set(key, '1', { EX: 86400 * 365, NX: true })
            if (result !== 'OK') {
                return 0
            }
        } catch {
            // Redis down, fall through to DB check
        }
        const existing = await this.prisma.points_record.findFirst({
            where: {
                userId,
                type: PointsRecordType.REGISTER_BONUS
            }
        })
        if (existing) {
            return 0
        }
        await this.addPoints(userId, POINTS_REGISTER_BONUS_AMOUNT, PointsRecordType.REGISTER_BONUS, '注册奖励')
        return POINTS_REGISTER_BONUS_AMOUNT
    }

    async signIn(userId: string, targetDate?: string): Promise<{ points: number; message: string }> {
        const todayStr = this.getTodayStr()
        const dateStr = targetDate || todayStr

        if (dateStr > todayStr) {
            throw new BusinessException('无法签到未来日期', BusinessStatus.PARAMS_ERROR.code)
        }
        const isRetroactive = dateStr < todayStr

        const todayMonth = todayStr.substring(0, 7)
        const targetMonth = dateStr.substring(0, 7)
        if (isRetroactive && targetMonth !== todayMonth) {
            throw new BusinessException('只能补签本月内的漏签', BusinessStatus.PARAMS_ERROR.code)
        }

        const key = POINTS_DAILY_SIGN_IN_KEY(userId, dateStr)
        const acquired = await this.tryAcquireDailyLock(key)
        if (!acquired) {
            return { points: 0, message: isRetroactive ? '该日已签到' : '今日已签到' }
        }

        const startOfDay = this.getStartOfDay()

        const existing = await this.prisma.points_record.findFirst({
            where: {
                userId,
                type: PointsRecordType.DAILY_SIGN_IN,
                OR: [
                    { bizId: dateStr },
                    // 兼容旧数据
                    {
                        bizId: null,
                        createTime: {
                            gte: new Date(dateStr + 'T00:00:00+08:00'),
                            lt: new Date(new Date(dateStr + 'T00:00:00+08:00').getTime() + 86400000)
                        }
                    }
                ]
            }
        })
        if (existing) {
            return { points: 0, message: isRetroactive ? '该日已签到' : '今日已签到' }
        }

        let basePoints = POINTS_DAILY_SIGN_IN_AMOUNT
        if (isRetroactive) {
            const hasEnough = await this.deductPoints(userId, 5, undefined, dateStr)
            if (!hasEnough) {
                // deductPoints 会自动抛出积分不足异常
                return { points: 0, message: '积分不足以补签' }
            }
            basePoints = 0
        }

        const streakBonus = await this.calculateStreakBonus(userId, dateStr)
        const totalPoints = basePoints + streakBonus

        await this.addPoints(
            userId,
            totalPoints,
            PointsRecordType.DAILY_SIGN_IN,
            isRetroactive
                ? '补签' + (streakBonus > 0 ? '(含连签奖励)' : '')
                : '每日签到' + (streakBonus > 0 ? '(含连签奖励)' : ''),
            dateStr
        )

        let message = isRetroactive ? '补签成功' : '签到成功'
        if (streakBonus > 0) {
            message += `，触发连签奖励额外获得${streakBonus}积分`
        }

        return { points: totalPoints, message }
    }

    private async calculateStreakBonus(userId: string, targetDateStr: string): Promise<number> {
        const records = await this.prisma.points_record.findMany({
            where: { userId, type: PointsRecordType.DAILY_SIGN_IN },
            orderBy: { createTime: 'desc' },
            take: 60
        })

        const signedDates = new Set<string>()
        records.forEach(r => {
            let ds = r.bizId
            if (!ds) {
                const d = new Date(r.createTime.toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }))
                ds = this.formatDate(d)
            }
            if (ds) signedDates.add(ds)
        })

        const targetDateObj = new Date(targetDateStr + 'T12:00:00+08:00')

        let A = 0
        let tempDate = new Date(targetDateObj)
        while (true) {
            tempDate.setDate(tempDate.getDate() - 1)
            if (signedDates.has(this.formatDate(tempDate))) A++
            else break
        }

        let B = 0
        tempDate = new Date(targetDateObj)
        while (true) {
            tempDate.setDate(tempDate.getDate() + 1)
            if (signedDates.has(this.formatDate(tempDate))) B++
            else break
        }

        const currentStreak = A + B + 1
        let bonus = 0
        if (A < 30 && B < 30 && currentStreak >= 30) {
            bonus += POINTS_STREAK_30_AMOUNT
        } else if (A < 7 && B < 7 && currentStreak >= 7) {
            bonus += POINTS_STREAK_7_AMOUNT
        }
        return bonus
    }

    async getSignCalendar(userId: string, year: string, month: string): Promise<string[]> {
        const records = await this.prisma.points_record.findMany({
            where: { userId, type: PointsRecordType.DAILY_SIGN_IN },
            orderBy: { createTime: 'desc' },
            take: 100 // 足以覆盖最近两个月的签到
        })

        const targetPrefix = `${year}-${String(month).padStart(2, '0')}-`
        const signedDates = new Set<string>()

        records.forEach(r => {
            let ds = r.bizId
            if (!ds) {
                const d = new Date(r.createTime.toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }))
                ds = this.formatDate(d)
            }
            if (ds && ds.startsWith(targetPrefix)) {
                signedDates.add(ds)
            }
        })
        return Array.from(signedDates)
    }

    async deductPoints(userId: string, amount: number, userRole?: string, bizId?: string): Promise<boolean> {
        if (userRole === 'admin') {
            return true
        }
        return await this.prisma.$transaction(async tx => {
            const result = await tx.user_points.updateMany({
                where: { userId, balance: { gte: amount }, isDelete: 0 },
                data: { balance: { decrement: amount }, updateTime: new Date() }
            })
            if (result.count === 0) {
                throw new BusinessException('积分不足', BusinessStatus.POINTS_NOT_ENOUGH.code)
            }
            await tx.points_record.create({
                data: {
                    userId,
                    type: PointsRecordType.AI_DEDUCTION,
                    amount: -amount,
                    description: 'AI功能调用',
                    bizId
                }
            })
            return true
        })
    }

    async refundPoints(userId: string, amount: number, userRole?: string): Promise<void> {
        if (userRole === 'admin') {
            return
        }
        await this.prisma.$transaction(async tx => {
            await tx.user_points.updateMany({
                where: { userId, isDelete: 0 },
                data: { balance: { increment: amount }, updateTime: new Date() }
            })
            await tx.points_record.create({
                data: {
                    userId,
                    type: PointsRecordType.AI_DEDUCTION,
                    amount,
                    description: 'AI功能调用失败退回'
                }
            })
        })
    }

    async withPointsDeduction<T>(
        userId: string,
        amount: number,
        userRole: string | undefined,
        fn: () => Promise<T>
    ): Promise<T> {
        if (userRole === 'admin') {
            return fn()
        }
        await this.deductPoints(userId, amount, userRole)
        try {
            return await fn()
        } catch (error) {
            await this.refundPoints(userId, amount, userRole)
            throw error
        }
    }

    async getBalance(userId: string, userRole?: string): Promise<{ balance: number; hasSignedIn: boolean }> {
        const dateStr = this.getTodayStr()
        const key = POINTS_DAILY_SIGN_IN_KEY(userId, dateStr)
        let hasSignedIn = false

        const checkDbForSignIn = async () => {
            const startOfDay = this.getStartOfDay()
            const existing = await this.prisma.points_record.findFirst({
                where: {
                    userId,
                    type: PointsRecordType.DAILY_SIGN_IN,
                    OR: [{ bizId: dateStr }, { bizId: null, createTime: { gte: startOfDay } }]
                }
            })
            return !!existing
        }

        try {
            const client = this.redisService.getClient()
            hasSignedIn = (await client.get(key)) === '1'
            if (!hasSignedIn) {
                hasSignedIn = await checkDbForSignIn()
                if (hasSignedIn) {
                    await client.set(key, '1', { EX: this.getSecondsUntilMidnight() })
                }
            }
        } catch {
            // Redis down, check DB
            hasSignedIn = await checkDbForSignIn()
        }
        if (userRole === 'admin') {
            return { balance: 99999, hasSignedIn }
        }
        const record = await this.prisma.user_points.findUnique({
            where: { userId }
        })
        return { balance: record?.balance ?? 0, hasSignedIn }
    }

    async getRecords(userId: string, dto: QueryPointsRecordDto) {
        const { current, pageSize, type } = dto
        const pageNum = Number(current) || 1
        const size = Number(pageSize) || 10
        const where = {
            userId,
            ...(type && { type: type as PointsRecordType })
        }
        const [list, total] = await Promise.all([
            this.prisma.points_record.findMany({
                where,
                orderBy: { createTime: 'desc' },
                skip: (pageNum - 1) * size,
                take: size
            }),
            this.prisma.points_record.count({ where })
        ])
        return { list, total }
    }

    private async addPoints(
        userId: string,
        amount: number,
        type: PointsRecordType,
        description: string,
        bizId?: string
    ) {
        await this.prisma.$transaction(async tx => {
            await tx.user_points.upsert({
                where: { userId },
                create: { userId, balance: amount },
                update: { balance: { increment: amount }, updateTime: new Date() }
            })
            await tx.points_record.create({
                data: { userId, type, amount, description, bizId }
            })
        })
    }

    private getStartOfDay(): Date {
        const now = new Date()
        const shanghai = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Shanghai' }))
        shanghai.setHours(0, 0, 0, 0)
        return shanghai
    }
}

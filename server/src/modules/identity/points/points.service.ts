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
    POINTS_DAILY_SIGN_IN_AMOUNT
} from './constant'
import { QueryPointsRecordDto } from './dto'

@Injectable()
export class PointsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly redisService: RedisService
    ) {}

    private getTodayStr(): string {
        return new Date().toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai' })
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

    async signIn(userId: string): Promise<{ points: number; message: string }> {
        const dateStr = this.getTodayStr()
        const key = POINTS_DAILY_SIGN_IN_KEY(userId, dateStr)
        const acquired = await this.tryAcquireDailyLock(key)
        if (!acquired) {
            return { points: 0, message: '今日已签到' }
        }
        const startOfDay = this.getStartOfDay()
        const existing = await this.prisma.points_record.findFirst({
            where: {
                userId,
                type: PointsRecordType.DAILY_SIGN_IN,
                createTime: { gte: startOfDay }
            }
        })
        if (existing) {
            return { points: 0, message: '今日已签到' }
        }
        await this.addPoints(userId, POINTS_DAILY_SIGN_IN_AMOUNT, PointsRecordType.DAILY_SIGN_IN, '每日签到')
        return { points: POINTS_DAILY_SIGN_IN_AMOUNT, message: '签到成功' }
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
        try {
            const client = this.redisService.getClient()
            hasSignedIn = (await client.get(key)) === '1'
        } catch {
            // Redis down, check DB
            const startOfDay = this.getStartOfDay()
            const existing = await this.prisma.points_record.findFirst({
                where: {
                    userId,
                    type: PointsRecordType.DAILY_SIGN_IN,
                    createTime: { gte: startOfDay }
                }
            })
            hasSignedIn = !!existing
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

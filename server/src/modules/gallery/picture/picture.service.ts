import { Injectable } from '@nestjs/common'
import { createHash, randomUUID } from 'node:crypto'
import { extname } from 'node:path'
import { BusinessException } from '@shared/custom-exception'
import { BusinessStatus } from '@core/config'
import type { Request } from 'express'
import { PrismaService } from '@core/prisma/prisma.service'
import { OssService } from '@infra/oss/oss.service'
import { LoginVoModel } from '@identity/user/vo'
import { UserRole } from '@identity/user/enum/user'
import { Picture } from './entities/picture.entity'
import { ReviewStatus } from './enum'
import { Prisma, UserActionStatus } from '@prisma/client'
import { ShowPictureModelVo, PictureVoModel, GetPictureVoModel, UploadPictureVoModel, MyPictureModelVo } from './vo'
import { RedisCacheService } from '@core/cache/cache.service'
import { SpaceService } from '@space/core/space.service'
import { hexToRgb, euclideanDistance, normalizeDistance } from '@shared/utils'
import {
    CreatePictureViewDto,
    EditPictureByBatchDto,
    PartialQueryPictureDto,
    QueryPictureDto,
    RecommendPictureDto,
    RecommendationExposureDto,
    UploadBatchPictureDto,
    UpdatePictureDto,
    UploadPictureDto,
    DeletePictureDto,
    ReviewPictureDto,
    UploadPictureUrlDto,
    AiExpandPictureDto,
    DeleteBatchPictureDto
} from './dto'
import type { PublishPictureDto } from './dto/publish-picture.dto'
import { AiService } from '@infra/ai/ai.service'
import { SpaceUserAuthManager } from '@identity/permission/SpaceUserAuthManager'
import { SpaceUserPermissionConstant } from '@identity/permission/SpaceUserPermissionConstant'
import { Space } from '@space/core/entities/space.entity'
import { PermissionGuard } from '@identity/permission/permission.guard'
import { PERMISSION_KEY } from '@identity/permission/permission.decorator'
import { AiEditPictureDto, AiGeneratePictureDto } from '@infra/ai/dto'
import { RedisService } from '@core/redis/redis.service'
import { matchAllTags, TagService } from '@gallery/tag/tag.service'
import { AiCreateTagDto } from '@gallery/tag/dto'
import { MessageService } from '@tools/message/message.service'
import { MessageType } from '@tools/message/enum'
import type {} from 'multer'

const PICTURE_VIEW_DEDUP_TTL_SECONDS = 30 * 60
const MAX_RECOMMEND_PAGE_SIZE = 20
const RECOMMEND_CACHE_TTL_SECONDS = 5 * 60
const RECOMMEND_CANDIDATE_POOL_SIZE = 500
const BEHAVIOR_WEIGHTS = {
    like: 3,
    favorite: 5,
    download: 6
} as const

type WeightMap = Record<string, number>

type RankedFeed = {
    ids: string[]
    cohort: 'guest' | 'cold' | 'returning'
    strategy: string
}

type UserInterestProfile = {
    recentPictureCount: number
    categoryWeights: WeightMap
    tagWeights: WeightMap
    colorWeights: WeightMap
    formatWeights: WeightMap
    scaleWeights: WeightMap
    keywordWeights: WeightMap
    consumedPictureIds: Set<string>
}

@Injectable()
export class PictureService {
    constructor(
        private readonly prismaService: PrismaService,
        private readonly ossService: OssService,
        private readonly redisCacheService: RedisCacheService,
        private readonly spaceService: SpaceService,
        private readonly aiService: AiService,
        private readonly spaceUserAuthManager: SpaceUserAuthManager,
        private readonly permissionGuard: PermissionGuard,
        private readonly redisService: RedisService,
        private readonly tagService: TagService,
        private readonly messageService: MessageService
    ) {}

    private async getAccessiblePictureOrThrow(id: string, req: Request) {
        const picture = await this.prismaService.picture.findUnique({
            where: { id }
        })
        if (!picture) {
            throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
        }

        const loginUser = req.session?.user
        if (picture.spaceId !== null) {
            if (!loginUser || !loginUser.id) {
                throw new BusinessException('未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
            }
            const hasPermission = await this.permissionGuard.hasPermission(loginUser.id, PERMISSION_KEY, req, [
                SpaceUserPermissionConstant.PICTURE_VIEW
            ])
            if (!hasPermission) {
                throw new BusinessException('无权限查看', BusinessStatus.NOT_AUTH_ERROR.code)
            }
        }

        return picture
    }

    private buildShowPictureVo(item: any): ShowPictureModelVo {
        return {
            id: item.id,
            url: item.url,
            introduction: item.introduction,
            category: item.category,
            tags: this.parsePictureTags(item.tags),
            format: item.picFormat,
            fileSize: item.picSize,
            width: item.picWidth,
            height: item.picHeight,
            filename: item.name,
            picScale: item.picScale,
            thumbnailUrl: item.thumbnailUrl,
            color: item.picColor,
            viewNumber: item.viewNumber ?? 0,
            likeNumber: item.likeNumber ?? 0,
            downloadNumber: item.downloadNumber ?? 0,
            collectionNumber: item.collectionNumber ?? 0
        }
    }

    private buildMyPictureVo(item: any): MyPictureModelVo {
        return {
            ...this.buildShowPictureVo(item),
            userId: item.userId,
            spaceId: item.spaceId,
            createTime: item.createTime.toISOString(),
            editTime: item.editTime.toISOString(),
            reviewStatus: item.reviewStatus,
            reviewTime: item.reviewTime.toISOString(),
            reviewMessage: item.reviewMessage
        }
    }

    private parsePictureTags(tags: string | null | undefined): string[] {
        if (!tags) {
            return []
        }
        try {
            return JSON.parse(tags) || []
        } catch (error) {
            return []
        }
    }

    private getScaleBucket(picScale: number): string {
        if (picScale < 0.9) {
            return 'portrait'
        }
        if (picScale > 1.1) {
            return 'landscape'
        }
        return 'square'
    }

    private addWeight(map: WeightMap, key: string | null | undefined, weight: number) {
        const normalizedKey = key?.trim()
        if (!normalizedKey) {
            return
        }
        map[normalizedKey] = (map[normalizedKey] ?? 0) + weight
    }

    private extractKeywords(...texts: (string | null | undefined)[]): string[] {
        const tokens = texts
            .filter((item): item is string => !!item)
            .flatMap(text => text.split(/[\s,，.。!！?？;；/|_\-]+/))
            .map(item => item.trim().toLowerCase())
            .filter(item => item.length >= 2)

        return Array.from(new Set(tokens)).slice(0, 12)
    }

    private getTopKeys(weightMap: WeightMap, limit: number): string[] {
        return Object.entries(weightMap)
            .sort((a, b) => b[1] - a[1])
            .slice(0, limit)
            .map(([key]) => key)
    }

    private getNormalizedWeight(weightMap: WeightMap, key: string): number {
        const current = weightMap[key] ?? 0
        const max = Math.max(...Object.values(weightMap), 0)
        if (current <= 0 || max <= 0) {
            return 0
        }
        return Math.min(current / max, 1)
    }

    private calculateColorPreferenceScore(colorWeights: WeightMap, candidateColor: string): number {
        if (!candidateColor || !candidateColor.startsWith('#') || Object.keys(colorWeights).length === 0) {
            return 0
        }

        const candidateRgb = hexToRgb(candidateColor)

        return Object.entries(colorWeights)
            .filter(([color]) => color.startsWith('#'))
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .reduce((maxScore, [color, weight]) => {
                const preferenceRgb = hexToRgb(color)
                const similarity = normalizeDistance(euclideanDistance(candidateRgb, preferenceRgb))
                const normalizedWeight = this.getNormalizedWeight(colorWeights, color)
                return Math.max(maxScore, similarity * normalizedWeight * (weight > 0 ? 1 : 0))
            }, 0)
    }

    private normalizeScores(values: number[]): number[] {
        if (values.length === 0) {
            return []
        }
        const min = Math.min(...values)
        const max = Math.max(...values)
        if (min === max) {
            return values.map(() => (max > 0 ? 1 : 0))
        }
        return values.map(value => (value - min) / (max - min))
    }

    private calculateTimeDecay(createTime: Date) {
        const daysAgo = Math.max(0, (Date.now() - new Date(createTime).getTime()) / (1000 * 60 * 60 * 24))
        return 1 / (1 + daysAgo / 7)
    }

    private async buildUserInterestProfile(userId: string): Promise<UserInterestProfile | null> {
        const [likes, favorites, downloads] = await Promise.all([
            this.prismaService.picture_like.findMany({
                where: {
                    userId,
                    status: UserActionStatus.ACTIVE,
                    isDelete: 0
                },
                orderBy: { createTime: 'desc' },
                take: 60,
                select: { pictureId: true, createTime: true }
            }),
            this.prismaService.picture_favorite.findMany({
                where: {
                    userId,
                    status: UserActionStatus.ACTIVE,
                    isDelete: 0
                },
                orderBy: { createTime: 'desc' },
                take: 60,
                select: { pictureId: true, createTime: true }
            }),
            this.prismaService.picture_download.findMany({
                where: {
                    userId,
                    isDelete: 0
                },
                orderBy: { createTime: 'desc' },
                take: 60,
                select: { pictureId: true, createTime: true }
            })
        ])

        const actionWeights = new Map<string, number>()
        const consumedPictureIds = new Set<string>()
        const accumulateAction = (
            records: Array<{
                pictureId: string
                createTime: Date
            }>,
            baseWeight: number
        ) => {
            records.forEach(record => {
                consumedPictureIds.add(record.pictureId)
                const weight = baseWeight * this.calculateTimeDecay(record.createTime)
                actionWeights.set(record.pictureId, (actionWeights.get(record.pictureId) ?? 0) + weight)
            })
        }

        accumulateAction(likes, BEHAVIOR_WEIGHTS.like)
        accumulateAction(favorites, BEHAVIOR_WEIGHTS.favorite)
        accumulateAction(downloads, BEHAVIOR_WEIGHTS.download)

        if (actionWeights.size === 0) {
            return null
        }

        const sourcePictures = await this.prismaService.picture.findMany({
            where: {
                id: {
                    in: Array.from(actionWeights.keys())
                },
                reviewStatus: ReviewStatus.PASS,
                spaceId: null,
                isDelete: 0
            }
        })

        if (sourcePictures.length === 0) {
            return null
        }

        const profile: UserInterestProfile = {
            recentPictureCount: 0,
            categoryWeights: {},
            tagWeights: {},
            colorWeights: {},
            formatWeights: {},
            scaleWeights: {},
            keywordWeights: {},
            consumedPictureIds
        }

        const recentCutoff = Date.now() - 30 * 86400000
        const recentIds = new Set(
            [...likes, ...favorites, ...downloads]
                .filter(action => action.createTime.getTime() >= recentCutoff)
                .map(action => action.pictureId)
        )
        profile.recentPictureCount = sourcePictures.filter(picture => recentIds.has(picture.id)).length

        sourcePictures.forEach(picture => {
            const weight = actionWeights.get(picture.id) ?? 0
            if (weight <= 0) {
                return
            }

            this.addWeight(profile.categoryWeights, picture.category, weight)
            this.parsePictureTags(picture.tags).forEach(tag => this.addWeight(profile.tagWeights, tag, weight))
            this.addWeight(profile.colorWeights, picture.picColor, weight)
            this.addWeight(profile.formatWeights, picture.picFormat, weight)
            this.addWeight(profile.scaleWeights, this.getScaleBucket(picture.picScale), weight)
            this.extractKeywords(picture.name, picture.introduction).forEach(keyword =>
                this.addWeight(profile.keywordWeights, keyword, weight * 0.5)
            )
        })

        return profile
    }

    private async loadPicturesByIds(ids: string[]): Promise<ShowPictureModelVo[]> {
        if (ids.length === 0) {
            return []
        }
        const pictures = await this.prismaService.picture.findMany({
            where: { ...this.buildRecommendBaseWhere(), id: { in: ids } }
        })
        const pictureMap = new Map(pictures.map(p => [p.id, p]))
        return ids
            .map(id => pictureMap.get(id))
            .filter((p): p is NonNullable<typeof p> => !!p)
            .map(p => this.buildShowPictureVo(p))
    }

    private buildRecommendBaseWhere(excludedIds: string[] = []): Prisma.pictureWhereInput {
        return {
            reviewStatus: ReviewStatus.PASS,
            spaceId: null,
            isDelete: 0,
            ...(excludedIds.length > 0
                ? {
                      id: {
                          notIn: excludedIds
                      }
                  }
                : {})
        }
    }

    private async getTrendingIds(): Promise<string[]> {
        const key = 'recommend:home:trending:v1'
        const cached = await this.redisService.get(key)
        if (cached) return cached

        const since = new Date(Date.now() - 7 * 86400000)
        const rows = await this.prismaService.$queryRaw<{ pictureId: string }[]>(
            Prisma.sql`SELECT actions.pictureId
                FROM (
                    SELECT pictureId, userId FROM picture_favorite
                    WHERE status = 'ACTIVE' AND isDelete = 0 AND updateTime >= ${since}
                    UNION ALL
                    SELECT pictureId, userId FROM picture_download
                    WHERE isDelete = 0 AND createTime >= ${since}
                ) actions
                JOIN picture p ON p.id = actions.pictureId
                WHERE p.spaceId IS NULL AND p.reviewStatus = ${ReviewStatus.PASS} AND p.isDelete = 0
                GROUP BY actions.pictureId
                ORDER BY COUNT(DISTINCT actions.userId) DESC, actions.pictureId
                LIMIT 500`
        )
        const ids = rows.map(row => row.pictureId)
        await this.redisService.set(key, ids, RECOMMEND_CACHE_TTL_SECONDS)
        return ids
    }

    private async loadGuestRecommendCandidates() {
        const baseWhere = this.buildRecommendBaseWhere()
        const [recentPictures, popularPictures] = await Promise.all([
            this.prismaService.picture.findMany({
                where: baseWhere,
                orderBy: {
                    createTime: 'desc'
                },
                take: RECOMMEND_CANDIDATE_POOL_SIZE
            }),
            this.prismaService.picture.findMany({
                where: baseWhere,
                orderBy: [
                    { downloadNumber: 'desc' },
                    { collectionNumber: 'desc' },
                    { likeNumber: 'desc' },
                    { viewNumber: 'desc' },
                    { createTime: 'desc' }
                ],
                take: RECOMMEND_CANDIDATE_POOL_SIZE
            })
        ])

        const candidateMap = new Map<string, any>()
        ;[...recentPictures, ...popularPictures].forEach(item => {
            if (!candidateMap.has(item.id)) {
                candidateMap.set(item.id, item)
            }
        })

        return Array.from(candidateMap.values())
    }

    private async loadPersonalizedRecommendCandidates(profile: UserInterestProfile) {
        const excludedIds = Array.from(profile.consumedPictureIds)
        const baseWhere = this.buildRecommendBaseWhere(excludedIds)
        const topCategories = this.getTopKeys(profile.categoryWeights, 3)
        const topTags = this.getTopKeys(profile.tagWeights, 5)
        const profileOrConditions: Prisma.pictureWhereInput[] = [
            ...topCategories.map(category => ({ category })),
            ...matchAllTags(topTags)
        ]

        const [profilePictures, recentPictures, popularPictures] = await Promise.all([
            profileOrConditions.length > 0
                ? this.prismaService.picture.findMany({
                      where: {
                          ...baseWhere,
                          OR: profileOrConditions
                      },
                      orderBy: {
                          createTime: 'desc'
                      },
                      take: RECOMMEND_CANDIDATE_POOL_SIZE
                  })
                : Promise.resolve([]),
            this.prismaService.picture.findMany({
                where: baseWhere,
                orderBy: {
                    createTime: 'desc'
                },
                take: RECOMMEND_CANDIDATE_POOL_SIZE
            }),
            this.prismaService.picture.findMany({
                where: baseWhere,
                orderBy: [
                    { downloadNumber: 'desc' },
                    { collectionNumber: 'desc' },
                    { likeNumber: 'desc' },
                    { viewNumber: 'desc' },
                    { createTime: 'desc' }
                ],
                take: RECOMMEND_CANDIDATE_POOL_SIZE
            })
        ])

        const candidateMap = new Map<string, any>()
        ;[...profilePictures, ...recentPictures, ...popularPictures].forEach(item => {
            if (!candidateMap.has(item.id)) {
                candidateMap.set(item.id, item)
            }
        })

        return Array.from(candidateMap.values())
    }

    private calculateContentScore(profile: UserInterestProfile, picture: any) {
        const categoryMatch = this.getNormalizedWeight(profile.categoryWeights, picture.category)
        const formatScore = this.getNormalizedWeight(profile.formatWeights, picture.picFormat)
        const scaleScore = this.getNormalizedWeight(profile.scaleWeights, this.getScaleBucket(picture.picScale))
        const colorScore = this.calculateColorPreferenceScore(profile.colorWeights, picture.picColor)
        const pictureTags = this.parsePictureTags(picture.tags)
        const commonTagScore = Math.min(
            pictureTags.reduce((sum, tag) => sum + this.getNormalizedWeight(profile.tagWeights, tag), 0),
            1
        )
        const keywords = this.extractKeywords(picture.name, picture.introduction)
        const keywordScore = Math.min(
            keywords.reduce((sum, keyword) => sum + this.getNormalizedWeight(profile.keywordWeights, keyword), 0),
            1
        )

        return (
            (5 * categoryMatch + 3 * commonTagScore + 2 * colorScore + formatScore + scaleScore + 2 * keywordScore) / 14
        )
    }

    private calculatePopularityValue(picture: any) {
        return (
            (picture.viewNumber ?? 0) +
            3 * (picture.likeNumber ?? 0) +
            4 * (picture.collectionNumber ?? 0) +
            5 * (picture.downloadNumber ?? 0)
        )
    }

    private calculateFreshnessValue(picture: any) {
        const createdAt = new Date(picture.createTime).getTime()
        const daysAgo = Math.max(0, (Date.now() - createdAt) / (1000 * 60 * 60 * 24))
        return Math.max(0, 1 - daysAgo / 30)
    }

    private scoreCandidatesForProfile(candidates: any[], profile: UserInterestProfile, confidence: number) {
        if (candidates.length === 0) {
            return []
        }

        const contentScores = candidates.map(item => this.calculateContentScore(profile, item))
        const popularityScores = this.normalizeScores(candidates.map(item => this.calculatePopularityValue(item)))
        const freshnessScores = candidates.map(item => this.calculateFreshnessValue(item))

        return candidates
            .map((item, index) => {
                const baseScore =
                    confidence *
                        (0.65 * contentScores[index] + 0.2 * popularityScores[index] + 0.15 * freshnessScores[index]) +
                    (1 - confidence) * (0.65 * popularityScores[index] + 0.35 * freshnessScores[index])
                // 添加 ±5% 的随机扰动，避免每次结果完全相同
                const jitter = (Math.random() - 0.5) * 0.1
                return {
                    item,
                    score: baseScore + jitter
                }
            })
            .sort((a, b) => b.score - a.score || b.item.createTime.getTime() - a.item.createTime.getTime())
            .map(({ item }) => item)
    }

    private scoreGuestCandidates(candidates: any[]) {
        if (candidates.length === 0) {
            return []
        }

        const popularityScores = this.normalizeScores(candidates.map(item => this.calculatePopularityValue(item)))
        const freshnessScores = candidates.map(item => this.calculateFreshnessValue(item))

        return candidates
            .map((item, index) => {
                const baseScore = 0.65 * popularityScores[index] + 0.35 * freshnessScores[index]
                const jitter = (Math.random() - 0.5) * 0.1
                return {
                    item,
                    score: baseScore + jitter
                }
            })
            .sort((a, b) => b.score - a.score || b.item.createTime.getTime() - a.item.createTime.getTime())
            .map(({ item }) => item)
    }

    private diversifyFirstPage<T extends { userId: string; tags: string }>(ranked: T[]) {
        const remaining = [...ranked]
        const first: T[] = []
        let previousTags = new Set<string>()
        while (first.length < MAX_RECOMMEND_PAGE_SIZE && remaining.length) {
            const previous = first[first.length - 1]
            // Stay close to the original ranking, especially when the pool is homogeneous.
            const index = previous
                ? remaining.slice(0, 10).findIndex(candidate => {
                      if (candidate.userId === previous.userId) return false
                      const tags = new Set(this.parsePictureTags(candidate.tags))
                      const overlap = [...tags].filter(tag => previousTags.has(tag)).length
                      return !overlap || overlap / (tags.size + previousTags.size - overlap) < 0.7
                  })
                : 0
            const [item] = remaining.splice(Math.max(0, index), 1)
            first.push(item)
            previousTags = new Set(this.parsePictureTags(item.tags))
        }
        return first.concat(remaining)
    }

    private async rankHomeFeed(userId: string | undefined, baseline: boolean): Promise<RankedFeed> {
        const [profile, trendingIds] = await Promise.all([
            userId ? this.buildUserInterestProfile(userId) : null,
            baseline ? [] : this.getTrendingIds()
        ])
        const [base, trending] = await Promise.all([
            profile ? this.loadPersonalizedRecommendCandidates(profile) : this.loadGuestRecommendCandidates(),
            trendingIds.length
                ? this.prismaService.picture.findMany({
                      where: { ...this.buildRecommendBaseWhere(), id: { in: trendingIds } }
                  })
                : []
        ])
        const candidates = new Map(base.map(item => [item.id, item]))
        for (const item of trending) {
            if (!profile?.consumedPictureIds.has(item.id)) candidates.set(item.id, item)
        }
        const pool = Array.from(candidates.values())
        const ranked = profile
            ? this.scoreCandidatesForProfile(pool, profile, baseline ? 1 : Math.min(profile.recentPictureCount / 10, 1))
            : this.scoreGuestCandidates(pool)
        // Reserve two discovery slots for eligible, rising pictures beyond the top 20.
        const head = ranked.slice(0, MAX_RECOMMEND_PAGE_SIZE)
        const inHead = new Set(head.map(item => item.id))
        const promoted = trendingIds.filter(id => candidates.has(id) && !inHead.has(id)).slice(0, 2)
        promoted.forEach((id, index) => head.splice(6 + index * 8, 0, candidates.get(id)))
        const promotedIds = new Set(promoted)
        const ordered = head.concat(ranked.slice(MAX_RECOMMEND_PAGE_SIZE).filter(item => !promotedIds.has(item.id)))
        return {
            ids: (baseline ? ranked : this.diversifyFirstPage(ordered)).map(item => item.id),
            cohort: userId ? (profile?.recentPictureCount >= 10 ? 'returning' : 'cold') : 'guest',
            strategy: baseline ? 'home-v1' : 'home-v2'
        }
    }

    private feedKey(req: Request, feedId: string) {
        return `recommend:home:${req.session?.user?.id || 'guest'}:feed:${feedId}`
    }

    private async readFeed(req: Request, feedId: string): Promise<RankedFeed | null> {
        const rankKey = await this.redisService.get(this.feedKey(req, feedId))
        return rankKey ? this.redisService.get(rankKey) : null
    }

    async recommendPictures(dto: RecommendPictureDto, req: Request) {
        const page = Number(dto.current)
        const size = Number(dto.pageSize)
        if (
            !Number.isSafeInteger(page) ||
            page < 1 ||
            !Number.isSafeInteger(size) ||
            size < 1 ||
            size > MAX_RECOMMEND_PAGE_SIZE
        ) {
            throw new BusinessException(BusinessStatus.PARAMS_ERROR.message, BusinessStatus.PARAMS_ERROR.code)
        }
        const userId = req.session?.user?.id
        const feedId = dto.feedId ?? randomUUID()
        let feed: RankedFeed
        if (dto.feedId) {
            feed = await this.readFeed(req, feedId)
            if (!feed) return { feedId, nextCursor: null, expired: true, total: 0, list: [] }
        } else {
            const percent = Number(process.env.HOME_RECOMMEND_CONTROL_PERCENT || 0)
            const bucket =
                createHash('sha256')
                    .update(userId || req.sessionID || feedId)
                    .digest()
                    .readUInt32BE(0) % 100
            const baseline = bucket < Math.min(percent, 100)
            const latestKey = `recommend:home:${userId || 'guest'}:${baseline ? 'v1' : 'v2'}:latest`
            let rankKey = !userId || page > 1 ? await this.redisService.get(latestKey) : null
            feed = rankKey ? await this.redisService.get(rankKey) : null
            if (!feed) {
                feed = await this.rankHomeFeed(userId, baseline)
                rankKey = `recommend:home:rank:${randomUUID()}`
                await this.redisService.set(rankKey, feed, 3600 + RECOMMEND_CACHE_TTL_SECONDS + 60)
                await this.redisService.set(latestKey, rankKey, RECOMMEND_CACHE_TTL_SECONDS)
            }
            await this.redisService.set(this.feedKey(req, feedId), rankKey, 3600)
        }

        let offset = dto.cursor ?? (page - 1) * size
        const list: ShowPictureModelVo[] = []
        let batchSize = size
        while (list.length < size && offset < feed.ids.length) {
            const ids = feed.ids.slice(offset, offset + batchSize)
            const visible = await this.loadPicturesByIds(ids)
            const accepted = visible.slice(0, size - list.length)
            list.push(...accepted)
            offset += accepted.length < visible.length ? ids.indexOf(accepted[accepted.length - 1].id) + 1 : ids.length
            batchSize = MAX_RECOMMEND_PAGE_SIZE * 3
        }
        return {
            feedId,
            list,
            total: feed.ids.length,
            nextCursor: offset < feed.ids.length ? offset : null,
            expired: false
        }
    }

    async recordRecommendationExposures(dto: RecommendationExposureDto, req: Request) {
        const feed = await this.readFeed(req, dto.feedId)
        if (!feed) return
        const allowed = new Set(feed.ids)
        const ids = [...new Set(dto.pictureIds)].filter(id => allowed.has(id))
        if (!ids.length) return
        await this.prismaService.recommendation_exposure.createMany({
            data: ids.map(pictureId => ({
                feedId: dto.feedId,
                pictureId,
                userId: req.session?.user?.id ?? null,
                strategy: feed.strategy,
                cohort: feed.cohort
            })),
            skipDuplicates: true
        })
    }

    async getPictureByPage(queryPictureDto: QueryPictureDto) {
        const { current, pageSize, searchText, ...filters } = queryPictureDto

        // Build where clause for search and filters
        const where: any = {
            reviewStatus: {
                not: ReviewStatus.REJECT // ReviewStatus.PASS
            },
            ...(searchText && {
                OR: [{ name: { contains: searchText } }, { introduction: { contains: searchText } }]
            }),
            ...(filters.nullSpaceId ? { spaceId: null } : {}),
            ...Object.entries(filters).reduce((acc: any, [key, value]) => {
                if (
                    value !== undefined &&
                    key !== 'sortField' &&
                    key !== 'sortOrder' &&
                    key !== 'reviewStatus' &&
                    key !== 'nullSpaceId'
                ) {
                    if (key === 'tags' && Array.isArray(value)) {
                        acc.AND = matchAllTags(value)
                    } else {
                        acc[key] = value
                    }
                }
                return acc
            }, {})
        }
        const orderBy: any = filters.sortField
            ? {
                  [filters.sortField]: filters.sortOrder || 'desc'
              }
            : undefined

        // Get paginated results and total count in parallel
        const [data, total] = await Promise.all([
            this.prismaService.picture.findMany({
                where,
                orderBy,
                skip: (Number(current) - 1) * Number(pageSize),
                take: Number(pageSize)
            }),
            this.prismaService.picture.count({ where })
        ])
        const result: PictureVoModel[] = data.map(item => ({
            id: item.id,
            url: item.url,
            name: item.name,
            introduction: item.introduction,
            category: item.category,
            tags: item.tags === '' ? '' : JSON.parse(item.tags) || [],
            picSize: Number(item.picSize),
            picWidth: item.picWidth,
            picHeight: item.picHeight,
            picScale: item.picScale,
            picColor: item.picColor,
            picFormat: item.picFormat,
            createTime: item.createTime.toISOString(),
            userId: item.userId,
            spaceId: item.spaceId,
            editTime: item.editTime.toISOString(),
            reviewStatus: item.reviewStatus,
            reviewTime: item.reviewTime.toISOString(),
            reviewMessage: item.reviewMessage
        }))
        return {
            list: result,
            total
        }
    }

    async getMyPictureByPageVo(queryPictureDto: QueryPictureDto, req: Request) {
        const loginUser = req.session?.user
        if (!loginUser?.id) {
            throw new BusinessException('未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
        }

        const { current = '1', pageSize = '10' } = queryPictureDto
        if (Number(pageSize) > 20) {
            throw new BusinessException(BusinessStatus.OPERATION_ERROR.message, BusinessStatus.OPERATION_ERROR.code)
        }

        const where: Prisma.pictureWhereInput = {
            userId: loginUser.id,
            isDelete: 0
        }

        const [data, total] = await Promise.all([
            this.prismaService.picture.findMany({
                where,
                orderBy: { createTime: 'desc' },
                skip: (Number(current) - 1) * Number(pageSize),
                take: Number(pageSize)
            }),
            this.prismaService.picture.count({ where })
        ])

        return {
            list: data.map(item => this.buildMyPictureVo(item)),
            total
        }
    }

    async getPictureByPageVo(queryPictureDto: QueryPictureDto, req: Request) {
        const {
            current,
            pageSize,
            searchText,
            startEditTime,
            endEditTime,
            queryMyLike,
            queryMyCollection,
            ...filters
        } = queryPictureDto
        if (Number(pageSize) > 20) {
            throw new BusinessException(BusinessStatus.OPERATION_ERROR.message, BusinessStatus.OPERATION_ERROR.code)
        }
        if (queryMyLike && queryMyCollection) {
            throw new BusinessException('不能同时查询我的点赞和我的收藏', BusinessStatus.PARAMS_ERROR.code)
        }
        if (!filters.spaceId) {
            filters.reviewStatus = 1
            filters.nullSpaceId = true
        } else {
            const user = req.session?.user
            if (!user || !user.id) {
                throw new BusinessException('未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
            }
            await this.ensureSpacePermission(filters.spaceId, user, SpaceUserPermissionConstant.PICTURE_VIEW)
        }
        // const cacheKey = `picture_page_${current}_${pageSize}`
        // const cacheData = await this.redisCacheService.get<ShowPictureModelVo[]>(cacheKey)
        // const isQuery = !searchText && !filters.category && filters.tags && filters.tags.length === 0
        // if (cacheData && isQuery) {
        //     return cacheData
        // }
        // Build where clause for search and filters

        const where: Prisma.pictureWhereInput = {
            ...(searchText && {
                OR: [{ name: { contains: searchText } }, { introduction: { contains: searchText } }]
            }),
            ...(startEditTime && endEditTime ? { editTime: { gt: startEditTime, lt: endEditTime } } : {}),
            isDelete: 0,
            reviewStatus: filters.spaceId ? undefined : 1,
            ...(filters.spaceId ? { spaceId: filters.spaceId } : {}),
            ...(filters.nullSpaceId ? { spaceId: null } : {}),
            ...Object.entries(filters).reduce((acc: any, [key, value]) => {
                if (
                    value !== undefined &&
                    key !== 'sortField' &&
                    key !== 'sortOrder' &&
                    key !== 'reviewStatus' &&
                    key !== 'spaceId' &&
                    key !== 'nullSpaceId' &&
                    key !== 'editTime'
                ) {
                    if (key === 'tags' && Array.isArray(value)) {
                        acc.AND = matchAllTags(value)
                    } else {
                        acc[key] = value
                    }
                }
                return acc
            }, {})
        }
        const orderBy: any = filters.sortField
            ? {
                  [filters.sortField]: filters.sortOrder || 'desc'
              }
            : undefined

        if (queryMyLike || queryMyCollection) {
            const loginUser = req.session?.user
            if (!loginUser?.id) {
                throw new BusinessException('未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
            }

            const actionWhere = {
                userId: loginUser.id,
                status: UserActionStatus.ACTIVE,
                isDelete: 0
            }

            const actionRecords = queryMyLike
                ? await this.prismaService.picture_like.findMany({
                      where: actionWhere,
                      orderBy: { createTime: 'desc' },
                      select: { pictureId: true }
                  })
                : await this.prismaService.picture_favorite.findMany({
                      where: actionWhere,
                      orderBy: { createTime: 'desc' },
                      select: { pictureId: true }
                  })

            const orderedPictureIds = actionRecords.map(item => item.pictureId)
            if (orderedPictureIds.length === 0) {
                return {
                    list: [],
                    total: 0
                }
            }

            const accessiblePictures = await this.prismaService.picture.findMany({
                where: {
                    ...where,
                    id: { in: orderedPictureIds }
                },
                select: { id: true }
            })

            const accessibleIdSet = new Set(accessiblePictures.map(item => item.id))
            const filteredOrderedIds = orderedPictureIds.filter(id => accessibleIdSet.has(id))
            const skip = (Number(current) - 1) * Number(pageSize)
            const take = Number(pageSize)
            const pagePictureIds = filteredOrderedIds.slice(skip, skip + take)

            if (pagePictureIds.length === 0) {
                return {
                    list: [],
                    total: filteredOrderedIds.length
                }
            }

            const pagePictures = await this.prismaService.picture.findMany({
                where: {
                    ...where,
                    id: { in: pagePictureIds }
                }
            })

            const pictureMap = new Map(pagePictures.map(item => [item.id, item]))
            const result = pagePictureIds
                .map(id => pictureMap.get(id))
                .filter((item): item is (typeof pagePictures)[number] => !!item)
                .map(item => this.buildShowPictureVo(item))

            return {
                list: result,
                total: filteredOrderedIds.length
            }
        }

        // Get paginated results and total count in parallel
        const [data, total] = await Promise.all([
            this.prismaService.picture.findMany({
                where,
                orderBy,
                skip: (Number(current) - 1) * Number(pageSize),
                take: Number(pageSize)
            }),
            this.prismaService.picture.count({ where })
        ])
        const result: ShowPictureModelVo[] = data.map(item => this.buildShowPictureVo(item))
        // if (result.length > 0) {
        //     await this.redisCacheService.set(
        //         cacheKey,
        //         {
        //             list: result,
        //             total
        //         },
        //         3600000
        //     )
        // }
        return {
            list: result,
            total
        }
    }

    async getById(id: string, returnUser: boolean = true) {
        const result = await this.prismaService.picture.findUnique({
            where: { id }
        })
        if (!result) {
            throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
        }
        const user = await this.prismaService.user.findUnique({
            where: { id: result.userId }
        })
        const obj: GetPictureVoModel = {
            id: result.id,
            url: result.url,
            name: result.name,
            introduction: result.introduction,
            category: result.category,
            tags: result.tags === '' ? '' : JSON.parse(result.tags) || [],
            picSize: Number(result.picSize),
            picWidth: result.picWidth,
            picHeight: result.picHeight,
            picScale: result.picScale,
            picFormat: result.picFormat,
            viewNumber: result.viewNumber ?? 0,
            createTime: result.createTime.toISOString(),
            spaceId: result.spaceId,
            editTime: result.editTime.toISOString()
        }
        if (returnUser) {
            return {
                ...obj,
                user: {
                    id: user?.id,
                    userAccount: user?.userAccount,
                    userName: user?.userName,
                    userAvatar: user?.userAvatar,
                    userProfile: user?.userProfile,
                    userRole: user?.userRole
                } as LoginVoModel
            } as GetPictureVoModel
        } else {
            return obj
        }
    }

    async getByIds(ids: string[]) {
        const result = await this.prismaService.picture.findMany({
            where: {
                id: {
                    in: ids
                }
            }
        })
        if (result.length === 0) {
            throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
        }
        const users = await this.prismaService.user.findMany({
            where: {
                id: {
                    in: result.map(item => item.userId)
                }
            }
        })
        return result.map(item => {
            const user = users.find(user => user.id === item.userId)
            return {
                id: item.id,
                url: item.url,
                name: item.name,
                introduction: item.introduction,
                category: item.category,
                tags: item.tags === '' ? '' : JSON.parse(item.tags) || [],
                picSize: Number(item.picSize),
                picWidth: item.picWidth,
                picHeight: item.picHeight,
                picScale: item.picScale,
                picFormat: item.picFormat,
                createTime: item.createTime.toISOString(),
                userId: item.userId,
                spaceId: item.spaceId,
                editTime: item.editTime.toISOString(),
                user: {
                    id: user?.id,
                    userAccount: user?.userAccount,
                    userName: user?.userName,
                    userAvatar: user?.userAvatar,
                    userProfile: user?.userProfile,
                    userRole: user?.userRole
                } as LoginVoModel
            }
        })
    }

    async getByIdVo(id: string, req: Request) {
        const result = await this.getAccessiblePictureOrThrow(id, req)
        const user = await this.prismaService.user.findUnique({
            where: { id: result.userId }
        })
        const [collectionPicture, likePicture] = await Promise.all([
            this.prismaService.picture_favorite.findFirst({
                where: {
                    pictureId: id,
                    userId: req.session.user.id,
                    status: UserActionStatus.ACTIVE,
                    isDelete: 0
                }
            }),
            this.prismaService.picture_like.findFirst({
                where: {
                    pictureId: id,
                    userId: req.session.user.id,
                    status: UserActionStatus.ACTIVE,
                    isDelete: 0
                }
            })
        ])
        // 获取权限列表
        const loginUser = req.session?.user
        const spaceId = result.spaceId
        let space: Space | null = null
        if (spaceId !== null) {
            space = await this.spaceService.getById(result.spaceId)
        }
        const permissionList = await this.spaceUserAuthManager.getPermissionList(space, loginUser)
        return {
            id: result.id,
            url: result.url,
            name: result.name,
            introduction: result.introduction,
            category: result.category,
            tags: result.tags === '' ? [] : JSON.parse(result.tags) || [],
            picSize: Number(result.picSize),
            picWidth: result.picWidth,
            picHeight: result.picHeight,
            picScale: result.picScale,
            picFormat: result.picFormat,
            picColor: result.picColor,
            viewNumber: result.viewNumber ?? 0,
            createTime: result.createTime.toISOString(),
            permissions: permissionList,
            user: {
                id: user?.id,
                userAccount: user?.userAccount,
                userName: user?.userName,
                userAvatar: user?.userAvatar,
                userProfile: user?.userProfile,
                userRole: user?.userRole
            },
            spaceId: result.spaceId,
            reviewStatus: result.reviewStatus,
            editTime: result.editTime.toISOString(),
            thumbnailUrl: result.thumbnailUrl,
            isLike: !!likePicture,
            isCollect: !!collectionPicture
        } as GetPictureVoModel
    }

    async recordPictureView(createPictureViewDto: CreatePictureViewDto, req: Request) {
        const user = req.session?.user
        if (!user?.id) {
            throw new BusinessException('用户未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
        }

        const { pictureId } = createPictureViewDto
        await this.getAccessiblePictureOrThrow(pictureId, req)

        const dedupKey = `picture:view:${pictureId}:user:${user.id}`
        const setResult = await this.redisService.getClient().set(dedupKey, '1', {
            EX: PICTURE_VIEW_DEDUP_TTL_SECONDS,
            NX: true
        })

        if (setResult !== 'OK') {
            return false
        }

        await this.prismaService.picture.update({
            where: {
                id: pictureId
            },
            data: {
                viewNumber: {
                    increment: 1
                }
            }
        })

        return true
    }

    async delete(deletePicture: DeletePictureDto, req: Request) {
        const { id } = deletePicture
        const user = req.session.user
        if (!user) {
            throw new BusinessException('用户未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
        }
        const oldPicture = await this.getById(id)
        if (!oldPicture) {
            throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
        }
        await this.checkPictureAuth(user, oldPicture, SpaceUserPermissionConstant.PICTURE_DELETE)
        return this.removePictures([id])
    }

    private async changeSpaceUsage(tx: Prisma.TransactionClient, id: string, countDelta: bigint, sizeDelta: bigint) {
        const [space] = await tx.$queryRaw<
            Array<{ totalCount: bigint; totalSize: bigint; maxCount: bigint; maxSize: bigint }>
        >`
            SELECT totalCount, totalSize, maxCount, maxSize FROM space WHERE id = ${id} AND isDelete = 0 FOR UPDATE
        `
        if (!space) throw new BusinessException('空间不存在', BusinessStatus.PARAMS_ERROR.code)
        const totalCount = (space.totalCount ?? 0n) + countDelta
        const totalSize = (space.totalSize ?? 0n) + sizeDelta
        if (countDelta > 0n && totalCount > (space.maxCount ?? 0n)) {
            throw new BusinessException('空间图片数量已达上限', BusinessStatus.OPERATION_ERROR.code)
        }
        if (sizeDelta > 0n && totalSize > (space.maxSize ?? 0n)) {
            throw new BusinessException('空间剩余容量不足', BusinessStatus.OPERATION_ERROR.code)
        }
        await tx.space.update({ where: { id }, data: { totalCount, totalSize } })
    }

    private async removePictures(ids: string[]) {
        if (!ids.length) throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
        await this.prismaService.$transaction(
            async tx => {
                const pictures = await tx.$queryRaw<Array<{ id: string; spaceId: string | null; picSize: bigint }>>`
                SELECT id, spaceId, picSize FROM picture WHERE id IN (${Prisma.join(ids)}) AND isDelete = 0
                ORDER BY id FOR UPDATE
            `
                if (!pictures.length) throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
                const usage = new Map<string, { count: bigint; size: bigint }>()
                for (const picture of pictures) {
                    if (!picture.spaceId) continue
                    const delta = usage.get(picture.spaceId) ?? { count: 0n, size: 0n }
                    delta.count++
                    delta.size += picture.picSize
                    usage.set(picture.spaceId, delta)
                }
                for (const id of [...usage.keys()].sort()) {
                    const delta = usage.get(id)
                    await this.changeSpaceUsage(tx, id, -delta.count, -delta.size)
                }
                await tx.picture.updateMany({
                    where: { id: { in: pictures.map(picture => picture.id) }, isDelete: 0 },
                    data: { isDelete: 1 }
                })
            },
            { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }
        )
        await this.redisCacheService.clear()
        return true
    }

    private async saveUploadedPictures<T>(
        files: UploadPictureVoModel[],
        save: (tx: Prisma.TransactionClient) => Promise<T>
    ) {
        try {
            return await this.prismaService.$transaction(save, {
                isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted
            })
        } catch (error) {
            // A business rejection inside the callback rolls back all picture writes.
            if (error instanceof BusinessException) await this.ossService.discardUploads(files)
            throw error
        }
    }

    async uploadFile(
        file: Express.Multer.File | string,
        req: Request,
        uploadPictureDto?: UploadPictureDto | UploadPictureUrlDto,
        publication?: PublishPictureDto
    ) {
        if (typeof file === 'string') {
            if (file.length > 1024) {
                throw new BusinessException('图片链接过长', BusinessStatus.OPERATION_ERROR.code)
            }
        } else {
            this.validatePicture(file)
        }
        const user = req.session.user
        if (!user) {
            throw new BusinessException('用户未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
        }
        let spaceId = uploadPictureDto?.spaceId
        const pictureId = uploadPictureDto?.id
        if (pictureId) {
            const old = await this.prismaService.picture.findFirst({ where: { id: pictureId, isDelete: 0 } })
            if (!old) throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
            if (spaceId && old.spaceId !== spaceId) {
                throw new BusinessException('图片空间不匹配', BusinessStatus.OPERATION_ERROR.code)
            }
            spaceId = old.spaceId
        }
        if (spaceId) {
            await this.ensureSpacePermission(spaceId, user, SpaceUserPermissionConstant.PICTURE_UPLOAD)
        }
        let submissionParts: string[] | undefined
        if (publication) {
            submissionParts = [user.id, publication.submissionKey]
        } else if (
            spaceId &&
            !pictureId &&
            uploadPictureDto &&
            'submissionKey' in uploadPictureDto &&
            uploadPictureDto.submissionKey
        ) {
            submissionParts = [user.id, spaceId, uploadPictureDto.submissionKey]
        }
        const submissionId = submissionParts
            ? 'mp_' + createHash('sha256').update(JSON.stringify(submissionParts)).digest('hex')
            : undefined
        if (submissionId) {
            const existing = await this.prismaService.picture.findUnique({ where: { id: submissionId } })
            if (existing) return this.getUploadResult(existing)
        }
        // 上传图片
        const name = typeof file === 'string' ? file : file.originalname
        const buffer = typeof file === 'string' ? null : file.buffer
        const ossResult = await this.ossService.uploadFile(name, buffer, spaceId ? 'space' : 'public')
        const data = {
            url: ossResult.url,
            picScale: ossResult.picScale,
            picSize: BigInt(ossResult.fileSize),
            picFormat: ossResult.format,
            picWidth: Number(ossResult.width),
            picHeight: Number(ossResult.height),
            picColor: ossResult.color,
            name: ossResult.filename,
            userId: user.id,
            spaceId,
            thumbnailUrl: ossResult.thumbnailUrl
        }
        const picture = await this.saveUploadedPictures([ossResult], async tx => {
            if (pictureId) {
                const [old] = await tx.$queryRaw<Array<{ picSize: bigint; spaceId: string | null }>>`
                    SELECT picSize, spaceId FROM picture WHERE id = ${pictureId} AND isDelete = 0 FOR UPDATE
                `
                if (!old || old.spaceId !== spaceId) {
                    throw new BusinessException('图片已变更，请刷新后重试', BusinessStatus.OPERATION_ERROR.code)
                }
                if (spaceId) await this.changeSpaceUsage(tx, spaceId, 0n, data.picSize - old.picSize)
                return tx.picture.update({
                    where: { id: pictureId },
                    data: {
                        ...data,
                        editTime: new Date(),
                        reviewStatus: user.userRole === UserRole.ADMIN ? 1 : 0,
                        reviewTime: user.userRole === UserRole.ADMIN ? new Date() : undefined
                    }
                })
            }
            if (!publication) {
                const created = await tx.picture.create({
                    data: { ...data, id: submissionId, tags: '[]', category: '', introduction: '' }
                })
                if (spaceId) await this.changeSpaceUsage(tx, spaceId, 1n, data.picSize)
                return created
            }

            const names = publication.tags?.split(/[,，、]+/).filter(tag => tag.trim()) ?? []
            const { tags, PictureTags } = await this.tagService.pictureTagData(tx, names, user.id)
            return tx.picture.create({
                data: {
                    ...data,
                    id: submissionId,
                    name: publication.name.trim(),
                    category: publication.category.trim(),
                    introduction: publication.introduction?.trim() ?? '',
                    tags,
                    PictureTags: PictureTags.createMany ? { createMany: PictureTags.createMany } : undefined,
                    reviewStatus: 0
                }
            })
        }).catch(async error => {
            if (!submissionId || !(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
                throw error
            }

            const existing = await this.prismaService.picture.findUnique({ where: { id: submissionId } })
            if (!existing) throw error
            await this.ossService.discardUploads([ossResult])
            return existing
        })
        return this.getUploadResult(picture)
    }

    private getUploadResult(picture: Prisma.pictureGetPayload<object>): UploadPictureVoModel {
        return {
            id: picture.id,
            url: picture.url,
            picScale: picture.picScale,
            format: picture.picFormat,
            fileSize: picture.picSize,
            width: picture.picWidth,
            height: picture.picHeight,
            filename: picture.name,
            thumbnailUrl: picture.thumbnailUrl,
            spaceId: picture.spaceId,
            color: picture.picColor
        } as UploadPictureVoModel
    }

    async suggestPictureTags({ picId, picUrl }: AiCreateTagDto, user: LoginVoModel) {
        const picture = await this.getById(picId)
        await this.checkPictureAuth(user, picture, SpaceUserPermissionConstant.PICTURE_EDIT)
        if (picture.url !== picUrl) {
            throw new BusinessException('图片已发生变化，请刷新后再识别', BusinessStatus.PARAMS_ERROR.code)
        }
        const image = await this.ossService.getTaggingImage(picture.url)
        return this.tagService.aiCreateTag(image)
    }

    async getPictureTags(req: Request, spaceId?: string, search?: string) {
        if (spaceId) {
            const user = req.session?.user
            if (!user?.id) throw new BusinessException('未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
            await this.ensureSpacePermission(spaceId, user, SpaceUserPermissionConstant.PICTURE_VIEW)
        }
        return this.tagService.getPictureTags(spaceId, search)
    }

    validatePicture(file: Express.Multer.File) {
        if (!file) {
            throw new BusinessException('图片不能为空', BusinessStatus.OPERATION_ERROR.code)
        }
        const ext = extname(file.originalname).toLowerCase()
        if (ext !== '.jpg' && ext !== '.png' && ext !== '.jpeg' && ext !== '.webp') {
            throw new BusinessException('图片格式错误', BusinessStatus.OPERATION_ERROR.code)
        }
        return true
    }

    private buildImageDataUrl(file: Express.Multer.File) {
        const ext = extname(file.originalname).toLowerCase()
        const mimeTypeByExt: Record<string, string> = {
            '.jpg': 'image/jpeg',
            '.jpeg': 'image/jpeg',
            '.png': 'image/png',
            '.webp': 'image/webp'
        }
        const supportedMimeTypes = new Set(Object.values(mimeTypeByExt))
        const mimeType = supportedMimeTypes.has(file.mimetype) ? file.mimetype : mimeTypeByExt[ext]

        if (!mimeType) {
            throw new BusinessException('图片格式错误', BusinessStatus.OPERATION_ERROR.code)
        }

        return `data:${mimeType};base64,${file.buffer.toString('base64')}`
    }

    // 修改图片信息(管理员使用)
    async update(updatePictureDto: UpdatePictureDto, req: Request) {
        const user = req.session.user
        const { id, ...rest } = updatePictureDto
        const oldPicture = await this.getById(id)
        this.validPicture(oldPicture)
        await this.prismaService.$transaction(async tx => {
            const tagData = await this.tagService.pictureTagData(tx, rest.tags, user.id)
            await tx.picture.update({
                where: { id },
                data: {
                    ...rest,
                    ...tagData,
                    reviewStatus: 1,
                    reviewTime: new Date(),
                    reviewerId: user.id
                }
            })
        })
        return true
    }

    // 修改图片信息(用户使用)
    async edit(updatePictureDto: UpdatePictureDto, req: Request) {
        const { id, url, name, category, introduction, tags } = updatePictureDto
        const user = req.session.user
        const oldPicture = await this.getById(id)
        this.validPicture(oldPicture)
        await this.checkPictureAuth(user, oldPicture, SpaceUserPermissionConstant.PICTURE_EDIT)
        // Storage URLs are assigned by the upload endpoint when the image is replaced.
        if (url !== undefined && url !== oldPicture.url) {
            throw new BusinessException('请先上传替换图片，再保存图片信息', BusinessStatus.PARAMS_ERROR.code)
        }
        await this.prismaService.$transaction(async tx => {
            const tagData = await this.tagService.pictureTagData(tx, tags, user.id)
            await tx.picture.update({
                where: { id },
                data: {
                    name,
                    category,
                    introduction,
                    ...tagData,
                    reviewStatus: 0,
                    editTime: new Date()
                }
            })
        })
        return true
    }

    async uploadBatch(uploadBatchPictureDto: UploadBatchPictureDto, req: Request) {
        const user = req.session.user
        if (!user) {
            throw new BusinessException('用户未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
        }
        const { keywords, count, spaceId } = uploadBatchPictureDto
        if (spaceId) {
            const space = await this.spaceService.getById(spaceId)
            if (!space) {
                throw new BusinessException('空间不存在', BusinessStatus.PARAMS_ERROR.code)
            }
            if (space.userId !== user.id) {
                throw new BusinessException('仅限本人空间使用', BusinessStatus.NOT_AUTH_ERROR.code)
            }
            if (space.totalCount >= space.maxCount) {
                throw new BusinessException('空间已满', BusinessStatus.OPERATION_ERROR.code)
            }
            if (space.totalSize >= space.maxSize) {
                throw new BusinessException('空间条数不足', BusinessStatus.OPERATION_ERROR.code)
            }
        }
        const imageUrl = await this.getPictureByKeywords(keywords, count)
        let uploadCount = 0
        const fileResult: UploadPictureVoModel[] = []
        for (const url of imageUrl) {
            try {
                const file = await this.ossService.uploadFile(url, null, spaceId ? 'space' : 'public')
                uploadCount++
                fileResult.push(file)
            } catch (error) {
                console.log('图片上传失败')
                continue
            }
        }
        return {
            count: uploadCount,
            list: fileResult,
            spaceId
        }
    }

    async setPicture(picture: UploadPictureVoModel[], spaceId: string, req: Request) {
        const user = req.session.user
        if (!user) {
            throw new BusinessException('用户未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
        }
        if (!picture.length) return
        await this.saveUploadedPictures(picture, async tx => {
            if (spaceId) {
                const size = picture.reduce((sum, item) => sum + BigInt(item.fileSize), 0n)
                await this.changeSpaceUsage(tx, spaceId, BigInt(picture.length), size)
            }
            const defaultTag = await tx.tag.upsert({
                where: { tagName: '默认' },
                create: { tagName: '默认', userId: user.id },
                update: {}
            })
            for (const item of picture) {
                await tx.picture.create({
                    data: {
                        url: item.url,
                        name: item.filename,
                        userId: user.id,
                        introduction: '',
                        category: '默认',
                        tags: JSON.stringify([defaultTag.tagName]),
                        PictureTags: { create: { tagId: defaultTag.id } },
                        picSize: BigInt(item.fileSize),
                        picWidth: Number(item.width),
                        picHeight: Number(item.height),
                        picScale: item.picScale,
                        picColor: item.color,
                        picFormat: item.format,
                        reviewStatus: 1,
                        reviewTime: new Date(),
                        reviewerId: user.id,
                        thumbnailUrl: item.thumbnailUrl,
                        spaceId
                    }
                })
            }
        })
    }

    async reviewPicture(reviewPictureDto: ReviewPictureDto, req: Request) {
        const user = req.session.user
        const { id, reviewStatus, reviewMessage } = reviewPictureDto
        const picture = await this.prismaService.picture.findUnique({
            where: { id }
        })
        this.validPicture(picture)
        if (picture.reviewStatus === reviewStatus) {
            throw new BusinessException('请勿重复审核', BusinessStatus.OPERATION_ERROR.code)
        }
        const result = await this.prismaService.picture.update({
            where: { id },
            data: {
                reviewStatus,
                reviewMessage,
                reviewTime: new Date(),
                reviewerId: user.id
            }
        })
        if (!result) {
            throw new BusinessException('图片审核失败', BusinessStatus.OPERATION_ERROR.code)
        }
        await this.messageService.pushMessage({
            userId: picture.userId,
            title: '图片审核结果',
            content: reviewMessage,
            messageType: MessageType.PICTURE_REVIEW,
            pictureId: id,
            bizId: id,
            result: reviewStatus,
            spaceId: picture.spaceId ?? undefined,
            actionUrl: picture.spaceId ? `/picture/${id}?spaceId=${picture.spaceId}` : `/picture/${id}`
        })
        return true
    }

    validPicture(picture: Picture | GetPictureVoModel) {
        if (picture === null) {
            throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
        }
        if (picture.id === null) {
            throw new BusinessException('id不能为空', BusinessStatus.OPERATION_ERROR.code)
        }
        if (picture.url !== '') {
            if (picture.url.length > 1024) {
                throw new BusinessException('url过长', BusinessStatus.OPERATION_ERROR.code)
            }
        }
    }

    async findDeletedPicture() {
        return await this.prismaService.picture.findMany({
            where: {
                isDelete: 1
            }
        })
    }

    async deletePictureById(id: string) {
        return this.removePictures([id])
    }

    async hardDeleteDeletedPicturesByIds(ids: string[]) {
        const uniqueIds = Array.from(new Set(ids))
        if (uniqueIds.length === 0) {
            return 0
        }

        const deletedCount = await this.prismaService.$executeRaw(
            Prisma.sql`DELETE FROM picture WHERE isDelete = 1 AND id IN (${Prisma.join(uniqueIds)})`
        )

        await this.redisCacheService.clear()
        return Number(deletedCount)
    }

    async deletePictureByIds(deleteBatchPictureDto: DeleteBatchPictureDto, req: Request) {
        const user = req.session.user
        if (!user) {
            throw new BusinessException('用户未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
        }
        const oldPicture = await this.getByIds(deleteBatchPictureDto.ids)
        if (!oldPicture) {
            throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
        }
        for (const picture of oldPicture) {
            await this.checkPictureAuth(user, picture, SpaceUserPermissionConstant.PICTURE_DELETE)
        }
        return this.removePictures(oldPicture.map(picture => picture.id))
    }

    async getPictureByKeywords(keywords: string, count: number) {
        const url = `https://image.baidu.com/search/acjson?tn=resultjson_com&word=${keywords}&pn=${count}`
        const response = await fetch(url)
        const res = await response.json()
        let imageUrl: string[] = []
        res.data.forEach((item: any) => {
            imageUrl.push(item.thumbURL)
        })
        if (imageUrl.length === 0) {
            throw new BusinessException('图片链接不能为空', BusinessStatus.OPERATION_ERROR.code)
        }
        if (imageUrl.length > count) {
            imageUrl = imageUrl.slice(0, count)
        }
        return imageUrl
    }

    /**
     * 校验权限
     */
    async checkPictureAuth(user: LoginVoModel, picture: GetPictureVoModel, needPermission: string) {
        const spaceId = picture.spaceId
        if (!spaceId) {
            // 公共图库
            if (picture.user.id !== user.id && user.userRole !== UserRole.ADMIN) {
                throw new BusinessException('仅限本人或管理员使用', BusinessStatus.NOT_AUTH_ERROR.code)
            }
            return
        }

        await this.ensureSpacePermission(spaceId, user, needPermission)
    }

    private async ensureSpacePermission(spaceId: string, user: LoginVoModel, needPermission: string) {
        const space = await this.spaceService.getById(spaceId)
        if (!space) {
            throw new BusinessException('空间不存在', BusinessStatus.PARAMS_ERROR.code)
        }
        const permissionList = await this.spaceUserAuthManager.getPermissionList(space, user)
        if (!permissionList.includes(needPermission)) {
            throw new BusinessException('无权限', BusinessStatus.NOT_AUTH_ERROR.code)
        }
    }

    // 用户查询图片接口
    async queryPictureUser(queryPictureDto: PartialQueryPictureDto) {
        const { current = '1', pageSize = '12', searchText, category, tags } = queryPictureDto
        if (Number(pageSize) > 20) {
            throw new BusinessException(BusinessStatus.OPERATION_ERROR.message, BusinessStatus.OPERATION_ERROR.code)
        }

        const normalizedSearchText = searchText?.trim()
        const normalizedCategory = category?.trim()
        const andConditions: Prisma.pictureWhereInput[] = []

        if (normalizedSearchText) {
            andConditions.push({
                OR: [{ name: { contains: normalizedSearchText } }, { introduction: { contains: normalizedSearchText } }]
            })
        }
        if (normalizedCategory) {
            andConditions.push({ category: normalizedCategory })
        }
        andConditions.push(...matchAllTags(tags ?? []))

        const where: Prisma.pictureWhereInput = {
            reviewStatus: ReviewStatus.PASS,
            spaceId: null,
            isDelete: 0,
            ...(andConditions.length ? { AND: andConditions } : {})
        }
        const [data, total] = await Promise.all([
            this.prismaService.picture.findMany({
                where,
                orderBy: {
                    createTime: 'desc'
                },
                skip: (Number(current) - 1) * Number(pageSize),
                take: Number(pageSize)
            }),
            this.prismaService.picture.count({ where })
        ])
        const result: ShowPictureModelVo[] = data.map(item => this.buildShowPictureVo(item))
        return {
            list: result,
            total
        }
    }

    // 根据颜色值查询图片
    async getPictureByColor(spaceId: string, color: string, req: Request) {
        const user = req.session.user
        if (!spaceId || !color) {
            throw new BusinessException('参数错误', BusinessStatus.PARAMS_ERROR.code)
        }
        await this.ensureSpacePermission(spaceId, user, SpaceUserPermissionConstant.PICTURE_VIEW)
        const pictureList = await this.prismaService.picture.findMany({
            where: {
                spaceId,
                picColor: {
                    not: ''
                }
            }
        })
        if (!pictureList || pictureList.length === 0) {
            return []
        }
        // 遍历查询的结构，与颜色值进行相似度匹配，并进行排序(相似度高的在前面)
        const originColor = hexToRgb(color)
        return pictureList
            .map(item => {
                const itemColor = hexToRgb(item.picColor)
                const distance = euclideanDistance(originColor, itemColor)
                const similarity = normalizeDistance(distance)
                return {
                    item,
                    similarity
                }
            })
            .sort((a, b) => b.similarity - a.similarity)
            .map(item => ({ ...item.item, tags: item.item.tags === '' ? [] : JSON.parse(item.item.tags) || [] }))
            .slice(0, 12)
    }

    // 批量编辑图片
    async editPictureBatch(editPictureByBatchDto: EditPictureByBatchDto, req: Request) {
        const user = req.session.user
        const { idList, spaceId, category, tags, nameRule } = editPictureByBatchDto
        if (!user || !user.id) {
            throw new BusinessException('未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
        }
        if (!spaceId || !idList || idList.length === 0) {
            throw new BusinessException('参数错误', BusinessStatus.PARAMS_ERROR.code)
        }
        await this.ensureSpacePermission(spaceId, user, SpaceUserPermissionConstant.PICTURE_EDIT)
        const ids = [...new Set(idList)]
        return this.prismaService.$transaction(async tx => {
            const pictures = await tx.$queryRaw<{ id: string; tags: string }[]>`
                SELECT id, tags FROM picture
                WHERE spaceId = ${spaceId} AND isDelete = 0 AND id IN (${Prisma.join(ids)})
                ORDER BY id FOR UPDATE
            `
            if (pictures.length !== ids.length) {
                throw new BusinessException('包含不属于当前空间的图片', BusinessStatus.PARAMS_ERROR.code)
            }
            const previousTags = new Map(pictures.map(picture => [picture.id, picture.tags]))
            for (const [index, id] of ids.entries()) {
                const names =
                    editPictureByBatchDto.tagMode === 'append'
                        ? [...this.parsePictureTags(previousTags.get(id)), ...(tags ?? [])]
                        : tags
                const tagData = tags?.length ? await this.tagService.pictureTagData(tx, names, user.id) : {}
                await tx.picture.update({
                    where: { id, spaceId },
                    data: {
                        ...tagData,
                        category: category || undefined,
                        name: nameRule ? this.generateFileName(nameRule, index + 1) : undefined
                    }
                })
            }
            return true
        })
    }

    generateFileName(rule: string, index: number) {
        return rule.replace(/{index}/g, index.toString())
    }

    // 创建扩图任务
    async createAiExpandPictureTask(aiExpandPictureDto: AiExpandPictureDto, req: Request) {
        const user = req.session.user
        const { pictureId, aiExpandPictureCreateDto } = aiExpandPictureDto
        if (!pictureId || !aiExpandPictureCreateDto) {
            throw new BusinessException('参数错误', BusinessStatus.PARAMS_ERROR.code)
        }
        const picture = await this.getById(pictureId)
        if (!picture) {
            throw new BusinessException('图片不存在', BusinessStatus.PARAMS_ERROR.code)
        }
        await this.checkPictureAuth(user, picture, SpaceUserPermissionConstant.PICTURE_EDIT)
        return await this.aiService.createOutPaintingTask(aiExpandPictureCreateDto)
    }

    // 获取扩图任务
    async getAiExpandPictureTask(taskId: string) {
        return await this.aiService.getOutPaintingTask(taskId)
    }

    // 获取生成图片任务
    async getGenerateImageTask(aiGeneratePictureDto: AiGeneratePictureDto) {
        return await this.aiService.getGenerateImageTask(aiGeneratePictureDto)
    }

    async getGenerateImageTaskByReferenceImage(file: Express.Multer.File, prompt?: string) {
        this.validatePicture(file)
        const referenceImage = this.buildImageDataUrl(file)
        return await this.aiService.getGenerateImageTaskByReferenceImage(referenceImage, prompt)
    }

    async genGenerateImage(taskId: string) {
        return await this.aiService.generateImage(taskId)
    }

    async aiEditPicture(aiEditPictureDto: AiEditPictureDto, req: Request) {
        const user = req.session.user
        if (!user || !user.id) {
            throw new BusinessException('未登录', BusinessStatus.NOT_LOGIN_ERROR.code)
        }
        const pictures = await this.aiService.editPicture(aiEditPictureDto)

        return pictures.images
    }
}

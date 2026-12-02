import { Injectable } from '@nestjs/common'
import {
    SpaceAnalyzeDto,
    SpaceCategoryAnalyzeDto,
    SpaceUsageAnalyzeDto,
    SpaceTagAnalyzeDto,
    SpaceSizeAnalyzeDto,
    SpaceUserAnalyzeDto,
    SpaceRankAnalyzeDto
} from './dto'
import { UserRole } from '@identity/user/enum/user'
import { BusinessException } from '@shared/custom-exception'
import { BusinessStatus } from '@core/config'
import { SpaceService } from '@space/core/space.service'
import { Prisma } from '@prisma/client'
import { LoginVoModel } from '@identity/user/vo'
import { PrismaService } from '@core/prisma/prisma.service'
import { SpaceUserPermissionConstant } from '@identity/permission/SpaceUserPermissionConstant'
import {
    SpaceUsageAnalyzeModelVo,
    SpaceCategoryAnalyzeModelVo,
    SpaceTagAnalyzeModelVo,
    SpaceSizeModelVo,
    SpaceUserAnalyzeModelVo,
    SpaceRankAnalyzeModelVo
} from './vo'

@Injectable()
export class AnalyzeService {
    constructor(
        private readonly spaceService: SpaceService,
        private readonly prismaService: PrismaService
    ) {}

    async checkSpaceAnalyzeAuth(spaceAnalyzeDto: SpaceAnalyzeDto, user: LoginVoModel) {
        const { queryPublic, queryAll } = spaceAnalyzeDto
        if (queryPublic || queryAll) {
            if (user.userRole !== UserRole.ADMIN) {
                throw new BusinessException('无权访问公共图库', BusinessStatus.NOT_AUTH_ERROR.code)
            }
        } else {
            const spaceId = spaceAnalyzeDto.spaceId
            if (!spaceId) {
                throw new BusinessException('spaceId不能为空', BusinessStatus.PARAMS_ERROR.code)
            }
            const space = await this.spaceService.getById(spaceId)
            if (!space) {
                throw new BusinessException('空间不存在', BusinessStatus.PARAMS_ERROR.code)
            }
            await this.spaceService.checkSpacePermission(
                space,
                user,
                SpaceUserPermissionConstant.SPACE_ANALYZE,
                '无权访问空间分析'
            )
        }
    }

    fillAnalyzeCondition(spaceAnalyzeDto: SpaceAnalyzeDto, where: Prisma.pictureWhereInput) {
        const { spaceId, queryPublic, queryAll } = spaceAnalyzeDto
        if (queryAll) {
            return
        }
        if (queryPublic) {
            where.spaceId = {
                equals: null
            }
            return
        }
        if (spaceId) {
            where.spaceId = {
                equals: spaceId
            }
            return
        }
        throw new BusinessException('未指定查询范围', BusinessStatus.PARAMS_ERROR.code)
    }

    fillAnalyzeConditionByQuery(spaceAnalyzeDto: SpaceAnalyzeDto) {
        const { spaceId, queryPublic, queryAll } = spaceAnalyzeDto
        if (queryAll) {
            return Prisma.empty
        }
        if (queryPublic) {
            return Prisma.sql`AND spaceId IS NULL`
        }
        if (spaceId) {
            return Prisma.sql`AND spaceId = ${spaceId}`
        }
        throw new BusinessException('未指定查询范围', BusinessStatus.PARAMS_ERROR.code)
    }

    async getSpaceUsageAnalyze(spaceUsageAnalyzeDto: SpaceUsageAnalyzeDto, user: LoginVoModel) {
        const { spaceId, queryPublic, queryAll } = spaceUsageAnalyzeDto
        if (queryPublic || queryAll) {
            // 查询全部或公共图库逻辑
            // 仅管理员可以访问
            if (user.userRole !== UserRole.ADMIN) {
                throw new BusinessException('无权访问空间', BusinessStatus.NOT_AUTH_ERROR.code)
            }
            const where: Prisma.pictureWhereInput = { isDelete: 0 }
            if (!queryAll) {
                where.spaceId = {
                    equals: null
                }
            }
            const result = await this.prismaService.picture.aggregate({
                where,
                _count: true,
                _sum: { picSize: true }
            })
            const usedCount = BigInt(result._count)
            const usedSize = result._sum.picSize ?? 0n
            return {
                usedCount,
                usedSize,
                maxCount: null,
                maxSize: null,
                sizeUsageRatio: null,
                countUsageRatio: null
            } as SpaceUsageAnalyzeModelVo
        } else {
            // 查询指定空间逻辑
            const space = await this.spaceService.getById(spaceId)
            if (!space) {
                throw new BusinessException('空间不存在', BusinessStatus.PARAMS_ERROR.code)
            }
            await this.spaceService.checkSpacePermission(
                space,
                user,
                SpaceUserPermissionConstant.SPACE_ANALYZE,
                '无权访问空间分析'
            )
            const totalSize = space.totalSize
            const totalCount = space.totalCount
            const sizeUsageRatio = parseFloat(((Number(totalSize) / Number(space.maxSize)) * 100).toFixed(2))
            const countUsageRatio = parseFloat(((Number(totalCount) / Number(space.maxCount)) * 100).toFixed(2))
            return {
                usedCount: totalCount,
                usedSize: totalSize,
                maxCount: space.maxCount,
                maxSize: space.maxSize,
                sizeUsageRatio,
                countUsageRatio
            } as SpaceUsageAnalyzeModelVo
        }
    }

    async getSpaceCategoryAnalyze(spaceCategoryAnalyzeDto: SpaceCategoryAnalyzeDto, user: LoginVoModel) {
        await this.checkSpaceAnalyzeAuth(spaceCategoryAnalyzeDto, user)
        const where: Prisma.pictureWhereInput = { isDelete: 0 }
        this.fillAnalyzeCondition(spaceCategoryAnalyzeDto, where)
        const result = await this.prismaService.picture.groupBy({
            by: ['category'],
            _count: {
                _all: true
            },
            _sum: {
                picSize: true
            },
            where
        })
        return result.map(item => {
            const category = item.category !== null ? item.category : '未分类'
            const count = item._count._all
            const size = item._sum.picSize
            return {
                category,
                count,
                totalSize: size
            } as SpaceCategoryAnalyzeModelVo
        }) as SpaceCategoryAnalyzeModelVo[]
    }

    async getSpaceTagAnalyze(spaceTagAnalyzeDto: SpaceTagAnalyzeDto, user: LoginVoModel) {
        await this.checkSpaceAnalyzeAuth(spaceTagAnalyzeDto, user)
        const where: Prisma.pictureWhereInput = { isDelete: 0 }
        this.fillAnalyzeCondition(spaceTagAnalyzeDto, where)
        const tagsList = await this.prismaService.picture.findMany({
            where,
            select: {
                tags: true
            }
        })
        const result = tagsList
            .map(item => item.tags)
            .filter(tag => tag !== null && tag !== '')
            .map(item => JSON.parse(item))
            .flat()
            .reduce((pre: { [key: string]: number }, cur: string) => {
                if (cur in pre) {
                    pre[cur]++
                } else {
                    pre[cur] = 1
                }
                return pre
            }, {})
        const resultArr: [string, number][] = Object.entries(result)
        return resultArr
            .map(item => {
                const [tag, count] = item
                return {
                    tag,
                    count
                } as SpaceTagAnalyzeModelVo
            })
            .sort((a, b) => b.count - a.count) as SpaceTagAnalyzeModelVo[]
    }

    async getSpaceSizeAnalyze(spaceSizeAnalyzeDto: SpaceSizeAnalyzeDto, user: LoginVoModel) {
        await this.checkSpaceAnalyzeAuth(spaceSizeAnalyzeDto, user)
        const scope = this.fillAnalyzeConditionByQuery(spaceSizeAnalyzeDto)
        const groups = await this.prismaService.$queryRaw<Array<{ bucket: number; count: bigint }>>`
            SELECT CASE WHEN picSize < 102400 THEN 0
                        WHEN picSize < 512000 THEN 1
                        WHEN picSize < 1048576 THEN 2 ELSE 3 END AS bucket,
                   COUNT(*) AS count
            FROM picture WHERE isDelete = 0 ${scope}
            GROUP BY bucket
        `
        const counts = new Map(groups.map(row => [Number(row.bucket), Number(row.count)]))
        return ['<100KB', '100kb-500KB', '500kb-1MB', '>1MB'].map(
            (sizeRange, index): SpaceSizeModelVo => ({
                sizeRange,
                count: counts.get(index) ?? 0
            })
        )
    }

    async getSpaceUserAnalyze(spaceUserAnalyzeDto: SpaceUserAnalyzeDto, user: LoginVoModel) {
        const { userId, timeDimension } = spaceUserAnalyzeDto
        await this.checkSpaceAnalyzeAuth(spaceUserAnalyzeDto, user)
        const periods = new Map([
            ['day', Prisma.sql`DATE_FORMAT(createTime, '%Y-%m-%d')`],
            ['month', Prisma.sql`DATE_FORMAT(createTime, '%Y-%m')`],
            ['week', Prisma.sql`YEARWEEK(createTime)`]
        ])
        const period = periods.get(timeDimension)
        if (!period) throw new BusinessException('不支持的时间维度', BusinessStatus.PARAMS_ERROR.code)
        const scope = this.fillAnalyzeConditionByQuery(spaceUserAnalyzeDto)
        const result = await this.prismaService.$queryRaw<Array<{ period: string; count: bigint }>>`
            SELECT ${period} AS period, COUNT(*) AS count FROM picture
            WHERE isDelete = 0 AND userId = ${userId} ${scope}
            GROUP BY period ORDER BY period ASC
        `
        return result.map(item => ({
            period: item.period,
            count: Number(item.count)
        })) as SpaceUserAnalyzeModelVo[]
    }

    async getSpaceRankAnalyze(spaceRankAnalyzeDto: SpaceRankAnalyzeDto, user: LoginVoModel) {
        const { topN } = spaceRankAnalyzeDto
        if (user.userRole !== UserRole.ADMIN) {
            throw new BusinessException('无权查看空间排行', BusinessStatus.NOT_AUTH_ERROR.code)
        }
        try {
            const result = await this.prismaService.space.findMany({
                take: topN,
                orderBy: {
                    totalSize: 'desc'
                }
            })
            return result as SpaceRankAnalyzeModelVo[]
        } catch (error) {
            console.log(error)
            throw new BusinessException('获取空间排行失败', BusinessStatus.SYSTEM_ERROR.code)
        }
    }
}

import { CreateSpaceDto, DeleteSpaceDto, EditSpaceDto, QuerySpaceDto, UpdateSpaceDto } from './dto'
import { Injectable } from '@nestjs/common'
import { BusinessException } from '@shared/custom-exception'
import { BusinessStatus } from '@core/config'
import { getSpaceLevelEnumByValue, getSpaceTypeEnumByValue, SpaceLevelEnum, SpaceTypeEnum } from './enum'
import { Space } from './entities/space.entity'
import { PrismaService } from '@core/prisma/prisma.service'
import { type Request } from 'express'
import { UserRole } from '@identity/user/enum/user'
import { Prisma, type space as SpaceRecord } from '@prisma/client'
import { SpaceModelVo } from './vo'
import { LoginVoModel } from '@identity/user/vo'
import { SpaceRoleMap } from '@space/user/enum/space-role'
import { SpaceUserAuthManager } from '@identity/permission/SpaceUserAuthManager'
import { SpaceUserPermissionConstant } from '@identity/permission/SpaceUserPermissionConstant'

import { OssService } from '@infra/oss/oss.service'
import sharp = require('sharp')

type SpaceCover = Pick<SpaceRecord, 'coverPictureId' | 'coverImageUrl'>

@Injectable()
export class SpaceService {
    constructor(
        private readonly prismaService: PrismaService,
        private readonly spaceUserAuthManager: SpaceUserAuthManager,
        private readonly ossService: OssService
    ) {}

    // 空间管理员使用
    async updateSpace(updateSpaceDto: UpdateSpaceDto) {
        if (updateSpaceDto === null || updateSpaceDto.id === null) {
            throw new BusinessException(BusinessStatus.PARAMS_ERROR.message, BusinessStatus.PARAMS_ERROR.code)
        }
        const space = new Space()
        space.id = updateSpaceDto.id
        space.spaceName = updateSpaceDto.spaceName
        space.spaceLevel = updateSpaceDto.spaceLevel
        space.spaceType = updateSpaceDto.spaceType
        space.maxSize = updateSpaceDto.maxSize
        space.maxCount = updateSpaceDto.maxCount
        // 数据校验
        this.validateSpace(space, false)
        // 自动填充数据
        this.fillSpaceBySpaceLevel(space)

        // 判断数据是否存在
        const oldSpace = await this.prismaService.space.findUnique({ where: { id: updateSpaceDto.id } })
        if (!oldSpace) {
            throw new BusinessException('该空间不存在', BusinessStatus.PARAMS_ERROR.code)
        }
        // 更新数据
        const result = await this.prismaService.space.update({
            where: { id: updateSpaceDto.id },
            data: {
                spaceName: space.spaceName,
                spaceLevel: space.spaceLevel,
                maxSize: space.maxSize,
                maxCount: space.maxCount
            }
        })
        if (!result) {
            throw new BusinessException('更新空间失败', BusinessStatus.OPERATION_ERROR.code)
        }
        return true
    }

    // 创建空间
    async addSpace(createSpaceDto: CreateSpaceDto, req: Request) {
        const user = req.session.user
        const space = new Space()
        if (user === null || user === undefined) {
            throw new BusinessException('用户未登录', BusinessStatus.PARAMS_ERROR.code)
        }
        if (!createSpaceDto.spaceName) {
            space.spaceName = '默认空间'
        }
        if (!createSpaceDto.spaceLevel) {
            space.spaceLevel = SpaceLevelEnum.FREE
        }
        if (!createSpaceDto.spaceType) {
            space.spaceType = SpaceTypeEnum.PRIVATE
        }
        Object.assign(space, createSpaceDto)
        this.fillSpaceBySpaceLevel(space)
        this.validateSpace(space, true)
        space.userId = user.id
        // 权限校验
        if (SpaceLevelEnum.FREE !== space.spaceLevel && user.userRole !== UserRole.ADMIN) {
            throw new BusinessException('无权限创建指定级别的空间', BusinessStatus.NOT_AUTH_ERROR.code)
        }
        // 针对用户进行加锁
        const lock = await this.prismaService.$transaction(async prisma => {
            // 查询用户是否已创建过空间
            const existSpace = await prisma.space.findFirst({
                where: {
                    userId: user.id as string,
                    spaceType: space.spaceType
                }
            })
            if (existSpace) {
                throw new BusinessException(
                    '每个用户只能创建一个私人空间,一个团队空间',
                    BusinessStatus.PARAMS_ERROR.code
                )
            }
            // 创建空间
            const result = await prisma.space.create({
                data: space
            })
            if (!result) {
                throw new BusinessException('创建空间失败', BusinessStatus.OPERATION_ERROR.code)
            }
            // 如果是团队空间,关联新增团队成员记录
            if (SpaceTypeEnum.TEAM === createSpaceDto.spaceType) {
                const spaceUser = await prisma.space_user.create({
                    data: {
                        spaceId: result.id,
                        userId: user.id,
                        spaceRole: SpaceRoleMap.admin.value
                    }
                })
                if (!spaceUser) {
                    throw new BusinessException('创建空间成员失败', BusinessStatus.OPERATION_ERROR.code)
                }
            }
            return result.id
        })
        if (lock === null || lock === undefined) {
            throw new BusinessException('创建空间失败', BusinessStatus.OPERATION_ERROR.code)
        }
        return lock
    }

    async getById(id: string) {
        const result = await this.prismaService.space.findUnique({
            where: {
                id
            }
        })
        if (!result) {
            throw new BusinessException('空间不存在', BusinessStatus.PARAMS_ERROR.code)
        }
        return result
    }

    async getByIds(ids: string[], includeCovers = false) {
        const result = await this.prismaService.space.findMany({
            where: {
                id: {
                    in: ids
                }
            }
        })
        const covers = includeCovers ? await this.getListCoverUrls(result) : new Map<string, string>()
        return result.map(
            item =>
                ({
                    id: item.id,
                    spaceName: item.spaceName,
                    coverUrl: covers.get(item.id),
                    spaceLevel: item.spaceLevel,
                    maxSize: item.maxSize,
                    maxCount: item.maxCount,
                    totalSize: item.totalSize,
                    totalCount: item.totalCount,
                    spaceType: item.spaceType,
                    userId: item.userId,
                    createTime: item.createTime,
                    editTime: item.editTime,
                    updateTime: item.updateTime
                }) as SpaceModelVo
        )
    }

    async deleteSpace(deleteSpaceDto: DeleteSpaceDto, req: Request) {
        const { id } = deleteSpaceDto
        const res = await this.prismaService.space_user.findFirst({
            where: {
                spaceId: id
            },
            select: {
                userId: true
            }
        })
        const user = req.session.user
        if (!id) {
            throw new BusinessException('空间ID不能为空', BusinessStatus.PARAMS_ERROR.code)
        }
        if (user.userRole !== UserRole.ADMIN && res.userId !== user.id) {
            throw new BusinessException('无权限删除空间', BusinessStatus.NOT_AUTH_ERROR.code)
        }
        const space = await this.getById(id)
        this.validateSpace(space, false)
        const result = await this.prismaService.$transaction(async prisma => {
            const deletedSpace = await prisma.space.delete({
                where: {
                    id
                }
            })
            // 删除空间下的所有图片
            await prisma.picture.deleteMany({
                where: {
                    spaceId: id
                }
            })
            return deletedSpace
        })
        if (!result) {
            throw new BusinessException('删除空间失败', BusinessStatus.OPERATION_ERROR.code)
        }
        if (result.coverImageUrl) await this.ossService.discardImages([result.coverImageUrl])
        return true
    }

    async getSpaceByPage(query: QuerySpaceDto, viewerId: string) {
        const { current, pageSize, spaceName, spaceLevel, userId, id, spaceType } = query
        const where: Prisma.spaceWhereInput = {}
        if (spaceName) {
            where.spaceName = {
                contains: spaceName
            }
        }
        if (spaceLevel) {
            where.spaceLevel = spaceLevel
        }
        if (userId) {
            where.userId = userId
        }
        if (spaceType) {
            where.spaceType = spaceType
        }
        if (id) {
            where.id = id
        }
        const [data, total] = await Promise.all([
            this.prismaService.space.findMany({
                where,
                skip: (Number(current) - 1) * Number(pageSize),
                take: Number(pageSize)
            }),
            this.prismaService.space.count({
                where
            })
        ])
        const covers = await this.getListCoverUrls(data.filter(item => item.userId === viewerId))
        const result: SpaceModelVo[] = await Promise.all(
            data.map(async item => {
                const user = await this.prismaService.user.findUnique({
                    where: { id: item.userId }
                })
                return {
                    id: item.id,
                    spaceName: item.spaceName,
                    coverUrl: covers.get(item.id),
                    spaceLevel: item.spaceLevel,
                    maxSize: item.maxSize,
                    maxCount: item.maxCount,
                    totalSize: item.totalSize,
                    totalCount: item.totalCount,
                    spaceType: item.spaceType,
                    userId: item.userId,
                    createTime: item.createTime,
                    editTime: item.editTime,
                    updateTime: item.updateTime,
                    user: {
                        id: user?.id,
                        userName: user?.userName,
                        userAvatar: user?.userAvatar,
                        userProfile: user?.userProfile,
                        userRole: user?.userRole,
                        createTime: user?.createTime.toISOString(),
                        userAccount: user?.userAccount
                    }
                }
            })
        )
        return {
            list: result,
            total
        }
    }

    // 空间创建人使用
    async editSpace(editSpaceDto: EditSpaceDto, req: Request) {
        const { id, spaceName } = editSpaceDto
        const user = req.session.user
        if (!id) {
            throw new BusinessException('空间ID不能为空', BusinessStatus.PARAMS_ERROR.code)
        }
        const space = await this.getById(id)
        await this.checkSpaceEditAuth(space, user)
        this.validateSpace(space, false)
        const result = await this.prismaService.space.update({
            where: {
                id
            },
            data: {
                spaceName
            }
        })
        if (!result) {
            throw new BusinessException('编辑空间失败', BusinessStatus.OPERATION_ERROR.code)
        }
        return true
    }
    async getSpaceVoById(id: string, req: Request) {
        const user = req.session.user
        const space = await this.getById(id)
        if (space === null) {
            throw new BusinessException('空间不存在', BusinessStatus.PARAMS_ERROR.code)
        }
        const spaceVo = new SpaceModelVo()
        const permissionList = await this.checkSpaceAuth(space, user)
        const { coverPictureId, coverImageUrl, ...fields } = space
        Object.assign(spaceVo, fields)
        const covers = await this.getCoverUrls([{ id, coverPictureId, coverImageUrl }])
        spaceVo.coverUrl = covers.get(id) ?? null
        spaceVo.canManageCover = this.canEditSpace(space, user, permissionList)
        spaceVo.permissions = permissionList
        return spaceVo
    }

    async setCoverPicture(id: string, pictureId: string | null, user: LoginVoModel) {
        const space = await this.getCoverManageableSpace(id, user)
        const picture =
            pictureId === null
                ? null
                : await this.prismaService.picture.findFirst({
                      where: { id: pictureId, spaceId: id, isDelete: 0 },
                      select: { url: true, thumbnailUrl: true }
                  })
        if (pictureId !== null && !picture) {
            throw new BusinessException('请选择该空间中的照片', BusinessStatus.PARAMS_ERROR.code)
        }
        await this.replaceCover(space, { coverPictureId: pictureId, coverImageUrl: null })
        return { coverUrl: picture?.thumbnailUrl || picture?.url || null }
    }

    async uploadCover(id: string, file: Express.Multer.File, user: LoginVoModel) {
        const space = await this.getCoverManageableSpace(id, user)
        if (!file?.buffer?.length) {
            throw new BusinessException('请选择一张封面图片', BusinessStatus.PARAMS_ERROR.code)
        }

        let image: Buffer
        try {
            const source = sharp(file.buffer, { limitInputPixels: 50_000_000 })
            const { format } = await source.metadata()
            if (!['jpeg', 'png', 'webp'].includes(format)) throw new Error('Unsupported image format')
            image = await source
                .rotate()
                .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
                .webp()
                .toBuffer()
        } catch {
            throw new BusinessException('封面须为可读取的 JPG、PNG 或 WebP 图片', BusinessStatus.PARAMS_ERROR.code)
        }

        const coverUrl = await this.ossService.uploadSpaceCover(image)
        try {
            await this.replaceCover(space, { coverPictureId: null, coverImageUrl: coverUrl })
        } catch (error) {
            if (error instanceof BusinessException) await this.ossService.discardImages([coverUrl])
            throw error
        }
        return { coverUrl }
    }

    private async getCoverManageableSpace(id: string, user: LoginVoModel) {
        const space = await this.getById(id)
        const permissions = await this.checkSpaceAuth(space, user)
        if (!this.canEditSpace(space, user, permissions)) {
            throw new BusinessException('无权限更换空间封面', BusinessStatus.NOT_AUTH_ERROR.code)
        }
        return space
    }

    private async replaceCover(space: SpaceRecord, cover: SpaceCover) {
        if (space.coverPictureId === cover.coverPictureId && space.coverImageUrl === cover.coverImageUrl) return

        const { count } = await this.prismaService.space.updateMany({
            where: { id: space.id, coverPictureId: space.coverPictureId, coverImageUrl: space.coverImageUrl },
            data: cover
        })
        if (!count) {
            throw new BusinessException('空间封面已变更，请返回空间后重试', BusinessStatus.OPERATION_ERROR.code)
        }
        if (space.coverImageUrl && space.coverImageUrl !== cover.coverImageUrl) {
            await this.ossService.discardImages([space.coverImageUrl])
        }
    }

    private async getListCoverUrls(spaces: SpaceRecord[]) {
        const covers = await this.getCoverUrls(spaces)
        const missing = spaces.filter(space => space.totalCount > 0 && !covers.has(space.id))
        if (!missing.length) return covers

        const rows = await this.prismaService.$queryRaw<{ id: string; coverUrl: string | null }[]>`
            SELECT s.id, (
                SELECT COALESCE(NULLIF(p.thumbnailUrl, ''), p.url)
                FROM picture p
                WHERE p.spaceId = s.id AND p.isDelete = 0
                ORDER BY p.createTime DESC, p.id DESC
                LIMIT 1
            ) AS coverUrl
            FROM space s
            WHERE s.isDelete = 0 AND s.id IN (${Prisma.join(missing.map(space => space.id))})
        `
        for (const row of rows) {
            if (row.coverUrl) covers.set(row.id, row.coverUrl)
        }
        return covers
    }

    private async getCoverUrls(spaces: (SpaceCover & { id: string })[]) {
        const covers = new Map<string, string>()
        const pictureIds: string[] = []
        for (const space of spaces) {
            if (space.coverImageUrl) covers.set(space.id, space.coverImageUrl)
            else if (space.coverPictureId) pictureIds.push(space.coverPictureId)
        }
        if (!pictureIds.length) return covers

        const pictures = await this.prismaService.picture.findMany({
            where: { id: { in: pictureIds }, isDelete: 0 },
            select: { id: true, spaceId: true, thumbnailUrl: true, url: true }
        })
        const byId = new Map(pictures.map(picture => [picture.id, picture]))
        for (const space of spaces) {
            const picture = byId.get(space.coverPictureId)
            if (picture?.spaceId === space.id && !covers.has(space.id)) {
                covers.set(space.id, picture.thumbnailUrl || picture.url)
            }
        }
        return covers
    }

    validateSpace(space: Space, add: boolean) {
        if (space === null) {
            throw new BusinessException(BusinessStatus.PARAMS_ERROR.message, BusinessStatus.PARAMS_ERROR.code)
        }
        const spaceName = space.spaceName
        const spaceLevel = space.spaceLevel
        const spaceLevelEnum = getSpaceLevelEnumByValue(space.spaceLevel)
        const spaceTypeEnum = getSpaceTypeEnumByValue(space.spaceType)
        // 创建空间
        if (add) {
            if (!spaceName) {
                throw new BusinessException('空间名称不能为空', BusinessStatus.PARAMS_ERROR.code)
            }
            if (spaceLevel === null) {
                throw new BusinessException('空间等级不能为空', BusinessStatus.PARAMS_ERROR.code)
            }
            if (space.spaceType === null || space.spaceType === undefined) {
                throw new BusinessException('空间类型不能为空', BusinessStatus.PARAMS_ERROR.code)
            }
        }
        // 修改空间
        if (spaceLevel !== null && spaceLevelEnum === null) {
            throw new BusinessException('空间等级不存在', BusinessStatus.PARAMS_ERROR.code)
        }
        if (spaceName !== null && spaceName !== undefined && spaceName.length > 30) {
            throw new BusinessException('空间名称不能超过30个字符', BusinessStatus.PARAMS_ERROR.code)
        }
        if (space.spaceType !== null && spaceTypeEnum === null) {
            throw new BusinessException('空间类型不存在', BusinessStatus.PARAMS_ERROR.code)
        }
    }

    fillSpaceBySpaceLevel(space: Space) {
        const spaceLevelEnum = getSpaceLevelEnumByValue(space.spaceLevel)
        if (spaceLevelEnum !== null) {
            const maxSize = spaceLevelEnum.maxSize
            const maxCount = spaceLevelEnum.maxCount
            if (space.maxSize === null || space.maxSize === undefined) {
                space.maxSize = maxSize
            }
            if (space.maxCount === null || space.maxCount === undefined) {
                space.maxCount = maxCount
            }
        }
    }

    async checkSpaceAuth(space: Space, user: LoginVoModel) {
        return this.checkSpacePermission(space, user, SpaceUserPermissionConstant.SPACE_VIEW, '无权访问空间')
    }

    async checkSpacePermission(space: Space, user: LoginVoModel, needPermission: string, errorMessage = '无权限') {
        const permissionList = await this.spaceUserAuthManager.getPermissionList(space, user)
        if (!permissionList.includes(needPermission)) {
            throw new BusinessException(errorMessage, BusinessStatus.NOT_AUTH_ERROR.code)
        }
        return permissionList
    }

    private canEditSpace(space: Space, user: LoginVoModel, permissions: string[]) {
        return (
            user.userRole === UserRole.ADMIN ||
            space.userId === user.id ||
            permissions.includes(SpaceUserPermissionConstant.SPACE_USER_MANAGE)
        )
    }

    private async checkSpaceEditAuth(space: Space, user: LoginVoModel) {
        if (user.userRole === UserRole.ADMIN || space.userId === user.id) {
            return
        }
        const permissionList = await this.spaceUserAuthManager.getPermissionList(space, user)
        if (!this.canEditSpace(space, user, permissionList)) {
            throw new BusinessException('无权限编辑空间', BusinessStatus.NOT_AUTH_ERROR.code)
        }
    }
}

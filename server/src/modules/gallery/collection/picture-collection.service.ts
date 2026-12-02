import { Injectable } from '@nestjs/common'
import { CreatePictureCollectionDto } from './dto/create-picture-collection.dto'
import type { Request } from 'express'
import { ResponseService } from '@core/response/response.service'
import { PrismaService } from '@core/prisma/prisma.service'
import { BusinessException } from '@shared/custom-exception'
import { BusinessStatus } from '@core/config'
import { UserActionStatus } from '@prisma/client'

@Injectable()
export class PictureCollectionService {
    constructor(
        private readonly response: ResponseService,
        private readonly prisma: PrismaService
    ) {}

    async favoritePictureCollection(createPictureCollectionDto: CreatePictureCollectionDto, req: Request) {
        const user = req.session.user
        if (!user) {
            throw new BusinessException('用户未登录', BusinessStatus.PARAMS_ERROR.code)
        }

        const { pictureId, status } = createPictureCollectionDto
        const userId = user.id
        const now = new Date()
        const willActive = status === UserActionStatus.ACTIVE

        await this.prisma.$transaction(async tx => {
            // Serialize changes to the same picture before reading its interaction state.
            const [picture] = await tx.$queryRaw<Array<{ collectionNumber: number | null }>>`
                SELECT collectionNumber FROM picture WHERE id = ${pictureId} AND isDelete = 0 FOR UPDATE
            `
            if (!picture && !willActive) return
            if (!picture) throw new BusinessException('图片不存在', BusinessStatus.OPERATION_ERROR.code)
            const existing = await tx.picture_favorite.findFirst({
                where: { pictureId, userId, isDelete: { in: [0, 1] } }
            })
            const wasActive = existing?.status === UserActionStatus.ACTIVE && existing.isDelete === 0
            if (wasActive === willActive) return
            const state = { status, isDelete: willActive ? 0 : 1, updateTime: now }
            await tx.picture_favorite.upsert({
                where: { pictureId_userId: { pictureId, userId } },
                create: { pictureId, userId, ...state },
                update: state
            })
            const count =
                picture.collectionNumber === null
                    ? await tx.picture_favorite.count({
                          where: { pictureId, status: UserActionStatus.ACTIVE, isDelete: 0 }
                      })
                    : picture.collectionNumber + (willActive ? 1 : -1)
            await tx.picture.update({ where: { id: pictureId }, data: { collectionNumber: count } })
        })

        return this.response.success(willActive, willActive ? '收藏成功' : '取消收藏成功')
    }
}

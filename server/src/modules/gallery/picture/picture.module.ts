import { Module } from '@nestjs/common'
import { PictureService } from './picture.service'
import { PictureController } from './picture.controller'
import { ExtractModule } from '@tools/extract/extract.module'
import { SpaceModule } from '@space/core/space.module'
import { PermissionModule } from '@identity/permission/permission.module'
import { AiModule } from '@infra/ai/ai.module'
import { TagModule } from '@gallery/tag/tag.module'
import { TagController } from '@gallery/tag/tag.controller'
import { MessageModule } from '@tools/message/message.module'
import { PointsModule } from '@identity/points/points.module'

@Module({
    controllers: [PictureController, TagController],
    providers: [PictureService],
    imports: [ExtractModule, SpaceModule, PermissionModule, AiModule, TagModule, MessageModule, PointsModule],
    exports: [PictureService]
})
export class PictureModule {}

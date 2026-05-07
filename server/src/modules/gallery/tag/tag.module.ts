import { Module } from '@nestjs/common'
import { TagService } from './tag.service'
import { TagController } from './tag.controller'
import { AiModule } from '@infra/ai/ai.module'
import { PointsModule } from '@identity/points/points.module'

@Module({
    controllers: [TagController],
    providers: [TagService],
    exports: [TagService],
    imports: [AiModule, PointsModule]
})
export class TagModule {}

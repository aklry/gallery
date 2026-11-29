import { Module } from '@nestjs/common'
import { TagService } from './tag.service'
import { AiModule } from '@infra/ai/ai.module'

@Module({
    providers: [TagService],
    exports: [TagService],
    imports: [AiModule]
})
export class TagModule {}

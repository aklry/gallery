import { Module } from '@nestjs/common'
import { MessageModule } from '@tools/message/message.module'
import { PictureCommentController } from './picture-comment.controller'
import { PictureCommentService } from './picture-comment.service'

@Module({
    imports: [MessageModule],
    controllers: [PictureCommentController],
    providers: [PictureCommentService]
})
export class PictureCommentModule {}

import { Module } from '@nestjs/common'
import { UserService } from './user.service'
import { UserController } from './user.controller'
import { PermissionModule } from '@identity/permission/permission.module'
import { EmailModule } from '@infra/email/email.module'
import { WechatMiniProgramService } from './wechat-mini-program.service'
@Module({
    controllers: [UserController],
    providers: [UserService, WechatMiniProgramService],
    exports: [UserService],
    imports: [PermissionModule, EmailModule]
})
export class UserModule {}

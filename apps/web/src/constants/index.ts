export enum ReviewStatus {
    REVIEWING = 0,
    PASS = 1,
    REJECT = 2
}

export const ReviewMessage = {
    [ReviewStatus.REVIEWING]: '审核中',
    [ReviewStatus.PASS]: '审核通过',
    [ReviewStatus.REJECT]: '审核不通过'
}

export enum UserRole {
    ADMIN = 'admin',
    USER = 'user'
}

export enum MessageStatus {
    UNREAD = 'UNREAD',
    READ = 'READ'
}

export enum MessageType {
    PICTURE_REVIEW = 'PICTURE_REVIEW',
    SPACE_JOIN_SUCCESS = 'SPACE_JOIN_SUCCESS',
    SPACE_NEW_MEMBER = 'SPACE_NEW_MEMBER'
}

export const MessageTypeTextMap: Record<MessageType, string> = {
    [MessageType.PICTURE_REVIEW]: '图片审核',
    [MessageType.SPACE_JOIN_SUCCESS]: '加入成功',
    [MessageType.SPACE_NEW_MEMBER]: '新成员加入'
}

export enum SpaceLevelEnum {
    FREE = 0,
    BASIC = 1,
    PREMIUM = 2
}

export const SpaceLevelMap = {
    [SpaceLevelEnum.FREE]: {
        text: '免费版',
        color: '#2db7f5'
    },
    [SpaceLevelEnum.BASIC]: {
        text: '基础版',
        color: '#87d068'
    },
    [SpaceLevelEnum.PREMIUM]: {
        text: '高级版',
        color: '#f50'
    }
}

export const SpaceLevelOptions = Object.values(SpaceLevelEnum)
    .splice(3)
    .map(level => ({
        label: SpaceLevelMap[level as keyof typeof SpaceLevelMap].text,
        value: level
    }))

export enum SpaceTypeEnum {
    PRIVATE = 0,
    TEAM = 1
}

export const SpaceTypeMap = {
    [SpaceTypeEnum.PRIVATE]: {
        text: '私有空间',
        color: '#87d068'
    },
    [SpaceTypeEnum.TEAM]: {
        text: '团队空间',
        color: '#108ee9'
    }
}

export const SpaceTypeOptions = Object.values(SpaceTypeEnum)
    .splice(2)
    .map(type => ({
        label: SpaceTypeMap[type as keyof typeof SpaceTypeMap].text,
        value: type
    }))

export interface PageRequest {
    current: string
    pageSize: string
    sortField?: string
    sortOrder?: string
}

export interface PageResult<T> {
    list: T[]
    total: number
}

export type MessageStatus = 'UNREAD' | 'READ'

export type MessageType =
    | 'PICTURE_REVIEW'
    | 'PICTURE_COMMENT'
    | 'PICTURE_COMMENT_REPLY'
    | 'SPACE_JOIN_SUCCESS'
    | 'SPACE_NEW_MEMBER'

export interface MessageItem {
    id: string
    title: string
    content: string
    hasRead: MessageStatus
    userId: string
    createTime: string
    messageType: MessageType
    result?: number
    bizId?: string
    actionUrl?: string
    extra?: string
}

export interface PictureItem {
    id: string
    url: string
    introduction: string
    category: string
    tags: string[]
    format: string
    color: string
    fileSize: number | string
    width: number
    height: number
    filename: string
    picScale: number
    thumbnailUrl?: string
    collectionNumber?: number
    downloadNumber?: number
    viewNumber?: number
    likeNumber?: number
    userId?: string
    spaceId?: string | null
    createTime?: string
    editTime?: string
    reviewStatus?: number
    reviewTime?: string
    reviewMessage?: string
}

export interface PictureDetail extends PictureItem {
    name?: string
    picWidth?: number
    picHeight?: number
    picFormat?: string
    picSize?: number | string
    picColor?: string
    isLike?: boolean
    isCollect?: boolean
    user?: UserInfo
    createTime?: string
    editTime?: string
}

export interface QueryPictureParams extends PageRequest {
    id?: string
    name?: string
    introduction?: string
    category?: string
    tags?: string[]
    searchText?: string
    userId?: string
    spaceId?: string
    reviewStatus?: number
    nullSpaceId?: boolean
    queryMyLike?: boolean
    queryMyCollection?: boolean
}

export interface RecommendationPage extends PageResult<PictureItem> {
    feedId?: string
    nextCursor?: number | null
    expired?: boolean
}

export interface RecommendPictureParams extends PageRequest {
    feedId?: string
    cursor?: number
    scene?: string
}

export interface TagCategoryResult {
    tagList: string[]
    categoryList: string[]
}

export interface UploadPictureResult {
    id: string
    url: string
    picScale: number
    format: string
    color: string
    fileSize: number | string
    width: number
    height: number
    filename: string
    thumbnailUrl: string
    spaceId?: string | null
}

export interface EditPictureParams {
    id: string
    name: string
    introduction: string
    category: string
    tags: string[]
    url?: string
    thumbnailUrl?: string
}

export interface UserInfo {
    id: string
    userAccount: string
    userName?: string
    userAvatar?: string
    userProfile?: string
    userRole?: string
    userEmail?: string
}

export interface LoginParams {
    userAccount: string
    userPassword: string
}

export interface WechatLoginParams {
    code: string
    userName?: string
    userAvatar?: string
}

export interface RegisterParams {
    userAccount: string
    userPassword: string
    checkPassword: string
}

export interface EditUserParams {
    id: string
    userName?: string
    userAvatar?: string
    userProfile?: string
    userPassword?: string
}

export interface UploadAvatarResult {
    url: string
}

export type UserActionStatus = 'ACTIVE' | 'CANCELLED'

export interface PictureActionParams {
    pictureId: string
    userId?: string
    status: UserActionStatus
}

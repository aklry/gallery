export const shouldWarmupLoginUser = (loginUser?: Pick<API.LoginVoModel, 'id'> | null) => {
    return !loginUser?.id
}

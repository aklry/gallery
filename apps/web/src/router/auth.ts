import { AppRoutePath } from './paths'

export const buildLoginRedirectPath = (redirect: string) => {
    return `${AppRoutePath.Login}?redirect=${encodeURIComponent(redirect)}`
}

export const buildCurrentLocationRedirect = (locationLike: Pick<Location, 'pathname' | 'search' | 'hash'>) => {
    return `${locationLike.pathname}${locationLike.search}${locationLike.hash}`
}

export const isLoginPath = (path: string) => path === AppRoutePath.Login

export const shouldTriggerUnauthorizedRedirect = (responseURL = '', currentPathname = '') => {
    return !responseURL.includes('user/get/login') && !isLoginPath(currentPathname)
}

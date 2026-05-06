export const DEFAULT_API_BASE_URL = 'http://localhost:3000'

export const API_BASE_URL = import.meta.env.VITE_APP_BASE_URL || DEFAULT_API_BASE_URL

export const API_SUCCESS_CODE = 1
export const API_NOT_LOGIN_CODE = 40100
export const API_NOT_AUTH_CODE = 40101

export const AUTH_EXPIRED_EVENT = 'auth:expired'
export const MESSAGE_CHANGED_EVENT = 'message:changed'

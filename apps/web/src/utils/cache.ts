export enum CacheType {
    Local,
    Session
}

export class Cache {
    private storage: Storage

    constructor(type: CacheType) {
        this.storage = type === CacheType.Local ? localStorage : sessionStorage
    }

    getCache<T = unknown>(key: string): T | undefined {
        try {
            const value = this.storage.getItem(key)
            if (!value) {
                return undefined
            }
            return JSON.parse(value) as T
        } catch {
            this.storage.removeItem(key)
            return undefined
        }
    }

    setCache(key: string, value: any) {
        if (value) {
            this.storage.setItem(key, JSON.stringify(value))
        }
    }

    deleteCache(key: string) {
        this.storage.removeItem(key)
    }

    clearCache() {
        this.storage.clear()
    }
}

const localCache = new Cache(CacheType.Local)
const sessionCache = new Cache(CacheType.Session)

export { localCache, sessionCache }

export const isAllowedNavigation = (target: string, appOrigin: string) => {
    try {
        return new URL(target).origin === new URL(appOrigin).origin
    } catch {
        return false
    }
}

export const isAllowedDownloadUrl = (target: string, hosts: ReadonlySet<string>) => {
    try {
        const url = new URL(target)
        return url.protocol === 'https:' && hosts.has(url.hostname)
    } catch {
        return false
    }
}

export const parseAllowedHosts = (value = '') =>
    new Set(
        value
            .split(',')
            .map(host => host.trim().toLowerCase())
            .filter(host => /^[a-z0-9.-]+$/.test(host) && !host.includes('..') && !/^\d+(\.\d+){3}$/.test(host))
    )

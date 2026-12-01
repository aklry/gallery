-- Seven complete 24-hour attribution windows. Each action belongs to the last exposure
-- for that user and picture. Guest conversions cannot be attributed across sign-in.
-- Favorites count the latest active favorite. Downloads count individual records.
SELECT strategy, audience, COUNT(*) AS exposures,
       CASE WHEN audience <> 'guest' THEN ROUND(1000 * SUM(favorites) / COUNT(*), 2) END AS favorites_per_1000,
       CASE WHEN audience <> 'guest' THEN ROUND(1000 * SUM(downloads) / COUNT(*), 2) END AS downloads_per_1000
FROM (
    SELECT visits.strategy, visits.audience,
           (SELECT COUNT(*) FROM picture_favorite f
            WHERE f.userId = visits.userId AND f.pictureId = visits.pictureId
              AND f.status = 'ACTIVE' AND f.isDelete = 0
              AND f.updateTime >= visits.startAt AND f.updateTime < visits.endAt) AS favorites,
           (SELECT COUNT(*) FROM picture_download d
            WHERE d.userId = visits.userId AND d.pictureId = visits.pictureId AND d.isDelete = 0
              AND d.createTime >= visits.startAt AND d.createTime < visits.endAt) AS downloads
    FROM (
        SELECT e.userId, e.pictureId, e.strategy, e.createTime AS startAt,
               CASE WHEN e.userId IS NULL THEN 'guest'
                    WHEN e.createTime < u.createTime + INTERVAL 7 DAY THEN 'new-account'
                    ELSE e.cohort END AS audience,
               COALESCE((
                   SELECT MIN(later.createTime) FROM recommendation_exposure later
                   WHERE later.userId = e.userId AND later.pictureId = e.pictureId
                     AND (later.createTime > e.createTime OR (later.createTime = e.createTime AND later.feedId > e.feedId))
                     AND later.createTime < e.createTime + INTERVAL 1 DAY
               ), e.createTime + INTERVAL 1 DAY) AS endAt
        FROM recommendation_exposure e
        LEFT JOIN user u ON u.id = e.userId
        WHERE e.createTime >= UTC_TIMESTAMP() - INTERVAL 8 DAY
          AND e.createTime < UTC_TIMESTAMP() - INTERVAL 1 DAY
    ) visits
) attributed
GROUP BY strategy, audience;

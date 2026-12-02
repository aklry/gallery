-- Run during deployment before enabling the new gallery writers.
UPDATE space s
LEFT JOIN (
    SELECT spaceId, COUNT(*) AS pictureCount, SUM(picSize) AS pictureBytes
    FROM picture
    WHERE isDelete = 0 AND spaceId IS NOT NULL
    GROUP BY spaceId
) p ON p.spaceId = s.id
SET s.totalCount = COALESCE(p.pictureCount, 0),
    s.totalSize = COALESCE(p.pictureBytes, 0)
WHERE s.isDelete = 0
  AND (NOT (s.totalCount <=> COALESCE(p.pictureCount, 0))
    OR NOT (s.totalSize <=> COALESCE(p.pictureBytes, 0)));

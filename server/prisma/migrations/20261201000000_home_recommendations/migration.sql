CREATE INDEX idx_favorite_recent ON picture_favorite(updateTime);
CREATE INDEX idx_download_recent ON picture_download(createTime);
CREATE TABLE recommendation_exposure (
    feedId CHAR(36) NOT NULL,
    pictureId VARCHAR(256) NOT NULL,
    userId VARCHAR(256) NULL,
    cohort VARCHAR(16) NOT NULL,
    strategy VARCHAR(32) NOT NULL,
    createTime DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (feedId, pictureId),
    INDEX recommendation_exposure_createTime_strategy_cohort_idx (createTime, strategy, cohort),
    INDEX recommendation_exposure_userId_pictureId_createTime_idx (userId, pictureId, createTime)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AlterTable User
ALTER TABLE `User`
    ADD COLUMN `lastLoginAt` DATETIME(3) NULL;

-- AlterTable LoanRequest
ALTER TABLE `LoanRequest`
    ADD COLUMN `finalizedAt` DATETIME(3) NULL,
    ADD COLUMN `dueDate` DATETIME(3) NULL,
    ADD COLUMN `repaidAt` DATETIME(3) NULL,
    ADD COLUMN `defaultedAt` DATETIME(3) NULL,
    ADD COLUMN `cancelledAt` DATETIME(3) NULL;

CREATE INDEX `LoanRequest_borrowerId_status_idx` ON `LoanRequest`(`borrowerId`, `status`);

-- AlterTable Negotiation
ALTER TABLE `Negotiation`
    ADD COLUMN `status` ENUM('PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
    ADD COLUMN `respondedAt` DATETIME(3) NULL;

CREATE INDEX `Negotiation_loanRequestId_idx` ON `Negotiation`(`loanRequestId`);

-- CreateTable WalletTransaction
CREATE TABLE `WalletTransaction` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `loanRequestId` VARCHAR(191) NULL,
    `type` ENUM('DEPOSIT', 'WITHDRAWAL', 'DISBURSEMENT', 'REPAYMENT') NOT NULL,
    `amount` DOUBLE NOT NULL,
    `balanceBefore` DOUBLE NOT NULL,
    `balanceAfter` DOUBLE NOT NULL,
    `note` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `WalletTransaction_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable UserBehaviorEvent
CREATE TABLE `UserBehaviorEvent` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `eventType` VARCHAR(191) NOT NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `UserBehaviorEvent_userId_eventType_createdAt_idx`(`userId`, `eventType`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable CreditScore
CREATE TABLE `CreditScore` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `score` INTEGER NOT NULL,
    `defaultProbability` DOUBLE NOT NULL,
    `riskTier` VARCHAR(191) NOT NULL,
    `confidence` VARCHAR(191) NOT NULL,
    `topFactors` JSON NOT NULL,
    `featureSnapshot` JSON NOT NULL,
    `modelVersion` VARCHAR(191) NOT NULL DEFAULT 'lgbm-v1.0',
    `calculatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `CreditScore_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable CreditScoreHistory
CREATE TABLE `CreditScoreHistory` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `score` INTEGER NOT NULL,
    `defaultProbability` DOUBLE NOT NULL,
    `riskTier` VARCHAR(191) NOT NULL,
    `triggerEvent` VARCHAR(191) NOT NULL,
    `modelVersion` VARCHAR(191) NOT NULL DEFAULT 'lgbm-v1.0',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CreditScoreHistory_userId_createdAt_idx`(`userId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `WalletTransaction` ADD CONSTRAINT `WalletTransaction_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WalletTransaction` ADD CONSTRAINT `WalletTransaction_loanRequestId_fkey` FOREIGN KEY (`loanRequestId`) REFERENCES `LoanRequest`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UserBehaviorEvent` ADD CONSTRAINT `UserBehaviorEvent_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CreditScore` ADD CONSTRAINT `CreditScore_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CreditScoreHistory` ADD CONSTRAINT `CreditScoreHistory_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

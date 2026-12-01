-- CreateTable
CREATE TABLE `Category` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `imageUrl` TEXT NULL,
    `customMeasurements` BOOLEAN NOT NULL DEFAULT false,
    `measurementFields` JSON NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Category_name_key`(`name`),
    UNIQUE INDEX `Category_slug_key`(`slug`),
    INDEX `Category_active_idx`(`active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Product` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `sku` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `price` INTEGER NOT NULL,
    `compareAtPrice` INTEGER NULL,
    `priceUsdCents` INTEGER NULL,
    `compareAtPriceUsdCents` INTEGER NULL,
    `images` JSON NOT NULL,
    `colors` JSON NOT NULL,
    `sizes` JSON NOT NULL,
    `featured` BOOLEAN NOT NULL DEFAULT false,
    `isNew` BOOLEAN NOT NULL DEFAULT false,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `wholesaleEnabled` BOOLEAN NOT NULL DEFAULT false,
    `wholesaleMinimum` INTEGER NULL,
    `wholesalePrice` INTEGER NULL,
    `wholesalePriceUsdCents` INTEGER NULL,
    `customMeasurements` BOOLEAN NULL,
    `categoryId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Product_slug_key`(`slug`),
    UNIQUE INDEX `Product_sku_key`(`sku`),
    INDEX `Product_categoryId_active_idx`(`categoryId`, `active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StoreReel` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `mediaUrl` VARCHAR(191) NOT NULL,
    `cloudinaryPublicId` VARCHAR(191) NULL,
    `localFileName` VARCHAR(191) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `productId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `StoreReel_active_sortOrder_idx`(`active`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Variant` (
    `id` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `color` VARCHAR(191) NULL,
    `size` VARCHAR(191) NULL,
    `sku` VARCHAR(191) NOT NULL,
    `stock` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `Variant_sku_key`(`sku`),
    INDEX `Variant_productId_color_size_idx`(`productId`, `color`, `size`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Order` (
    `id` VARCHAR(191) NOT NULL,
    `number` VARCHAR(191) NOT NULL,
    `idempotencyKey` VARCHAR(191) NULL,
    `customerName` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `address` TEXT NOT NULL,
    `city` VARCHAR(191) NOT NULL,
    `country` VARCHAR(191) NOT NULL DEFAULT 'Pakistan',
    `orderType` VARCHAR(191) NOT NULL DEFAULT 'RETAIL',
    `orderCurrency` VARCHAR(191) NOT NULL DEFAULT 'PKR',
    `orderCurrencyRate` DECIMAL(10, 2) NOT NULL DEFAULT 280.00,
    `orderCurrencySubtotal` INTEGER NOT NULL DEFAULT 0,
    `orderCurrencyShipping` INTEGER NOT NULL DEFAULT 0,
    `orderCurrencyDiscount` INTEGER NOT NULL DEFAULT 0,
    `orderCurrencyTotal` INTEGER NOT NULL DEFAULT 0,
    `subtotal` INTEGER NOT NULL,
    `shipping` INTEGER NOT NULL,
    `discount` INTEGER NOT NULL DEFAULT 0,
    `total` INTEGER NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `paymentMethod` VARCHAR(191) NOT NULL DEFAULT 'COD',
    `paymentStatus` VARCHAR(191) NOT NULL DEFAULT 'UNPAID',
    `advanceAmount` INTEGER NULL,
    `paymentExpiresAt` DATETIME(3) NULL,
    `proofUploadTokenHash` VARCHAR(191) NULL,
    `bankNameSnapshot` VARCHAR(191) NULL,
    `bankAccountTitleSnapshot` VARCHAR(191) NULL,
    `bankIbanSnapshot` VARCHAR(191) NULL,
    `paidCurrency` VARCHAR(191) NULL,
    `paidAmountMinor` INTEGER NULL,
    `providerReference` VARCHAR(191) NULL,
    `stitchingStatus` VARCHAR(191) NOT NULL DEFAULT 'NOT_REQUIRED',
    `stitchingNotes` TEXT NULL,
    `returnStatus` VARCHAR(191) NOT NULL DEFAULT 'NONE',
    `returnNotes` TEXT NULL,
    `returnUpdatedAt` DATETIME(3) NULL,
    `whatsappNumber` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Order_number_key`(`number`),
    UNIQUE INDEX `Order_idempotencyKey_key`(`idempotencyKey`),
    UNIQUE INDEX `Order_proofUploadTokenHash_key`(`proofUploadTokenHash`),
    UNIQUE INDEX `Order_providerReference_key`(`providerReference`),
    INDEX `Order_createdAt_status_idx`(`createdAt`, `status`),
    INDEX `Order_customerId_createdAt_idx`(`customerId`, `createdAt`),
    INDEX `Order_country_city_orderCurrency_idx`(`country`, `city`, `orderCurrency`),
    INDEX `Order_paidCurrency_paymentStatus_idx`(`paidCurrency`, `paymentStatus`),
    INDEX `Order_paymentMethod_status_paymentExpiresAt_idx`(`paymentMethod`, `status`, `paymentExpiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BankTransferProof` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `transactionReference` VARCHAR(191) NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `fileBytes` LONGBLOB NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'SUBMITTED',
    `submittedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedAt` DATETIME(3) NULL,
    `reviewNote` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `BankTransferProof_orderId_key`(`orderId`),
    INDEX `BankTransferProof_status_submittedAt_idx`(`status`, `submittedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OrderItem` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `variantId` VARCHAR(191) NULL,
    `productName` VARCHAR(191) NOT NULL,
    `unitPrice` INTEGER NOT NULL,
    `quantity` INTEGER NOT NULL,
    `lineDiscount` INTEGER NOT NULL DEFAULT 0,
    `color` VARCHAR(191) NULL,
    `size` VARCHAR(191) NULL,
    `fitting` VARCHAR(191) NOT NULL DEFAULT 'STANDARD',
    `measurements` JSON NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Suspect` (
    `id` VARCHAR(191) NOT NULL,
    `sessionKey` VARCHAR(191) NOT NULL,
    `customerName` VARCHAR(191) NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `address` TEXT NULL,
    `city` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `emailConsent` BOOLEAN NOT NULL DEFAULT false,
    `whatsappConsent` BOOLEAN NOT NULL DEFAULT false,
    `purchaseType` VARCHAR(191) NOT NULL DEFAULT 'RETAIL',
    `items` JSON NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
    `lastStep` VARCHAR(191) NULL,
    `orderId` VARCHAR(191) NULL,
    `convertedAt` DATETIME(3) NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Suspect_sessionKey_key`(`sessionKey`),
    UNIQUE INDEX `Suspect_orderId_key`(`orderId`),
    INDEX `Suspect_status_updatedAt_idx`(`status`, `updatedAt`),
    INDEX `Suspect_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CanceledOrder` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `orderNumber` VARCHAR(191) NOT NULL,
    `customerName` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `total` INTEGER NOT NULL,
    `reason` TEXT NOT NULL,
    `canceledBy` VARCHAR(191) NOT NULL DEFAULT 'CUSTOMER',
    `followUpStatus` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `adminNotes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `CanceledOrder_orderId_key`(`orderId`),
    INDEX `CanceledOrder_followUpStatus_createdAt_idx`(`followUpStatus`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `NotificationLog` (
    `id` VARCHAR(191) NOT NULL,
    `kind` VARCHAR(191) NOT NULL,
    `channel` VARCHAR(191) NOT NULL,
    `referenceId` VARCHAR(191) NOT NULL,
    `recipient` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(191) NOT NULL,
    `error` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `NotificationLog_kind_createdAt_idx`(`kind`, `createdAt`),
    UNIQUE INDEX `NotificationLog_kind_channel_referenceId_key`(`kind`, `channel`, `referenceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Promotion` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `value` INTEGER NULL,
    `active` BOOLEAN NOT NULL DEFAULT false,
    `startsAt` DATETIME(3) NULL,
    `endsAt` DATETIME(3) NULL,
    `minimumOrder` INTEGER NULL,
    `maxUses` INTEGER NULL,
    `useCount` INTEGER NOT NULL DEFAULT 0,
    `config` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Promotion_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StoreSettings` (
    `id` VARCHAR(191) NOT NULL DEFAULT 'store',
    `deliveryFee` INTEGER NOT NULL DEFAULT 250,
    `deliveryFeeUsdCents` INTEGER NULL,
    `freeDeliveryThreshold` INTEGER NOT NULL DEFAULT 10000,
    `freeDeliveryThresholdUsdCents` INTEGER NULL,
    `internationalShippingEnabled` BOOLEAN NOT NULL DEFAULT false,
    `internationalDeliveryFeeUsdCents` INTEGER NULL,
    `internationalCountries` TEXT NOT NULL DEFAULT '',
    `internationalDeliveryDays` VARCHAR(191) NOT NULL DEFAULT '12–15 days',
    `codEnabled` BOOLEAN NOT NULL DEFAULT true,
    `bankTransferEnabled` BOOLEAN NOT NULL DEFAULT true,
    `bankName` VARCHAR(191) NOT NULL DEFAULT 'Faysal Bank',
    `bankAccountTitle` VARCHAR(191) NOT NULL DEFAULT 'Muhammad Anas',
    `bankIban` VARCHAR(191) NOT NULL DEFAULT 'PK49FAYS3504704000005507',
    `customStitchingEnabled` BOOLEAN NOT NULL DEFAULT true,
    `whatsappNumber` VARCHAR(191) NOT NULL DEFAULT '',
    `storeName` VARCHAR(191) NOT NULL DEFAULT 'AS Collection',
    `wholesalePrice` INTEGER NOT NULL DEFAULT 1000,
    `wholesaleMinimum` INTEGER NOT NULL DEFAULT 50,
    `wholesaleDeliveryFee` INTEGER NOT NULL DEFAULT 850,
    `wholesaleDescription` TEXT NOT NULL DEFAULT 'Made from high-quality Adamjee Parkhel Cotton for a soft and comfortable feel. The overall design stays consistent across colours; embroidered bunch designs vary by colour. Choose your preferred colour and size. Finished with attention to quality and detail.',
    `displayCurrency` VARCHAR(191) NOT NULL DEFAULT 'PKR',
    `usdToPkrRate` DECIMAL(10, 2) NOT NULL DEFAULT 280.00,
    `wholesaleUsdPriceCents` INTEGER NULL,
    `shippingPolicy` TEXT NOT NULL DEFAULT '',
    `returnsPolicy` TEXT NOT NULL DEFAULT '',
    `privacyPolicy` TEXT NOT NULL DEFAULT '',
    `termsPolicy` TEXT NOT NULL DEFAULT '',
    `confirmationDelayHours` INTEGER NOT NULL DEFAULT 2,
    `feedbackAfterMonths` INTEGER NOT NULL DEFAULT 6,
    `feedbackMessage` TEXT NOT NULL DEFAULT 'Assalam o Alaikum {name}! It has been a while since your last order from {store}. We would love your feedback on our products and service. Please reply to this message and share your thoughts.',
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AdminUser` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `AdminUser_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Customer` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NULL,
    `address` TEXT NULL,
    `city` VARCHAR(191) NULL,
    `country` VARCHAR(191) NULL,
    `passwordHash` VARCHAR(191) NOT NULL,
    `passwordVersion` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Customer_email_key`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CustomerPasswordResetToken` (
    `id` VARCHAR(191) NOT NULL,
    `customerId` VARCHAR(191) NOT NULL,
    `tokenHash` VARCHAR(191) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `CustomerPasswordResetToken_tokenHash_key`(`tokenHash`),
    INDEX `CustomerPasswordResetToken_customerId_expiresAt_idx`(`customerId`, `expiresAt`),
    INDEX `CustomerPasswordResetToken_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `CustomerAuthRateLimit` (
    `key` VARCHAR(191) NOT NULL,
    `count` INTEGER NOT NULL DEFAULT 0,
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `CustomerAuthRateLimit_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SiteSection` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `subtitle` VARCHAR(191) NULL,
    `imageUrl` VARCHAR(191) NULL,
    `buttonLabel` VARCHAR(191) NULL,
    `buttonUrl` VARCHAR(191) NULL,
    `visible` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `productSlugs` JSON NULL,

    UNIQUE INDEX `SiteSection_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Review` (
    `id` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NULL,
    `orderId` VARCHAR(191) NULL,
    `author` VARCHAR(191) NOT NULL,
    `rating` INTEGER NOT NULL,
    `body` TEXT NOT NULL,
    `source` VARCHAR(191) NOT NULL DEFAULT 'WHATSAPP',
    `customerConsent` BOOLEAN NOT NULL DEFAULT false,
    `screenshotConsent` BOOLEAN NOT NULL DEFAULT false,
    `screenshotUrl` VARCHAR(191) NULL,
    `screenshotCloudinaryPublicId` VARCHAR(191) NULL,
    `screenshotLocalFileName` VARCHAR(191) NULL,
    `verifiedPurchase` BOOLEAN NOT NULL DEFAULT false,
    `approved` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Review_approved_createdAt_idx`(`approved`, `createdAt`),
    INDEX `Review_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Product` ADD CONSTRAINT `Product_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `Category`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `StoreReel` ADD CONSTRAINT `StoreReel_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Variant` ADD CONSTRAINT `Variant_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Order` ADD CONSTRAINT `Order_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `BankTransferProof` ADD CONSTRAINT `BankTransferProof_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OrderItem` ADD CONSTRAINT `OrderItem_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `Variant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CanceledOrder` ADD CONSTRAINT `CanceledOrder_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `CustomerPasswordResetToken` ADD CONSTRAINT `CustomerPasswordResetToken_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `Customer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Review` ADD CONSTRAINT `Review_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

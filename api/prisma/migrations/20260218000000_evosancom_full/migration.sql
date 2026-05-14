-- EVOSANCOM Full Schema Migration
-- Proje tanımına uygun genişletilmiş veritabanı

-- ProductCategory
CREATE TABLE IF NOT EXISTS "ProductCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "basePrice" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "ProductCategory_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProductCategory_slug_key" ON "ProductCategory"("slug");

-- Seed default categories
INSERT INTO "ProductCategory" ("name", "slug", "basePrice") VALUES 
('Meşrubat Dolabı', 'mesrubat-dolabi', 50),
('Dondurma Dolabı', 'dondurma-dolabi', 65),
('Endüstriyel Derin Dondurucu', 'endustriyel-derin-dondurucu', 80),
('Sağlık Dolapları', 'saglik-dolaplari', 90)
ON CONFLICT (slug) DO NOTHING;

-- Dealer
CREATE TABLE IF NOT EXISTS "Dealer" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "phone" TEXT,
    "discountPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "salesQuota" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "Dealer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Dealer_code_key" ON "Dealer"("code");

-- User extensions
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "fullName" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "dealerId" INTEGER;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Product extensions
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "categoryId" INTEGER DEFAULT 1;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "basePrice" DOUBLE PRECISION DEFAULT 0;

-- OrderStatus enum extension (PostgreSQL)
DO $$ BEGIN
    ALTER TYPE "OrderStatus" ADD VALUE 'METAL_CUTTING';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TYPE "OrderStatus" ADD VALUE 'PAINTING';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TYPE "OrderStatus" ADD VALUE 'INSULATION';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TYPE "OrderStatus" ADD VALUE 'ASSEMBLY';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TYPE "OrderStatus" ADD VALUE 'FINAL_TESTS';
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Order extensions
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "orderNumber" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "dealerId" INTEGER;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "discountPercent" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "widthMm" INTEGER;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "heightMm" INTEGER;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "depthMm" INTEGER;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "estimatedDays" INTEGER;

-- Update orderNumber for existing orders
UPDATE "Order" SET "orderNumber" = 'ORD-' || "id" WHERE "orderNumber" IS NULL OR "orderNumber" = '';
ALTER TABLE "Order" ALTER COLUMN "orderNumber" SET DEFAULT ('ORD-' || substr(md5(random()::text), 1, 8));

-- OrderItem extensions
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "widthMm" INTEGER;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "heightMm" INTEGER;
ALTER TABLE "OrderItem" ADD COLUMN IF NOT EXISTS "depthMm" INTEGER;

-- ServiceTicketStatus enum
DO $$ BEGIN
    CREATE TYPE "ServiceTicketStatus" AS ENUM ('PENDING', 'PICKUP', 'IN_REPAIR', 'REPAIRED', 'UNREPAIRABLE', 'SHIPPED', 'COMPLETED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ServiceTicket
CREATE TABLE IF NOT EXISTS "ServiceTicket" (
    "id" SERIAL NOT NULL,
    "ticketNumber" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "productModel" TEXT NOT NULL,
    "serialNumber" TEXT,
    "description" TEXT NOT NULL,
    "status" "ServiceTicketStatus" NOT NULL DEFAULT 'PENDING',
    "relatedOrderId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceTicket_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ServiceTicket_ticketNumber_key" ON "ServiceTicket"("ticketNumber");

-- ExpenseCategory
CREATE TABLE IF NOT EXISTS "ExpenseCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "ExpenseCategory_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ExpenseCategory_name_key" ON "ExpenseCategory"("name");

INSERT INTO "ExpenseCategory" ("name") VALUES 
('Çalışan Ödemeleri'),
('Teknik Altyapı Giderleri'),
('Faturalar'),
('Diğer Giderler')
ON CONFLICT (name) DO NOTHING;

-- Expense
CREATE TABLE IF NOT EXISTS "Expense" (
    "id" SERIAL NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "description" TEXT,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- NotificationLog
CREATE TABLE IF NOT EXISTS "NotificationLog" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER,
    "userId" INTEGER,
    "type" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationLog_pkey" PRIMARY KEY ("id")
);

-- Foreign keys
DO $$ BEGIN
    ALTER TABLE "User" ADD CONSTRAINT "User_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProductCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "Order" ADD CONSTRAINT "Order_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "ServiceTicket" ADD CONSTRAINT "ServiceTicket_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    ALTER TABLE "Expense" ADD CONSTRAINT "Expense_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;


/**
 * EVOSANCOM - Veritabanı Seed
 * Roller, kategoriler, örnek kullanıcılar ve ürünler
 */
const { PrismaClient } = require("@prisma/client");
const { hashPassword } = require("./utils/crypto");

const prisma = new PrismaClient();

async function main() {
  // Roller
  const roles = [
    "FactoryManager",
    "Dealer",
    "Customer",
    "Warehouse",
    "Production",
    "Accounting",
    "TechnicalService",
  ];
  for (const name of roles) {
    await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
  console.log("✅ Roller eklendi");

  // Ürün Kategorileri
  const categories = [
    { name: "Meşrubat Dolabı", slug: "mesrubat-dolabi", basePrice: 50 },
    { name: "Dondurma Dolabı", slug: "dondurma-dolabi", basePrice: 65 },
    { name: "Endüstriyel Derin Dondurucu", slug: "endustriyel-derin-dondurucu", basePrice: 80 },
    { name: "Sağlık Dolapları", slug: "saglik-dolaplari", basePrice: 90 },
  ];
  for (const c of categories) {
    await prisma.productCategory.upsert({
      where: { slug: c.slug },
      update: {},
      create: c,
    });
  }
  console.log("✅ Kategoriler eklendi");

  // Gider Kategorileri
  const expenseCats = ["Çalışan Ödemeleri", "Teknik Altyapı Giderleri", "Faturalar", "Diğer Giderler"];
  for (const name of expenseCats) {
    await prisma.expenseCategory.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
  console.log("✅ Gider kategorileri eklendi");

  // Örnek Bayi
  const dealer = await prisma.dealer.upsert({
    where: { code: "BAYI001" },
    update: {},
    create: {
      name: "Ankara Soğutma Bayii",
      code: "BAYI001",
      city: "Ankara",
      discountPercent: 15,
      salesQuota: 100000,
    },
  });

  // Kullanıcılar
  const factoryManagerRole = await prisma.role.findFirst({ where: { name: "FactoryManager" } });
  const dealerRole = await prisma.role.findFirst({ where: { name: "Dealer" } });
  const customerRole = await prisma.role.findFirst({ where: { name: "Customer" } });
  const productionRole = await prisma.role.findFirst({ where: { name: "Production" } });
  const warehouseRole = await prisma.role.findFirst({ where: { name: "Warehouse" } });
  const techServiceRole = await prisma.role.findFirst({ where: { name: "TechnicalService" } });

  const pass = await hashPassword("123456");

  await prisma.user.upsert({
    where: { email: "admin@evosan.com" },
    update: { password: pass },
    create: {
      email: "admin@evosan.com",
      password: pass,
      fullName: "Fabrika Müdürü",
      roleId: factoryManagerRole.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "bayi@evosan.com" },
    update: { password: pass },
    create: {
      email: "bayi@evosan.com",
      password: pass,
      fullName: "Bayi Temsilcisi",
      roleId: dealerRole.id,
      dealerId: dealer.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "musteri@evosan.com" },
    update: { password: pass },
    create: {
      email: "musteri@evosan.com",
      password: pass,
      fullName: "Son Kullanıcı",
      roleId: customerRole.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "uretim@evosan.com" },
    update: { password: pass },
    create: {
      email: "uretim@evosan.com",
      password: pass,
      fullName: "Üretim Sorumlusu",
      roleId: productionRole.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "depo@evosan.com" },
    update: { password: pass },
    create: {
      email: "depo@evosan.com",
      password: pass,
      fullName: "Depo Sorumlusu",
      roleId: warehouseRole.id,
    },
  });

  await prisma.user.upsert({
    where: { email: "servis@evosan.com" },
    update: { password: pass },
    create: {
      email: "servis@evosan.com",
      password: pass,
      fullName: "Teknik Servis",
      roleId: techServiceRole.id,
    },
  });

  console.log("✅ Kullanıcılar eklendi (şifre: 123456)");

  // Örnek Ürünler
  const cat1 = await prisma.productCategory.findFirst({ where: { slug: "mesrubat-dolabi" } });
  const cat2 = await prisma.productCategory.findFirst({ where: { slug: "dondurma-dolabi" } });
  if (cat1 && (await prisma.product.count()) === 0) {
    await prisma.product.createMany({
      data: [
        { name: "Evosan Standart Soğutma Kabini", categoryId: cat1.id, basePrice: 50, stock: 25 },
        { name: "Dondurma Vitrini", categoryId: cat2?.id || cat1.id, basePrice: 65, stock: 12 },
      ],
    });
    console.log("✅ Örnek ürünler eklendi");
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

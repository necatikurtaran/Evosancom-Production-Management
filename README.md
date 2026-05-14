# EVOSANCOM

Soğutucu dolap e-ticaret ve üretim yönetim sistemi. Proje tanımına uygun katmanlı mimari ile geliştirilmiştir.

## Mimari

- **Data Access Layer**: Prisma ORM + PostgreSQL
- **Web API Layer**: Express.js REST API
- **Presentation Layer**: Mobile uyumlu web uygulaması

## Başlangıç

### 1. Veritabanı

```bash
docker-compose up -d
```

### 2. API

```bash
cd api
cp .env.example .env   # DATABASE_URL=postgresql://evosan:evosanpass@localhost:5432/evosancom
npm install
npx prisma db push     # veya migrate
npm run seed
npm start
```

### 3. Web Uygulaması

`web/` klasöründeki HTML dosyalarını bir web sunucusu ile açın veya doğrudan tarayıcıda `web/login.html` açın.

```bash
cd web && npx serve . -p 8080
# http://localhost:8080/login.html
```

## Demo Hesaplar (şifre: 123456)

| Rol | E-posta |
|-----|---------|
| Fabrika Müdürü | admin@evosan.com |
| Bayi | bayi@evosan.com |
| Müşteri | musteri@evosan.com |
| Üretim | uretim@evosan.com |
| Depo | depo@evosan.com |
| Teknik Servis | servis@evosan.com |

## Özellikler

- **Rol bazlı erişim**: FactoryManager, Dealer, Customer, Warehouse, Production, Accounting, TechnicalService
- **Özel ölçülü sipariş**: Kategori seçimi, fiyat hesaplama, bayi iskontosu
- **Üretim hattı**: 5 istasyon (Metal Kesimi, Boyama, İzolasyon, Montaj, Son Testler)
- **Smart Device**: Barkod ile istasyon ilerletme
- **Teknik Servis**: Arıza formu, takip
- **Raporlar**: Stok, Satış, Ürün Listesi, Gider - PDF/Excel export

## API Endpoints

- `POST /auth/login` - Giriş
- `POST /auth/register` - Müşteri kaydı
- `GET /products/categories` - Kategoriler
- `POST /products/calculate-price` - Fiyat hesaplama
- `GET/POST /orders` - Siparişler
- `PATCH /orders/:id/next-station` - İstasyon ilerletme
- `GET /reports/stock|sales|products|expenses` - Raporlar (?format=pdf|excel)
- `GET/POST /service/tickets` - Teknik servis talepleri



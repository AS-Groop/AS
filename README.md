# AS (AS-Groop)

Maishiy xizmat ko'rsatish joylari uchun navbat va bron platformasi. Birinchi yo'nalish — sartaroshxonalar (O'zbekiston).

- **Mijoz ilovasi** — yaqin atrofdagi salon va ustalar, jonli navbat, yozilish, baholash
- **Biznes ilovasi** — usta va salon egasi uchun: navbat, jadval, xizmatlar, hisob-kitob
- **Admin panel** — platforma nazorati va moderatsiya

## Ishga tushirish

Talab: Node.js 22+ va pnpm. Ma'lumotlar bazasi ishlab chiqishda o'zi ishga tushadi.

```bash
pnpm install
pnpm dev
```

| Manzil | Nima |
|---|---|
| http://localhost:5171 | Mijoz ilovasi |
| http://localhost:5172 | Biznes ilovasi (sinov: `+998 90 000 00 01`, kod ekranda ko'rinadi) |
| http://localhost:5173 | Admin panel (`admin` / `admin12345`) |
| http://localhost:4100 | API |

Batafsil: [`docs/09-DEVELOPMENT.md`](docs/09-DEVELOPMENT.md). Loyiha hujjatlari: [`docs/`](docs/), yo'riqnoma: [`CLAUDE.md`](CLAUDE.md).

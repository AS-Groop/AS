import { createI18n } from '@as/ui';

export const { t, useT } = createI18n({
  uz: {
    brand: 'AS Admin', brandSub: 'Platforma boshqaruvi',
    'nav.dashboard': 'Boshqaruv paneli', 'nav.businesses': 'Salonlar', 'nav.users': 'Foydalanuvchilar',
    'nav.appointments': 'Yozuvlar', 'nav.reviews': 'Izohlar', 'nav.audit': 'Audit jurnali',
    logout: 'Chiqish', refresh: 'Yangilash', search: 'Qidirish…', all: 'Hammasi', cancel: 'Bekor qilish', confirm: 'Tasdiqlash',
    empty: 'Hech narsa topilmadi', menu: 'Menyu', autoRefresh: 'Har 30 soniyada yangilanadi', shown: '{n} ta yozuv',
    loadError: 'Ma\'lumotni yuklab bo\'lmadi',

    'login.title': 'Admin panelga kirish', 'login.login': 'Login', 'login.password': 'Parol', 'login.submit': 'Kirish',

    'd.users': 'Foydalanuvchilar', 'd.businesses': 'Salonlar', 'd.pending': 'Tasdiq kutmoqda', 'd.pendingHint': 'Ko\'rib chiqish →',
    'd.staff': 'Faol ustalar', 'd.today': 'Bugungi yozuvlar', 'd.week': 'Haftalik yozuvlar', 'd.completedWeek': 'Haftada tugallangan',
    'd.noShow': 'Kelmaganlar (hafta)', 'd.noShowRate': 'yakunlanganlarning {p}%', 'd.revenue': 'Haftalik tushum', 'd.reviews': 'Izohlar',
    'd.chart': 'Oxirgi 14 kun', 'd.created': 'Yaratilgan', 'd.completed': 'Tugallangan', 'd.last7': 'oxirgi 7 kun',

    'b.name': 'Nom', 'b.address': 'Manzil', 'b.owner': 'Ega', 'b.staff': 'Ustalar', 'b.appts': 'Yozuvlar', 'b.finance': 'Hisob-kitob',
    'b.status': 'Holat', 'b.created': 'Yaratilgan', 'b.description': 'Tavsif', 'b.phone': 'Telefon', 'b.landmark': 'Mo\'ljal',
    'b.coords': 'Koordinata', 'b.openMap': 'Xaritada ochish', 'b.reason': 'Sabab', 'b.reasonPh': 'Sababni yozing (egaga yuboriladi)',
    'b.approve': 'Tasdiqlash', 'b.reject': 'Rad etish', 'b.suspend': 'To\'xtatish', 'b.reactivate': 'Qayta faollashtirish',
    'b.recent': 'Oxirgi yozuvlar', 'b.noAppts': 'Yozuvlar yo\'q', 'b.done': 'Holat o\'zgartirildi', 'b.actions': 'Amallar', 'b.noDesc': 'Tavsif kiritilmagan',
    'bs.pending_review': 'Tasdiq kutmoqda', 'bs.active': 'Faol', 'bs.rejected': 'Rad etilgan', 'bs.suspended': 'To\'xtatilgan',
    'fm.shared': 'Umumiy', 'fm.rent': 'Ijara', 'fm.private': 'Yopiq',

    'u.name': 'Ism', 'u.phone': 'Telefon', 'u.role': 'Rol', 'u.appts': 'Yozuvlar', 'u.noShows': 'Kelmagan', 'u.status': 'Holat',
    'u.created': 'Ro\'yxatdan o\'tgan', 'u.staff': 'Usta', 'u.client': 'Mijoz', 'u.active': 'Faol', 'u.blocked': 'Bloklangan',
    'u.block': 'Bloklash', 'u.unblock': 'Blokdan chiqarish', 'u.noName': 'Ism kiritilmagan',
    'u.blockQ': '{name} bloklansinmi?', 'u.blockHint': 'Foydalanuvchi tizimdan chiqariladi va qayta kira olmaydi.',
    'u.unblockQ': '{name} blokdan chiqarilsinmi?', 'u.done': 'Foydalanuvchi holati o\'zgartirildi',

    'a.created': 'Yaratilgan', 'a.business': 'Salon', 'a.staff': 'Usta', 'a.client': 'Mijoz', 'a.services': 'Xizmatlar',
    'a.scheduled': 'Reja vaqti', 'a.amount': 'Summa', 'a.source': 'Manba', 'a.status': 'Holat',
    'src.client_app': 'Ilova', 'src.staff_walk_in': 'Ko\'chadan', 'src.staff_manual': 'Usta yozgan',

    'r.rating': 'Baho', 'r.text': 'Matn', 'r.client': 'Mijoz', 'r.staff': 'Usta', 'r.date': 'Sana', 'r.reply': 'Usta javobi',
    'r.status': 'Holat', 'r.published': 'Ko\'rinadi', 'r.hidden': 'Yashirilgan', 'r.hide': 'Yashirish', 'r.publish': 'Qayta chiqarish',
    'r.noText': 'Matnsiz', 'r.done': 'Izoh holati o\'zgartirildi',

    'l.time': 'Vaqt', 'l.admin': 'Admin', 'l.action': 'Amal', 'l.target': 'Obyekt', 'l.details': 'Tafsilot',
  },
  ru: {},
});

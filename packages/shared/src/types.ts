// API shartnomasi: backend va barcha ilovalar shu tiplardan foydalanadi.
// Vaqtlar — ISO 8601 (UTC) satr. Pul — butun son, so'mda.

export type Locale = 'uz' | 'ru';

export type AppointmentStatus =
  | 'pending' | 'confirmed' | 'in_progress' | 'completed'
  | 'cancelled_by_client' | 'cancelled_by_staff' | 'rejected' | 'expired' | 'no_show';

export const ACTIVE_STATUSES: AppointmentStatus[] = ['pending', 'confirmed', 'in_progress'];

export type AppointmentSource = 'client_app' | 'staff_walk_in' | 'staff_manual';
export type PaymentMethod = 'cash' | 'card' | 'transfer';
/** unknown — so'ralmagan; asked — so'rov yuborilgan; yes/no — mijoz javobi */
export type Attendance = 'unknown' | 'asked' | 'yes' | 'no';
export type StaffLiveState = 'busy' | 'free' | 'on_break' | 'off_today' | 'closed' | 'unknown';
export type BusinessStatus = 'pending_review' | 'active' | 'rejected' | 'suspended';
/** shared — ega hamma tushumni ko'radi; rent — ega faqat ijara to'lovini kuzatadi; private — hech kim boshqanikini ko'rmaydi */
export type FinanceMode = 'shared' | 'rent' | 'private';
export type StaffRole = 'owner' | 'staff';

export interface ApiError { code: string; message: string }

export interface User { id: string; phone: string; name: string; avatarUrl: string | null; locale: Locale }
export interface AuthResult { token: string; user: User; isNew: boolean }

export interface StaffLive {
  state: StaffLiveState;
  /** Uzluksiz navbatdagi odamlar soni (hozirgi mijoz bilan birga) */
  queueCount: number;
  /** Navbat taxminan qachon tugaydi; null — hozir bo'sh yoki ishlamayapti */
  freeAt: string | null;
  /** Eng yaqin yozilish mumkin bo'lgan vaqt (bugun/ertaga) */
  nextSlot: string | null;
}

export interface StaffCard {
  id: string;
  businessId: string;
  businessName: string;
  address: string;
  lat: number; lng: number;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  experienceYears: number | null;
  ratingAvg: number; ratingCount: number;
  minPrice: number | null;
  distanceKm: number | null;
  isFavorite: boolean;
  acceptsOnline: boolean;
  live: StaffLive;
}

export interface BusinessCard {
  id: string;
  name: string;
  address: string; landmark: string;
  lat: number; lng: number;
  coverUrl: string | null;
  ratingAvg: number; ratingCount: number;
  staffCount: number;
  minPrice: number | null;
  distanceKm: number | null;
  openNow: boolean;
  freeStaff: number;
  /** Eng qisqa kutish, daqiqada; null — bugun ishlamaydi yoki ma'lumot yo'q */
  minWaitMin: number | null;
}

export interface BusinessDetail extends BusinessCard {
  description: string; phone: string; photos: string[];
  staff: StaffCard[];
}

export interface Service { id: string; name: string; price: number; durationMin: number; isActive: boolean; sort: number }
export interface ServiceTemplate { id: string; name: string; price: number; durationMin: number }
export interface WorkingHour { weekday: number; startMin: number; endMin: number }
export interface PortfolioItem { id: string; url: string }

/** Boshqa mijozlarga ko'rinadigan navbat elementi — shaxsiy ma'lumotsiz */
export interface QueueItem { start: string; end: string; status: AppointmentStatus; mine: boolean }

export interface Review {
  id: string; rating: number; text: string; clientName: string; createdAt: string;
  replyText: string | null; repliedAt: string | null;
  staffId: string; staffName: string; status: 'published' | 'hidden';
}

export interface StaffDetail extends StaffCard {
  phone: string;
  services: Service[];
  portfolio: PortfolioItem[];
  queue: QueueItem[];
  workingHours: WorkingHour[];
  slotStepMin: number;
  maxAdvanceDays: number;
  reviews: Review[];
}

export interface AppointmentService { name: string; price: number; durationMin: number }

export interface Appointment {
  id: string;
  status: AppointmentStatus;
  source: AppointmentSource;
  staffId: string; staffName: string; staffAvatarUrl: string | null;
  businessId: string; businessName: string; businessAddress: string; businessPhone: string;
  lat: number; lng: number;
  scheduledStart: string; scheduledEnd: string;
  /** Jonli taxmin; faqat faol yozuvlarda */
  estimatedStart: string | null;
  actualStart: string | null; actualEnd: string | null;
  arrivedAt: string | null;
  services: AppointmentService[];
  totalPrice: number; totalDurationMin: number;
  finalAmount: number | null; paymentMethod: PaymentMethod | null;
  clientNote: string;
  attendance: Attendance;
  /** Mendan oldin nechta kishi (faol yozuvlarda) */
  aheadCount: number | null;
  cancelReason: string | null;
  hasReview: boolean;
  createdAt: string;
  /** Faqat biznes ilovasiga qaytariladi */
  clientName?: string; clientPhone?: string | null; clientNoShows?: number;
}

export interface Notification {
  id: string; type: string; title: string; body: string;
  data: { appointmentId?: string; action?: 'confirm_attendance' | 'review' } & Record<string, unknown>;
  readAt: string | null; createdAt: string;
}

// ---- So'rovlar ----
export interface CreateAppointmentReq { staffId: string; serviceIds: string[]; start: string | 'nearest'; note?: string }
export interface StaffCreateAppointmentReq {
  serviceIds?: string[];
  /** Maxsus holat: xizmat tanlamasdan yoki standartdan farqli davomiylik/narx */
  durationMin?: number; price?: number; title?: string;
  /** 'now' — hoziroq boshlash; 'nearest' — eng yaqin bo'sh oraliq; yoki aniq vaqt */
  start: string | 'nearest' | 'now';
  guestName?: string; guestPhone?: string;
}
export interface RescheduleReq { start: string; durationMin?: number }
export interface CompleteReq { finalAmount: number; paymentMethod: PaymentMethod }

// ---- Biznes ilovasi ----
export interface BookingSettings {
  slotStepMin: number; bufferMin: number; maxAdvanceDays: number;
  autoConfirm: boolean; acceptsOnline: boolean; autoNoShow: boolean;
}
export interface StaffSelf extends BookingSettings {
  id: string; role: StaffRole; providesServices: boolean;
  displayName: string; bio: string; avatarUrl: string | null; experienceYears: number | null;
  status: 'active' | 'hidden' | 'removed';
  rentAmount: number | null;
  ratingAvg: number; ratingCount: number;
}
export interface BusinessSelf {
  id: string; name: string; description: string; phone: string;
  address: string; landmark: string; lat: number; lng: number;
  coverUrl: string | null; photos: string[];
  status: BusinessStatus; rejectionReason: string | null; financeMode: FinanceMode;
}
export interface Membership { staff: StaffSelf; business: BusinessSelf }
export interface TimeOff { id: string; startsAt: string; endsAt: string; kind: 'break' | 'day_off' | 'blocked' | 'finished'; note: string }

export interface BizDay {
  date: string;
  live: StaffLive;
  appointments: Appointment[];
  timeOff: TimeOff[];
  workingHours: WorkingHour[];
}

export interface ReportTotals {
  completed: number; revenue: number; cash: number; card: number; transfer: number;
  noShows: number; cancelled: number; online: number; walkIn: number;
}
export interface Report {
  from: string; to: string; totals: ReportTotals;
  byDay: { date: string; completed: number; revenue: number }[];
  byService: { name: string; count: number; revenue: number }[];
  /** Faqat ega uchun va financeMode = shared bo'lganda */
  byStaff: { staffId: string; name: string; completed: number; revenue: number }[] | null;
}
export interface TeamMember {
  id: string; userId: string; displayName: string; phone: string; avatarUrl: string | null;
  role: StaffRole; status: 'active' | 'hidden' | 'removed'; rentAmount: number | null;
  ratingAvg: number; ratingCount: number;
}
export interface RentRow { staffId: string; name: string; rentAmount: number | null; paid: { id: string; amount: number; paidAt: string; note: string }[] }

// ---- Admin ----
export interface AdminStats {
  users: number; businesses: number; businessesPending: number; staff: number;
  appointmentsToday: number; appointmentsWeek: number; completedWeek: number; noShowWeek: number;
  revenueWeek: number; reviews: number;
  byDay: { date: string; created: number; completed: number }[];
}
export interface AdminBusiness extends BusinessSelf { ownerName: string; ownerPhone: string; staffCount: number; createdAt: string; appointmentsTotal: number }
export interface AdminUser { id: string; phone: string; name: string; status: 'active' | 'blocked'; createdAt: string; isStaff: boolean; appointments: number; noShows: number }
export interface AdminAppointment extends Appointment { clientName: string; clientPhone: string | null }
export interface AuditEntry { id: string; adminName: string; action: string; targetType: string; targetId: string; payload: unknown; createdAt: string }

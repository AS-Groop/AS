export class AppError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export const bad = (code: string, message: string) => new AppError(400, code, message);
export const forbidden = (message = 'Ruxsat yo\'q') => new AppError(403, 'FORBIDDEN', message);
export const notFound = (message = 'Topilmadi') => new AppError(404, 'NOT_FOUND', message);
export const conflict = (code: string, message: string) => new AppError(409, code, message);

export const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());
export const required = v => String(v ?? '').trim().length > 0;
export const isPositive = v => v !== '' && !Number.isNaN(Number(v)) && Number(v) > 0;

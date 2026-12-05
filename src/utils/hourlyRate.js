// Rentals are billed PER HOUR. The rate per hour is the car's "22 Hours" price spread over those 22 hours (or, for a car
// that only has a "12 Hours" price, that price spread over 12). The server uses the same rule (utils/pricing.js), so
// what a car card shows is what the booking is charged.
export const hourlyRateOf = (pricing = []) => {
  const p22 = (pricing || []).find((p) => p.durationType === "22 Hours");
  if (p22 && Number(p22.price) > 0) return Number(p22.price) / 22;
  const p12 = (pricing || []).find((p) => p.durationType === "12 Hours");
  return p12 && Number(p12.price) > 0 ? Number(p12.price) / 12 : 0;
};

// A car object from the API: use its ready-made pricePerHour, else work it out from its pricing list.
export const carHourlyRate = (car) =>
  Number(car?.pricePerHour) > 0 ? Number(car.pricePerHour) : hourlyRateOf(car?.pricing);

export const MIN_HOURS = 12;

// Hours a rental can be booked for: 1 to 216.
// 216 hours = 9 days (the server refuses 10 or more billable days).
export const MAX_HOURS = 216;
// No minimum beyond 1 hour: up to 12 hours is the "12 Hours" option, anything more moves to "22 Hours" by itself.
export const hoursRangeFor = () => ({ min: 1, max: MAX_HOURS });
export const durationForHours = (hours) => (hours <= 12 ? "12 Hours" : "22 Hours");

// Same rule as quoteHourlyTiers() in the backend (utils/pricing.js). Prices are TIERS: a tier's price is what the rental
// costs at its LAST hour, and its hourly rate is what it adds over the tier below it.
//   12 Hours 1,999 -> 166.58/hr (1 to 12 h)   22 Hours 2,999 -> (2,999 - 1,999) / 10 = 100/hr (13 to 22 h, and every hour past 22)
// Returns { total, rate, tierHours, tierPrice, baseHours, basePrice, extraHours, atEnd }.
export const quoteHours = (pricing = [], hours) => {
  const tiers = [];
  [12, 22].forEach((h) => {
    const p = (pricing || []).find((x) => x.durationType === `${h} Hours`);
    if (p && Number(p.price) > 0) tiers.push({ hours: h, price: Number(p.price) });
  });
  const h = Math.ceil((Number(hours) || 0) - 1e-9);
  if (!tiers.length || h <= 0) return { total: 0, rate: 0, tierHours: 0, tierPrice: 0, baseHours: 0, basePrice: 0, extraHours: 0, atEnd: false };
  let i = tiers.findIndex((t) => t.hours >= h);
  const past = i < 0;
  if (past) i = tiers.length - 1;
  const t = tiers[i];
  const baseHours = i > 0 ? tiers[i - 1].hours : 0;
  const basePrice = i > 0 ? tiers[i - 1].price : 0;
  const span = Math.max(0, t.price - basePrice);
  const rate = span / (t.hours - baseHours);
  const info = { rate, tierHours: t.hours, tierPrice: t.price, baseHours, basePrice };
  if (past) return { ...info, extraHours: h - t.hours, atEnd: false, total: t.price + Math.round((span * (h - t.hours)) / (t.hours - baseHours)) };
  if (h === t.hours) return { ...info, extraHours: 0, atEnd: true, total: t.price };
  return { ...info, extraHours: 0, atEnd: false, total: basePrice + Math.round((span * (h - baseHours)) / (t.hours - baseHours)) };
};


import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(timezone);

// Never rely on the server's or the browser's timezone: Vercel runs in UTC.
// Clinics are in Brazil for now; move this to the clinic record if that changes.
export const CLINIC_TIMEZONE = "America/Sao_Paulo";

/** Clinic date ("YYYY-MM-DD") + clinic time ("HH:mm:ss") → exact instant. */
export const clinicDateTimeToDate = (date: string, time: string) =>
  dayjs.tz(`${date}T${time}`, CLINIC_TIMEZONE).toDate();

/** Start and end of a clinic day, as exact instants. */
export const getClinicDayRange = (date: string) => {
  const day = dayjs.tz(`${date}T00:00:00`, CLINIC_TIMEZONE);
  return { start: day.startOf("day").toDate(), end: day.endOf("day").toDate() };
};

export const formatInClinicTime = (date: Date, format: string) =>
  dayjs(date).tz(CLINIC_TIMEZONE).format(format);

/** Today in the clinic, as "YYYY-MM-DD". */
export const getClinicToday = () =>
  formatInClinicTime(new Date(), "YYYY-MM-DD");

/** Clinic "HH:mm:ss" → UTC "HH:mm:ss", the format stored for doctors. */
export const clinicTimeToUtcTime = (time: string) =>
  dayjs(clinicDateTimeToDate(getClinicToday(), time)).utc().format("HH:mm:ss");

/** UTC "HH:mm:ss", as stored for doctors → clinic "HH:mm:ss". */
export const utcTimeToClinicTime = (time: string) =>
  formatInClinicTime(
    dayjs.utc(`${getClinicToday()}T${time}`).toDate(),
    "HH:mm:ss",
  );

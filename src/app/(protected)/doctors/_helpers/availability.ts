import dayjs from "dayjs";

import { doctorsTable } from "@/db/schema";
import { utcTimeToClinicTime } from "@/helpers/clinic-time";

/** Doctor availability as shown in the UI, in the clinic's timezone. */
export const getAvailability = (doctor: typeof doctorsTable.$inferSelect) => ({
  fromWeekday: dayjs().day(doctor.availableFromWeekday).format("dddd"),
  toWeekday: dayjs().day(doctor.availableToWeekday).format("dddd"),
  fromTime: utcTimeToClinicTime(doctor.availableFromTime),
  toTime: utcTimeToClinicTime(doctor.availableToTime),
});

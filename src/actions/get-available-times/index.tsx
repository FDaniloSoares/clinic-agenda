"use server";

import dayjs from "dayjs";
import { and, eq, gte, lte } from "drizzle-orm";
import { headers } from "next/headers";
import { z } from "zod";

import { db } from "@/db";
import { appointmentsTable, doctorsTable } from "@/db/schema";
import {
  formatInClinicTime,
  getClinicDayRange,
  utcTimeToClinicTime,
} from "@/helpers/clinic-time";
import { generateTimeSlots } from "@/helpers/time";
import { auth } from "@/lib/auth";
import { actionClient,ActionError } from "@/lib/safe-action";

export const getAvailableTimes = actionClient
  .schema(
    z.object({
      doctorId: z.string().uuid(),
      // calendar day in the clinic (YYYY-MM-DD), not an instant
      date: z.string().date(),
    }),
  )
  .action(async ({ parsedInput }) => {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      throw new ActionError("Unauthorized");
    }
    if (!session?.user?.clinic) {
      throw new ActionError("Clinic not found");
    }

    const doctor = await db.query.doctorsTable.findFirst({
      where: and(
        eq(doctorsTable.id, parsedInput.doctorId),
        eq(doctorsTable.clinicId, session.user.clinic.id),
      ),
    });

    if (!doctor) {
      throw new ActionError("Doctor not found");
    }

    // check whether the doctor works on the selected weekday
    const selectedDayOfWeek = dayjs(parsedInput.date).day();

    const doctorIsAvailable =
      selectedDayOfWeek >= doctor.availableFromWeekday &&
      selectedDayOfWeek <= doctor.availableToWeekday;

    if (!doctorIsAvailable) {
      return [];
    }

    // get the doctor's appointments on the selected day
    const { start, end } = getClinicDayRange(parsedInput.date);
    const appointments = await db.query.appointmentsTable.findMany({
      columns: { date: true },
      where: and(
        eq(appointmentsTable.doctorId, doctor.id),
        gte(appointmentsTable.date, start),
        lte(appointmentsTable.date, end),
      ),
    });

    const bookedTimes = appointments.map((appointment) =>
      formatInClinicTime(appointment.date, "HH:mm:ss"),
    );

    const availableFrom = utcTimeToClinicTime(doctor.availableFromTime);
    const availableTo = utcTimeToClinicTime(doctor.availableToTime);

    return generateTimeSlots()
      .filter((time) => time >= availableFrom && time <= availableTo)
      .map((time) => ({
        value: time,
        isAvailable: !bookedTimes.includes(time),
      }));
  });

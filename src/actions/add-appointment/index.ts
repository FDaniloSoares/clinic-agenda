"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { db } from "@/db";
import { appointmentsTable, pacientsTable } from "@/db/schema";
import { clinicDateTimeToDate } from "@/helpers/clinic-time";
import { isUniqueViolation } from "@/helpers/db-error";
import { auth } from "@/lib/auth";
import { actionClient,ActionError } from "@/lib/safe-action";

import { getAvailableTimes } from "../get-available-times";

const schema = z.object({
  patientId: z
    .string({
      required_error: "Select a patient",
    })
    .uuid(),
  doctorId: z
    .string({
      required_error: "Select a doctor",
    })
    .uuid(),
  appointmentPriceInCents: z.number({
    required_error: "Enter appointment price",
  }),
  // calendar day in the clinic (YYYY-MM-DD), not an instant
  date: z
    .string({
      required_error: "Select a date",
    })
    .date(),
  horario: z.string({
    required_error: "Select a time",
  }),
});

export const addAppointment = actionClient
  .schema(schema)
  .action(async ({ parsedInput: data }) => {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
      throw new ActionError("Unauthorized");
    }

    if (!session?.user?.clinic) {
      throw new ActionError("No clinic selected");
    }

    const clinicId = session.user.clinic.id;

    const patient = await db.query.pacientsTable.findFirst({
      columns: { id: true },
      where: and(
        eq(pacientsTable.id, data.patientId),
        eq(pacientsTable.clinicId, clinicId),
      ),
    });

    if (!patient) {
      throw new ActionError("Patient not found");
    }

    // also checks that the doctor belongs to the clinic
    const availableTimes = await getAvailableTimes({
      doctorId: data.doctorId,
      date: data.date,
    });

    const isTimeAvailable = availableTimes?.data?.some(
      (time) => time.value === data.horario && time.isAvailable,
    );

    if (!isTimeAvailable) {
      throw new ActionError("Time slot unavailable");
    }

    const [appointment] = await db
      .insert(appointmentsTable)
      .values({
        clinicId,
        patientId: data.patientId,
        doctorId: data.doctorId,
        appointmentPriceInCents: data.appointmentPriceInCents,
        date: clinicDateTimeToDate(data.date, data.horario),
      })
      .returning()
      .catch((error) => {
        // someone else took the slot after the check above
        if (isUniqueViolation(error)) {
          throw new ActionError("Time slot unavailable");
        }
        throw error;
      });

    revalidatePath("/appointments");
    revalidatePath("/dashboard");
    return {
      appointment,
    };
  });

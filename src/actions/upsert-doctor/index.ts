"use server";
import { and, count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { db } from "@/db";
import { clinicsTable, doctorsTable } from "@/db/schema";
import { clinicTimeToUtcTime } from "@/helpers/clinic-time";
import { MAX_DOCTORS } from "@/helpers/plan";
import { auth } from "@/lib/auth";
import { actionClient,ActionError } from "@/lib/safe-action";

import { upsertDoctorSchema } from "./schema";

export const upsertDoctor = actionClient
  .schema(upsertDoctorSchema)
  .action(async ({ parsedInput }) => {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user) {
      throw new ActionError("Unauthorized");
    }

    if (!session.user.clinic) {
      throw new ActionError("Clinic not found");
    }

    const clinicId = session.user.clinic.id;
    const { id, ...data } = parsedInput;
    const values = {
      ...data,
      availableFromTime: clinicTimeToUtcTime(data.availableFromTime),
      availableToTime: clinicTimeToUtcTime(data.availableToTime),
    };

    if (id) {
      const updated = await db
        .update(doctorsTable)
        .set(values)
        .where(
          and(eq(doctorsTable.id, id), eq(doctorsTable.clinicId, clinicId)),
        )
        .returning({ id: doctorsTable.id });

      if (updated.length === 0) {
        throw new ActionError("Doctor not found");
      }
    } else {
      await db.transaction(async (tx) => {
        // lock the clinic so simultaneous requests can't both pass the limit
        await tx
          .select({ id: clinicsTable.id })
          .from(clinicsTable)
          .where(eq(clinicsTable.id, clinicId))
          .for("update");

        const [doctors] = await tx
          .select({ total: count() })
          .from(doctorsTable)
          .where(eq(doctorsTable.clinicId, clinicId));

        if (doctors.total >= MAX_DOCTORS) {
          throw new ActionError(
            `Your plan allows up to ${MAX_DOCTORS} doctors`,
          );
        }

        await tx.insert(doctorsTable).values({ ...values, clinicId });
      });
    }

    revalidatePath("/doctors");
  });

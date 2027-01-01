"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";

import { db } from "@/db";
import { pacientsTable } from "@/db/schema";
import { auth } from "@/lib/auth";
import { actionClient,ActionError } from "@/lib/safe-action";

export const deletePatient = actionClient
  .schema(
    z.object({
      id: z.string().uuid(),
    }),
  )
  .action(async ({ parsedInput }) => {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.clinic) {
      throw new ActionError("Unauthorized");
    }

    const deleted = await db
      .delete(pacientsTable)
      .where(
        and(
          eq(pacientsTable.id, parsedInput.id),
          eq(pacientsTable.clinicId, session.user.clinic.id),
        ),
      )
      .returning({ id: pacientsTable.id });

    if (deleted.length === 0) {
      throw new ActionError("Patient not found");
    }

    // the patient's appointments are deleted in cascade
    revalidatePath("/patients");
    revalidatePath("/appointments");
    revalidatePath("/dashboard");
  });

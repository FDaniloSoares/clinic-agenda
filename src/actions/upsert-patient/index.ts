"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";

import { db } from "@/db";
import { pacientsTable } from "@/db/schema";
import { isUniqueViolation } from "@/helpers/db-error";
import { auth } from "@/lib/auth";
import { actionClient,ActionError } from "@/lib/safe-action";

import { schema } from "./schema";

const handleDuplicateEmail = (error: unknown): never => {
  if (isUniqueViolation(error)) {
    throw new ActionError("A patient with this email already exists");
  }
  throw error;
};

export const upsertPatient = actionClient
  .schema(schema)
  .action(async ({ parsedInput: input }) => {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.clinic?.id) {
      throw new ActionError(
        "You must be signed in and have a clinic selected",
      );
    }

    const { id, ...data } = input;

    if (id) {
      const patient = await db.query.pacientsTable.findFirst({
        where: eq(pacientsTable.id, id),
      });

      if (!patient) {
        throw new ActionError("Patient not found");
      }

      if (patient.clinicId !== session.user.clinic.id) {
        throw new ActionError("You are not allowed to edit this patient");
      }

      await db
        .update(pacientsTable)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(pacientsTable.id, id))
        .catch(handleDuplicateEmail);

      revalidatePath("/patients");
      return { message: "Patient updated successfully" };
    }

    await db
      .insert(pacientsTable)
      .values({
        ...data,
        clinicId: session.user.clinic.id,
      })
      .catch(handleDuplicateEmail);

    revalidatePath("/patients");
    return { message: "Patient created successfully" };
  });

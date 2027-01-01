import { randomUUID } from "node:crypto";

import { vi } from "vitest";

import { db } from "@/db";
import { clinicsTable, doctorsTable, pacientsTable } from "@/db/schema";
import { auth } from "@/lib/auth";

export const signInTo = (clinicId: string) =>
  vi.mocked(auth.api.getSession).mockResolvedValue({
    user: { id: "user", clinic: { id: clinicId, name: "Clinic" } },
    session: {},
  } as never);

export const signOut = () =>
  vi.mocked(auth.api.getSession).mockResolvedValue(null as never);

export const createClinic = async () => {
  const [clinic] = await db
    .insert(clinicsTable)
    .values({ name: "Clinic" })
    .returning();
  return clinic;
};

/** Works Monday to Friday, 08:00 to 18:00 in São Paulo (stored in UTC). */
export const createDoctor = async (clinicId: string) => {
  const [doctor] = await db
    .insert(doctorsTable)
    .values({
      clinicId,
      name: "Dr. Test",
      speciality: "Cardiology",
      appointmentPriceInCents: 10000,
      availableFromWeekday: 1,
      availableToWeekday: 5,
      availableFromTime: "11:00:00",
      availableToTime: "21:00:00",
    })
    .returning();
  return doctor;
};

export const patientInput = (email = `${randomUUID()}@test.dev`) => ({
  name: "Patient",
  email,
  phoneNumber: "11999999999",
  sex: "other" as const,
});

export const createPatient = async (clinicId: string) => {
  const [patient] = await db
    .insert(pacientsTable)
    .values({ ...patientInput(), clinicId })
    .returning();
  return patient;
};

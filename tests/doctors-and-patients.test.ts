import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { deletePatient } from "@/actions/delete-patient";
import { upsertDoctor } from "@/actions/upsert-doctor";
import { upsertPatient } from "@/actions/upsert-patient";
import { db } from "@/db";
import { doctorsTable, pacientsTable } from "@/db/schema";

import {
  createClinic,
  createDoctor,
  createPatient,
  patientInput,
  signInTo,
  signOut,
} from "./factories";

const doctorInput = {
  name: "Dr. New",
  speciality: "Dermatology",
  appointmentPriceInCents: 20000,
  availableFromWeekday: 1,
  availableToWeekday: 5,
  availableFromTime: "08:00:00",
  availableToTime: "18:00:00",
};

const doctorsOf = (clinicId: string) =>
  db.query.doctorsTable.findMany({
    where: eq(doctorsTable.clinicId, clinicId),
  });

const patientsOf = (clinicId: string) =>
  db.query.pacientsTable.findMany({
    where: eq(pacientsTable.clinicId, clinicId),
  });

let clinicId: string;
let otherClinicId: string;

beforeEach(async () => {
  clinicId = (await createClinic()).id;
  otherClinicId = (await createClinic()).id;
  signInTo(clinicId);
});

describe("deletePatient", () => {
  it("requires a session", async () => {
    const patient = await createPatient(clinicId);
    signOut();
    const result = await deletePatient({ id: patient.id });
    expect(result?.serverError).toBe("Unauthorized");
    expect(await patientsOf(clinicId)).toHaveLength(1);
  });

  it("does not delete a patient from another clinic", async () => {
    const patient = await createPatient(otherClinicId);
    const result = await deletePatient({ id: patient.id });
    expect(result?.serverError).toBe("Patient not found");
    expect(await patientsOf(otherClinicId)).toHaveLength(1);
  });

  it("deletes a patient from the clinic", async () => {
    const patient = await createPatient(clinicId);
    await deletePatient({ id: patient.id });
    expect(await patientsOf(clinicId)).toHaveLength(0);
  });
});

describe("upsertDoctor", () => {
  it("stores hours in UTC", async () => {
    await upsertDoctor(doctorInput);
    expect(await doctorsOf(clinicId)).toMatchObject([
      { availableFromTime: "11:00:00", availableToTime: "21:00:00" },
    ]);
  });

  it("does not overwrite a doctor from another clinic", async () => {
    const doctor = await createDoctor(otherClinicId);
    const result = await upsertDoctor({ ...doctorInput, id: doctor.id });
    expect(result?.serverError).toBe("Doctor not found");
    expect(await doctorsOf(otherClinicId)).toMatchObject([
      { name: "Dr. Test" },
    ]);
  });

  it("limits new doctors to 3 but still allows edits", async () => {
    const doctor = await createDoctor(clinicId);
    await createDoctor(clinicId);

    const results = await Promise.all([
      upsertDoctor(doctorInput),
      upsertDoctor(doctorInput),
    ]);
    expect(
      results.filter(
        (result) => result?.serverError === "Your plan allows up to 3 doctors",
      ),
    ).toHaveLength(1);
    expect(await doctorsOf(clinicId)).toHaveLength(3);

    const edit = await upsertDoctor({ ...doctorInput, id: doctor.id });
    expect(edit?.serverError).toBeUndefined();
    expect(
      (await doctorsOf(clinicId)).find(({ id }) => id === doctor.id)?.name,
    ).toBe("Dr. New");
  });
});

describe("upsertPatient", () => {
  it("allows the same email in different clinics, but not twice in one", async () => {
    const input = patientInput();
    await upsertPatient(input);
    const repeated = await upsertPatient(input);
    signInTo(otherClinicId);
    await upsertPatient(input);

    expect(repeated?.serverError).toBe(
      "A patient with this email already exists",
    );
    expect(await patientsOf(clinicId)).toHaveLength(1);
    expect(await patientsOf(otherClinicId)).toHaveLength(1);
  });
});

import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { addAppointment } from "@/actions/add-appointment";
import { getAvailableTimes } from "@/actions/get-available-times";
import { getDashboard } from "@/data/get-dashboard";
import { db } from "@/db";
import { appointmentsTable } from "@/db/schema";

import {
  createClinic,
  createDoctor,
  createPatient,
  signInTo,
} from "./factories";

const MONDAY = "2030-01-07";

let clinicId: string;
let doctorId: string;
let patientId: string;

const input = (horario = "09:00:00") => ({
  patientId,
  doctorId,
  appointmentPriceInCents: 10000,
  date: MONDAY,
  horario,
});

const savedAppointments = () =>
  db.query.appointmentsTable.findMany({
    where: eq(appointmentsTable.clinicId, clinicId),
  });

beforeEach(async () => {
  clinicId = (await createClinic()).id;
  doctorId = (await createDoctor(clinicId)).id;
  patientId = (await createPatient(clinicId)).id;
  signInTo(clinicId);
});

describe("addAppointment", () => {
  it("saves the chosen time in the clinic's timezone", async () => {
    await addAppointment(input());
    const [appointment] = await savedAppointments();
    expect(appointment.date.toISOString()).toBe("2030-01-07T12:00:00.000Z");
  });

  it("creates only one appointment for simultaneous requests", async () => {
    const results = await Promise.all([
      addAppointment(input()),
      addAppointment(input()),
      addAppointment(input()),
    ]);
    expect(results.filter((result) => result?.data)).toHaveLength(1);
    expect(
      results.filter(
        (result) => result?.serverError === "Time slot unavailable",
      ),
    ).toHaveLength(2);
    expect(await savedAppointments()).toHaveLength(1);
  });

  it("rejects a doctor or patient from another clinic", async () => {
    const other = await createClinic();
    const otherDoctor = await createDoctor(other.id);
    const otherPatient = await createPatient(other.id);

    await addAppointment({ ...input(), doctorId: otherDoctor.id });
    const result = await addAppointment({
      ...input(),
      patientId: otherPatient.id,
    });

    expect(result?.serverError).toBe("Patient not found");
    expect(await savedAppointments()).toHaveLength(0);
  });
});

describe("getAvailableTimes", () => {
  it("lists the doctor's hours and marks booked slots", async () => {
    await addAppointment(input());
    const times = (await getAvailableTimes({ doctorId, date: MONDAY }))?.data;

    expect(times?.[0].value).toBe("08:00:00");
    expect(times?.at(-1)?.value).toBe("18:00:00");
    expect(times?.filter((time) => !time.isAvailable)).toEqual([
      { value: "09:00:00", isAvailable: false },
    ]);
  });

  it("returns nothing on days off", async () => {
    const result = await getAvailableTimes({ doctorId, date: "2030-01-06" });
    expect(result?.data).toEqual([]);
  });

  it("hides doctors from other clinics", async () => {
    signInTo((await createClinic()).id);
    const result = await getAvailableTimes({ doctorId, date: MONDAY });
    expect(result?.serverError).toBe("Doctor not found");
  });
});

describe("getDashboard", () => {
  it("counts a late appointment on the clinic's day, including the last one", async () => {
    // 22:00 on Monday in São Paulo is already Tuesday in UTC
    await db.insert(appointmentsTable).values({
      clinicId,
      doctorId,
      patientId,
      appointmentPriceInCents: 10000,
      date: new Date("2030-01-08T01:00:00Z"),
    });

    const dashboard = await getDashboard({
      from: MONDAY,
      to: MONDAY,
      session: { user: { clinic: { id: clinicId } } },
    });

    expect(dashboard.totalAppointments.total).toBe(1);
    expect(dashboard.dailyAppointmentsData).toMatchObject([
      { date: MONDAY, appointments: 1 },
    ]);
  });
});

import { and, asc, count, desc, eq, gte, lte, sql, sum } from "drizzle-orm";

import { db } from "@/db";
import { appointmentsTable, doctorsTable, pacientsTable } from "@/db/schema";
import {
  CLINIC_TIMEZONE,
  getClinicDayRange,
  getClinicToday,
} from "@/helpers/clinic-time";

// Dates are stored in UTC: convert before grouping, so each appointment counts on
// the clinic's day. `sql.raw` keeps SELECT and GROUP BY textually identical.
const clinicDay = sql<string>`DATE(${appointmentsTable.date} AT TIME ZONE 'UTC' AT TIME ZONE ${sql.raw(`'${CLINIC_TIMEZONE}'`)})`;

interface Params {
  from: string;
  to: string;
  session: {
    user: {
      clinic: {
        id: string;
      };
    };
  };
}

export const getDashboard = async ({ from, to, session }: Params) => {
  const { start: todayStart, end: todayEnd } =
    getClinicDayRange(getClinicToday());
  const { start: rangeStart } = getClinicDayRange(from);
  const { end: rangeEnd } = getClinicDayRange(to);

  const [
    [totalRevenue],
    [totalAppointments],
    [totalPatients],
    [totalDoctors],
    topDoctors,
    topSpecialties,
    todayAppointments,
    dailyAppointmentsData,
  ] = await Promise.all([
    db
      .select({
        total: sum(appointmentsTable.appointmentPriceInCents),
      })
      .from(appointmentsTable)
      .where(
        and(
          eq(appointmentsTable.clinicId, session?.user?.clinic.id),
          gte(appointmentsTable.date, rangeStart),
          lte(appointmentsTable.date, rangeEnd),
        ),
      ),
    db
      .select({
        total: count(),
      })
      .from(appointmentsTable)
      .where(
        and(
          eq(appointmentsTable.clinicId, session.user.clinic.id),
          gte(appointmentsTable.date, rangeStart),
          lte(appointmentsTable.date, rangeEnd),
        ),
      ),
    db
      .select({
        total: count(),
      })
      .from(pacientsTable)
      .where(eq(pacientsTable.clinicId, session.user.clinic.id)),
    db
      .select({
        total: count(),
      })
      .from(doctorsTable)
      .where(eq(doctorsTable.clinicId, session.user.clinic.id)),

    db
      .select({
        id: doctorsTable.id,
        name: doctorsTable.name,
        avatarImageUrl: doctorsTable.avatarImageUrl,
        specialty: doctorsTable.speciality,
        appointments: count(appointmentsTable.id),
      })
      .from(doctorsTable)
      .leftJoin(
        appointmentsTable,
        and(
          eq(appointmentsTable.doctorId, doctorsTable.id),
          gte(appointmentsTable.date, rangeStart),
          lte(appointmentsTable.date, rangeEnd),
        ),
      )
      .where(eq(doctorsTable.clinicId, session.user.clinic.id))
      .groupBy(doctorsTable.id)
      .orderBy(desc(count(appointmentsTable.id)))
      .limit(10),
    db
      .select({
        specialty: doctorsTable.speciality,
        appointments: count(appointmentsTable.id),
      })
      .from(appointmentsTable)
      .innerJoin(doctorsTable, eq(appointmentsTable.doctorId, doctorsTable.id))
      .where(
        and(
          eq(appointmentsTable.clinicId, session.user.clinic.id),
          gte(appointmentsTable.date, rangeStart),
          lte(appointmentsTable.date, rangeEnd),
        ),
      )
      .groupBy(doctorsTable.speciality)
      .orderBy(desc(count(appointmentsTable.id))),
    db.query.appointmentsTable.findMany({
      where: and(
        eq(appointmentsTable.clinicId, session.user.clinic.id),
        gte(appointmentsTable.date, todayStart),
        lte(appointmentsTable.date, todayEnd),
      ),
      orderBy: asc(appointmentsTable.date),
      with: {
        patient: true,
        doctor: true,
      },
    }),
    db
      .select({
        date: clinicDay.as("date"),
        appointments: count(appointmentsTable.id),
        revenue:
          sql<number>`COALESCE(SUM(${appointmentsTable.appointmentPriceInCents}), 0)`.as(
            "revenue",
          ),
      })
      .from(appointmentsTable)
      .where(
        and(
          eq(appointmentsTable.clinicId, session.user.clinic.id),
          gte(appointmentsTable.date, rangeStart),
          lte(appointmentsTable.date, rangeEnd),
        ),
      )
      .groupBy(clinicDay)
      .orderBy(clinicDay),
  ]);

  return {
    totalRevenue,
    totalAppointments,
    totalPatients,
    totalDoctors,
    topDoctors,
    topSpecialties,
    todayAppointments,
    dailyAppointmentsData,
  };
};

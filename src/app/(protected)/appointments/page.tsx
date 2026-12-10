import { desc, eq } from "drizzle-orm";
import { Plus } from "lucide-react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import {
  PageActions,
  PageContainer,
  PageContent,
  PageDescription,
  PageHeader,
  PageHeaderContent,
  PageTitle,
} from "@/components/ui/page-container";
import { db } from "@/db";
import { appointmentsTable, doctorsTable, pacientsTable } from "@/db/schema";
import { auth } from "@/lib/auth";

import { AddAppointmentForm } from "./_components/add-appointment-form";
import { appointmentsTableColumns } from "./_components/appointment-columns";

export default async function AppointmentsPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    redirect("/authentication");
  }

  if (!session?.user?.clinic) {
    redirect("/clinic-form");
  }

  const clinicId = session.user.clinic.id;

  // independent queries: run in parallel instead of one after another
  const [doctors, patients, appointments] = await Promise.all([
    db.query.doctorsTable.findMany({
      where: eq(doctorsTable.clinicId, clinicId),
    }),
    db.query.pacientsTable.findMany({
      where: eq(pacientsTable.clinicId, clinicId),
    }),
    // only the columns the table renders, so the page payload stays small
    db.query.appointmentsTable.findMany({
      where: eq(appointmentsTable.clinicId, clinicId),
      columns: {
        id: true,
        date: true,
        appointmentPriceInCents: true,
      },
      with: {
        doctor: { columns: { name: true, speciality: true } },
        patient: { columns: { name: true } },
      },
      orderBy: desc(appointmentsTable.date),
    }),
  ]);

  return (
    <PageContainer>
      <PageHeader>
        <PageHeaderContent>
          <PageTitle>Appointments</PageTitle>
          <PageDescription>Manage clinic appointments</PageDescription>
        </PageHeaderContent>
        <PageActions>
          <AddAppointmentForm doctors={doctors} patients={patients}>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              New appointment
            </Button>
          </AddAppointmentForm>
        </PageActions>
      </PageHeader>
      <PageContent>
        <DataTable columns={appointmentsTableColumns} data={appointments} />
      </PageContent>
    </PageContainer>
  );
}

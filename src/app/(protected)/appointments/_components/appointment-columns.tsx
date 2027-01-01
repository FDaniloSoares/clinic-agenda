"use client";

import { ColumnDef } from "@tanstack/react-table";

import { appointmentsTable } from "@/db/schema";
import { formatInClinicTime } from "@/helpers/clinic-time";

import { AppointmentsTableActions } from "./appointment-table-actions";

export type AppointmentRow = Pick<
  typeof appointmentsTable.$inferSelect,
  "id" | "date" | "appointmentPriceInCents"
> & {
  patient: { name: string };
  doctor: { name: string; speciality: string };
};

export const appointmentsTableColumns: ColumnDef<AppointmentRow>[] = [
  {
    id: "patient",
    accessorKey: "patient.name",
    header: "Patient",
  },
  {
    id: "doctor",
    accessorKey: "doctor.name",
    header: "Doctor",
  },
  {
    id: "date",
    accessorKey: "date",
    header: "Date",
    cell: ({ row }) => {
      const date = row.original.date;
      return formatInClinicTime(date, "MMMM D, YYYY");
    },
  },
  {
    id: "time",
    accessorKey: "date",
    header: "Time",
    cell: ({ row }) => {
      const date = row.original.date;
      return formatInClinicTime(date, "HH:mm");
    },
  },
  {
    id: "speciality",
    accessorKey: "doctor.speciality",
    header: "Specialty",
  },
  {
    id: "price",
    accessorKey: "appointmentPriceInCents",
    header: "Price",
    cell: ({ row }) => {
      const price = row.original.appointmentPriceInCents;
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
      }).format(price / 100);
    },
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const appointment = row.original;
      return <AppointmentsTableActions appointment={appointment} />;
    },
  },
];

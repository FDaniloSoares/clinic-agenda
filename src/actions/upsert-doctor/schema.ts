import { z } from "zod";

export const upsertDoctorSchema = z
  .object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1, {
      message: "Name is required",
    }),
    speciality: z
      .string()
      .trim()
      .min(1, { message: "Specialty is required" }),
    appointmentPriceInCents: z.number().min(1, {
      message: "Appointment price is required",
    }),
    availableFromWeekday: z.number().min(0).max(6),
    availableToWeekday: z.number().min(0).max(6),
    availableFromTime: z.string().min(1, {
      message: "Start time is required",
    }),
    availableToTime: z.string().min(1, {
      message: "End time is required",
    }),
  })
  .refine(
    (data) => {
      if (data.availableFromTime < data.availableToTime) {
        return true;
      }
      return false;
    },
    {
      message: "End time must be after start time",
      path: ["availableToTime"],
    },
  );

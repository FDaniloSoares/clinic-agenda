import { z } from "zod";

export const schema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email"),
  phoneNumber: z.string().min(1, "Phone number is required"),
  sex: z.enum(["male", "female", "other"], {
    required_error: "Sex is required",
  }),
});

export type Schema = z.infer<typeof schema>;

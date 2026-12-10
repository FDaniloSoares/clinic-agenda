/**
 * Seed de demonstração: popula a clínica do usuário demo com médicos,
 * pacientes e agendamentos (90 dias atrás → 30 dias à frente).
 *
 * Uso:
 *   npm run seed:demo                 # usa john@senna.com
 *   npm run seed:demo -- outro@email  # outro usuário
 *   npm run seed:demo -- --reset      # apaga os dados da clínica antes
 */
import "dotenv/config";

import dayjs from "dayjs";
import timezone from "dayjs/plugin/timezone";
import utc from "dayjs/plugin/utc";
import { eq } from "drizzle-orm";

import { db } from "../db";
import {
  appointmentsTable,
  doctorsTable,
  pacientsTable,
  usersTable,
} from "../db/schema";

dayjs.extend(utc);
dayjs.extend(timezone);

const TZ = "America/Sao_Paulo";
const args = process.argv.slice(2);
const RESET = args.includes("--reset");
const EMAIL = args.find((a) => !a.startsWith("--")) ?? "john@senna.com";

const PAST_DAYS = 90;
const FUTURE_DAYS = 30;

// ─── Helpers ────────────────────────────────────────────────────────────────

const randomBetween = (min: number, max: number) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const pickRandom = <T>(arr: T[]): T =>
  arr[Math.floor(Math.random() * arr.length)];

/** Horário local (São Paulo) "HH:mm:ss" → "HH:mm:ss" em UTC, como o app grava. */
const localTimeToUTC = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return dayjs
    .tz("2026-01-01", TZ)
    .hour(h)
    .minute(m)
    .second(0)
    .utc()
    .format("HH:mm:ss");
};

// ─── Dados ──────────────────────────────────────────────────────────────────

// Horários em hora local de São Paulo; convertidos para UTC na gravação.
// `weight` = popularidade relativa (deixa o ranking do dashboard interessante).
const DOCTORS = [
  { name: "Dr. Ricardo Almeida", speciality: "Cardiology", appointmentPriceInCents: 35000, availableFromWeekday: 1, availableToWeekday: 5, availableFromTime: "08:00:00", availableToTime: "18:00:00", weight: 5 },
  { name: "Dr. Beatriz Monteiro", speciality: "Dermatology", appointmentPriceInCents: 28000, availableFromWeekday: 1, availableToWeekday: 5, availableFromTime: "09:00:00", availableToTime: "17:00:00", weight: 4 },
  { name: "Dr. Gustavo Ferraz", speciality: "Orthopedics", appointmentPriceInCents: 42000, availableFromWeekday: 1, availableToWeekday: 6, availableFromTime: "08:00:00", availableToTime: "14:00:00", weight: 3 },
  { name: "Dr. Larissa Campos", speciality: "Pediatrics", appointmentPriceInCents: 22000, availableFromWeekday: 1, availableToWeekday: 5, availableFromTime: "07:30:00", availableToTime: "16:00:00", weight: 4 },
  { name: "Dr. Thiago Nogueira", speciality: "Internal Medicine", appointmentPriceInCents: 18000, availableFromWeekday: 1, availableToWeekday: 6, availableFromTime: "08:00:00", availableToTime: "19:00:00", weight: 6 },
  { name: "Dr. Patrícia Lacerda", speciality: "Gynecology & Obstetrics", appointmentPriceInCents: 30000, availableFromWeekday: 2, availableToWeekday: 5, availableFromTime: "10:00:00", availableToTime: "18:00:00", weight: 3 },
];

const FIRST_NAMES_M = ["Rafael", "Eduardo", "Marcelo", "Vinícius", "André", "Rodrigo", "Fábio", "Leandro", "Caio", "Matheus", "Samuel", "Otávio", "Daniel", "Igor", "Renan", "Hugo", "Alexandre", "Murilo", "Fernando", "César"];
const FIRST_NAMES_F = ["Juliana", "Fernanda", "Carolina", "Letícia", "Priscila", "Aline", "Tatiane", "Vanessa", "Bianca", "Natália", "Sabrina", "Débora", "Luana", "Helena", "Clara", "Raquel", "Simone", "Viviane", "Paula", "Laura"];
const LAST_NAMES = ["Silva", "Santos", "Oliveira", "Pereira", "Rodrigues", "Azevedo", "Machado", "Moreira", "Barros", "Duarte", "Fonseca", "Mendes", "Cavalcanti", "Araújo", "Batista", "Peixoto", "Siqueira", "Tavares", "Lopes", "Moura"];

const slug = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const buildPatients = (clinicSuffix: string) =>
  Array.from({ length: 40 }).map((_, i) => {
    const female = i % 2 === 1;
    const first = (female ? FIRST_NAMES_F : FIRST_NAMES_M)[Math.floor(i / 2)];
    const last = LAST_NAMES[(i * 7) % LAST_NAMES.length];
    return {
      name: `${first} ${last}`,
      // email é UNIQUE no banco inteiro: sufixo da clínica evita colisão
      email: `${slug(first)}.${slug(last)}.${clinicSuffix}@demo.clinicagenda.dev`,
      phoneNumber: `119${String(80000000 + i * 1373).padStart(8, "0")}`,
      sex: (female ? "female" : "male") as "male" | "female",
    };
  });

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.email, EMAIL),
  });
  if (!user) throw new Error(`Usuário ${EMAIL} não encontrado.`);

  const link = await db.query.UserToClinicTable.findFirst({
    where: (t, { eq }) => eq(t.userId, user.id),
    with: { clinic: true },
  });
  if (!link) throw new Error(`${EMAIL} ainda não criou uma clínica.`);

  const clinicId = link.clinicId;
  console.log(`Clínica: "${link.clinic.name}" (${clinicId}) de ${EMAIL}`);

  const existing = await db.query.doctorsTable.findMany({
    where: eq(doctorsTable.clinicId, clinicId),
  });
  const existingPatients = await db.query.pacientsTable.findMany({
    where: eq(pacientsTable.clinicId, clinicId),
  });
  if (existing.length || existingPatients.length) {
    if (!RESET) {
      throw new Error(
        "A clínica já tem dados. Rode com --reset para apagar e recriar.",
      );
    }
    // appointments caem em cascata junto com médicos/pacientes
    await db.delete(appointmentsTable).where(eq(appointmentsTable.clinicId, clinicId));
    await db.delete(doctorsTable).where(eq(doctorsTable.clinicId, clinicId));
    await db.delete(pacientsTable).where(eq(pacientsTable.clinicId, clinicId));
    console.log("Dados anteriores da clínica apagados.");
  }

  const doctors = await db
    .insert(doctorsTable)
    .values(
      DOCTORS.map((d) => ({
        clinicId,
        name: d.name,
        speciality: d.speciality,
        appointmentPriceInCents: d.appointmentPriceInCents,
        availableFromWeekday: d.availableFromWeekday,
        availableToWeekday: d.availableToWeekday,
        availableFromTime: localTimeToUTC(d.availableFromTime),
        availableToTime: localTimeToUTC(d.availableToTime),
      })),
    )
    .returning();
  console.log(`${doctors.length} médicos criados.`);

  const patients = await db
    .insert(pacientsTable)
    .values(buildPatients(clinicId.slice(0, 6)).map((p) => ({ ...p, clinicId })))
    .returning();
  console.log(`${patients.length} pacientes criados.`);

  // Pool ponderado por popularidade
  const weighted = DOCTORS.flatMap((d, i) =>
    Array.from({ length: d.weight }).map(() => ({ ...d, db: doctors[i] })),
  );

  const today = dayjs().tz(TZ).startOf("day");
  const appointments: (typeof appointmentsTable.$inferInsert)[] = [];

  for (let offset = -PAST_DAYS; offset <= FUTURE_DAYS; offset++) {
    const day = today.add(offset, "day");
    const weekday = day.day();
    if (weekday === 0) continue; // domingo fechado

    // Volume: cresce levemente ao longo do tempo (clínica em crescimento),
    // sábado mais fraco, futuro vai rareando (agenda ainda enchendo).
    const growth = 1 + (offset + PAST_DAYS) / (PAST_DAYS * 2);
    let base = weekday === 6 ? randomBetween(2, 5) : randomBetween(6, 12);
    if (offset > 0) base = Math.round(base * Math.max(0.25, 1 - offset / 35));
    const count = Math.max(1, Math.round(base * growth));

    const used = new Set<string>();
    for (let i = 0; i < count; i++) {
      for (let attempt = 0; attempt < 15; attempt++) {
        const doc = pickRandom(weighted);
        if (weekday < doc.availableFromWeekday || weekday > doc.availableToWeekday) continue;

        const [fh, fm] = doc.availableFromTime.split(":").map(Number);
        const [th, tm] = doc.availableToTime.split(":").map(Number);
        const slots = Math.floor((th * 60 + tm - (fh * 60 + fm)) / 30);
        const slotStart = fh * 60 + fm + randomBetween(0, slots - 1) * 30;
        const key = `${doc.db.id}-${slotStart}`;
        if (used.has(key)) continue;
        used.add(key);

        appointments.push({
          clinicId,
          doctorId: doc.db.id,
          patientId: pickRandom(patients).id,
          date: day.hour(Math.floor(slotStart / 60)).minute(slotStart % 60).toDate(),
          appointmentPriceInCents: doc.appointmentPriceInCents,
        });
        break;
      }
    }
  }

  for (let i = 0; i < appointments.length; i += 200) {
    await db.insert(appointmentsTable).values(appointments.slice(i, i + 200));
  }
  console.log(`${appointments.length} agendamentos criados.`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Erro:", err.message ?? err);
  process.exit(1);
});

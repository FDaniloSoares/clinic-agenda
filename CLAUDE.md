# CLAUDE.md

Guia para agentes de código trabalhando neste repositório. Visão de produto e setup completo estão no `README.md`.

## Comandos

```bash
npm run dev            # Next.js dev server (Turbopack) em http://localhost:3000
npm run build          # build de produção
npm run lint           # ESLint (next/core-web-vitals + simple-import-sort)
npm test               # Vitest (tests/), com Postgres em memória (PGlite)
npm run seed           # popula médicos/pacientes/agendamentos na PRIMEIRA clínica do banco
npx drizzle-kit generate   # gera migration a partir de src/db/schema.ts
npx drizzle-kit migrate    # aplica migrations em ./drizzle
stripe listen --forward-to localhost:3000/api/stripe/webhook   # webhooks locais
```

Valide mudanças com `npm run lint`, `npm test` e `npm run build`. Os testes aplicam as migrations de `./drizzle` em um PGlite novo e nunca usam o `DATABASE_URL`; sessão e `next/*` são mockados em `tests/setup.ts`.

O seed exige que já exista uma clínica (crie uma conta e passe pelo `/clinic-form` antes).

## Stack

Next.js 15 (App Router, RSC) · React 19 · TypeScript · Tailwind v4 · shadcn/ui · Drizzle ORM + PostgreSQL (`node-postgres`) · better-auth · next-safe-action · React Hook Form + Zod · TanStack Query/Table · nuqs · Stripe.

Alias de import: `@/*` → `src/*`.

## Arquitetura

- **Rotas protegidas** ficam em `src/app/(protected)/`. **Não existe `middleware.ts`**: cada `page.tsx` (server component) faz a guarda manualmente:
  ```ts
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect("/authentication");
  if (!session.user.clinic) redirect("/clinic-form");
  ```
  Toda página nova em `(protected)` deve repetir esse padrão.
- **Sessão enriquecida**: `src/lib/auth.ts` usa o plugin `customSession` para anexar `user.clinic` (`{ id, name }`) e `user.plan` à sessão. Por ora usa só a primeira clínica do usuário (TODO no código). No client, use `authClient` de `src/lib/auth-client.ts` (tipado com `customSessionClient<typeof auth>`).
- **Multi-tenant**: doctors, pacients e appointments têm `clinicId`. Sempre derive o `clinicId` de `session.user.clinic.id`, nunca do input do cliente, e filtre queries por ele.
- **Mutations** = server actions em `src/actions/<nome-kebab>/index.ts` (`"use server"`), construídas com `actionClient` (`src/lib/safe-action.ts`):
  ```ts
  export const x = actionClient.schema(zodSchema).action(async ({ parsedInput }) => { ... revalidatePath("/rota"); });
  ```
  Schemas reutilizados no form ficam em `schema.ts` ao lado. Cada action checa sessão/clínica e termina com `revalidatePath`. Para mostrar uma mensagem ao usuário, lance `ActionError` (`src/lib/safe-action.ts`); qualquer outro erro chega ao client como mensagem genérica. Updates/deletes por id também filtram por `clinicId`. No client, chame via `useAction` do `next-safe-action/hooks`.
- **Leitura de dados**: direto no server component via `db.query.*` / Drizzle. Agregações do dashboard em `src/data/get-dashboard.ts` (queries em `Promise.all`). Filtro de período do dashboard vem dos search params `from`/`to` (`YYYY-MM-DD`).
- **Componentes de rota** ficam colocados: `_components/`, `_constants/`, `_helpers/` dentro da pasta da rota. `src/components/ui/` é shadcn (gerado; edite com cuidado).

## Banco (`src/db/schema.ts`)

- Tabelas: `users`, `sessions`, `accounts`, `verifications` (better-auth, `usePlural: false`; os `modelName` em `src/lib/auth.ts` são os nomes dos exports, ex. `usersTable`), `clinics`, `user_to_clinic`, `doctors`, `pacients`, `appointments`.
- Atenção à grafia: a tabela/export de pacientes é **`pacients` / `pacientsTable`** (não "patients"). Não renomeie sem migration.
- Dinheiro sempre em centavos (`appointmentPriceInCents`); formate com `src/helpers/currency.ts`.
- Disponibilidade do médico: `availableFromWeekday`/`availableToWeekday` (0 = domingo) e `availableFromTime`/`availableToTime` como `HH:mm:ss` **em UTC**. `upsert-doctor` converte do horário da clínica para UTC; `get-available-times` converte de volta.
- Fuso: use sempre `src/helpers/clinic-time.ts` (`America/Sao_Paulo`), nunca a hora local do servidor (UTC na Vercel) ou do navegador. O dia do agendamento vai do client para as actions como `YYYY-MM-DD`.
- Índices únicos: `appointments (doctor_id, date)` impede agendamento duplicado; `pacients (clinic_id, email)` permite o mesmo paciente em clínicas diferentes.
- Slots de 30 min entre 05:00 e 23:30 (`src/helpers/time.ts`).
- Após alterar o schema: `npx drizzle-kit generate` e commitar a migration em `drizzle/`.

## Stripe

- `create-stripe-checkout` cria sessão de assinatura com `subscription_data.metadata.userId`.
- `src/app/api/stripe/webhook/route.ts`: `invoice.paid` → grava `stripeCustomerId`, `stripeSubscriptionId`, `plan = "essential"` no usuário; `customer.subscription.deleted` → zera esses campos.
- O plano fica no **usuário** (`users.plan`), não na clínica. O limite de 3 médicos (`MAX_DOCTORS` em `src/helpers/plan.ts`) vale para toda clínica, com ou sem assinatura, e só bloqueia novos cadastros. Ter assinatura ativa ainda não é exigido para usar o app.

## Variáveis de ambiente (`.env`, ignorado pelo git)

`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_APP_URL` (URLs de retorno do checkout), `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_ESSENTIAL_PLAN_PRICE_ID`, `STRIPE_WEBHOOK_SECRET`, `NEXT_PUBLIC_STRIPE_CUSTOMER_PORTAL_URL`.

## Convenções

- Imports ordenados pelo `simple-import-sort` (erro de lint se fora de ordem); Prettier com `prettier-plugin-tailwindcss`.
- Todo texto da UI, mensagens de validação/erro e dados de demo em **inglês** (sem locale pt-BR no dayjs/date-fns). Valores monetários em **USD** (`formatCurrency` em `src/helpers/currency.ts`, `$350.00`; inputs com `prefix="$"`, decimal `.`). Datas com `dayjs` (plugins `utc`/`timezone` onde há conversão).
- Tema claro/escuro via `next-themes` (`src/providers/theme-provider.tsx`, botão em `src/components/theme-toggle.tsx`). Use tokens do tema (`bg-background`, `text-muted-foreground`, `border-border`...) em vez de cores fixas como `text-gray-600`; o logo tem variante `public/Logo-dark.svg`.
- Favicon: `src/app/icon.svg` (convenção do Next), recortado do ícone do logo.
- Feedback ao usuário com `sonner` (`toast`).
- Performance: funções da Vercel fixadas em `gru1` (São Paulo, mesma região do Neon) via `vercel.json`. Rotas protegidas têm `loading.tsx` com `Skeleton`. `DataTable` pagina no cliente (`pageSize`, padrão 10); em listas grandes selecione só as colunas usadas e rode queries independentes em `Promise.all`.

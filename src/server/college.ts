import { db } from "@/lib/db";
import { duesSummary, dueStatus, eventSummary, sponsorshipStatus } from "@/lib/college";
import { HttpError, requireWorkspaceMember } from "./workspaces";
import { pythonPost } from "./python-api";

export async function createEvent(
  userId: string,
  workspaceId: string,
  input: { name: string; description?: string; venue?: string; startsOn: string; endsOn?: string; budgetPaise: number },
) {
  await requireWorkspaceMember(userId, workspaceId, "finance:manage");
  const writtenByPython = await pythonPost<Record<string, unknown>>("/db/create-event", {
    user_id: userId, workspace_id: workspaceId, name: input.name,
    description: input.description ?? null, venue: input.venue ?? null,
    starts_on: input.startsOn, ends_on: input.endsOn ?? null, budget_paise: input.budgetPaise,
  });
  if (writtenByPython) return writtenByPython as never;
  return db.clubEvent.create({
    data: {
      workspaceId,
      name: input.name,
      description: input.description,
      venue: input.venue,
      startsOn: new Date(input.startsOn),
      endsOn: input.endsOn ? new Date(input.endsOn) : null,
      budgetPaise: input.budgetPaise,
    },
  });
}

export async function listEvents(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const events = await db.clubEvent.findMany({
    where: { workspaceId },
    include: {
      expenses: { select: { status: true, claimedAmountPaise: true, approvedAmountPaise: true } },
      sponsorships: { select: { promisedPaise: true, receivedPaise: true } },
    },
    orderBy: { startsOn: "asc" },
  });
  return Promise.all(events.map(async (e) => {
    const fromPython = await pythonPost<Record<string, number | boolean>>("/college/event-summary", {
      budget_paise: e.budgetPaise,
      expenses: e.expenses.map((x) => ({ status: x.status, claimed_amount_paise: x.claimedAmountPaise, approved_amount_paise: x.approvedAmountPaise })),
      sponsorships: e.sponsorships.map((s) => ({ promised_paise: s.promisedPaise, received_paise: s.receivedPaise })),
    });
    const summary = fromPython
      ? {
          budgetPaise: Number(fromPython.budget_paise),
          approvedSpendPaise: Number(fromPython.approved_spend_paise),
          pendingSpendPaise: Number(fromPython.pending_spend_paise),
          sponsorshipPromisedPaise: Number(fromPython.sponsorship_promised_paise),
          sponsorshipReceivedPaise: Number(fromPython.sponsorship_received_paise),
          netPaise: Number(fromPython.net_paise),
          budgetUsedPercent: Number(fromPython.budget_used_percent),
          overBudget: Boolean(fromPython.over_budget),
        }
      : eventSummary({ budgetPaise: e.budgetPaise, expenses: e.expenses, sponsorships: e.sponsorships });
    return {
      id: e.id, name: e.name, description: e.description, venue: e.venue,
      startsOn: e.startsOn, endsOn: e.endsOn, status: e.status,
      expenseCount: e.expenses.length, summary,
    };
  }));
}

/** Tag (or untag) an expense to a college event. */
export async function tagExpenseEvent(userId: string, workspaceId: string, expenseId: string, eventId: string | null) {
  await requireWorkspaceMember(userId, workspaceId, "expense:create");
  const expense = await db.expense.findFirst({ where: { id: expenseId, workspaceId } });
  if (!expense) throw new HttpError(404, "Expense not found");
  if (eventId) {
    const event = await db.clubEvent.findFirst({ where: { id: eventId, workspaceId } });
    if (!event) throw new HttpError(404, "Event not found");
  }
  return db.expense.update({ where: { id: expenseId }, data: { eventId } });
}

export async function createSponsorship(
  userId: string,
  workspaceId: string,
  input: { sponsorName: string; contactName?: string; promisedPaise: number; eventId?: string; note?: string },
) {
  await requireWorkspaceMember(userId, workspaceId, "finance:manage");
  if (input.promisedPaise <= 0) throw new HttpError(400, "Promised amount must be positive");
  if (input.eventId) {
    const event = await db.clubEvent.findFirst({ where: { id: input.eventId, workspaceId } });
    if (!event) throw new HttpError(404, "Event not found");
  }
  return db.sponsorship.create({ data: { workspaceId, ...input } });
}

export async function recordSponsorshipReceipt(userId: string, workspaceId: string, sponsorshipId: string, amountPaise: number) {
  await requireWorkspaceMember(userId, workspaceId, "finance:manage");
  if (amountPaise <= 0) throw new HttpError(400, "Amount must be positive");
  const sponsorship = await db.sponsorship.findFirst({ where: { id: sponsorshipId, workspaceId } });
  if (!sponsorship) throw new HttpError(404, "Sponsorship not found");
  const writtenByPython = await pythonPost<Record<string, unknown>>("/db/sponsorship-receipt", {
    user_id: userId, workspace_id: workspaceId, sponsorship_id: sponsorshipId, amount_paise: amountPaise,
  });
  if (writtenByPython) return writtenByPython as never;
  const receivedPaise = sponsorship.receivedPaise + amountPaise;
  const fromPython = await pythonPost<{ status: string }>("/college/sponsorship-status", {
    promised_paise: sponsorship.promisedPaise, received_paise: receivedPaise,
  });
  const status = (fromPython?.status ?? sponsorshipStatus(sponsorship.promisedPaise, receivedPaise)) as ReturnType<typeof sponsorshipStatus>;
  return db.sponsorship.update({ where: { id: sponsorshipId }, data: { receivedPaise, status } });
}

export async function listSponsorships(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  return db.sponsorship.findMany({
    where: { workspaceId },
    include: { event: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });
}

/** Create dues for every current member for a period (idempotent per member). */
export async function createDuesForAllMembers(userId: string, workspaceId: string, periodLabel: string, amountPaise: number) {
  await requireWorkspaceMember(userId, workspaceId, "finance:manage");
  if (amountPaise <= 0) throw new HttpError(400, "Amount must be positive");
  const writtenByPython = await pythonPost<{ created: number; members: number }>("/db/create-dues", {
    user_id: userId, workspace_id: workspaceId, period_label: periodLabel, amount_paise: amountPaise,
  });
  if (writtenByPython) return writtenByPython;
  const members = await db.workspaceMember.findMany({ where: { workspaceId } });
  let created = 0;
  for (const m of members) {
    const existing = await db.membershipDue.findUnique({
      where: { workspaceId_userId_periodLabel: { workspaceId, userId: m.userId, periodLabel } },
    });
    if (!existing) {
      await db.membershipDue.create({ data: { workspaceId, userId: m.userId, periodLabel, amountPaise } });
      created += 1;
    }
  }
  return { created, members: members.length };
}

export async function recordDuePayment(userId: string, workspaceId: string, dueId: string, amountPaise: number) {
  await requireWorkspaceMember(userId, workspaceId, "finance:manage");
  if (amountPaise <= 0) throw new HttpError(400, "Amount must be positive");
  const due = await db.membershipDue.findFirst({ where: { id: dueId, workspaceId } });
  if (!due) throw new HttpError(404, "Due not found");
  if (due.status === "WAIVED") throw new HttpError(400, "This due was waived");
  const writtenByPython = await pythonPost<Record<string, unknown>>("/db/due-payment", {
    user_id: userId, workspace_id: workspaceId, due_id: dueId, amount_paise: amountPaise,
  });
  if (writtenByPython) return writtenByPython as never;
  const paidPaise = Math.min(due.paidPaise + amountPaise, due.amountPaise);
  const fromPython = await pythonPost<{ status: string }>("/college/due-status", {
    amount_paise: due.amountPaise, paid_paise: paidPaise,
  });
  const status = (fromPython?.status ?? dueStatus(due.amountPaise, paidPaise)) as ReturnType<typeof dueStatus>;
  return db.membershipDue.update({ where: { id: dueId }, data: { paidPaise, status } });
}

export async function waiveDue(userId: string, workspaceId: string, dueId: string, note: string) {
  await requireWorkspaceMember(userId, workspaceId, "finance:manage");
  if (!note.trim()) throw new HttpError(400, "A waiver needs a reason");
  const due = await db.membershipDue.findFirst({ where: { id: dueId, workspaceId } });
  if (!due) throw new HttpError(404, "Due not found");
  return db.membershipDue.update({ where: { id: dueId }, data: { status: "WAIVED", note } });
}

export async function listDues(userId: string, workspaceId: string) {
  await requireWorkspaceMember(userId, workspaceId);
  const dues = await db.membershipDue.findMany({
    where: { workspaceId },
    include: { user: { select: { name: true, email: true } } },
    orderBy: [{ periodLabel: "desc" }, { createdAt: "asc" }],
  });
  const fromPython = await pythonPost<Record<string, number>>("/college/dues-summary", {
    dues: dues.map((d) => ({ amount_paise: d.amountPaise, paid_paise: d.paidPaise, status: d.status })),
  });
  const summary = fromPython
    ? {
        totalDuePaise: Number(fromPython.total_due_paise),
        collectedPaise: Number(fromPython.collected_paise),
        pendingMembers: Number(fromPython.pending_members),
        paidMembers: Number(fromPython.paid_members),
      }
    : duesSummary(dues);
  return { dues, summary };
}

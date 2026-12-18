"use server";

import { compare } from "bcryptjs";
import { ActivityType, Stage, TaskPriority, TaskStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, destroySession, requireActor } from "../lib/auth";
import { db } from "../lib/db";
import { normalizeName } from "../lib/lead";

const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const optional = (form: FormData, key: string, max = 300) => z.string().max(max).parse(field(form, key)) || null;
function safeWebsite(form: FormData) {
  const value = optional(form, "websiteUrl");
  if (!value) return null;
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) throw new Error("Website không hợp lệ");
  return value;
}

export async function login(form: FormData) {
  const email = field(form, "email").toLowerCase();
  const password = field(form, "password");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await compare(password, user.passwordHash))) redirect("/login?error=1");
  await createSession(user.id);
  redirect("/");
}

export async function logout() { await destroySession(); redirect("/login"); }

export async function createLead(form: FormData) {
  const actor = await requireActor();
  const businessName = z.string().min(2).max(200).parse(field(form, "businessName"));
  const source = z.string().min(5).max(300).parse(field(form, "source"));
  if (form.get("permission") !== "on") throw new Error("Cần xác nhận quyền sử dụng dữ liệu");
  const lead = await db.lead.create({ data: { workspaceId: actor.workspaceId, ownerUserId: actor.user.id, businessName, businessNameNormalized: normalizeName(businessName), industry: optional(form, "industry"), locationText: optional(form, "locationText"), phone: optional(form, "phone"), email: optional(form, "email"), websiteUrl: safeWebsite(form), sourceType: "authorized_manual", notes: [optional(form, "notes", 4000), `Nguồn do người dùng khai báo: ${source}\nNgày nhập: ${new Date().toISOString().slice(0, 10)}\nThông tin chưa được xác minh tự động.`].filter(Boolean).join("\n\n") } });
  revalidatePath("/"); revalidatePath("/leads");
  redirect(`/leads/${lead.id}`);
}

export async function updateLead(form: FormData) {
  const actor = await requireActor();
  const id = field(form, "id");
  const businessName = z.string().min(2).max(200).parse(field(form, "businessName"));
  await db.lead.updateMany({ where: { id, workspaceId: actor.workspaceId, archivedAt: null }, data: { businessName, businessNameNormalized: normalizeName(businessName), industry: optional(form, "industry"), locationText: optional(form, "locationText"), phone: optional(form, "phone"), email: optional(form, "email"), websiteUrl: safeWebsite(form), notes: optional(form, "notes", 5000) } });
  revalidatePath(`/leads/${id}`);
  revalidatePath("/leads"); revalidatePath("/");
}

export async function archiveLead(form: FormData) {
  const actor = await requireActor();
  await db.lead.updateMany({ where: { id: field(form, "id"), workspaceId: actor.workspaceId }, data: { archivedAt: new Date() } });
  revalidatePath("/leads"); revalidatePath("/");
  redirect("/leads");
}

export async function changeStage(form: FormData) {
  const actor = await requireActor();
  const id = field(form, "id");
  const stage = z.nativeEnum(Stage).parse(field(form, "stage"));
  await db.$transaction(async (tx) => {
    const lead = await tx.lead.findFirst({ where: { id, workspaceId: actor.workspaceId, archivedAt: null } });
    if (!lead || lead.stage === stage) return;
    await tx.lead.update({ where: { id }, data: { stage } });
    await tx.activity.create({ data: { leadId: id, userId: actor.user.id, type: ActivityType.STATUS_CHANGED, summary: `${lead.stage} → ${stage}` } });
  });
  revalidatePath("/pipeline"); revalidatePath(`/leads/${id}`); revalidatePath("/leads"); revalidatePath("/");
}

export async function addActivity(form: FormData) {
  const actor = await requireActor();
  const leadId = field(form, "leadId");
  const lead = await db.lead.findFirst({ where: { id: leadId, workspaceId: actor.workspaceId, archivedAt: null }, select: { id: true } });
  if (!lead) return;
  const summary = z.string().min(1).max(2000).parse(field(form, "summary"));
  const type = z.nativeEnum(ActivityType).parse(field(form, "type"));
  await db.activity.create({ data: { leadId, userId: actor.user.id, type, summary } });
  revalidatePath(`/leads/${leadId}`);
}

export async function createTask(form: FormData) {
  const actor = await requireActor();
  const leadId = field(form, "leadId");
  const lead = await db.lead.findFirst({ where: { id: leadId, workspaceId: actor.workspaceId, archivedAt: null }, select: { id: true } });
  if (!lead) return;
  const title = z.string().min(2).max(200).parse(field(form, "title"));
  const dueText = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/).parse(field(form, "dueAt"));
  const dueAt = z.coerce.date().parse(dueText + ":00+07:00");
  const priority = z.nativeEnum(TaskPriority).parse(field(form, "priority") || "MEDIUM");
  await db.task.create({ data: { leadId, title, dueAt, priority, assignedToId: actor.user.id } });
  revalidatePath("/"); revalidatePath("/tasks"); revalidatePath(`/leads/${leadId}`);
}

export async function updateTask(form: FormData) {
  const actor = await requireActor();
  const id = field(form, "id");
  const status = z.nativeEnum(TaskStatus).parse(field(form, "status"));
  const task = await db.task.findFirst({ where: { id, lead: { workspaceId: actor.workspaceId } } });
  if (!task) return;
  await db.$transaction(async (tx) => {
    await tx.task.update({ where: { id }, data: { status } });
    if (status === "DONE" && task.status !== "DONE") await tx.activity.create({ data: { leadId: task.leadId, userId: actor.user.id, type: "TASK_COMPLETED", summary: task.title } });
  });
  revalidatePath("/"); revalidatePath("/tasks"); revalidatePath(`/leads/${task.leadId}`);
}

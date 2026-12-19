import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createHash, randomUUID } from "node:crypto";

// Explicit, one-time test for the isolated Neon staging project. Never run
// as part of a normal build. No secrets or account identifiers are logged.
async function main() {
  const { SAOLEAD_STAGING_SMOKE, SAOLEAD_DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (SAOLEAD_STAGING_SMOKE !== "1" || !SAOLEAD_DATABASE_URL || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.error("Refusing smoke test: explicit staging authorization and environment required");
    process.exitCode = 1;
    return;
  }

  const db = new PrismaClient({ datasourceUrl: SAOLEAD_DATABASE_URL });
  let phase = "admin verification";
  try {
    const user = await db.user.findUnique({
      where: { email: ADMIN_EMAIL.toLowerCase() },
      select: {
        id: true,
        passwordHash: true,
        memberships: {
          where: { workspace: { slug: "saobeo" } },
          select: { workspaceId: true, role: true },
        },
      },
    });
    const membership = user?.memberships.find((item) => item.role === "ADMIN");
    if (!user || !membership || !(await bcrypt.compare(ADMIN_PASSWORD, user.passwordHash))) {
      throw new Error("Admin verification failed");
    }
    console.log("STAGING ADMIN HASH AND MEMBERSHIP VERIFIED");

    phase = "CRM transaction";
    const workspaceId = membership.workspaceId;
    const tokenHash = createHash("sha256").update(randomUUID()).digest("hex");
    const rollback = new Error("ROLLBACK_STAGING_SMOKE");
    let leadId;
    try {
      await db.$transaction(async (tx) => {
        const lead = await tx.lead.create({ data: {
          workspaceId, ownerUserId: user.id, businessName: `STAGING SMOKE ${randomUUID()}`,
          businessNameNormalized: "staging smoke", industry: "Cafe", locationText: "Da Lat",
          sourceType: "STAGING_SMOKE",
        } });
        leadId = lead.id;
        if (!(await tx.lead.findFirst({ where: { id: leadId, workspaceId } }))) throw new Error("Read failed");
        const updated = await tx.lead.update({ where: { id: leadId }, data: { stage: "CONTACTED" } });
        if (updated.stage !== "CONTACTED") throw new Error("Update failed");
        await tx.activity.create({ data: { leadId, userId: user.id, type: "NOTE", summary: "STAGING SMOKE" } });
        await tx.task.create({ data: { leadId, assignedToId: user.id, title: "STAGING SMOKE", dueAt: new Date(Date.now() + 86400000) } });
        await tx.session.create({ data: { userId: user.id, tokenHash, expiresAt: new Date(Date.now() + 60000) } });
        if (!(await tx.session.findUnique({ where: { tokenHash } }))) throw new Error("Session lookup failed");
        // Intentional rollback: never retain synthetic CRM records or sessions.
        throw rollback;
      }, { maxWait: 15000, timeout: 30000 });
    } catch (error) {
      if (error !== rollback) throw error;
    }

    phase = "rollback verification";
    if (!leadId || await db.lead.findUnique({ where: { id: leadId } }) || await db.session.findUnique({ where: { tokenHash } })) {
      throw new Error("Rollback failed");
    }
    console.log("STAGING CRM CREATE/READ/UPDATE, ACTIVITY, TASK, SESSION, ROLLBACK VERIFIED");
  } catch {
    console.error(`STAGING VERIFICATION FAILED: ${phase}`);
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}

await main();

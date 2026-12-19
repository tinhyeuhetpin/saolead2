import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { transform, release } from "./overture-transform.mjs";
const path = process.argv[2];
if (!path) throw new Error("Specify Overture GeoJSON download");
const input = JSON.parse(await readFile(path, "utf8"));
if (input.type !== "FeatureCollection" || !Array.isArray(input.features)) throw new Error("Invalid GeoJSON input");
const rows = transform(input.features);
const summary = rows.reduce((r,p) => {
  const key = p.area+" | "+p.industry;
  r[key] ??= { total:0, phones:0 };
  r[key].total++; if(p.hasPhone) r[key].phones++;
  return r;
}, {});
console.log(JSON.stringify({release,raw:input.features.length,eligible:rows.length,withPhone:rows.filter(p=>p.hasPhone).length,byAreaIndustry:summary}));
if (process.argv.includes("--dry-run")) process.exit(0);
if (process.env.SAOLEAD_DIRECTORY_IMPORT !== "1" || !process.env.SAOLEAD_DATABASE_URL_UNPOOLED) throw new Error("Explicit staging import and isolated Neon connection required");
if (rows.length < 10) throw new Error("Source unexpectedly empty; not importing");
const db = new PrismaClient({datasourceUrl:process.env.SAOLEAD_DATABASE_URL_UNPOOLED});
try {
  let inserted=0;
  for(let i=0;i<rows.length;i+=500) {
    const result=await db.openDirectoryPlace.createMany({data:rows.slice(i,i+500),skipDuplicates:true});
    inserted+=result.count;
  }
  const total=await db.openDirectoryPlace.count({where:{sourceRelease:release}});
  const withPhone=await db.openDirectoryPlace.count({where:{sourceRelease:release,hasPhone:true}});
  if(total<rows.length) throw new Error("Directory import incomplete");
  console.log("OPEN DIRECTORY IMPORT VERIFIED",JSON.stringify({inserted,total,withPhone,release}));
} finally { await db.$disconnect(); }

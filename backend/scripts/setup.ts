import { readFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../src/config/prisma.js";
import { normalizeDrugName } from "../src/modules/drugs/drugs.routes.js";
import { email, password } from "../src/modules/auth/identity.js";

const apply = process.argv.includes("--apply");
try {
  if (process.argv.includes("--admin")) {
    const address = email.parse(process.env.INITIAL_ADMIN_EMAIL);
    const secret = password.refine(p => p.length >= 16).parse(process.env.INITIAL_ADMIN_PASSWORD);
    if (await prisma.adminUser.count()) throw Error("Existing administrators found. No changes made.");
    if (apply) await prisma.adminUser.create({data:{fullName:"مدير النظام",email:address,role:"SUPER_ADMIN",passwordHash:await bcrypt.hash(secret,12)}});
    console.log(apply ? "Administrator created. Remove bootstrap variables." : "Administrator input valid.");
  } else {
    const file = process.env.DRUG_DICTIONARY_PATH;
    if (!file) throw Error("Set DRUG_DICTIONARY_PATH");
    const input = z.object({source:z.string().trim().min(1).max(100), names:z.array(z.string().trim().min(1).max(255)).nonempty()})
      .parse(JSON.parse(readFileSync(file,"utf8").replace(/^\uFEFF/,"")));
    const entries = new Map(input.names.map(name => [normalizeDrugName(name),name]));
    for (const key of entries.keys()) if (!key || key.length > 255) throw Error("Invalid normalized name");
    const rows = Array.from(entries, ([normalizedName,drugName]) => ({normalizedName,drugName,source:input.source}));
    const missing = await prisma.$transaction(async tx => {
      if (apply) await tx.$executeRaw`LOCK TABLE drug_dictionary IN SHARE ROW EXCLUSIVE MODE`;
      const known = new Set((await tx.drugDictionary.findMany({select:{normalizedName:true}})).map(r => r.normalizedName));
      const add = rows.filter(r => !known.has(r.normalizedName));
      if (apply) for (let i=0;i<add.length;i+=1000) await tx.drugDictionary.createMany({data:add.slice(i,i+1000)});
      return add.length;
    },{timeout:120000});
    console.log({apply,unique:entries.size,newEntries:missing});
  }
} catch {
  console.error("Setup failed. Check the input, database and existing administrators. No credentials printed.");
  process.exitCode=1;
} finally { await prisma.$disconnect(); }

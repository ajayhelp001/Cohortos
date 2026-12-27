import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { PrismaClient } from '@prisma/client';
import { readBackup } from './backup.mjs';

const fail = message => { throw Error(message); };
const option = name => {
  const at = process.argv.indexOf(name);
  return at > 0 && at + 1 < process.argv.length ? process.argv[at + 1] : null;
};
const apply = process.argv.includes('--apply');
const casePath = option('--case-file');
const backupPath = option('--backup');
const outputDir = resolve(option('--output-dir') || '.private/owner-recovery-cases');
const safeFile = path => {
  if (!path || !existsSync(path)) fail('Required case or backup file is missing.');
  const info = lstatSync(path);
  if (!info.isFile() || info.isSymbolicLink()) fail('A regular file is required.');
  if (process.platform !== 'win32' && (info.mode & 0o077)) fail('Restrict case and backup files to their owner.');
  return info;
};
const hash = value => createHash('sha256').update(value).digest('hex');

async function main() {
  const backupKeyPath = process.env.NODE_ENV === 'test' && process.env.OWNER_RECOVERY_BACKUP_KEY_FILE
    ? process.env.OWNER_RECOVERY_BACKUP_KEY_FILE : '.private/backup.key';
  if (!existsSync('apps/api/prisma/schema.prisma') || !existsSync(backupKeyPath))
    fail('Run from the CohortOS root with the protected backup key present.');
  safeFile(casePath);
  const backupInfo = safeFile(backupPath);
  if (Date.now() - backupInfo.mtimeMs > 60 * 60 * 1000 || backupInfo.mtimeMs > Date.now() + 60000)
    fail('Take and authenticate a fresh encrypted database backup before recovery.');
  const snapshot = readBackup(backupPath,backupKeyPath).toString('utf8');
  if (!/CREATE TABLE `?user`?/i.test(snapshot) || !/CREATE TABLE `?loginsession`?/i.test(snapshot))
    fail('The authenticated backup does not contain account and session tables.');
  const details = JSON.parse(readFileSync(casePath, 'utf8'));
  if (!details || typeof details !== 'object' || Array.isArray(details) ||
      Object.keys(details).sort().join(',') !== 'approvedBy,caseId,method,notes,ownerEmail,verifiedBy' ||
      !/^[A-Za-z0-9_-]{6,60}$/.test(details.caseId) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.ownerEmail) ||
      !['VIDEO_CALL','DOCUMENT_CHECK','REGISTERED_MOBILE_CALLBACK'].includes(details.method) ||
      ![details.verifiedBy,details.approvedBy].every(name => typeof name === 'string' && name.trim().length >= 3 && name.length <= 120) ||
      details.verifiedBy.trim().toLowerCase() === details.approvedBy.trim().toLowerCase() ||
      typeof details.notes !== 'string' || details.notes.trim().length < 30 || details.notes.length > 2000)
    fail('The verification case needs a case ID, Owner email, method, notes and two distinct reviewers.');
  const runtime = process.env.DATABASE_URL || parseEnv(readFileSync('apps/api/.env','utf8')).DATABASE_URL;
  const recovery = process.env.DATABASE_RECOVERY_URL;
  if (!runtime || !recovery) fail('Set separate runtime and recovery database connections.');
  const appUrl = new URL(runtime), recoveryUrl = new URL(recovery);
  if (appUrl.protocol !== 'mysql:' || recoveryUrl.protocol !== 'mysql:' ||
      appUrl.hostname !== recoveryUrl.hostname || appUrl.port !== recoveryUrl.port ||
      appUrl.pathname !== recoveryUrl.pathname || appUrl.username === recoveryUrl.username ||
      !recoveryUrl.password) fail('Recovery credentials must be separate and point to the same database.');
  const key = Buffer.from(process.env.INTEGRATION_KEY || '', 'hex');
  if (key.length !== 32) fail('The original integration encryption key is required.');
  const digest = hash(JSON.stringify(details));
  const action = 'OWNER_RECOVERY_OFFLINE:' + hash(details.caseId).slice(0, 40);
  const db = new PrismaClient({ datasourceUrl: recovery, log: [], errorFormat: 'minimal' });
  try {
    const owners = await db.user.findMany({ where: { platformOwner: true }, select: {
      id: true, email: true, totp: true, recovery: true, totpResetRequired: true,
    }, take: 2 });
    let active = false;
    try { active = JSON.parse(owners[0]?.totp || 'null')?.state === 'active'; } catch { /* Refuse malformed state. */ }
    if (owners.length !== 1 || owners[0].email?.toLowerCase() !== details.ownerEmail.toLowerCase() ||
        !active || owners[0].totpResetRequired)
      fail('Owner account is unavailable or no longer has an active authenticator.');
    if (!snapshot.split(/\r?\n/).some(line => /^INSERT INTO `?user`? VALUES /i.test(line) &&
        line.includes("'"+owners[0].id+"'")))
      fail('The authenticated backup does not include this Owner record.');
    if (await db.companyAuditEvent.count({ where: { action } })) fail('This recovery case was already used.');
    if (!apply) {
      console.log('Dry run passed. Review the case and backup, then run with --apply to reset this Owner.');
      return;
    }
    mkdirSync(outputDir,{recursive:true,mode:0o700});
    if (process.platform !== 'win32' && (lstatSync(outputDir).mode & 0o077))
      fail('Restrict the recovery output directory to its owner.');
    const codeFile = resolve(outputDir,basename(details.caseId)+'-'+digest.slice(0,12)+'.code');
    const evidenceFile = resolve(outputDir,basename(details.caseId)+'-'+digest.slice(0,12)+'.enc');
    const bridge = randomBytes(8).toString('hex');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm',key,iv);
    const body = Buffer.concat([cipher.update(JSON.stringify(details),'utf8'),cipher.final()]);
    let codeWritten=false, evidenceWritten=false;
    try {
      writeFileSync(codeFile,bridge+'\n',{flag:'wx',mode:0o600}); codeWritten=true;
      writeFileSync(evidenceFile,Buffer.concat([iv,cipher.getAuthTag(),body]),{flag:'wx',mode:0o600}); evidenceWritten=true;
      await db.$transaction(async tx => {
        if (await tx.companyAuditEvent.count({ where: { action } })) fail('This recovery case was already used.');
        const changed = await tx.user.updateMany({ where: {
          id: owners[0].id, platformOwner: true, totp: owners[0].totp,
          recovery: owners[0].recovery, totpResetRequired: false,
        }, data: { totp: null, recovery: JSON.stringify([hash(bridge)]), lastStep: 0,
          totpResetRequired: true } });
        if (changed.count !== 1) fail('Owner security changed. Review and retry with a new case.');
        await tx.loginSession.deleteMany({ where: { userId: owners[0].id } });
        await tx.authChallenge.deleteMany({ where: { userId: owners[0].id } });
        await tx.companyAuditEvent.create({ data: { actorId: owners[0].id, action } });
      });
    } catch (error) {
      if (codeWritten) unlinkSync(codeFile);
      if (evidenceWritten) unlinkSync(evidenceFile);
      throw error;
    }
    console.log('Owner reset recorded. Deliver the one-time code from the protected file to the verified Owner:',codeFile);
    console.log('Retain encrypted verification evidence:',evidenceFile);
  } finally { await db.$disconnect(); }
}

main().catch(error => {
  const known = String(error?.message || 'Recovery failed.');
  console.error('Recovery refused:',/^(Required|Restrict|Take and|The verification|The authenticated|Set separate|Recovery credentials|The original|Owner account|This recovery|Owner security|Run from)/.test(known)
    ? known : 'Check the protected inputs and database state.');
  process.exitCode=1;
});

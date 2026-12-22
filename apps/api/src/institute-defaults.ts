import { InstituteType, Prisma } from '@prisma/client';

const topics: Record<string, string[]> = {
  Physics: ['Units and measurements', 'Motion', 'Laws of motion'],
  Chemistry: ['Atomic structure', 'Chemical bonding', 'Thermodynamics'],
  Mathematics: ['Sets and functions', 'Algebra', 'Calculus'],
  Botany: ['Cell biology', 'Plant physiology', 'Genetics'],
  Zoology: ['Animal tissues', 'Human physiology', 'Evolution'],
};

export function subjectNames(type: InstituteType) {
  return type === 'JEE' ? ['Physics', 'Chemistry', 'Mathematics']
    : type === 'NEET' ? ['Physics', 'Chemistry', 'Botany', 'Zoology']
    : ['Physics', 'Chemistry', 'Mathematics', 'Botany', 'Zoology'];
}

export async function seedInstituteDefaults(tx: Prisma.TransactionClient, tenantId: string, type: InstituteType) {
  for (const name of subjectNames(type)) {
    await tx.subject.upsert({where:{tenantId_name:{tenantId,name}},create:{tenantId,name},update:{}});
  }
  for (const name of ['11th', '12th', 'Dropper']) {
    await tx.instituteDefault.upsert({where:{tenantId_kind_name_subject:{tenantId,kind:'BATCH',name,subject:""}},create:{tenantId,kind:'BATCH',name},update:{}});
  }
  for (const subject of subjectNames(type)) {
    await tx.instituteDefault.upsert({where:{tenantId_kind_name_subject:{tenantId,kind:'TEST',name:'Standard +4 / -1',subject}},create:{tenantId,kind:'TEST',name:'Standard +4 / -1',subject,marks:4,penalty:1},update:{}});
    for (const name of topics[subject]) {
      await tx.instituteDefault.upsert({where:{tenantId_kind_name_subject:{tenantId,kind:'SYLLABUS',name,subject}},create:{tenantId,kind:'SYLLABUS',name,subject},update:{}});
    }
  }
}


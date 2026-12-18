import { strict as assert } from 'node:assert';
import { createHash, randomBytes } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';

export async function examLoad({ db, call, admin }) {
  const studentCount = 40;
  const tenant = await db.tenant.findUniqueOrThrow({ where: { slug: 'demo' } });
  await db.program.create({ data: { tenantId: tenant.id, name: 'Exam reliability' } });
  const group = await db.batch.create({ data: { tenantId: tenant.id, name: 'Concurrent assessment fixture', program: 'Exam reliability' } });
  const paper = await db.paper.create({
    data: {
      tenantId: tenant.id, batchId: group.id, author: 'load-test-fixture',
      title: 'Concurrent assessment', series: '', starts: new Date(Date.now() - 60000),
      ends: new Date(Date.now() + 600000), minutes: 10,
      questions: [{ type: 'Single', prompt: 'Select B', options: ['A', 'B'], key: ['B'], marks: 4, penalty: 1 }],
    },
  });
  const learners = [];
  for (let index = 0; index < studentCount; index++) {
    const user = await db.user.create({ data: { email: 'exam-load-' + index + '@example.test', name: 'Exam learner ' + index, passwordHash: 'test-session-only' } });
    const membership = await db.membership.create({ data: { userId: user.id, tenantId: tenant.id, role: 'STUDENT' } });
    const student = await db.student.create({
      data: { tenantId: tenant.id, memberId: membership.id, batchId: group.id, enrollment: 'LOAD-' + index },
    });
    const token = randomBytes(32).toString('hex');
    await db.loginSession.create({
      data: { userId: user.id, tenantId: tenant.id, role: 'STUDENT', device: 'Isolated exam fixture',
        digest: createHash('sha256').update(token).digest('hex'), expires: new Date(Date.now() + 900000) },
    });
    learners.push({ id: student.id, cookie: 'cohortos_session=' + token });
  }
  await db.tenant.update({ where: { id: tenant.id }, data: { examCredits: { increment: studentCount } } });
  await db.paperSeat.createMany({ data: learners.map(learner => ({ paperId: paper.id, studentId: learner.id })) });

  const attempt = { id: paper.id, action: 'start' };
  const started = performance.now();
  const sessions = await Promise.all(learners.map(learner => call('papers/attempt', 201, learner.cookie, attempt)));
  assert(sessions.every(s => !('key' in s.data.questions[0])));

  const answers = [['B']];
  await Promise.all(learners.map(learner => call('papers/attempt', 201, learner.cookie, { ...attempt, action: 'save', answers })));
  // No requests are made during the simulated disconnection. Reopening uses the same active session.
  await wait(300);
  const resumed = await Promise.all(learners.map(learner => call('papers/attempt', 201, learner.cookie, attempt)));
  resumed.forEach(({ data }, index) => {
    assert.deepEqual(data.answers, answers);
    assert.equal(data.deadline, sessions[index].data.deadline);
  });

  const auto = learners.slice(studentCount / 2);
  await db.paperSeat.updateMany({
    where: { paperId: paper.id, studentId: { in: auto.map(learner => learner.id) } },
    data: { deadline: new Date(Date.now() - 1000) },
  });
  const manual = learners.slice(0, studentCount / 2);
  const submit = { ...attempt, action: 'submit', answers };
  await Promise.all(manual.flatMap(learner => [
    call('papers/attempt', 201, learner.cookie, submit),
    call('papers/attempt', 201, learner.cookie, submit),
  ]));

  const until = Date.now() + 18000;
  while (await db.paperSeat.count({ where: { paperId: paper.id, submitted: null } })) {
    assert(Date.now() < until, 'Background finalizer must submit all expired seats');
    await wait(200);
  }
  const seats = await db.paperSeat.findMany({ where: { paperId: paper.id } });
  assert.equal(seats.length, studentCount);
  assert(seats.every(seat => seat.score === 4 && seat.submitted && JSON.stringify(seat.answers) === JSON.stringify(answers)));

  // Responses arriving after finalization must not replace previously saved answers.
  await Promise.all(auto.map(learner => call('papers/attempt', 201, learner.cookie, { ...submit, answers: [['A']] })));
  const afterReplay = await db.paperSeat.findMany({ where: { paperId: paper.id }, orderBy: { studentId: 'asc' } });
  assert.deepEqual(afterReplay, seats.sort((a, b) => a.studentId.localeCompare(b.studentId)));
  assert.equal((await call('papers/credits', 200, admin)).data.balance, tenant.examCredits);
  await db.paper.update({ where: { id: paper.id }, data: { ends: new Date(Date.now() - 1000) } });
  const rankings=(await call('papers/rankings',200,admin)).data;
  const rankedFixtures=rankings.filter(row=>row.batch.id===group.id);
  assert.equal(rankedFixtures.length,studentCount);
  assert(rankedFixtures.every(row=>row.rank===1));
  assert(rankings.some(row=>row.batch.id!==group.id&&row.rank===1));
  console.log('Institute rankings share tied ranks across separate batches');
  console.log('Exam reliability passed: ' + studentCount + ' concurrent starts, saves and resumes, 20 duplicate submits and 20 timed expiries (' +
    Math.round(performance.now() - started) + ' ms including background timer).');
}

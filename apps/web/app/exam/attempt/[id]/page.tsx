import { ExamAttemptDocument } from './attempt-document';

export default async function ExamAttemptRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExamAttemptDocument paperId={id} />;
}

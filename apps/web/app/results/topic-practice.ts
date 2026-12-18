export type TopicPracticeTarget = {
  subject: string;
  topic: string;
  paperIds: string[];
};

const prefix = 'topic-practice:';

export function topicPracticeSection(target: TopicPracticeTarget) {
  return prefix + JSON.stringify(target);
}

export function readTopicPractice(section?: string): TopicPracticeTarget | undefined {
  if (!section?.startsWith(prefix)) return;
  try {
    const value = JSON.parse(section.slice(prefix.length));
    if (
      typeof value.subject === 'string' &&
      typeof value.topic === 'string' &&
      (value.subject || value.topic) &&
      Array.isArray(value.paperIds) &&
      value.paperIds.every((id: unknown) => typeof id === 'string')
    )
      return value;
  } catch {
    // Ignore invalid workspace navigation state.
  }
}

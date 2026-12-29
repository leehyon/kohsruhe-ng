export type TermResponse =
  | { kind: 'answer'; text: string }
  | { kind: 'archive'; query: string }
  | { kind: 'coords' }
  | { kind: 'clear' };

const TOPIC_ALIASES: Record<string, string> = {
  'smart home': '智能家居',
  'smart homes': '智能家居',
  'why is my ai-first strategy probably wrong': 'ai-first',
  'how do i actually read autosar specs': 'autosar',
};

export function interpretTerm(input: string): TermResponse {
  const question = input.trim().replace(/[?？!！。]+$/, '').trim();
  switch (question.toLowerCase()) {
    case 'clear':
    case 'exit':
      return { kind: 'clear' };
    case 'help':
    case '帮助':
    case '你能做什么':
      return { kind: 'answer', text: 'Type a topic to find blog posts. Use archive to browse, clear to start over. Filter by year with the left dial and tag with the right. Some commands are not listed.' };
    case 'about':
    case 'what is kohsruhe':
    case '这里是什么地方':
      return { kind: 'answer', text: 'Kohsruhe is Leehyon’s personal site. Blog collects longer posts; Memos holds short notes.' };
    case 'who is x1a':
      return { kind: 'answer', text: 'x1A is Leehyon, the site owner. The name is a variant of 0x1A, the hexadecimal form of 26.' };
    case 'archive':
    case '有哪些文章':
      return { kind: 'archive', query: '' };
    case 'origin':
    case 'hometown':
    case 'where are you from':
    case '老家':
    case '故乡':
    case '家乡':
    case '出生地':
      return { kind: 'coords' };
  }
  if (/^\/ask(?:\s|$)/i.test(question))
    return { kind: 'answer', text: 'AI is not connected. Try a topic or type help.' };

  const query = question
    .replace(/^(?:你)?(?:写过哪些|有没有关于|有没有|找一下|找找|搜索|关于)\s*/, '')
    .replace(/^关于/, '')
    .replace(/(?:相关的?|的)?文章(?:吗)?$/, '')
    .replace(/^(?:find|search|(?:any )?posts about)\s+/i, '')
    .trim();
  const topic = TOPIC_ALIASES[query.toLowerCase()] ?? query;
  return topic
    ? { kind: 'archive', query: topic }
    : { kind: 'answer', text: 'Enter a topic or type archive to browse all posts.' };
}

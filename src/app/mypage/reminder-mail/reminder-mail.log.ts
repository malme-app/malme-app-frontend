const REGION = 'ap-northeast-1';
/** Shows a little around the lines, because CloudWatch stores times to the millisecond. */
const MARGIN_MS = 60_000;

export type LogStep = 'sending' | 'mailSent' | 'slackSent';
export type LogField = 'plan' | 'to' | 'cc' | 'accepted' | 'rejected' | 'reason' | 'messageId';

export interface LogEntry {
  time: string;
  /** Null for a line this page does not know; its text is shown instead. */
  step: LogStep | null;
  text: string;
  fields: { key: LogField; value: string }[];
}

export interface SourceLog {
  url: string | null;
  group: string;
  stream: string;
  entries: LogEntry[];
}

const STEPS: Record<string, LogStep> = {
  manual_reminder_email_sending: 'sending',
  manual_reminder_email_sent: 'mailSent',
  manual_reminder_slack_sent: 'slackSent',
  'Reminder email sent': 'mailSent',
  'Slack reminder sent': 'slackSent'
};
const FIELDS: LogField[] = ['plan', 'to', 'cc', 'accepted', 'rejected', 'reason', 'messageId'];

/** Reads a stored log: a line that names the CloudWatch stream, then one line per event. */
export function parseSourceLog(log: string): SourceLog {
  const lines = log.split('\n').filter((line) => line.trim());
  const [, group = '', stream = ''] = lines[0]?.match(/^CloudWatch: (\S+)\s+(\S+)$/) ?? [];
  const entries = (stream ? lines.slice(1) : lines).map(parseLine);
  return { url: cloudWatchUrl(group, stream, entries), group, stream, entries };
}

function parseLine(line: string): LogEntry {
  const [, time = '', text = line] =
    line.match(/^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) JST\s+(.*)$/) ?? [];
  const values = parseJson(text) ?? parseSentence(text);
  const fields = FIELDS.flatMap((key) => {
    const value = values[key];
    const shown = Array.isArray(value) ? value.join(', ') : String(value ?? '');
    return shown ? [{ key, value: shown }] : [];
  });
  return { time, step: STEPS[String(values['message'])] ?? null, text, fields };
}

function parseJson(text: string): Record<string, unknown> | null {
  if (!text.startsWith('{')) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** "Reminder email sent. Company: A, Plan: B, Recipients: c@d, e@f" */
function parseSentence(text: string): Record<string, unknown> {
  const [, message, plan, to] =
    text.match(/^([^.]+)\. Company: .*?, Plan: (.*?)(?:, Recipients: (.*))?$/) ?? [];
  return { message, plan, to };
}

function cloudWatchUrl(group: string, stream: string, entries: LogEntry[]): string | null {
  const times = entries
    .map((entry) => Date.parse(`${entry.time.replace(' ', 'T')}+09:00`))
    .filter((time) => !Number.isNaN(time));
  if (!stream || !times.length) return null;
  // The console wants names encoded twice, with "$" in place of "%".
  const encode = (text: string) => encodeURIComponent(text).replace(/%/g, '$');
  const name = (text: string) => encode(encodeURIComponent(text));
  const start = Math.min(...times) - MARGIN_MS;
  const end = Math.max(...times) + MARGIN_MS;
  return (
    `https://${REGION}.console.aws.amazon.com/cloudwatch/home?region=${REGION}` +
    `#logsV2:log-groups/log-group/${name(group)}/log-events/${name(stream)}` +
    encode(`?start=${start}&end=${end}`)
  );
}

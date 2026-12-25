import { parseSourceLog } from './reminder-mail.log';

describe('parseSourceLog', () => {
  const header = 'CloudWatch: /app/production  ';

  it('reads the lines of an automatic send', () => {
    const log = parseSourceLog(
      `${header}app-stream\n` +
        '2026-12-09 09:00:04 JST  Reminder email sent. Company: A, Inc., Plan: Webdan, Recipients: a@example.test, b@example.test\n' +
        '2026-12-09 09:00:05 JST  Slack reminder sent. Company: A, Inc., Plan: Webdan'
    );
    expect(log.entries.map(({ time, step, fields }) => ({ time, step, fields }))).toEqual([
      {
        time: '2026-12-09 09:00:04',
        step: 'mailSent',
        fields: [
          { key: 'plan', value: 'Webdan' },
          { key: 'to', value: 'a@example.test, b@example.test' }
        ]
      },
      {
        time: '2026-12-09 09:00:05',
        step: 'slackSent',
        fields: [{ key: 'plan', value: 'Webdan' }]
      }
    ]);
  });

  it('reads the JSON lines of a manual send and leaves out empty values', () => {
    const line = {
      message: 'manual_reminder_email_sent',
      accepted: ['a@example.test'],
      rejected: [],
      messageId: '<1@example.test>'
    };
    const [entry] = parseSourceLog(
      `${header}manual\n2026-12-25 09:00:15 JST  ${JSON.stringify(line)}`
    ).entries;
    expect(entry.step).toBe('mailSent');
    expect(entry.fields).toEqual([
      { key: 'accepted', value: 'a@example.test' },
      { key: 'messageId', value: '<1@example.test>' }
    ]);
  });

  it('links to the stream in CloudWatch, one minute around the lines', () => {
    const { url } = parseSourceLog(`${header}manual/day-1\n2026-12-25 09:00:00 JST  text`);
    const time = Date.UTC(2026, 11, 25);
    expect(url).toBe(
      'https://ap-northeast-1.console.aws.amazon.com/cloudwatch/home?region=ap-northeast-1' +
        '#logsV2:log-groups/log-group/$252Fapp$252Fproduction/log-events/manual$252Fday-1' +
        `$3Fstart$3D${time - 60000}$26end$3D${time + 60000}`
    );
  });

  it('keeps the text of lines it does not know and gives no link without a stream', () => {
    const log = parseSourceLog('something else\n{broken');
    expect(log.url).toBeNull();
    expect(log.entries.map(({ step, text }) => ({ step, text }))).toEqual([
      { step: null, text: 'something else' },
      { step: null, text: '{broken' }
    ]);
  });
});

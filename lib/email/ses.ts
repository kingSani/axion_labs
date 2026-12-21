import "server-only";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

let client: SESv2Client | null = null;
let warnedMissingConfig = false;

function getSesConfig() {
  const region = process.env.AWS_SES_REGION ?? process.env.AWS_REGION;
  const accessKeyId =
    process.env.AWS_SES_ACCESS_KEY_ID ?? process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey =
    process.env.AWS_SES_SECRET_ACCESS_KEY ?? process.env.AWS_SECRET_ACCESS_KEY;
  const fromEmail = process.env.SES_FROM_EMAIL;
  const replyToEmail = process.env.SES_REPLY_TO_EMAIL;

  if (!region || !accessKeyId || !secretAccessKey || !fromEmail) {
    return null;
  }

  return { region, accessKeyId, secretAccessKey, fromEmail, replyToEmail };
}

function getSesClient(config: {
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}): SESv2Client {
  if (client) return client;
  client = new SESv2Client({
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  return client;
}

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
};

export async function sendEmail(
  input: SendEmailInput,
): Promise<{ sent: boolean; messageId?: string; reason?: string }> {
  const config = getSesConfig();
  if (!config) {
    if (!warnedMissingConfig) {
      warnedMissingConfig = true;
      console.warn(
        "[email] Amazon SES is not configured (set AWS_SES_REGION, AWS_SES_ACCESS_KEY_ID, AWS_SES_SECRET_ACCESS_KEY, SES_FROM_EMAIL). Skipping email delivery.",
      );
    }
    return { sent: false, reason: "unconfigured" };
  }

  const recipients = (Array.isArray(input.to) ? input.to : [input.to])
    .map((email) => email.trim())
    .filter(Boolean);

  if (recipients.length === 0) {
    return { sent: false, reason: "no_recipients" };
  }

  try {
    const response = await getSesClient(config).send(
      new SendEmailCommand({
        FromEmailAddress: config.fromEmail,
        ...(config.replyToEmail
          ? { ReplyToAddresses: [config.replyToEmail] }
          : {}),
        Destination: {
          ToAddresses: recipients,
        },
        Content: {
          Simple: {
            Subject: { Data: input.subject, Charset: "UTF-8" },
            Body: {
              Html: { Data: input.html, Charset: "UTF-8" },
              Text: { Data: input.text, Charset: "UTF-8" },
            },
          },
        },
      }),
    );

    return { sent: true, messageId: response.MessageId };
  } catch (error) {
    console.error("[email] Failed to send SES email:", error);
    return { sent: false, reason: "ses_error" };
  }
}

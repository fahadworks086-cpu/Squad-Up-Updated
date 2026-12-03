import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

export interface TeamInvitationEmailOptions {
  to: string;
  playerName: string;
  captainName: string;
  teamName: string;
  position?: string;
  city?: string;
}

@Injectable()
export class EmailService {
private readonly logger = new Logger(EmailService.name);
private transporter: nodemailer.Transporter | null = null;
private readonly fromAddress: string;

constructor(private readonly config: ConfigService) {
  const user = this.config.get<string>('SMTP_USER');
  const pass = this.config.get<string>('SMTP_PASS');
  this.fromAddress = user ?? '';

  if (user && pass) {
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass },
    });
  } else {
    this.logger.warn('SMTP_USER / SMTP_PASS not set. Emails are disabled.');
  }
}

  /**
   * Format friendly position label
   */
  private formatPosition(pos?: string): string {
    if (!pos) return 'Universal / Squad Player';
    const positionMap: Record<string, string> = {
      GK: 'Goalkeeper (GK) 🧤',
      GOALKEEPER: 'Goalkeeper 🧤',
      FIXO: 'Fixo (Defensive Anchor) 🛡️',
      DEFENDER: 'Defender 🛡️',
      ALA_L: 'Ala Left (Left Wing) ⚡',
      ALA_R: 'Ala Right (Right Wing) ⚡',
      WINGER: 'Winger ⚡',
      ALA: 'Ala (Wing) ⚡',
      PIVOT: 'Pivot (Target Striker) 🎯',
      FORWARD: 'Striker / Forward 🎯',
      MIDFIELDER: 'Midfielder ⚡',
      UNIVERSAL: 'Universal Player 🔄',
    };
    return positionMap[pos.toUpperCase()] || pos;
  }

  /**
   * Send Team Invitation Email
   */
  async sendTeamInvitationEmail(options: TeamInvitationEmailOptions): Promise<boolean> {
    if (!this.transporter) {
      this.logger.warn(`Email disabled. Skipping invitation to ${options.to}.`);
      return false;
    }
    const { to, playerName, captainName, teamName, position, city } = options;
    const formattedPos = this.formatPosition(position);
    const appUrl = `http://localhost:5173/login?email=${encodeURIComponent(to)}`;

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're Drafted to ${teamName}!</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0B0E14; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #F0F6FC;">
  <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #0B0E14; padding: 32px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table width="100%" max-width="580" border="0" cellspacing="0" cellpadding="0" style="max-width: 580px; background-color: #161B22; border-radius: 16px; border: 1px solid #30363D; overflow: hidden; box-shadow: 0 20px 40px rgba(0,0,0,0.6);">
          
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #00FF66 0%, #00B347 100%); padding: 28px 32px; text-align: center;">
              <table width="100%" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center">
                    <div style="display: inline-block; background-color: #000000; color: #00FF66; font-size: 14px; font-weight: 800; letter-spacing: 2px; padding: 6px 14px; border-radius: 20px; text-transform: uppercase; margin-bottom: 8px;">
                      ⚡ SQUAD DRAFT INVITATION
                    </div>
                    <h1 style="margin: 6px 0 0 0; color: #000000; font-size: 26px; font-weight: 900; letter-spacing: -0.5px;">
                      YOU'VE BEEN DRAFTED!
                    </h1>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 28px;">
              <p style="margin: 0 0 16px 0; font-size: 18px; line-height: 1.5; color: #FFFFFF; font-weight: 600;">
                Hello <span style="color: #00FF66;">${playerName}</span>,
              </p>
              <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #8B949E;">
                Captain <strong style="color: #F0F6FC;">${captainName}</strong> has registered a team on <strong>SquadUp</strong> and officially drafted you into their squad!
              </p>

              <!-- Team Info Box -->
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #0D1117; border: 1px solid #21262D; border-radius: 12px; margin-bottom: 24px; overflow: hidden;">
                <tr>
                  <td style="padding: 20px;">
                    <table width="100%" border="0" cellspacing="0" cellpadding="6">
                      <tr>
                        <td width="35%" style="font-size: 13px; color: #8B949E; text-transform: uppercase; font-weight: 600;">Team Name:</td>
                        <td style="font-size: 16px; color: #00FF66; font-weight: 800;">${teamName}</td>
                      </tr>
                      <tr>
                        <td style="font-size: 13px; color: #8B949E; text-transform: uppercase; font-weight: 600;">Your Position:</td>
                        <td style="font-size: 15px; color: #F0F6FC; font-weight: 700;">${formattedPos}</td>
                      </tr>
                      <tr>
                        <td style="font-size: 13px; color: #8B949E; text-transform: uppercase; font-weight: 600;">Team Captain:</td>
                        <td style="font-size: 14px; color: #C9D1D9;">${captainName}</td>
                      </tr>
                      ${city ? `
                      <tr>
                        <td style="font-size: 13px; color: #8B949E; text-transform: uppercase; font-weight: 600;">Home City:</td>
                        <td style="font-size: 14px; color: #C9D1D9;">${city}</td>
                      </tr>` : ''}
                    </table>
                  </td>
                </tr>
              </table>

              <!-- Automatic Sync Highlight Box -->
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="background: rgba(0, 255, 102, 0.08); border-left: 4px solid #00FF66; border-radius: 8px; margin-bottom: 28px;">
                <tr>
                  <td style="padding: 16px 18px;">
                    <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #C9D1D9;">
                      ✨ <strong style="color: #00FF66;">Seamless Auto-Join:</strong> Whenever you join or log into SquadUp using this email address (<strong style="color: #FFFFFF;">${to}</strong>), you will already be linked in <strong>${teamName}</strong> with full squad access!
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Action Button -->
              <table width="100%" border="0" cellspacing="0" cellpadding="0" style="margin-bottom: 24px;">
                <tr>
                  <td align="center">
                    <a href="${appUrl}" target="_blank" style="display: inline-block; background-color: #00FF66; color: #000000; text-decoration: none; font-size: 16px; font-weight: 800; padding: 14px 36px; border-radius: 10px; box-shadow: 0 4px 14px rgba(0, 255, 102, 0.4); text-transform: uppercase; letter-spacing: 0.5px;">
                      Join SquadUp &amp; View Team &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #6E7681; text-align: center;">
                If the button above does not work, copy and paste this link into your browser:<br/>
                <a href="${appUrl}" style="color: #58A6FF; word-break: break-all;">${appUrl}</a>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #0D1117; border-top: 1px solid #21262D; padding: 20px; text-align: center;">
              <p style="margin: 0 0 4px 0; font-size: 12px; color: #8B949E; font-weight: 600;">
                SquadUp — Next-Gen Futsal &amp; Football Tournament Platform
              </p>
              <p style="margin: 0; font-size: 11px; color: #484F58;">
                You received this email because ${captainName} added your email address to their team roster.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    try {
      this.logger.log(`Sending team invitation email to ${to} for team "${teamName}"...`);
      const info = await this.transporter.sendMail({
        from: `"SquadUp Team Invitations" <${this.fromAddress}>`,
        to,
        subject: `⚽ You've been drafted into ${teamName} on SquadUp!`,
        text: `Hi ${playerName}! Captain ${captainName} has added you to ${teamName} as ${formattedPos}. Join or sign in at ${appUrl} with this email to access your team.`,
        html: htmlContent,
      });
      this.logger.log(`Invitation email sent successfully to ${to}. MessageId: ${info.messageId}`);
      return true;
    } catch (err: any) {
      this.logger.warn(`Failed to send invitation email to ${to}: ${err.message}`);
      return false;
    }
  }

  /**
   * Send OTP Code Email
   */
  async sendOtpEmail(email: string, code: string): Promise<boolean> {
    if (!this.transporter) {
      this.logger.warn(`Email disabled. Skipping OTP to ${email}.`);
      return false;
    }
    try {
      await this.transporter.sendMail({
        from: `"SquadUp Security" <${this.fromAddress}>`,
        to: email,
        subject: 'Your SquadUp Login Code',
        text: `Your login code is: ${code}. It expires in 5 minutes.`,
        html: `<h3>Your SquadUp Login Code</h3><p>Use the following code to complete your sign in:</p><h2>${code}</h2><p>This code expires in 5 minutes.</p>`,
      });
      return true;
    } catch (err: any) {
      this.logger.warn(`Failed to send OTP to ${email}: ${err.message}`);
      return false;
    }
  }
}

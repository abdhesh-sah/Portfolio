import { Resend } from "resend";
import { env } from "../env.js";
import { logger } from "../lib/logger.js";
import { escapeHtml } from "../lib/escape.js";
import { emailQueue } from "../lib/queue.js";

export class NotificationService {
    /**
     * Non-blocking fallback for emails when Redis/Queue is unavailable.
     */
    private async sendDirectFallback(type: string, payload: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
        if (!env.RESEND_API_KEY) {
            logger.error({ context: "notification" }, "RESEND_API_KEY not set - fallback failed");
            return;
        }
        try {
            const resend = new Resend(env.RESEND_API_KEY);
            if (type === "contact-notification") {
                await resend.emails.send({
                    from: env.CONTACT_EMAIL || "onboarding@resend.dev",
                    to: payload.targetEmail,
                    subject: `Portfolio Message: ${escapeHtml(payload.message.subject || "No Subject")}`,
                    html: `
                    <h3>New Message from Portfolio</h3>
                    <p><strong>Name:</strong> ${escapeHtml(payload.message.name)}</p>
                    <p><strong>Email:</strong> ${escapeHtml(payload.message.email)}</p>
                    <hr/>
                    <p><strong>Message:</strong></p>
                    <p style="white-space: pre-wrap;">${escapeHtml(payload.message.message)}</p>
                    ${payload.message.attachmentUrl ? `<hr/><p><strong>Attachment:</strong> <a href="${escapeHtml(payload.message.attachmentUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(payload.message.attachmentName || "View Attachment")}</a></p>` : ""}
                    `
                });
            }
        } catch (e) {
             logger.error({ context: "notification", error: e }, "Direct Resend fallback failed");
        }
    }

    /**
     * Queues a contact notification to the admin.
     * Starts execution asynchronously to avoid blocking the HTTP response.
     */
    public sendContactNotification(message: import("@portfolio/shared").Message, adminEmail?: string) {
        const targetEmail = adminEmail || env.ADMIN_EMAIL;
        
        const queueEmail = async () => {
            if (emailQueue) {
                try {
                    await emailQueue.add("send-contact-email", {
                        type: "contact-notification",
                        payload: { message, targetEmail }
                    });
                } catch (err) {
                    logger.error({ context: "notification", error: err }, "Failed to queue email. Using fallback.");
                    await this.sendDirectFallback("contact-notification", { message, targetEmail });
                }
            } else {
                logger.warn({ context: "notification" }, "Queue missing. Using direct fallback.");
                await this.sendDirectFallback("contact-notification", { message, targetEmail });
            }
        };

        // Fire and forget
        queueEmail().catch(err => {
            logger.error({ context: "notification", error: err }, "Unhandled error in email pipeline");
        });
    }
}

export const notificationService = new NotificationService();

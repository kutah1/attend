const nodemailer = require('nodemailer');
const debug = require('debug')('attendance:alert-service');

/**
 * Alert notification service
 */
class AlertService {
    constructor(options = {}) {
        this.options = {
            email: {
                enabled: true,
                host: process.env.SMTP_HOST,
                port: parseInt(process.env.SMTP_PORT || '587'),
                secure: process.env.SMTP_SECURE !== 'false',
                auth: {
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASS
                },
                from: process.env.ALERT_FROM_EMAIL,
                to: process.env.ALERT_TO_EMAIL, // Added this line
            },
            slack: {
                enabled: true,
                token: process.env.SLACK_TOKEN,
                channel: process.env.SLACK_CHANNEL
            },
            throttle: {
                period: parseInt(process.env.ALERT_THROTTLE_PERIOD || '300000'), // 5 minutes
                maxAlerts: parseInt(process.env.ALERT_THROTTLE_MAX || '10')
            },
            ...options
        };

        // Note: Alert throttling is in-memory and will be reset on application restart.
        // For a more robust solution, consider a persistent store like Redis.
        this.alertCount = new Map();
        this.initializeClients();
    }

    /**
     * Initialize notification clients
     */
    initializeClients() {
        if (this.options.email.enabled && this.options.email.host) {
            this.emailClient = nodemailer.createTransport(this.options.email);
        }

        if (this.options.slack.enabled && this.options.slack.token) {
            this.slackClient = new WebClient(this.options.slack.token);
        }
    }

    /**
     * Send alert notification
     * @param {Object} alert - Alert details
     */
    async sendAlert(alert) {
        try {
            // Check throttling
            if (this.isThrottled(alert)) {
                debug('Alert throttled:', alert.name);
                return;
            }

            // Send notifications
            const results = await Promise.allSettled([
                this.sendEmailAlert(alert),
                this.sendSlackAlert(alert)
            ]);

            results.forEach(result => {
                if (result.status === 'rejected') {
                    console.error('Failed to send alert notification:', result.reason);
                }
            });

            // Update alert count
            this.updateAlertCount(alert);

        } catch (error) {
            console.error('Failed to send alert:', error);
        }
    }

    /**
     * Send email alert
     * @param {Object} alert - Alert details
     */
    async sendEmailAlert(alert) {
        if (!this.options.email.enabled) return;

        const message = {
            from: this.options.email.from,
            to: this.options.email.to,
            subject: `[ALERT] ${alert.name}`,
            html: this.formatEmailAlert(alert)
        };

        await this.emailClient.sendMail(message);
    }

    /**
     * Send Slack alert
     * @param {Object} alert - Alert details
     */
    async sendSlackAlert(alert) {
        if (!this.options.slack.enabled) return;

        const message = this.formatSlackAlert(alert);

        await this.slackClient.chat.postMessage({
            channel: this.options.slack.channel,
            ...message
        });
    }

    /**
     * Format email alert
     * @param {Object} alert - Alert details
     * @returns {string} Formatted email HTML
     */
    formatEmailAlert(alert) {
        return `
            <h2>Alert: ${alert.name}</h2>
            <p><strong>Message:</strong> ${alert.message}</p>
            <p><strong>Timestamp:</strong> ${new Date(alert.timestamp).toISOString()}</p>
            <h3>Metrics:</h3>
            <pre>${JSON.stringify(alert.metrics, null, 2)}</pre>
        `;
    }

    /**
     * Format Slack alert
     * @param {Object} alert - Alert details
     * @returns {Object} Slack message
     */
    formatSlackAlert(alert) {
        return {
            text: `🚨 *Alert: ${alert.name}*`,
            blocks: [
                {
                    type: 'section',
                    text: {
                        type: 'mrkdwn',
                        text: `*Alert: ${alert.name}*\n${alert.message}`
                    }
                },
                {
                    type: 'section',
                    fields: [
                        {
                            type: 'mrkdwn',
                            text: `*Time:*\n${new Date(alert.timestamp).toISOString()}`
                        }
                    ]
                },
                {
                    type: 'section',
                    text: {
                        type: 'mrkdwn',
                        text: '```' + JSON.stringify(alert.metrics, null, 2) + '```'
                    }
                }
            ]
        };
    }

    /**
     * Check if alert should be throttled
     * @param {Object} alert - Alert details
     * @returns {boolean} True if should throttle
     */
    isThrottled(alert) {
        const count = this.alertCount.get(alert.name) || 0;
        return count >= this.options.throttle.maxAlerts;
    }

    /**
     * Update alert count
     * @param {Object} alert - Alert details
     */
    updateAlertCount(alert) {
        const count = (this.alertCount.get(alert.name) || 0) + 1;
        this.alertCount.set(alert.name, count);

        // Reset count after throttle period
        setTimeout(() => {
            this.alertCount.set(alert.name, 0);
        }, this.options.throttle.period);
    }
}

module.exports = new AlertService();
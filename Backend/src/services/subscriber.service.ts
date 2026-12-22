import { SubscriberRepository } from "../repositories/subscriber.repository.js";

export class SubscriberService {
    private subscriberRepository: SubscriberRepository;

    constructor() {
        this.subscriberRepository = new SubscriberRepository();
    }

    /**
     * Subscribing an already-active address is a harmless no-op: the caller gets the same
     * outcome, so the form can't be used to find out who is on the list.
     */
    async subscribe(data: { email: string; source?: string }) {
        const existing = await this.subscriberRepository.findByEmail(data.email);

        if (existing) {
            if (existing.status === "active") {
                return { subscriber: existing, changed: false };
            }
            // Re-activate if was unsubscribed
            await this.subscriberRepository.updateStatus(data.email, "active");
            return { subscriber: { ...existing, status: "active" as const }, changed: true };
        }

        const subscriber = await this.subscriberRepository.create({
            email: data.email.toLowerCase(),
            source: data.source,
            status: "active",
        });
        return { subscriber, changed: true };
    }

    async unsubscribe(email: string) {
        const existing = await this.subscriberRepository.findByEmail(email);
        if (!existing) {
            throw new Error("Subscriber not found");
        }
        await this.subscriberRepository.updateStatus(email, "unsubscribed");
        return { success: true, message: "Unsubscribed successfully" };
    }

    async listSubscribers() {
        return await this.subscriberRepository.list();
    }

    async getActiveSubscribers() {
        return await this.subscriberRepository.findActive();
    }
}

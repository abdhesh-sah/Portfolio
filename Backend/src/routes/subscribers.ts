import { Router } from "express";
import { SubscriberService } from "../services/subscriber.service.js";
import { insertSubscriberApiSchema } from "@portfolio/shared/schema";
import { z } from "zod";
import { SubscriberRepository } from "../repositories/subscriber.repository.js";
import { parseIntParam } from "../lib/params.js";
import { asyncHandler } from "../lib/async-handler.js";
import { recordAudit } from "../lib/audit.js";
import { isAuthenticated, isAdmin } from "../auth.js";
import { verifyUnsubscribeToken } from "../lib/unsubscribe-token.js";

const subscribersRouter = Router();
const subscriberService = new SubscriberService();

subscribersRouter.get("/subscribers", isAuthenticated, isAdmin, asyncHandler(async (_req, res) => {
    const subscribers = await subscriberService.listSubscribers();
    res.json(subscribers);
}));

const repository = new SubscriberRepository();

subscribersRouter.delete("/subscribers/:id", isAuthenticated, isAdmin, asyncHandler(async (req, res) => {
    const id = parseIntParam(res, req.params.id, "ID");
    if (id === null) return;
    if (!await repository.deleteById(id)) {
        res.status(404).json({ success: false, message: "Subscriber not found" });
        return;
    }
    recordAudit("DELETE", "subscriber", id, null, null);
    res.status(204).send();
}));

subscribersRouter.post("/subscribers/:id/unsubscribe", isAuthenticated, isAdmin, asyncHandler(async (req, res) => {
    const id = parseIntParam(res, req.params.id, "ID");
    if (id === null) return;
    if (!await repository.unsubscribeById(id)) {
        res.status(404).json({ success: false, message: "Subscriber not found" });
        return;
    }
    recordAudit("UPDATE", "subscriber", id, null, { status: "unsubscribed" });
    res.json({ success: true, message: "Unsubscribed" });
}));

subscribersRouter.post("/subscribe", asyncHandler(async (req, res) => {
    const data = insertSubscriberApiSchema.parse(req.body);
    const { subscriber, changed } = await subscriberService.subscribe(data);

    // Audit logging (A1)
    if (changed) recordAudit("CREATE", "subscriber", subscriber.id, null, { email: data.email });

    // Same response whether or not the address was already subscribed
    res.status(201).json({ success: true, message: "Subscribed successfully" });
}));

const unsubscribeSchema = z.object({ email: z.string().email(), token: z.string().min(1) });

// The link in the email only shows a button, so mail scanners that open links can't unsubscribe anyone.
subscribersRouter.get("/unsubscribe", (req, res) => {
    const parsed = unsubscribeSchema.safeParse(req.query);
    if (!parsed.success || !verifyUnsubscribeToken(parsed.data.email, parsed.data.token)) {
        res.status(403).send("This unsubscribe link is not valid.");
        return;
    }
    const query = new URLSearchParams(parsed.data).toString().replace(/&/g, "&amp;");
    res.type("html").send(`<!doctype html><meta name="viewport" content="width=device-width"><title>Unsubscribe</title>
<form method="post" action="/api/v1/unsubscribe?${query}"><p>Stop receiving the newsletter?</p><button>Unsubscribe</button></form>`);
});

subscribersRouter.post("/unsubscribe", asyncHandler(async (req, res) => {
    const parsed = unsubscribeSchema.safeParse({ ...req.query, ...req.body });
    if (!parsed.success) {
        res.status(400).json({ success: false, message: "Email and token are required" });
        return;
    }
    const { email, token } = parsed.data;
    if (!verifyUnsubscribeToken(email, token)) {
        res.status(403).json({ success: false, message: "Invalid unsubscribe link" });
        return;
    }
    const result = await subscriberService.unsubscribe(email);

    recordAudit("DELETE", "subscriber", undefined, null, { email });

    res.status(200).json(result);
}));

export default subscribersRouter;

import { Router, Request, Response } from "express";

const router = Router();

router.get("/", (req: Request, res: Response) => {
    res.status(200).json({
        message:
            "Payment return received. The wallet transaction is confirmed by the payment webhook.",
        reference:
            typeof req.query.reference === "string"
                ? req.query.reference
                : null,
        checkoutStatus:
            typeof req.query.status === "string"
                ? req.query.status
                : null,
        sessionId:
            typeof req.query.session_id === "string"
                ? req.query.session_id
                : null,
    });
});

export default router;
